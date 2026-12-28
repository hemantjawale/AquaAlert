import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { simulate, defaultSites, DECISION } from "./storm.js";
import { waterProfiles, CELLS } from "./water.js";

const roads = JSON.parse(
  readFileSync(new URL("./streets.json", import.meta.url)),
);
const pumped = simulate(roads, DECISION, defaultSites(roads));

test("pools and junction transfers conserve every street's water volume", () => {
  const spatial = waterProfiles(roads, pumped);
  pumped.forEach((frame, tick) => {
    for (const { node, from, to, amount } of frame.transfers) {
      assert.ok(
        roads[from].nodes.includes(node) && roads[to].nodes.includes(node),
      );
      assert.ok(amount > 0);
    }
    spatial[tick].forEach((cells, i) => {
      assert.ok(cells.every((n) => n >= 0 && Number.isFinite(n)));
      assert.ok(
        Math.abs(cells.reduce((a, b) => a + b, 0) / CELLS - frame.depth[i]) <
          1e-8,
      );
    });
  });
});

test("water arrives at the shared end and does not jump to an isolated street", () => {
  const low = { ...roads[0], nodes: ["a", "b"] };
  const high = { ...roads[1], capacity: 200, load: 0, nodes: ["b", "c"] };
  const network = [low, high, { ...high, nodes: ["d", "e"] }];
  const frames = simulate(network);
  const first = frames.findIndex((f) => f.inflow[1] > 0);
  const cells = waterProfiles(network, frames)[first];
  assert.ok(cells[1].slice(0, 9).some((n) => n > 0));
  assert.ok(cells[1].slice(9).every((n) => n === 0));
  assert.ok(cells[2].every((n) => n === 0));
});

test("pump intakes activate after deployment and shrink the wet footprint", () => {
  const unpumped = simulate(roads);
  assert.ok(pumped.slice(0, DECISION + 1).every((f) => !f.withdrawals.length));
  assert.ok(pumped[DECISION + 1].withdrawals.length > 0);
  for (const f of pumped) {
    const capacity = f.pumps.reduce((sum, p) => sum + p.rate * 5, 0);
    assert.ok(f.pumpedLitres >= 0 && f.pumpedLitres <= capacity);
  }
  assert.equal(pumped[DECISION].pumpedLitres, 0);
  assert.ok(pumped[DECISION + 1].pumpedLitres > 0);
  const wet = (frames) =>
    waterProfiles(roads, frames)
      .at(-1)
      .flat()
      .filter((n) => n > 1).length;
  assert.ok(wet(pumped) < wet(unpumped));
});
