import { AST_NODE_TYPES, type TSESTree } from "@typescript-eslint/types";
import type { TSESLint } from "@typescript-eslint/utils";
import ts from "typescript";
import { docsUrl } from "../../gaps.ts";
import { typedContext } from "./slots.ts";

type MessageId = "extra";

function isReference(node: TSESTree.Node): boolean {
  return node.type === AST_NODE_TYPES.Identifier || (node.type === AST_NODE_TYPES.MemberExpression && !node.computed);
}

function isRest(parameter: ts.Symbol): boolean {
  return (parameter.getDeclarations() ?? []).some((declaration) => ts.isParameter(declaration) && declaration.dotDotDotToken !== undefined);
}

function isOptional(parameter: ts.Symbol): boolean {
  return (parameter.getDeclarations() ?? []).some(
    (declaration) => ts.isParameter(declaration) && (declaration.questionToken !== undefined || declaration.initializer !== undefined),
  );
}

function suppliedCount(signature: ts.Signature): number | undefined {
  const parameters = signature.getParameters();
  if (parameters.some((parameter) => isRest(parameter) || isOptional(parameter))) {
    return undefined;
  }
  return parameters.length;
}

function isStandardLibraryCall(checker: ts.TypeChecker, program: ts.Program, call: ts.Node): boolean {
  if (!ts.isCallExpression(call) && !ts.isNewExpression(call)) {
    return false;
  }
  const declaration = checker.getResolvedSignature(call)?.getDeclaration();
  return declaration !== undefined && program.isSourceFileDefaultLibrary(declaration.getSourceFile());
}

export const noCallbackReferenceExtraArguments: TSESLint.RuleModule<MessageId> = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow passing a function by reference to a standard library method that fills its optional parameters with extra arguments",
      url: docsUrl("TR701"),
    },
    messages: {
      extra:
        "[TR701] `{{name}}` is called with {{count}} arguments here, so its optional parameter `{{parameter}}` receives argument {{position}} of the callback. Wrap it: `(value) => {{name}}(value)`.",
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
        if (!isStandardLibraryCall(checker, program, toTs(node))) {
          return;
        }
        for (const argument of node.arguments) {
          if (!isReference(argument)) {
            continue;
          }
          const tsArgument = toTs(argument);
          const signatures = checker.getTypeAtLocation(tsArgument).getCallSignatures();
          const contextual = ts.isExpression(tsArgument) ? checker.getContextualType(tsArgument) : undefined;
          const contextualSignatures = contextual?.getNonNullableType().getCallSignatures() ?? [];
          const [signature] = signatures;
          const [expected] = contextualSignatures;
          if (signatures.length !== 1 || contextualSignatures.length !== 1 || signature === undefined || expected === undefined) {
            continue;
          }
          const count = suppliedCount(expected);
          if (count === undefined) {
            continue;
          }
          const parameters = signature.getParameters();
          const firstOptional = parameters.findIndex((parameter) => isOptional(parameter) || isRest(parameter));
          const required = firstOptional === -1 ? parameters.length : firstOptional;
          const index = parameters.findIndex((parameter, position) => position >= Math.max(1, required) && position < count && isOptional(parameter));
          const parameter = parameters[index];
          if (parameter !== undefined) {
            context.report({
              node: argument,
              messageId: "extra",
              data: {
                name: context.sourceCode.getText(argument),
                count: String(count),
                parameter: parameter.getName(),
                position: String(index + 1),
              },
            });
          }
        }
      },
    };
  },
};
