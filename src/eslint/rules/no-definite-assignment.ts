import { AST_NODE_TYPES, type TSESTree } from "@typescript-eslint/types";
import type { TSESLint } from "@typescript-eslint/utils";
import ts from "typescript";
import { docsUrl } from "../../gaps.ts";
import { isFromExternalLibrary, typedContext, type TypedContext } from "./slots.ts";

type MessageId = "definite";

function decoratorName(decorator: TSESTree.Decorator): TSESTree.Node {
  const expression = decorator.expression;
  return expression.type === AST_NODE_TYPES.CallExpression ? expression.callee : expression;
}

function isPackageDecorator(typed: TypedContext, decorator: TSESTree.Decorator): boolean {
  const { checker, program, toTs } = typed;
  const symbol = checker.getSymbolAtLocation(toTs(decoratorName(decorator)));
  if (symbol === undefined) {
    return false;
  }
  const target = (symbol.getFlags() & ts.SymbolFlags.Alias) !== 0 ? checker.getAliasedSymbol(symbol) : symbol;
  const declarations = target.getDeclarations() ?? [];
  return declarations.length > 0 && declarations.every((declaration) => isFromExternalLibrary(program, declaration));
}

export const noDefiniteAssignment: TSESLint.RuleModule<MessageId> = {
  meta: {
    type: "problem",
    docs: { description: "Disallow definite assignment assertions (`field!: T`)", url: docsUrl("TR205") },
    messages: {
      definite:
        "[TR205] `!` claims this is assigned before it is read, and nothing checks the claim. Initialize it, or type it as `T | undefined` and check it.",
    },
    schema: [],
    defaultOptions: [],
  },
  create(context) {
    const typed = typedContext(context);
    return {
      "PropertyDefinition[definite=true], VariableDeclarator[definite=true]"(node: TSESTree.PropertyDefinition | TSESTree.VariableDeclarator) {
        if (
          node.type === AST_NODE_TYPES.PropertyDefinition &&
          typed !== undefined &&
          node.decorators.some((decorator) => isPackageDecorator(typed, decorator))
        ) {
          return;
        }
        context.report({ node, messageId: "definite" });
      },
    };
  },
};
