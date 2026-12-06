// Unified diff format (the `diff -u` / `git diff` text) and its inverse.
// Built on the line diff so the output is a faithful, patch-style record.

import { diffSequences } from "./myers.js";
import { splitLines } from "./diff.js";

// Produce a unified diff string from `aText` to `bText`.
// options: { context = 3, aName = "a", bName = "b" }
export function formatUnified(aText, bText, options = {}) {
  const context = options.context ?? 3;
  const aName = options.aName ?? "a";
  const bName = options.bName ?? "b";
  const a = splitLines(aText), b = splitLines(bText);
  const ops = diffSequences(a, b);

  // Flatten ops into line records with 1-based source line numbers.
  const lines = [];
  let ai = 0, bi = 0;
  for (const op of ops) {
    if (op.type === "equal") lines.push({ type: " ", text: op.value, a: ++ai, b: ++bi });
    else if (op.type === "delete") lines.push({ type: "-", text: op.value, a: ++ai, b: bi });
    else lines.push({ type: "+", text: op.value, a: ai, b: ++bi });
  }

  const changedIdx = lines.map((l, i) => (l.type === " " ? -1 : i)).filter((i) => i >= 0);
  if (changedIdx.length === 0) return ""; // identical

  // Group changes whose gap of equal lines is <= 2*context into one hunk.
  const groups = [];
  let start = changedIdx[0], prev = changedIdx[0];
  for (let i = 1; i < changedIdx.length; i++) {
    if (changedIdx[i] - prev > context * 2) { groups.push([start, prev]); start = changedIdx[i]; }
    prev = changedIdx[i];
  }
  groups.push([start, prev]);

  const out = [`--- ${aName}`, `+++ ${bName}`];
  for (const [lo, hi] of groups) {
    const from = Math.max(0, lo - context);
    const to = Math.min(lines.length - 1, hi + context);
    const slice = lines.slice(from, to + 1);

    const aStart = slice.find((l) => l.type !== "+")?.a ?? (lines[from]?.a ?? 1);
    const bStart = slice.find((l) => l.type !== "-")?.b ?? (lines[from]?.b ?? 1);
    const aCount = slice.filter((l) => l.type !== "+").length;
    const bCount = slice.filter((l) => l.type !== "-").length;

    out.push(`@@ -${fmtRange(aStart, aCount)} +${fmtRange(bStart, bCount)} @@`);
    for (const l of slice) out.push(l.type + l.text);
  }
  return out.join("\n") + "\n";
}

function fmtRange(start, count) {
  if (count === 0) return `${start - 1},0`;
  if (count === 1) return `${start}`;
  return `${start},${count}`;
}

// Apply a unified diff to `aText`, returning the patched text. Throws if a hunk's
// context or removed lines do not match the source (so a bad patch fails loudly).
export function applyUnified(aText, patchText) {
  const src = splitLines(aText);
  const patch = splitLines(patchText);
  const out = [];
  let srcPos = 0; // 0-based index into src
  let i = 0;

  // Skip optional file headers.
  while (i < patch.length && (patch[i].startsWith("--- ") || patch[i].startsWith("+++ "))) i++;

  while (i < patch.length) {
    const header = patch[i];
    if (header === "") { i++; continue; }
    const m = header.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
    if (!m) throw new Error(`unexpected patch line: ${header}`);
    const aStart = Number(m[1]);
    const hunkStart = m[2] === "0" ? aStart : aStart - 1; // 0-based; count 0 → insertion point
    // Copy unchanged source up to the hunk.
    while (srcPos < hunkStart) out.push(src[srcPos++]);
    i++;
    while (i < patch.length && !patch[i].startsWith("@@")) {
      const line = patch[i];
      if (line === "") { i++; continue; } // the patch string's own trailing terminator / blank
      const tag = line[0];
      const text = line.slice(1);
      if (tag === " ") {
        if (src[srcPos] !== text) throw new Error(`context mismatch at source line ${srcPos + 1}`);
        out.push(src[srcPos++]);
      } else if (tag === "-") {
        if (src[srcPos] !== text) throw new Error(`cannot delete line ${srcPos + 1}: it does not match`);
        srcPos++;
      } else if (tag === "+") {
        out.push(text);
      } else {
        throw new Error(`unexpected hunk line: ${line}`);
      }
      i++;
    }
  }
  // Copy any remaining source.
  while (srcPos < src.length) out.push(src[srcPos++]);
  return out.join("\n");
}
