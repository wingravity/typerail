import { resolve } from "node:path";
import ts from "typescript";
import { isFromDefaultLibrary } from "../../eslint/rules/slots.ts";
import type { Finding } from "./collect.ts";

const BOUND_INTL_METHODS: Readonly<Record<string, string>> = { DateTimeFormat: "format", NumberFormat: "format", Collator: "compare" };
const EXPLICIT_THIS_METHODS = new Set(["call", "apply", "bind"]);
const CLASS_INSTANCE_SPREAD = "Using the spread operator on class instances";

interface Located {
  readonly program: ts.Program;
  readonly source: ts.SourceFile;
  readonly position: number;
}

function locate(finding: Finding, cwd: string, programs: ReadonlyMap<string, ts.Program>): Located | undefined {
  const program = programs.get(finding.file);
  const source = program?.getSourceFile(resolve(cwd, finding.file));
  if (program === undefined || source === undefined) {
    return undefined;
  }
  return { program, source, position: source.getPositionOfLineAndCharacter(finding.line - 1, finding.column - 1) };
}

function findNode<T extends ts.Node>(node: ts.Node, position: number, matches: (candidate: ts.Node) => candidate is T): T | undefined {
  if (position < node.getFullStart() || position >= node.getEnd()) {
    return undefined;
  }
  if (matches(node) && node.getStart() === position) {
    return node;
  }
  return ts.forEachChild(node, (child) => findNode(child, position, matches));
}

function isBoundIntlMethod(access: ts.PropertyAccessExpression, program: ts.Program): boolean {
  const symbol = program.getTypeChecker().getTypeAtLocation(access.expression).getSymbol();
  const declarations = symbol?.getDeclarations() ?? [];
  return (
    symbol !== undefined &&
    BOUND_INTL_METHODS[symbol.getName()] === access.name.text &&
    declarations.some((declaration) => program.isSourceFileDefaultLibrary(declaration.getSourceFile()))
  );
}

function isCalledWithExplicitThis(reference: ts.Identifier): boolean {
  const access = reference.parent;
  return (
    ts.isPropertyAccessExpression(access) &&
    access.expression === reference &&
    EXPLICIT_THIS_METHODS.has(access.name.text) &&
    ts.isCallExpression(access.parent) &&
    access.parent.expression === access
  );
}

function referencesOf(node: ts.Node, symbol: ts.Symbol, checker: ts.TypeChecker, found: ts.Identifier[]): ts.Identifier[] {
  if (ts.isIdentifier(node) && checker.getSymbolAtLocation(node) === symbol) {
    found.push(node);
  }
  ts.forEachChild(node, (child) => {
    referencesOf(child, symbol, checker, found);
  });
  return found;
}

function isOnlyCalledWithExplicitThis(access: ts.PropertyAccessExpression, program: ts.Program, source: ts.SourceFile): boolean {
  const declaration = access.parent;
  if (
    !ts.isVariableDeclaration(declaration) ||
    declaration.initializer !== access ||
    !ts.isIdentifier(declaration.name) ||
    !ts.isVariableDeclarationList(declaration.parent) ||
    (declaration.parent.flags & ts.NodeFlags.Const) === 0 ||
    (ts.getCombinedModifierFlags(declaration) & ts.ModifierFlags.Export) !== 0
  ) {
    return false;
  }
  const checker = program.getTypeChecker();
  const symbol = checker.getSymbolAtLocation(declaration.name);
  if (symbol === undefined) {
    return false;
  }
  const references = referencesOf(source, symbol, checker, []).filter((reference) => reference !== declaration.name);
  return references.length > 0 && references.every(isCalledWithExplicitThis);
}

function isHarmlessUnboundMethod(located: Located): boolean {
  const access = findNode(located.source, located.position, ts.isPropertyAccessExpression);
  return access !== undefined && (isBoundIntlMethod(access, located.program) || isOnlyCalledWithExplicitThis(access, located.program, located.source));
}

function constituents(type: ts.Type): ts.Type[] {
  return type.isUnionOrIntersection() ? type.types.flatMap(constituents) : [type];
}

function isInstanceOfConstructor(checker: ts.TypeChecker, type: ts.Type): boolean {
  const symbol = type.getSymbol();
  return (
    symbol !== undefined &&
    type.getConstructSignatures().length === 0 &&
    (symbol.getDeclarations() ?? []).some((declaration) => checker.getTypeOfSymbolAtLocation(symbol, declaration).getConstructSignatures().length > 0)
  );
}

function isPrototypeMember(declaration: ts.Declaration): boolean {
  return ts.isMethodDeclaration(declaration) || ts.isMethodSignature(declaration) || ts.isGetAccessorDeclaration(declaration) || ts.isSetAccessorDeclaration(declaration);
}

function isDataOnlyClassInstance(checker: ts.TypeChecker, program: ts.Program, type: ts.Type): boolean {
  const symbol = type.getSymbol();
  return (
    symbol !== undefined &&
    (symbol.getFlags() & ts.SymbolFlags.Class) !== 0 &&
    !isFromDefaultLibrary(program, symbol) &&
    !checker.getPropertiesOfType(type).some((property) => (property.getDeclarations() ?? []).some(isPrototypeMember))
  );
}

function isSpread(node: ts.Node) {
  return ts.isSpreadAssignment(node) || ts.isJsxSpreadAttribute(node);
}

function isHarmlessSpread(located: Located): boolean {
  const spread = findNode(located.source, located.position, isSpread);
  if (spread === undefined) {
    return false;
  }
  const checker = located.program.getTypeChecker();
  const type = checker.getTypeAtLocation(spread.expression);
  return constituents(checker.getBaseConstraintOfType(type) ?? type).every(
    (part) => !isInstanceOfConstructor(checker, part) || isDataOnlyClassInstance(checker, located.program, part),
  );
}

export function isHarmless(finding: Finding, cwd: string, programs: ReadonlyMap<string, ts.Program>): boolean {
  const isUnboundMethod = finding.rule === "@typescript-eslint/unbound-method";
  const isClassSpread = finding.rule === "@typescript-eslint/no-misused-spread" && finding.message.startsWith(CLASS_INSTANCE_SPREAD);
  if (!isUnboundMethod && !isClassSpread) {
    return false;
  }
  const located = locate(finding, cwd, programs);
  if (located === undefined) {
    return false;
  }
  return isUnboundMethod ? isHarmlessUnboundMethod(located) : isHarmlessSpread(located);
}
