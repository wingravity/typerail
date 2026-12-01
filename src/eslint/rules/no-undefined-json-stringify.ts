import { AST_NODE_TYPES, type TSESTree } from "@typescript-eslint/types";
import type { TSESLint } from "@typescript-eslint/utils";
import ts from "typescript";
import { docsUrl } from "../../gaps.ts";
import { isFromDefaultLibrary, typedContext } from "./slots.ts";

type MessageId = "undefined";

const SKIPPED = ts.TypeFlags.Undefined | ts.TypeFlags.Void | ts.TypeFlags.ESSymbolLike;

function isStringify(callee: TSESTree.Expression): boolean {
  return (
    callee.type === AST_NODE_TYPES.MemberExpression &&
    !callee.computed &&
    callee.object.type === AST_NODE_TYPES.Identifier &&
    callee.object.name === "JSON" &&
    callee.property.type === AST_NODE_TYPES.Identifier &&
    callee.property.name === "stringify"
  );
}

function usedAsString(checker: ts.TypeChecker, call: ts.Node): boolean {
  const parent = call.parent;
  if ((ts.isPropertyAccessExpression(parent) || ts.isElementAccessExpression(parent)) && parent.expression === call && parent.questionDotToken === undefined) {
    return true;
  }
  if (!ts.isExpression(call) || ts.isTemplateSpan(parent) || ts.isJsxExpression(parent)) {
    return false;
  }
  const contextual = checker.getContextualType(call);
  return contextual !== undefined && (contextual.getFlags() & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) === 0 && !checker.isTypeAssignableTo(checker.getUndefinedType(), contextual);
}

function skippedPart(checker: ts.TypeChecker, type: ts.Type): ts.Type | undefined {
  const parts = type.isUnion() ? type.types : [type];
  return parts.find((part) => (part.getFlags() & SKIPPED) !== 0 || checker.getSignaturesOfType(part, ts.SignatureKind.Call).length > 0);
}

export const noUndefinedJsonStringify: TSESLint.RuleModule<MessageId> = {
  meta: {
    type: "problem",
    docs: { description: "Disallow using the result of JSON.stringify as a string when it can be undefined", url: docsUrl("TR803") },
    messages: {
      undefined:
        "[TR803] This value can be {{part}}, and JSON.stringify then returns undefined although its return type is string, so the result is used as a string where it can be undefined. Handle that case before the call.",
    },
    schema: [],
    defaultOptions: [],
  },
  create(context) {
    const typed = typedContext(context);
    if (typed === undefined) {
      return {};
    }
    const { checker, program, toTs } = typed;
    return {
      CallExpression(node) {
        const argument = node.arguments[0];
        if (!isStringify(node.callee) || argument === undefined || argument.type === AST_NODE_TYPES.SpreadElement) {
          return;
        }
        const callee = toTs(node.callee);
        if (!ts.isPropertyAccessExpression(callee) || !isFromDefaultLibrary(program, checker.getSymbolAtLocation(callee.expression))) {
          return;
        }
        const part = skippedPart(checker, checker.getTypeAtLocation(toTs(argument)));
        if (part !== undefined && usedAsString(checker, toTs(node))) {
          context.report({ node: argument, messageId: "undefined", data: { part: checker.typeToString(part) } });
        }
      },
    };
  },
};
