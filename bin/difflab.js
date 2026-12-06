#!/usr/bin/env node
// difflab CLI — a diff tool built on the from-scratch Myers engine.
import { readFileSync } from "node:fs";
import { formatUnified, diffWords, diffChars, stat, editDistance, splitLines } from "../lib/index.js";

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const positional = args.filter((a) => !a.startsWith("--"));
const ctxArg = args.find((a) => a.startsWith("--context="));
const context = ctxArg ? Number(ctxArg.split("=")[1]) : 3;
const color = process.stdout.isTTY && !flags.has("--no-color");

function die(msg) { console.error(`difflab: ${msg}`); process.exit(2); }
const C = { red: (s) => color ? `\x1b[31m${s}\x1b[0m` : s, green: (s) => color ? `\x1b[32m${s}\x1b[0m` : s, dim: (s) => color ? `\x1b[2m${s}\x1b[0m` : s };

if (!positional.length || flags.has("--help") || flags.has("-h") || positional[0] === "help") {
  console.log(`difflab — diff two files with the Myers algorithm

Usage:
  difflab <old> <new>            unified diff (default)
  difflab --stat <old> <new>     summary: N insertions, M deletions
  difflab --words <old> <new>    inline word-level diff
  difflab --chars <old> <new>    inline character-level diff
  difflab --json <old> <new>     machine-readable line ops
  options: --context=N (default 3), --no-color`);
  process.exit(positional.length ? 0 : 1);
}

if (positional.length < 2) die("need two files to compare");
let a, b;
try { a = readFileSync(positional[0], "utf8"); b = readFileSync(positional[1], "utf8"); }
catch (e) { die(e.message); }

if (flags.has("--stat")) {
  const { insertions, deletions } = stat(a, b);
  console.log(`${C.green(`+${insertions}`)} ${C.red(`-${deletions}`)}  (edit distance ${editDistance(splitLines(a), splitLines(b))})`);
} else if (flags.has("--words") || flags.has("--chars")) {
  const runs = flags.has("--words") ? diffWords(a, b) : diffChars(a, b);
  let out = "";
  for (const r of runs) {
    if (r.type === "equal") out += r.value;
    else if (r.type === "insert") out += C.green(`{+${r.value}+}`);
    else out += C.red(`[-${r.value}-]`);
  }
  process.stdout.write(out.endsWith("\n") ? out : out + "\n");
} else if (flags.has("--json")) {
  const { diffLines } = await import("../lib/diff.js");
  console.log(JSON.stringify(diffLines(a, b), null, 2));
} else {
  const diff = formatUnified(a, b, { aName: positional[0], bName: positional[1], context });
  if (diff === "") { console.log(C.dim("files are identical")); process.exit(0); }
  for (const line of diff.replace(/\n$/, "").split("\n")) {
    if (line.startsWith("+")) console.log(C.green(line));
    else if (line.startsWith("-")) console.log(C.red(line));
    else if (line.startsWith("@@")) console.log(C.dim(line));
    else console.log(line);
  }
  process.exit(1); // like diff(1): exit 1 when files differ
}
