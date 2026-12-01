import ts from "typescript";
import { gapForFlag } from "../../gaps.ts";

const MAJOR = Number(ts.versionMajorMinor.split(".")[0]);

const DEFAULTS: Readonly<Record<string, boolean>> = {
  strict: MAJOR >= 6,
  noUncheckedSideEffectImports: MAJOR >= 6,
  forceConsistentCasingInFileNames: true,
};

const FOLLOWS_STRICT = new Set(["useUnknownInCatchVariables"]);

function effective(options: ts.CompilerOptions, name: string): unknown {
  const value = options[name];
  if (value !== undefined) {
    return value;
  }
  if (FOLLOWS_STRICT.has(name)) {
    return effective(options, "strict");
  }
  return DEFAULTS[name] ?? false;
}

export function changedFlags(project: ts.CompilerOptions, flags: ts.CompilerOptions): string[] {
  return Object.keys(flags).filter((name) => effective(project, name) !== flags[name]);
}

export function diagnosticKey(diagnostic: ts.Diagnostic): string {
  return `${diagnostic.file?.fileName ?? ""}:${String(diagnostic.start ?? -1)}:${String(diagnostic.code)}`;
}

function keys(diagnostics: readonly ts.Diagnostic[]): Set<string> {
  return new Set(diagnostics.map(diagnosticKey));
}

const UNKNOWN_VALUE = 18046;

export type Check = (overrides: ts.CompilerOptions) => readonly ts.Diagnostic[];

export interface FlagDiagnostics {
  readonly gaps: ReadonlySet<string>;
  readonly codes: ReadonlyMap<string, string>;
}

interface Isolated {
  readonly withoutIndexAccess: ReadonlySet<string> | undefined;
  readonly withoutExactOptional: ReadonlySet<string> | undefined;
}

function attribute(added: readonly ts.Diagnostic[], gaps: ReadonlySet<string>, isolated: Isolated): Map<string, string> {
  const { withoutIndexAccess, withoutExactOptional } = isolated;
  const [only] = gaps;
  if (gaps.size === 1 && only !== undefined) {
    return new Map(added.map((diagnostic) => [diagnosticKey(diagnostic), only]));
  }
  const strict = gaps.has("TR601");
  const indexAccess = gaps.has("TR602");
  const codes = new Map<string, string>();
  for (const diagnostic of added) {
    const key = diagnosticKey(diagnostic);
    const fromIndexAccess = withoutIndexAccess === undefined ? indexAccess && !strict : !withoutIndexAccess.has(key);
    if (withoutExactOptional !== undefined && !withoutExactOptional.has(key)) {
      codes.set(key, "TR603");
    } else if (diagnostic.code === UNKNOWN_VALUE && gaps.has("TR604")) {
      codes.set(key, "TR604");
    } else if (fromIndexAccess) {
      codes.set(key, "TR602");
    } else if (strict) {
      codes.set(key, "TR601");
    } else if (gaps.has("TR604")) {
      codes.set(key, "TR604");
    } else if (only !== undefined) {
      codes.set(key, only);
    }
  }
  return codes;
}

export function flagDiagnostics(
  diagnostics: readonly ts.Diagnostic[],
  project: ts.CompilerOptions,
  flags: ts.CompilerOptions,
  check: Check,
): FlagDiagnostics {
  const gaps = new Set(changedFlags(project, flags).flatMap((name) => gapForFlag(name)?.code ?? []));
  const withFile = diagnostics.filter((diagnostic) => diagnostic.file !== undefined);
  if (gaps.size === 0 || withFile.length === 0) {
    return { gaps, codes: new Map() };
  }
  const own = keys(check({}));
  const added = withFile.filter((diagnostic) => !own.has(diagnosticKey(diagnostic)));
  if (added.length === 0) {
    return { gaps, codes: new Map() };
  }
  const withoutIndexAccess =
    gaps.has("TR601") && gaps.has("TR602")
      ? keys(check({ ...flags, noUncheckedIndexedAccess: effective(project, "noUncheckedIndexedAccess") === true }))
      : undefined;
  const withoutExactOptional =
    gaps.has("TR603") && gaps.size > 1
      ? keys(check({ ...flags, exactOptionalPropertyTypes: effective(project, "exactOptionalPropertyTypes") === true }))
      : undefined;
  return { gaps, codes: attribute(added, gaps, { withoutIndexAccess, withoutExactOptional }) };
}
