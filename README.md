<p align="center">
  <img src="social.png" alt="difflab — a diff engine from scratch (Myers' algorithm)" width="100%" />
</p>

<h1 align="center">difflab</h1>

<p align="center">
  <b>A diff engine built from scratch with Myers' O(ND) algorithm — zero dependencies.</b><br/>
  Line, word and character diffing, a shortest edit script, and <code>diff -u</code>-style output you can apply back.
</p>

<p align="center">
  <a href="https://velutinous.github.io/difflab/demo/"><b>▶ Live demo</b></a> &nbsp;·&nbsp; CLI &nbsp;·&nbsp; library &nbsp;·&nbsp; Node ≥ 20
</p>

---

Comparing two texts well is the same problem `git diff` solves: find the **fewest insertions and
deletions** that turn one into the other. difflab implements
[Myers' O(ND) difference algorithm](https://neil.fraser.name/writing/diff/myers.pdf) (1986) by
hand — it walks the edit graph, greedily following every diagonal of matching elements, and
backtracks to recover the shortest edit script. The same small library runs in the CLI and in the
browser demo.

## Live demo

**[velutinous.github.io/difflab/demo](https://velutinous.github.io/difflab/demo/)** — paste two
texts and watch the diff update live, at line, word or character level, with a running edit
distance. It runs entirely in your browser on [`lib/`](lib/) unchanged.

## Use it

```bash
npx difflab old.txt new.txt          # unified diff, like diff -u
npx difflab --stat old.txt new.txt   # +N insertions, −M deletions
npx difflab --words old.txt new.txt  # inline word-level diff
```

```
$ difflab a.txt b.txt
--- a.txt
+++ b.txt
@@ -1,6 +1,7 @@
 alpha
-beta
+BETA
 gamma
 delta
+zeta
 epsilon
```

## As a library

```js
import { diffLines, diffWords, editDistance, formatUnified, applyUnified } from "difflab";

diffLines("a\nb\nc\n", "a\nx\nc\n");
// [{type:"equal",value:"a"}, {type:"delete",value:"b"}, {type:"insert",value:"x"}, …]

editDistance([..."ABCABBA"], [..."CBABAC"]);   // 5  (the classic Myers example)

const patch = formatUnified(oldText, newText);  // a unified diff string
applyUnified(oldText, patch) === newText;        // true — the format round-trips
```

`diffSequences(a, b, eq)` works on **any** arrays with a custom equality function, not just text.
Everything in `lib/` is browser-safe (plain arrays and numbers, no Node built-ins), which is how
the demo runs the exact same code.

## How it works

| File | What it does |
|------|--------------|
| [`lib/myers.js`](lib/myers.js) | The core: Myers' O(ND) shortest-edit-script, plus `editDistance` and `lcs`. |
| [`lib/diff.js`](lib/diff.js) | Line / word / character diffing with runs coalesced for display. |
| [`lib/unified.js`](lib/unified.js) | `diff -u` output with context hunks, and `applyUnified` to apply it back. |

The algorithm is **O(ND)** in time where *D* is the edit distance, so it is fast when the two
inputs are similar — the common case for code changes. Correctness is checked against a
Levenshtein-style dynamic-programming reference over 200 random inputs, and the edit script is
verified to reconstruct both sides exactly.

## What it is not

- Not a full `patch(1)` — `applyUnified` applies diffs that difflab produced (strict context match); it is not a fuzzy patcher with offset searching.
- No "no newline at end of file" marker, and no rename/binary detection — it diffs text content.
- It finds *a* shortest edit script; when several are equally short, which one you get is the algorithm's greedy choice (as with any Myers implementation).

## Tests

```bash
node --test
```

11 tests cover the classic Myers example, LCS and edit-distance correctness, a reconstruction
property over 200 random pairs (checked against a DP reference), line/word/character diffing, and
unified-diff formatting plus round-trip apply.

## License

MIT
