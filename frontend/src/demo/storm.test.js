import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { simulate, DECISION, END } from "./storm.js";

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
