import { test } from "node:test";
import assert from "node:assert/strict";
import {
  diffSequences, editDistance, lcs,
  diffLines, diffWords, diffChars, stat,
  formatUnified, applyUnified,
} from "../lib/index.js";

// Rebuild `b` from the edit script: equal+insert ops, in order, must equal `b`;
// equal+delete ops must equal `a`.
function reconstruct(a, b) {
  const ops = diffSequences(a, b);
  const fromScript = ops.filter((o) => o.type !== "delete").map((o) => o.value);
  const backToA = ops.filter((o) => o.type !== "insert").map((o) => o.value);
  return { fromScript, backToA };
}

test("classic Myers example ABCABBA -> CBABAC", () => {
  const a = [..."ABCABBA"], b = [..."CBABAC"];
  // Myers' paper gives a shortest edit distance of 5 for this pair.
  assert.equal(editDistance(a, b), 5);
  const { fromScript, backToA } = reconstruct(a, b);
  assert.equal(fromScript.join(""), "CBABAC");
  assert.equal(backToA.join(""), "ABCABBA");
});

test("edit distance is symmetric in magnitude and minimal", () => {
  assert.equal(editDistance([..."kitten"], [..."sitting"]), 5); // 3 subst = 3 del + 3 ins... = 5 in indel model
  assert.equal(editDistance([1, 2, 3], [1, 2, 3]), 0);
  assert.equal(editDistance([], [1, 2, 3]), 3);
  assert.equal(editDistance([1, 2, 3], []), 3);
});

test("LCS is correct", () => {
  // ABCBDAB / BDCAB has several length-4 LCSs (BCAB, BDAB, …); any valid one is fine.
  const sub = lcs([..."ABCBDAB"], [..."BDCAB"]).join("");
  assert.equal(sub.length, 4);
  assert.ok(isSubsequence(sub, "ABCBDAB") && isSubsequence(sub, "BDCAB"), `${sub} must be common`);
  assert.deepEqual(lcs([..."ABC"], [..."DEF"]), []);
});

test("reconstruction holds for many random pairs", () => {
  const rand = mulberry32(1234);
  const sym = () => "abcde"[Math.floor(rand() * 5)];
  for (let t = 0; t < 200; t++) {
    const a = Array.from({ length: Math.floor(rand() * 12) }, sym);
    const b = Array.from({ length: Math.floor(rand() * 12) }, sym);
    const { fromScript, backToA } = reconstruct(a, b);
    assert.equal(fromScript.join(""), b.join(""), `fromScript for ${a}|${b}`);
    assert.equal(backToA.join(""), a.join(""), `backToA for ${a}|${b}`);
    // The edit distance must be minimal: equals it the DP Levenshtein-indel distance.
    assert.equal(editDistance(a, b), indelDistance(a, b));
  }
});

test("identical inputs produce only equal ops and empty unified diff", () => {
  const ops = diffSequences([..."same"], [..."same"]);
  assert.ok(ops.every((o) => o.type === "equal"));
  assert.equal(formatUnified("same\ntext\n", "same\ntext\n"), "");
});

test("diffLines coalesces runs", () => {
  const runs = diffLines("a\nb\nc\n", "a\nx\nc\n");
  // a (equal), b->x (delete+insert), c and trailing "" (equal)
  const types = runs.map((r) => r.type);
  assert.ok(types.includes("delete") && types.includes("insert"));
  // Applying the delete/insert yields the b text.
  const rebuilt = runs.filter((r) => r.type !== "delete").map((r) => r.value).join("\n");
  assert.equal(rebuilt, "a\nx\nc\n");
});

test("diffWords and diffChars", () => {
  const w = diffWords("the quick brown fox", "the slow brown fox");
  assert.equal(w.filter((r) => r.type === "delete").map((r) => r.value).join(""), "quick");
  assert.equal(w.filter((r) => r.type === "insert").map((r) => r.value).join(""), "slow");
  const c = diffChars("abc", "aXbc");
  assert.equal(c.find((r) => r.type === "insert").value, "X");
});

test("stat counts line insertions and deletions", () => {
  assert.deepEqual(stat("a\nb\nc\n", "a\nc\n"), { insertions: 0, deletions: 1 });
  assert.deepEqual(stat("a\nc\n", "a\nb\nc\n"), { insertions: 1, deletions: 0 });
});

test("unified diff format matches a known expected output", () => {
  const a = "line1\nline2\nline3\nline4\nline5\n";
  const b = "line1\nline2\nCHANGED\nline4\nline5\n";
  const diff = formatUnified(a, b, { aName: "a.txt", bName: "b.txt", context: 1 });
  assert.equal(diff,
    "--- a.txt\n" +
    "+++ b.txt\n" +
    "@@ -2,3 +2,3 @@\n" +
    " line2\n" +
    "-line3\n" +
    "+CHANGED\n" +
    " line4\n");
});

test("unified round-trip: applyUnified(formatUnified(a,b), a) === b", () => {
  const cases = [
    ["one\ntwo\nthree\n", "one\n2\nthree\n"],
    ["a\nb\nc\nd\ne\nf\n", "a\nc\nd\nX\ne\nf\nG\n"],
    ["", "new\ncontent\n"],
    ["remove\nall\n", ""],
    ["keep\nsame\n", "keep\nsame\n"],
  ];
  for (const [a, b] of cases) {
    const patch = formatUnified(a, b);
    assert.equal(applyUnified(a, patch), b, `round-trip for ${JSON.stringify(a)} -> ${JSON.stringify(b)}`);
  }
});

test("applyUnified rejects a patch whose context does not match", () => {
  const patch = formatUnified("a\nb\nc\n", "a\nB\nc\n");
  assert.throws(() => applyUnified("x\ny\nz\n", patch));
});

// --- helpers (reference implementations used only to check correctness) ---

// Levenshtein distance restricted to insertions and deletions (no substitution),
// which is exactly the cost Myers minimises.
function indelDistance(a, b) {
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 0; i <= n; i++) dp[i][0] = i;
  for (let j = 0; j <= m; j++) dp[0][j] = j;
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j], dp[i][j - 1]);
  return dp[n][m];
}

function isSubsequence(sub, full) {
  let i = 0;
  for (const ch of full) if (i < sub.length && sub[i] === ch) i++;
  return i === sub.length;
}

function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s |= 0; s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
