import { AST_NODE_TYPES } from "@typescript-eslint/types";
import type { TSESLint } from "@typescript-eslint/utils";
import { docsUrl } from "../../gaps.ts";
import { typedContext } from "./slots.ts";

type MessageId = "initial";

const REDUCERS = new Set(["reduce", "reduceRight"]);

export const noReduceWithoutInitialValue: TSESLint.RuleModule<MessageId> = {
  meta: {
    type: "problem",
    docs: { description: "Disallow reduce without an initial value on arrays that can be empty", url: docsUrl("TR805") },
    messages: {
      initial:
        "[TR805] `{{method}}` without an initial value throws a TypeError when the array is empty, and this {{type}} can be empty. Pass an initial value as the second argument.",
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
        const callee = node.callee;
        if (
          node.arguments.length !== 1 ||
          callee.type !== AST_NODE_TYPES.MemberExpression ||
          callee.computed ||
          callee.property.type !== AST_NODE_TYPES.Identifier ||
          !REDUCERS.has(callee.property.name)
        ) {
          return;
        }
        const type = checker.getNonNullableType(checker.getTypeAtLocation(toTs(callee.object)));
        if (checker.isArrayType(type)) {
          context.report({ node, messageId: "initial", data: { method: callee.property.name, type: checker.typeToString(type) } });
        }
      },
    };
  },
};
