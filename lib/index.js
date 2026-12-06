// difflab — a from-scratch diff engine (Myers' O(ND) algorithm). Zero dependencies.
export { diffSequences, editDistance, lcs } from "./myers.js";
export { diffLines, diffWords, diffChars, stat, splitLines, splitWords, splitChars } from "./diff.js";
export { formatUnified, applyUnified } from "./unified.js";
