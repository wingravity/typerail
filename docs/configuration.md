# Configuration

`typerail check` compiles the project with a set of compiler flags and runs a set of ESLint rules, both owned by typerail. Each flag and rule maps to a gap code. The [gap catalog](gaps/README.md) explains every code. The same flags and rules are available as a tsconfig and an ESLint preset for [editor integration](#editor-integration).

## Compiler flags

`typerail check` adds these flags to the project's own compiler options for its analysis. The project's `module`, `target`, `paths`, `lib` and `types` are kept. A flag the project turns off is still on for typerail.

typerail reports only the compiler errors that its flags add to the project's own configuration. It compiles the project once more with the project's own options to tell them apart, and only when a flag is off in the project. Each added error carries the code of the flag that causes it. Errors that the project's own tsconfig reports are left to `tsc`, except errors in tsconfig files, which are reported as [TR001](gaps/TR001.md). When there are such errors, `typerail check` prints a warning with their number, so a project that does not run `tsc` in CI still learns about them. In the text output, a flag with more than five errors is shown as one entry with the count and up to 20 locations. Each added error has the priority of the flag's gap, so errors from `exactOptionalPropertyTypes` are P3. Errors from `noUncheckedIndexedAccess` are left out where the element is known to exist: the first element of `split` with a non-empty string separator, and `items[i]` in a `for (let i = 0; i < items.length; i++)` loop whose body does not change `i` or the length of `items`.

| Flag | Code |
|---|---|
| `strict` | [TR601](gaps/TR601.md) |
| `noUncheckedIndexedAccess` | [TR602](gaps/TR602.md) |
| `exactOptionalPropertyTypes` | [TR603](gaps/TR603.md) |
| `useUnknownInCatchVariables` | [TR604](gaps/TR604.md) |
| `noFallthroughCasesInSwitch` | [TR605](gaps/TR605.md) |
| `noUncheckedSideEffectImports` | [TR606](gaps/TR606.md) |
| `forceConsistentCasingInFileNames` | [TR607](gaps/TR607.md) |

## ESLint rules

| Rule | Code |
|---|---|
| `typerail/no-mutable-array-widening` | [TR101](gaps/TR101.md) |
| `typerail/no-mutable-property-widening` | [TR102](gaps/TR102.md) |
| `typerail/no-method-bivariance` | [TR103](gaps/TR103.md) |
| `typerail/no-tuple-mutation` | [TR104](gaps/TR104.md) |
| `@typescript-eslint/no-unsafe-type-assertion` | [TR201](gaps/TR201.md) |
| `@typescript-eslint/no-explicit-any` | [TR202](gaps/TR202.md) |
| `@typescript-eslint/ban-ts-comment` | [TR203](gaps/TR203.md) |
| `@typescript-eslint/no-non-null-assertion` | [TR204](gaps/TR204.md) |
| `typerail/no-definite-assignment` | [TR205](gaps/TR205.md) |
| `typerail/no-type-predicate` | [TR206](gaps/TR206.md) |
| `typerail/no-overload-signature` | [TR207](gaps/TR207.md) |
| `typerail/no-return-type-argument` | [TR208](gaps/TR208.md) |
| `@typescript-eslint/no-unsafe-assignment`, `no-unsafe-member-access`, `no-unsafe-call`, `no-unsafe-argument`, `no-unsafe-return` | [TR301](gaps/TR301.md) |
| `@typescript-eslint/no-unsafe-class-instance-assignment` (typescript-eslint 8.73 and later) | [TR302](gaps/TR302.md) |
| `@typescript-eslint/no-unsafe-enum-assignment` (typescript-eslint 8.71 and later) | [TR303](gaps/TR303.md) |
| `@typescript-eslint/no-misused-spread`, `typerail/no-structured-clone-instance` | [TR304](gaps/TR304.md) |
| `@typescript-eslint/no-array-delete` | [TR305](gaps/TR305.md) |
| `@typescript-eslint/no-unsafe-declaration-merging` | [TR306](gaps/TR306.md) |
| `typerail/no-typed-rejection-reason` | [TR312](gaps/TR312.md) |
| `@typescript-eslint/unbound-method` | [TR403](gaps/TR403.md) |
| `@typescript-eslint/switch-exhaustiveness-check` | [TR404](gaps/TR404.md) |
| `@typescript-eslint/no-floating-promises` | [TR501](gaps/TR501.md) |
| `@typescript-eslint/no-misused-promises`, except in JSX attributes | [TR502](gaps/TR502.md) |
| `typerail/no-callback-reference-extra-arguments` | [TR701](gaps/TR701.md) |
| `@typescript-eslint/require-array-sort-compare`, except on string arrays | [TR801](gaps/TR801.md) |
| `@typescript-eslint/no-base-to-string` | [TR802](gaps/TR802.md) |
| `typerail/no-undefined-json-stringify` | [TR803](gaps/TR803.md) |
| `typerail/no-sparse-array` | [TR804](gaps/TR804.md) |
| `typerail/no-nullish-to-string`, except in `console` calls | [TR807](gaps/TR807.md) |

The two rules marked with a typescript-eslint version are enabled only when the installed version has them.

`typerail check` runs its own ESLint instance. The project's ESLint configuration and `// eslint-disable` comments do not affect it.

## Tests

Test files are files named `*.test.ts`, `*.test.tsx`, `*.spec.ts` or `*.spec.tsx`, and all files in a `__tests__`, `test` or `tests` folder. `typerail check` and `typerail report` match these patterns relative to the project folder; in the preset, the `tests` option replaces them. In test files, these rules are off, because mocks and fixtures often need them: type assertions, non-null assertions, definite assignment assertions, type predicates, return-only type arguments and the `no-unsafe-*` rules. The variance rules and the promise rules stay on: an assertion that is not awaited passes silently.

## Editor integration

`typerail check` is the source of truth and needs no setup. To see the same findings in the editor, add the tsconfig and the ESLint preset to the project. The project then needs `eslint` and `typescript-eslint` as dev dependencies, and the VS Code ESLint extension.

```jsonc
// tsconfig.json
{
  "extends": ["<your framework or base config>", "@wingravity/typerail/tsconfig.json"],
  "compilerOptions": { /* module, target, jsx... as before */ }
}
```

```js
// eslint.config.js
import typerail from "@wingravity/typerail/eslint";

export default [
  // ...your existing configuration
  ...typerail({ tsconfigRootDir: import.meta.dirname }),
];
```

With the preset, `// eslint-disable` comments for typerail's rules have no effect and are reported as [TR002](gaps/TR002.md).

### Preset options

```js
typerail({
  tsconfigRootDir: import.meta.dirname,
  tests: ["**/*.test.ts", "**/*.test.tsx", "**/*.spec.ts", "**/*.spec.tsx", "**/__tests__/**", "**/test/**", "**/tests/**"],
  files: ["**/*.ts", "**/*.tsx", "**/*.mts", "**/*.cts"],
  allowInlineDisable: false,
});
```

| Option | Purpose |
|---|---|
| `tsconfigRootDir` | the directory of the tsconfig used for type information |
| `project` | a tsconfig path to use instead of finding the nearest one |
| `tests` | test files, where the rules listed under Tests are off |
| `files` | files the rules apply to |
| `allowInlineDisable` | `true` makes `// eslint-disable` comments work again |
