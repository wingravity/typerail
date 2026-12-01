import type { CompatiblePlugin } from "typescript-eslint";
import { noCallbackReferenceExtraArguments } from "./rules/no-callback-reference-extra-arguments.ts";
import { noDefiniteAssignment } from "./rules/no-definite-assignment.ts";
import { noMethodBivariance } from "./rules/no-method-bivariance.ts";
import { noMutableArrayWidening } from "./rules/no-mutable-array-widening.ts";
import { noMutablePropertyWidening } from "./rules/no-mutable-property-widening.ts";
import { noNullishToString } from "./rules/no-nullish-to-string.ts";
import { noOverloadSignature } from "./rules/no-overload-signature.ts";
import { noReturnTypeArgument } from "./rules/no-return-type-argument.ts";
import { noSparseArray } from "./rules/no-sparse-array.ts";
import { noStructuredCloneInstance } from "./rules/no-structured-clone-instance.ts";
import { noTupleMutation } from "./rules/no-tuple-mutation.ts";
import { noTypePredicate } from "./rules/no-type-predicate.ts";
import { noTypedRejectionReason } from "./rules/no-typed-rejection-reason.ts";
import { noUndefinedJsonStringify } from "./rules/no-undefined-json-stringify.ts";

export const plugin = {
  meta: { name: "typerail" },
  rules: {
    "no-mutable-array-widening": noMutableArrayWidening,
    "no-mutable-property-widening": noMutablePropertyWidening,
    "no-method-bivariance": noMethodBivariance,
    "no-tuple-mutation": noTupleMutation,
    "no-definite-assignment": noDefiniteAssignment,
    "no-type-predicate": noTypePredicate,
    "no-overload-signature": noOverloadSignature,
    "no-return-type-argument": noReturnTypeArgument,
    "no-structured-clone-instance": noStructuredCloneInstance,
    "no-callback-reference-extra-arguments": noCallbackReferenceExtraArguments,
    "no-undefined-json-stringify": noUndefinedJsonStringify,
    "no-sparse-array": noSparseArray,
    "no-nullish-to-string": noNullishToString,
    "no-typed-rejection-reason": noTypedRejectionReason,
  },
};

export const compatiblePlugin: CompatiblePlugin = plugin;
