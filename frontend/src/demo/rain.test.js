import assert from "node:assert/strict";
import test from "node:test";
import { drawRain } from "./rain.js";

// Capture canvas primitives without a browser or a pixel-specific snapshot.
function render(rate, time, depth = 0) {
  const drops = [],
    ripples = [];
  const canvas = { width: 420, height: 360 };
  const water = new Float32Array(canvas.width * canvas.height).fill(depth);
  const ctx = {
    canvas,
    save() {},
    restore() {},
    fillRect() {},
    beginPath() {},
    stroke() {},
    moveTo() {},
    lineTo(x, y) {
      drops.push([x, y]);
    },
    ellipse(x, y, r) {
      ripples.push([x, y, r]);
    },
  };
  drawRain(ctx, water, time, rate);
  return { drops, ripples };
}

test("rain stops at zero and becomes denser as intensity rises", () => {
  assert.deepEqual(render(0, 10), { drops: [], ripples: [] });
  const light = render(15, 10).drops.length;
  assert.ok(light > 0);
  assert.ok(render(150, 10).drops.length > light);
});

test("both maps share the rain pattern and drops move between frames", () => {
  const first = render(120, 12);
  assert.deepEqual(first, render(120, 12));
  assert.notDeepEqual(first.drops, render(120, 12.05).drops);
});

test("surface ripples require pooled water", () => {
  assert.equal(render(120, 10).ripples.length, 0);
  assert.ok(render(120, 10, 10).ripples.length > 0);
});
