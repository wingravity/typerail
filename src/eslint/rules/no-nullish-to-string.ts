import { AST_NODE_TYPES, type TSESTree } from "@typescript-eslint/types";
import type { TSESLint } from "@typescript-eslint/utils";
import ts from "typescript";
import { docsUrl } from "../../gaps.ts";
import { typedContext } from "./slots.ts";

type MessageId = "nullish";

const NULLISH = ts.TypeFlags.Undefined | ts.TypeFlags.Null | ts.TypeFlags.Void;
const UNCHECKED = ts.TypeFlags.Any | ts.TypeFlags.Unknown;

function nullishPart(type: ts.Type): string | undefined {
  if ((type.getFlags() & UNCHECKED) !== 0) {
    return undefined;
  }
  const parts = type.isUnion() ? type.types : [type];
  const part = parts.find((candidate) => (candidate.getFlags() & NULLISH) !== 0);
  if (part === undefined) {
    return undefined;
  }
  return (part.getFlags() & ts.TypeFlags.Null) !== 0 ? "null" : "undefined";
}

function isStringType(checker: ts.TypeChecker, type: ts.Type): boolean {
  return (type.getFlags() & UNCHECKED) === 0 && checker.isTypeAssignableTo(type, checker.getStringType());
}

function isConsoleArgument(start: TSESTree.Node): boolean {
  let node = start;
  while (
    (node.parent?.type === AST_NODE_TYPES.BinaryExpression && node.parent.operator === "+") ||
    node.parent?.type === AST_NODE_TYPES.TemplateLiteral
  ) {
    node = node.parent;
  }
  const parent = node.parent;
  return (
    parent?.type === AST_NODE_TYPES.CallExpression &&
    parent.arguments.some((argument) => argument === node) &&
    parent.callee.type === AST_NODE_TYPES.MemberExpression &&
    parent.callee.object.type === AST_NODE_TYPES.Identifier &&
    parent.callee.object.name === "console"
  );
}

function unwrap(node: ts.Node): ts.Node {
  return ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node) ? unwrap(node.expression) : node;
}

function constInitializer(checker: ts.TypeChecker, node: ts.Node): ts.Expression | undefined {
  const declaration = ts.isIdentifier(node) ? checker.getSymbolAtLocation(node)?.valueDeclaration : undefined;
  if (declaration === undefined || !ts.isVariableDeclaration(declaration) || !ts.isVariableDeclarationList(declaration.parent)) {
    return undefined;
  }
  return (declaration.parent.flags & ts.NodeFlags.Const) !== 0 ? declaration.initializer : undefined;
}

function accessKey(node: ts.ElementAccessExpression | ts.PropertyAccessExpression): string | undefined {
  if (ts.isPropertyAccessExpression(node)) {
    return node.name.text;
  }
  const argument = node.argumentExpression;
  return ts.isStringLiteralLike(argument) || ts.isNumericLiteral(argument) ? argument.text : undefined;
}

function isIndexRead(checker: ts.TypeChecker, start: ts.Node): boolean {
  const node = unwrap(start);
  if (ts.isElementAccessExpression(node) || ts.isPropertyAccessExpression(node)) {
    if (ts.isOptionalChain(node)) {
      return false;
    }
    const object = checker.getTypeAtLocation(node.expression);
    const key = accessKey(node);
    if (key !== undefined && checker.getPropertyOfType(object, key) !== undefined) {
      return false;
    }
    const indexes = checker.getIndexInfosOfType(object);
    return indexes.length > 0 && indexes.every((index) => nullishPart(index.type) === undefined);
  }
  const initializer = constInitializer(checker, node);
  return initializer !== undefined && initializer !== start && isIndexRead(checker, initializer);
}

function rootSymbol(checker: ts.TypeChecker, start: ts.Node): ts.Symbol | undefined {
  let node = unwrap(start);
  while (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node) || ts.isCallExpression(node)) {
    node = unwrap(node.expression);
  }
  return ts.isIdentifier(node) ? checker.getSymbolAtLocation(node) : undefined;
}

