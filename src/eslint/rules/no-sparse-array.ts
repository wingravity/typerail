import { AST_NODE_TYPES, type TSESTree } from "@typescript-eslint/types";
import type { TSESLint } from "@typescript-eslint/utils";
import ts from "typescript";
import { docsUrl } from "../../gaps.ts";
import { isFromDefaultLibrary, typedContext } from "./slots.ts";

type MessageId = "sparse";

const SKIPPING_METHODS = new Set(["map", "forEach", "filter", "flatMap", "some", "every", "find", "findIndex", "reduce", "reduceRight"]);

function iteratedImmediately(node: TSESTree.Node): boolean {
  const parent = node.parent;
  if (parent === undefined) {
    return false;
  }
  if (parent.type === AST_NODE_TYPES.SpreadElement || (parent.type === AST_NODE_TYPES.ForOfStatement && parent.right === node)) {
    return true;
  }
  return (
    parent.type === AST_NODE_TYPES.MemberExpression &&
    parent.object === node &&
    !parent.computed &&
    parent.property.type === AST_NODE_TYPES.Identifier &&
    SKIPPING_METHODS.has(parent.property.name) &&
    parent.parent.type === AST_NODE_TYPES.CallExpression
  );
}

export const noSparseArray: TSESLint.RuleModule<MessageId> = {
  meta: {
    type: "problem",
    docs: { description: "Disallow iterating a new array of empty slots that its type says hold elements", url: docsUrl("TR804") },
    messages: {
      sparse:
        "[TR804] `Array(length)` creates empty slots, so iterating it yields undefined or skips them, although its type says every element is a {{element}}. Use `Array.from({ length }, (_, index) => ...)` or call `.fill(...)` first.",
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
      "CallExpression, NewExpression"(node: TSESTree.CallExpression | TSESTree.NewExpression) {
        const [argument] = node.arguments;
        if (
          node.callee.type !== AST_NODE_TYPES.Identifier ||
          node.callee.name !== "Array" ||
          node.arguments.length !== 1 ||
          argument === undefined ||
          argument.type === AST_NODE_TYPES.SpreadElement ||
          !iteratedImmediately(node)
        ) {
          return;
        }
        if (!isFromDefaultLibrary(program, checker.getSymbolAtLocation(toTs(node.callee)))) {
          return;
        }
        if ((checker.getTypeAtLocation(toTs(argument)).getFlags() & ts.TypeFlags.NumberLike) === 0) {
          return;
        }
        const element = checker.getIndexTypeOfType(checker.getTypeAtLocation(toTs(node)), ts.IndexKind.Number);
        context.report({ node, messageId: "sparse", data: { element: element === undefined ? "value" : checker.typeToString(element) } });
      },
    };
  },
};
