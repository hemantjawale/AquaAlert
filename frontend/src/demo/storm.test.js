import test from "node:test";
import assert from "node:assert/strict";
import {
  changePumps,
  togglePump,
  changeRain,
  manualRate,
  rainAt,
  startDrainage,
} from "./storm.js";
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

test("a live downpour affects both maps going forward and stopping it leaves water to drain", () => {
  const burst = changeRain([], 10, 150);
  const track = changeRain(burst, 16, 0);
  const left = simulate(streets, null, null, track);
  const right = simulate(streets, 0, defaultSites(streets), track);
  assert.deepEqual(left.slice(0, 11), baseline.slice(0, 11));
  assert.deepEqual(
    left.map((f) => f.rain),
    right.map((f) => f.rain),
  );
  assert.ok(left[16].mean > baseline[16].mean);
  for (const run of [left, right]) {
    assert.ok(run[17].mean > 0);
    assert.ok(run[END].mean < run[16].mean);
  }
  assert.ok(right[END].mean < left[END].mean);
});

test("partial intervals, rewinding and restoring automatic rain preserve the correct history", () => {
  let track = changeRain([], 10.5, 150);
  track = changeRain(track, 10.75, 0);
  assert.equal(
    simulate(streets, null, null, track)[11].rain,
    90 * 0.5 + 150 * 0.25,
  );
  track = changeRain(track, 12, null);
  assert.equal(simulate(streets, null, null, track)[13].rain, rainAt(13));
  assert.equal(manualRate(track, 11), 0);
  assert.equal(manualRate(track, 12), null);
  assert.deepEqual(changeRain(track, 8, 35), [{ time: 8, rate: 35 }]);
  for (const n of [-1, NaN, 151])
    assert.throws(() => changeRain([], 5, n), RangeError);
});

test("drainage preserves current pooled water and starts scheduled pumps immediately", () => {
  for (const deployment of [0, 18]) {
    const sites = defaultSites(streets);
    const rain = changeRain([], 6, 120);
    const before = simulate(streets, deployment, sites, rain);
    const plan = startDrainage(rain, 10, deployment);
    const after = simulate(streets, plan.deployed, sites, plan.track, plan.end);
    assert.deepEqual(after[10].depth, before[10].depth);
    assert.deepEqual(
      after[10].pumps.map((p) => p.site),
      sites,
    );
    assert.equal(after[11].rain, 120);
    const noPumps = simulate(streets, null, null, rain);
    assert.ok(after[11].mean < noPumps[11].mean);
    assert.ok(after[16].mean < noPumps[16].mean);
    assert.ok(after[11].pumpedLitres > 0);
  }
});

test("drainage at the end extends playback without replacing the last frame", () => {
  const plan = startDrainage([], END, 0);
  const sites = defaultSites(streets);
  const after = simulate(streets, plan.deployed, sites, plan.track, plan.end);
  assert.deepEqual(after.slice(0, END + 1), simulate(streets, 0, sites));
  assert.ok(after.at(-1).mean < after[END].mean);
});

test("pumps lower depth in light rain and slow the rise in a downpour", () => {
  for (const rate of [0, 15, 45, 90, 120, 150]) {
    const rain = changeRain([], OPENING, rate);
    const plan = startDrainage(rain, OPENING, DECISION);
    const left = simulate(streets, null, null, rain);
    const right = simulate(
      streets,
      plan.deployed,
      defaultSites(streets),
      plan.track,
    );
    assert.deepEqual(
      left.map((f) => f.rain),
      right.map((f) => f.rain),
    );
    assert.deepEqual(left[OPENING].depth, right[OPENING].depth);
    const next = right[OPENING + 1];
    assert.ok(next.pumpedLitres > 0);
    const rise = next.mean - right[OPENING].mean;
    assert.ok(rise < left[OPENING + 1].mean - left[OPENING].mean);
    if (rate <= 15) assert.ok(rise < 0);
    if (rate >= 120) assert.ok(rise > 0);
  }
});

test("starting pumps preserves the automatic storm and future intensity changes", () => {
  const track = changeRain([], 14.5, 45);
  const plan = startDrainage(track, 10.25, 18);
  const run = simulate(
    streets,
    plan.deployed,
    defaultSites(streets),
    plan.track,
  );
  assert.equal(run[11].rain, rainAt(11));
  assert.equal(run[15].rain, 67.5);
  assert.equal(run[16].rain, 45);
});

test("live pumping preserves history and only drains during assigned time in rain", () => {
  const rain = changeRain([], 0, 120);
  const before = simulate(streets, null, null, rain);
  const added = changePumps([], 12.25, [0]);
  const stopped = changePumps(added, 12.75, []);
  const after = simulate(streets, null, null, rain, END, stopped);
  assert.deepEqual(after.slice(0, 13), before.slice(0, 13));
  assert.equal(after[13].pumpedLitres, 30000);
  assert.ok(after[13].depth[0] < before[13].depth[0]);
  assert.equal(after[14].pumpedLitres, 0);
  assert.ok(after[14].mean < before[14].mean);
  assert.deepEqual(
    after.map((f) => f.rain),
    before.map((f) => f.rain),
  );
});

test("live moves reuse free units, preserve other rates and branch on rewind", () => {
  const full = [0, 1, 2, 3];
  assert.equal(togglePump(full, 4), full);
  const free = togglePump(full, 0);
  const first = changePumps([], 10, free);
  const moved = changePumps(first, 12, togglePump(free, 4));
  const run = simulate(streets, 0, full, [], END, moved);
  assert.deepEqual(run[10].pumps, run[9].pumps.slice(1));
  assert.deepEqual(run[12].pumps[0], { site: 4, rate: 12000 });
  const branch = changePumps(moved, 11, []);
  assert.deepEqual(
    branch.map((e) => e.time),
    [10, 11],
  );
  assert.deepEqual(simulate(streets, 18, full, [], END, branch)[18].pumps, []);
});
