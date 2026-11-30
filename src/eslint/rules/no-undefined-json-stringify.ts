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

function skippedPart(checker: ts.TypeChecker, type: ts.Type): ts.Type | undefined {
  const parts = type.isUnion() ? type.types : [type];
  return parts.find((part) => (part.getFlags() & SKIPPED) !== 0 || checker.getSignaturesOfType(part, ts.SignatureKind.Call).length > 0);
}

export const noUndefinedJsonStringify: TSESLint.RuleModule<MessageId> = {
  meta: {
    type: "problem",
    docs: { description: "Disallow JSON.stringify on values for which it returns undefined", url: docsUrl("TR803") },
    messages: {
      undefined:
        "[TR803] This value can be {{part}}, and JSON.stringify returns undefined for it although its return type is string. Handle that case before the call.",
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
        if (part !== undefined) {
          context.report({ node: argument, messageId: "undefined", data: { part: checker.typeToString(part) } });
        }
      },
    };
  },
};
