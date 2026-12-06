// Myers' O(ND) difference algorithm, implemented from scratch.
//
// Given two sequences `a` and `b`, it finds a shortest edit script — the fewest
// deletions and insertions that turn `a` into `b` — by walking the edit graph and
// following every diagonal of equal elements greedily. This is the algorithm behind
// `git diff` and `diff -u`. Reference: Eugene W. Myers, "An O(ND) Difference
// Algorithm and Its Variations" (1986).
//
// Browser-safe: plain arrays and numbers, no Node built-ins.

// Compute the sequence of edit operations between arrays `a` and `b`.
// Returns an array of { type: "equal" | "delete" | "insert", value } in order:
//   equal  → an element present in both (value taken from `a`)
//   delete → an element removed from `a`
//   insert → an element added from `b`
// `eq` compares two elements (default strict equality).
export function diffSequences(a, b, eq = (x, y) => x === y) {
  const trace = shortestEditTrace(a, b, eq);
  return backtrack(trace, a, b, eq);
}

// Build the trace of the frontier array V at each edit-distance d, stopping as soon
// as the bottom-right of the edit graph is reached.
function shortestEditTrace(a, b, eq) {
  const n = a.length, m = b.length;
  const max = n + m;
  const offset = max; // shift k (which ranges -max..max) into a 0-based array
  const v = new Array(2 * max + 1).fill(0);
  const trace = [];

  for (let d = 0; d <= max; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      // Choose whether we arrived at diagonal k by going down (insertion, from k+1)
      // or right (deletion, from k-1) — pick the one that reached furthest.
      let x;
      if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) {
        x = v[offset + k + 1];        // down: an insertion from b
      } else {
        x = v[offset + k - 1] + 1;    // right: a deletion from a
      }
      let y = x - k;
      // Follow the diagonal of equal elements (a "snake") as far as possible.
      while (x < n && y < m && eq(a[x], b[y])) { x++; y++; }
      v[offset + k] = x;
      if (x >= n && y >= m) return trace; // reached the end
    }
  }
  return trace; // only when both inputs are empty
}

// Walk the trace backwards to recover the edit script, then return it forwards.
function backtrack(trace, a, b, eq) {
  const n = a.length, m = b.length;
  const max = n + m;
  const offset = max;
  const moves = []; // collected in reverse
  let x = n, y = m;

  for (let d = trace.length - 1; d > 0; d--) {
    const v = trace[d];
    const k = x - y;
    // Mirror the forward choice to find the predecessor diagonal.
    let prevK;
    if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) {
      prevK = k + 1;
    } else {
      prevK = k - 1;
    }
    const prevX = v[offset + prevK];
    const prevY = prevX - prevK;

    // Diagonal (equal) elements between here and the edit.
    while (x > prevX && y > prevY) {
      moves.push({ type: "equal", value: a[x - 1] });
      x--; y--;
    }
    if (x === prevX) {
      moves.push({ type: "insert", value: b[prevY] }); // moved down
    } else {
      moves.push({ type: "delete", value: a[prevX] }); // moved right
    }
    x = prevX; y = prevY;
  }
  // Leading snake (equal run before the first edit).
  while (x > 0 && y > 0) {
    moves.push({ type: "equal", value: a[x - 1] });
    x--; y--;
  }

  moves.reverse();
  return moves;
}

// The length of a shortest edit script (total insertions + deletions) — the edit
// distance in Myers' model. Equal to the `D` at which the algorithm terminates.
export function editDistance(a, b, eq = (x, y) => x === y) {
  const ops = diffSequences(a, b, eq);
  return ops.reduce((d, op) => d + (op.type === "equal" ? 0 : 1), 0);
}

// The longest common subsequence of `a` and `b`, as an array of elements (from `a`).
export function lcs(a, b, eq = (x, y) => x === y) {
  return diffSequences(a, b, eq).filter((op) => op.type === "equal").map((op) => op.value);
}
