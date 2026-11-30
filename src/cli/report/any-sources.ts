import { resolve } from "node:path";
import ts from "typescript";
import type { Finding } from "./collect.ts";

const UNSAFE_ANY = "TR301";
const VALUE = ts.SymbolFlags.Variable | ts.SymbolFlags.Property | ts.SymbolFlags.Alias | ts.SymbolFlags.Function;

function anyValueDeclaration(checker: ts.TypeChecker, source: ts.SourceFile, start: number, end: number): string | undefined {
  let found: string | undefined;
  const visit = (node: ts.Node): void => {
    if (found !== undefined || node.end <= start || node.getStart(source) >= end) {
      return;
    }
    if (ts.isIdentifier(node) && (checker.getTypeAtLocation(node).getFlags() & ts.TypeFlags.Any) !== 0) {
      const symbol = checker.getSymbolAtLocation(node);
      const declaration = symbol !== undefined && (symbol.getFlags() & VALUE) !== 0 ? symbol.getDeclarations()?.[0] : undefined;
      if (declaration !== undefined) {
        found = `${declaration.getSourceFile().fileName}:${String(declaration.getStart())}`;
        return;
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

function coveringAccess(source: ts.SourceFile, start: number, end: number): ts.Node {
  let node: ts.Node = source;
  for (let depth = 0; depth < 1000; depth++) {
    const child = node.getChildren(source).find((candidate) => candidate.getStart(source) <= start && candidate.end >= end);
    if (child === undefined) {
      break;
    }
    node = child;
  }
  while (
    (ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) ||
    (ts.isElementAccessExpression(node.parent) && node.parent.argumentExpression === node)
  ) {
    node = node.parent;
  }
  return node;
}

function sourceKey(finding: Finding, cwd: string, programs: ReadonlyMap<string, ts.Program>): string | undefined {
  const program = programs.get(finding.file);
  const source = program?.getSourceFile(resolve(cwd, finding.file));
  if (program === undefined || source === undefined || finding.endLine === undefined || finding.endColumn === undefined) {
    return undefined;
  }
  const start = source.getPositionOfLineAndCharacter(finding.line - 1, finding.column - 1);
  const end = source.getPositionOfLineAndCharacter(finding.endLine - 1, finding.endColumn - 1);
  const node = coveringAccess(source, start, end);
  const declaration = anyValueDeclaration(program.getTypeChecker(), source, node.getStart(source), node.end);
  return declaration === undefined ? undefined : `${finding.file}\u0000${declaration}`;
}

function byPosition(a: Finding, b: Finding): number {
  return [a.file.localeCompare(b.file), a.line - b.line, a.column - b.column].find((difference) => difference !== 0) ?? 0;
}

export function onePerAnySource(findings: readonly Finding[], cwd: string, programs: ReadonlyMap<string, ts.Program>): Finding[] {
  const first = new Map<string, Finding>();
  const uses = new Map<string, number>();
  const dropped = new Set<Finding>();
  for (const finding of findings.filter((f) => f.code === UNSAFE_ANY).sort(byPosition)) {
    const key = sourceKey(finding, cwd, programs);
    if (key === undefined) {
      continue;
    }
    uses.set(key, (uses.get(key) ?? 0) + 1);
    if (first.has(key)) {
      dropped.add(finding);
    } else {
      first.set(key, finding);
    }
  }
  const counted = new Map([...first].map(([key, finding]) => [finding, uses.get(key) ?? 1]));
  return findings
    .filter((finding) => !dropped.has(finding))
    .map((finding) => {
      const count = counted.get(finding) ?? 1;
      return count > 1
        ? { ...finding, message: `${finding.message} This \`any\` value has ${String(count)} unsafe uses in this file; fix it where it comes from.` }
        : finding;
    });
}
