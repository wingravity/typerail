import ts from "typescript";

const NON_MUTATING_METHODS = new Set([
  "at",
  "concat",
  "entries",
  "every",
  "filter",
  "find",
  "findIndex",
  "findLast",
  "findLastIndex",
  "flat",
  "flatMap",
  "forEach",
  "includes",
  "indexOf",
  "join",
  "keys",
  "lastIndexOf",
  "map",
  "reduce",
  "reduceRight",
  "slice",
  "some",
  "toReversed",
  "toSorted",
  "toSpliced",
  "values",
  "with",
]);

function nodeAt(node: ts.Node, source: ts.SourceFile, start: number, end: number): ts.Node | undefined {
  if (node.getStart(source) > start || node.getEnd() < end) {
    return undefined;
  }
  const inner = ts.forEachChild(node, (child) => nodeAt(child, source, start, end));
  return inner ?? (node.getStart(source) === start && node.getEnd() === end ? node : undefined);
}

function isConstDeclaration(declaration: ts.VariableDeclaration): boolean {
  return ts.isVariableDeclarationList(declaration.parent) && (declaration.parent.flags & ts.NodeFlags.Const) !== 0;
}

function isStringSplit(expression: ts.Expression, checker: ts.TypeChecker): boolean {
  if (!ts.isCallExpression(expression) || !ts.isPropertyAccessExpression(expression.expression)) {
    return false;
  }
  const [separator, ...rest] = expression.arguments;
  return (
    expression.expression.name.text === "split" &&
    rest.length === 0 &&
    separator !== undefined &&
    ts.isStringLiteralLike(separator) &&
    separator.text.length > 0 &&
    checker.isTypeAssignableTo(checker.getTypeAtLocation(expression.expression.expression), checker.getStringType())
  );
}

function isFirstOfSplit(access: ts.ElementAccessExpression, checker: ts.TypeChecker): boolean {
  const index = access.argumentExpression;
  return ts.isNumericLiteral(index) && index.text === "0" && isStringSplit(access.expression, checker);
}

function sameSymbol(node: ts.Node, symbol: ts.Symbol, checker: ts.TypeChecker): boolean {
  return ts.isIdentifier(node) && checker.getSymbolAtLocation(node) === symbol;
}

function isAssignmentTarget(node: ts.Node): boolean {
  const parent = node.parent;
  if (ts.isBinaryExpression(parent)) {
    const assignment = parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment;
    return assignment && parent.left === node;
  }
  return (
    ((ts.isPrefixUnaryExpression(parent) || ts.isPostfixUnaryExpression(parent)) &&
      (parent.operator === ts.SyntaxKind.PlusPlusToken || parent.operator === ts.SyntaxKind.MinusMinusToken)) ||
    ts.isDeleteExpression(parent)
  );
}

function keepsLength(reference: ts.Node): boolean {
  const parent = reference.parent;
  if (ts.isElementAccessExpression(parent) && parent.expression === reference) {
    return !ts.isDeleteExpression(parent.parent);
  }
  if (!ts.isPropertyAccessExpression(parent) || isAssignmentTarget(parent)) {
    return false;
  }
  return (
    parent.name.text === "length" ||
    (NON_MUTATING_METHODS.has(parent.name.text) && ts.isCallExpression(parent.parent) && parent.parent.expression === parent)
  );
}

