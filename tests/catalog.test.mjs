import { test } from "node:test";
import assert from "node:assert/strict";
import {
  catalog,
  originalSizes,
  evaluate,
  initial,
  valid,
} from "../app/catalog.ts";
for (const [i, row] of catalog.entries())
  for (const [j] of row.slice(0, originalSizes[i]).entries())
    for (const compact of [0, 2]) {
      const b = initial.with(0, compact).with(i, j);
      test("slot " + i + " option " + j + " case seed " + compact, () => {
        assert.ok(valid(b));
        const { issues, price, watts } = evaluate(b);
        assert.equal(
          price,
          catalog.reduce((s, r, k) => s + r[b[k]][1], 0),
        );
        assert.equal(
          watts,
          [120, 65, 253, 65, 117][b[1]] +
            [360, 250, 575, 165, 340, 320][b[3]] +
            75,
        );
        const expected = [
          ["AM5", "AM5", "LGA1700", "AM4", "LGA1700"][b[1]] !==
            ["AM5", "AM5", "LGA1700", "LGA1700", "AM4"][b[2]],
          [3, 4].includes(b[2]) !== [2, 4].includes(b[4]),
          b[0] === 2 && b[2] % 2 === 0,
          b[0] === 2 && [0, 2, 4].includes(b[3]),
          b[0] === 2 && b[6] === 0,
          b[7] === 2,
        ];
        assert.equal(issues.length, expected.filter(Boolean).length);
      });
    }
test("compact build", () =>
  assert.deepEqual(evaluate([2, 1, 1, 1, 0, 0, 1, 2, 0]).issues, []));
test("bad links", () => {
  for (const b of [
    null,
    [],
    initial.with(0, -1),
    initial.with(3, catalog[3].length),
  ])
    assert.ok(!valid(b));
});

test("Every catalog choice resolves with finite dimensions, power and price", () => {
  let count = 0;
  for (const [i, row] of catalog.entries())
    for (const [j, p] of row.entries()) {
      const b = initial.with(i, j),
        v = evaluate(b);
      assert.ok(
        valid(b) &&
          p[0] &&
          p[2] &&
          Number.isFinite(v.price) &&
          Number.isFinite(v.watts),
      );
      if (i === 3) assert.ok(p[4] >= 160 && p[5] > 0);
      if (i === 4) assert.ok([1, 2, 4].includes(p[4]));
      count++;
    }
  assert.ok(count > 19000);
});
