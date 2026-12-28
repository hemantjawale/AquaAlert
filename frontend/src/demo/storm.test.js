import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { defaultSites, OPENING, simulate, DECISION, END } from "./storm.js";

const streets = JSON.parse(
  readFileSync(new URL("./streets.json", import.meta.url)),
);
const baseline = simulate(streets);
const response = simulate(streets, DECISION);

test("storm progresses through multiple streets and repeats deterministically", () => {
  assert.deepEqual(baseline, simulate(streets));
  assert.equal(baseline[0].flooded, 0);
  assert.ok(new Set(baseline.map((f) => f.flooded)).size >= 5);
  assert.equal(baseline[END].rain, 0);
});

test("only connected streets receive overflow and transfers conserve volume", () => {
  const low = { ...streets[0], nodes: ["a", "b"] };
  const high = { ...streets[1], capacity: 200, load: 0, nodes: ["b", "c"] };
  const isolated = { ...high, nodes: ["x", "y"] };
  const f = simulate([low, high, isolated]).find(
    (frame) => frame.inflow[1] > 0,
  );
  assert.ok(f.depth[1] > 0);
  assert.equal(f.depth[2], 0);
  assert.ok(
    Math.abs(f.depth[0] + f.depth[1] - simulate([low])[f.tick].depth[0]) < 1e-8,
  );
});

test("pumps preserve history, use distinct sites and reduce flood exposure", () => {
  assert.deepEqual(response.slice(0, DECISION), baseline.slice(0, DECISION));
  assert.deepEqual(response[DECISION].depth, baseline[DECISION].depth);
  assert.equal(new Set(response[DECISION].pumps.map((p) => p.site)).size, 4);
  assert.ok(
    response.every((f) => f.depth.every((d) => d >= 0 && Number.isFinite(d))),
  );
  assert.ok(response[DECISION + 1].mean < baseline[DECISION + 1].mean);
  assert.ok(response[END].flooded < baseline[END].flooded);
  assert.ok(response[END].mean < baseline[END].mean);
});

test("manual pumps follow selection order and only affect future frames", () => {
  const plan = simulate(streets, DECISION, [8, 0]);
  assert.deepEqual(plan[DECISION].pumps, [
    { site: 8, rate: 12000 },
    { site: 0, rate: 10000 },
  ]);
  assert.deepEqual(plan[DECISION].depth, baseline[DECISION].depth);
  assert.ok(plan[DECISION + 1].depth[8] < baseline[DECISION + 1].depth[8]);
  assert.notDeepEqual(
    plan[END].depth,
    simulate(streets, DECISION, [1, 2])[END].depth,
  );
  assert.deepEqual(baseline, simulate(streets));
});

test("reject invalid, duplicate and over-capacity pump sites", () => {
  for (const sites of [
    [],
    [0, 0],
    [-1],
    [streets.length],
    [1.5],
    [0, 1, 2, 3, 4],
  ]) {
    assert.throws(() => simulate(streets, DECISION, sites), RangeError);
  }
});

test("opening comparison has active pumps and visibly different flood classes", () => {
  const plan = simulate(streets, 0, defaultSites(streets));
  assert.equal(streets.length, 36);
  assert.equal(new Set(streets.map((s) => s.id)).size, 36);
  for (const road of streets) {
    assert.ok(
      streets.some(
        (other) =>
          other !== road && road.nodes.some((n) => other.nodes.includes(n)),
      ),
    );
  }
  for (const tick of [OPENING, OPENING + 1, DECISION, END]) {
    assert.equal(plan[tick].pumps.length, 4);
    assert.ok(plan[tick].flooded < baseline[tick].flooded);
    assert.ok(plan[tick].mean < baseline[tick].mean);
  }
});
