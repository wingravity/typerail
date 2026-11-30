import { AST_NODE_TYPES, type TSESTree } from "@typescript-eslint/types";
import type { TSESLint } from "@typescript-eslint/utils";
import ts from "typescript";
import { docsUrl } from "../../gaps.ts";
import { typedContext } from "./slots.ts";

type MessageId = "typed";

function rejectionCallback(node: TSESTree.CallExpression): TSESTree.Node | undefined {
  const callee = node.callee;
  if (callee.type !== AST_NODE_TYPES.MemberExpression || callee.computed || callee.property.type !== AST_NODE_TYPES.Identifier) {
    return undefined;
  }
  if (callee.property.name === "catch") {
    return node.arguments[0];
  }
  return callee.property.name === "then" ? node.arguments[1] : undefined;
}

export const noTypedRejectionReason: TSESLint.RuleModule<MessageId> = {
  meta: {
    type: "problem",
    docs: { description: "Disallow declaring a type other than unknown for a promise rejection reason", url: docsUrl("TR312") },
    messages: {
      typed: "[TR312] A promise can reject with any value, but this parameter claims it is {{type}}. Declare it as `unknown` and narrow it.",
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
    return {
      CallExpression(node) {
        const callback = rejectionCallback(node);
        if (callback?.type !== AST_NODE_TYPES.ArrowFunctionExpression && callback?.type !== AST_NODE_TYPES.FunctionExpression) {
          return;
        }
        const [parameter] = callback.params;
        const annotation = parameter?.type === AST_NODE_TYPES.Identifier ? parameter.typeAnnotation : undefined;
        if (parameter === undefined || annotation === undefined) {
          return;
        }
        const objectType = node.callee.type === AST_NODE_TYPES.MemberExpression ? checker.getTypeAtLocation(toTs(node.callee.object)) : undefined;
        if (objectType === undefined || checker.getPropertyOfType(checker.getNonNullableType(objectType), "then") === undefined) {
          return;
        }
        const type = checker.getTypeAtLocation(toTs(annotation.typeAnnotation));
        if ((type.getFlags() & (ts.TypeFlags.Unknown | ts.TypeFlags.Any)) === 0) {
          context.report({ node: annotation, messageId: "typed", data: { type: checker.typeToString(type) } });
        }
      },
    };
  },
};
