// Text diffing on top of the Myers core: by line, by word, or by character.
// Each returns an array of change "runs": { type: "equal"|"delete"|"insert", value }
// where value is the joined text of a maximal run of same-type operations.

import { diffSequences } from "./myers.js";

// Split text into lines, keeping track so we can rejoin faithfully. We split on "\n"
// and treat the text as a sequence of lines; a trailing newline yields a final "".
export function splitLines(text) {
  return text.split("\n");
}

// Tokenise into words and the whitespace between them, so a word diff reads naturally
// (runs of non-space and runs of space are separate tokens).
export function splitWords(text) {
  return text.match(/\s+|\S+/g) || [];
}

export function splitChars(text) {
  return Array.from(text); // code-point aware
}

// Coalesce consecutive same-type ops into runs and join their values with `join`.
function coalesce(ops, join) {
  const runs = [];
  for (const op of ops) {
    const last = runs[runs.length - 1];
    if (last && last.type === op.type) last.values.push(op.value);
    else runs.push({ type: op.type, values: [op.value] });
  }
  return runs.map((r) => ({ type: r.type, value: r.values.join(join) }));
}

export function diffLines(aText, bText) {
  return coalesce(diffSequences(splitLines(aText), splitLines(bText)), "\n");
}

export function diffWords(aText, bText) {
  return coalesce(diffSequences(splitWords(aText), splitWords(bText)), "");
}

export function diffChars(aText, bText) {
  return coalesce(diffSequences(splitChars(aText), splitChars(bText)), "");
}

// A compact summary: how many lines were added and removed.
export function stat(aText, bText) {
  const ops = diffSequences(splitLines(aText), splitLines(bText));
  let insertions = 0, deletions = 0;
  for (const op of ops) {
    if (op.type === "insert") insertions++;
    else if (op.type === "delete") deletions++;
  }
  return { insertions, deletions };
}