function mentions(checker: ts.TypeChecker, condition: ts.Node, symbol: ts.Symbol, depth = 0): boolean {
  if (ts.isIdentifier(condition)) {
    if (checker.getSymbolAtLocation(condition) === symbol) {
      return true;
    }
    const initializer = depth === 0 ? constInitializer(checker, condition) : undefined;
    return initializer !== undefined && mentions(checker, initializer, symbol, depth + 1);
  }
  return ts.forEachChild(condition, (child) => mentions(checker, child, symbol, depth) || undefined) === true;
}

function guardingCondition(node: ts.Node): ts.Expression | undefined {
  const parent = node.parent;
  if (ts.isIfStatement(parent) && parent.expression !== node) {
    return parent.expression;
  }
  if (ts.isConditionalExpression(parent) && parent.condition !== node) {
    return parent.condition;
  }
  if (
    ts.isBinaryExpression(parent) &&
    parent.right === node &&
    (parent.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken || parent.operatorToken.kind === ts.SyntaxKind.BarBarToken)
  ) {
    return parent.left;
  }
  return undefined;
}

function isGuarded(checker: ts.TypeChecker, value: ts.Node): boolean {
  const symbol = rootSymbol(checker, value);
  if (symbol === undefined) {
    return false;
  }
  let node = value;
  while (!ts.isSourceFile(node) && !ts.isFunctionLike(node)) {
    const condition = guardingCondition(node);
    if (condition !== undefined && mentions(checker, condition, symbol)) {
      return true;
    }
    node = node.parent;
  }
  return false;
}

export const noNullishToString: TSESLint.RuleModule<MessageId> = {
  meta: {
    type: "problem",
    docs: { description: "Disallow values that can be null or undefined in text built from template literals and string concatenation", url: docsUrl("TR807") },
    messages: {
      nullish:
        '[TR807] This value can be {{part}}, which becomes the text "{{part}}" in the string. Handle that case first, for example with a check or `?? ""`.',
    },
    schema: [],
    defaultOptions: [],
  },
  create(context) {
    const typed = typedContext(context);
    if (typed === undefined) {
      return {};
    }
    const { checker, toTs } = typed;
    const check = (node: TSESTree.Expression): void => {
      const value = toTs(node);
      const part = nullishPart(checker.getTypeAtLocation(value));
      if (part !== undefined && !isIndexRead(checker, value) && !isGuarded(checker, value)) {
        context.report({ node, messageId: "nullish", data: { part } });
      }
    };
    const producesText = (template: TSESTree.TemplateLiteral): boolean => {
      const parent = template.parent;
      if (parent.type !== AST_NODE_TYPES.TaggedTemplateExpression) {
        return !isConsoleArgument(template);
      }
      return isStringType(checker, checker.getTypeAtLocation(toTs(parent)));
    };
    const acceptsAnything = (template: TSESTree.TemplateLiteral, expression: TSESTree.Expression): boolean => {
      if (template.parent.type !== AST_NODE_TYPES.TaggedTemplateExpression) {
        return true;
      }
      const value = toTs(expression);
      const contextual = ts.isExpression(value) ? checker.getContextualType(value) : undefined;
      return contextual === undefined || (contextual.getFlags() & UNCHECKED) !== 0;
    };
    const concatenation = (node: TSESTree.BinaryExpression | TSESTree.AssignmentExpression): void => {
      if (node.left.type === AST_NODE_TYPES.PrivateIdentifier || isConsoleArgument(node)) {
        return;
      }
      if (!isStringType(checker, checker.getTypeAtLocation(toTs(node)))) {
        return;
      }
      if (node.type === AST_NODE_TYPES.BinaryExpression) {
        check(node.left);
      }
      check(node.right);
    };
    return {
      TemplateLiteral(node) {
        if (!producesText(node)) {
          return;
        }
        for (const expression of node.expressions) {
          if (acceptsAnything(node, expression)) {
            check(expression);
          }
        }
      },
      BinaryExpression(node) {
        if (node.operator === "+") {
          concatenation(node);
        }
      },
      AssignmentExpression(node) {
        if (node.operator === "+=") {
          concatenation(node);
        }
      },
    };
  },
};