function references(root: ts.Node, symbol: ts.Symbol, checker: ts.TypeChecker): ts.Node[] {
  const found: ts.Node[] = [];
  const visit = (node: ts.Node): void => {
    if (sameSymbol(node, symbol, checker)) {
      found.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(root);
  return found;
}

function boundsIndex(loop: ts.ForStatement, array: ts.Symbol, index: ts.Symbol, checker: ts.TypeChecker): boolean {
  const init = loop.initializer;
  const [declaration, ...others] = init !== undefined && ts.isVariableDeclarationList(init) ? init.declarations : [];
  const condition = loop.condition;
  const step = loop.incrementor;
  return (
    declaration !== undefined &&
    others.length === 0 &&
    sameSymbol(declaration.name, index, checker) &&
    declaration.initializer !== undefined &&
    ts.isNumericLiteral(declaration.initializer) &&
    declaration.initializer.text === "0" &&
    condition !== undefined &&
    ts.isBinaryExpression(condition) &&
    condition.operatorToken.kind === ts.SyntaxKind.LessThanToken &&
    sameSymbol(condition.left, index, checker) &&
    ts.isPropertyAccessExpression(condition.right) &&
    condition.right.name.text === "length" &&
    sameSymbol(condition.right.expression, array, checker) &&
    step !== undefined &&
    (ts.isPostfixUnaryExpression(step) || ts.isPrefixUnaryExpression(step)) &&
    step.operator === ts.SyntaxKind.PlusPlusToken &&
    sameSymbol(step.operand, index, checker)
  );
}

function isBoundedLoopIndex(access: ts.ElementAccessExpression, checker: ts.TypeChecker): boolean {
  const array = ts.isIdentifier(access.expression) ? checker.getSymbolAtLocation(access.expression) : undefined;
  const index = ts.isIdentifier(access.argumentExpression) ? checker.getSymbolAtLocation(access.argumentExpression) : undefined;
  if (array === undefined || index === undefined) {
    return false;
  }
  let node: ts.Node = access;
  while (!ts.isSourceFile(node.parent) && !ts.isFunctionLike(node.parent)) {
    const parent = node.parent;
    if (ts.isForStatement(parent) && parent.statement === node && boundsIndex(parent, array, index, checker)) {
      return (
        references(parent.statement, index, checker).every((reference) => !isAssignmentTarget(reference)) &&
        references(parent.statement, array, checker).every(keepsLength)
      );
    }
    node = parent;
  }
  return false;
}

function isKnownElement(expression: ts.Expression, checker: ts.TypeChecker): boolean {
  const access = ts.isParenthesizedExpression(expression) ? expression.expression : expression;
  return ts.isElementAccessExpression(access) && (isFirstOfSplit(access, checker) || isBoundedLoopIndex(access, checker));
}

function isFirstBindingOfSplit(element: ts.BindingElement, checker: ts.TypeChecker): boolean {
  const pattern = element.parent;
  const declaration = pattern.parent;
  return (
    ts.isArrayBindingPattern(pattern) &&
    pattern.elements[0] === element &&
    element.dotDotDotToken === undefined &&
    ts.isVariableDeclaration(declaration) &&
    isConstDeclaration(declaration) &&
    declaration.initializer !== undefined &&
    isStringSplit(declaration.initializer, checker)
  );
}

function isKnownValue(node: ts.Node, checker: ts.TypeChecker): boolean {
  if (ts.isExpression(node) && isKnownElement(node, checker)) {
    return true;
  }
  if (!ts.isIdentifier(node)) {
    return false;
  }
  if (ts.isVariableDeclaration(node.parent) && node.parent.name === node) {
    return node.parent.initializer !== undefined && isKnownElement(node.parent.initializer, checker);
  }
  const declaration = checker.getSymbolAtLocation(node)?.valueDeclaration;
  if (declaration !== undefined && ts.isBindingElement(declaration)) {
    return isFirstBindingOfSplit(declaration, checker);
  }
  return (
    declaration !== undefined &&
    ts.isVariableDeclaration(declaration) &&
    isConstDeclaration(declaration) &&
    declaration.initializer !== undefined &&
    isKnownElement(declaration.initializer, checker)
  );
}

export function isKnownIndexAccess(diagnostic: ts.Diagnostic, program: ts.Program): boolean {
  const source = diagnostic.file;
  if (source === undefined || diagnostic.start === undefined || diagnostic.length === undefined) {
    return false;
  }
  const node = nodeAt(source, source, diagnostic.start, diagnostic.start + diagnostic.length);
  return node !== undefined && isKnownValue(node, program.getTypeChecker());
}
