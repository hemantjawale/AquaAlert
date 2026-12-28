import { MAX_RAIN } from "./storm.js";

// Repeatable particles keep the weather identical across the two map views.
// The same impact can make a ripple on a flooded street and a splash on dry ground.
function makeDrops(count) {
  let seed = 27183;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  return Array.from({ length: count }, () => {
    const near = random() ** 2;
    return {
      x: random(),
      y: random(),
      phase: random(),
      speed: 330 + near * 490 + random() * 110,
      length: 6 + near * 16 + random() * 4,
      opacity: 0.13 + near * 0.32,
      width: 0.65 + near * 0.85,
      drift: random() * 0.06,
      spread: random(),
    };
  });
}

const drops = makeDrops(2000);
const wrap = (x) => x - Math.floor(x);

export function drawRain(ctx, water, time, rate) {
  if (rate <= 0) return;
  const intensity = rate / MAX_RAIN;
  const { width, height } = ctx.canvas;
  const density = Math.min(
    drops.length,
    Math.ceil(((width * height) / 275) * intensity ** 0.72),
  );
  const wind =
    0.14 + 0.05 * Math.sin(time * 1.37) + 0.025 * Math.sin(time * 3.2);
  ctx.save();
  ctx.fillStyle = "rgba(158,199,226," + intensity * 0.055 + ")";
  ctx.fillRect(0, 0, width, height);
  ctx.lineCap = "round";
  ctx.strokeStyle = "#d4edff";
  for (let i = 0; i < density; i++) {
    const drop = drops[i];
    const fall = (height * 0.8) / drop.speed;
    const cycle = fall + 0.28;
    const elapsed = time + drop.phase * cycle;
    const generation = Math.floor(elapsed / cycle);
    const age = elapsed - generation * cycle;
    const x = width * wrap(drop.x + generation * 0.618034);
    const y =
      height * 1.2 * wrap(drop.y + generation * (0.35 + drop.spread * 0.3));
    const slope = wind + drop.drift;
    if (age < fall) {
      const distance = (fall - age) * drop.speed;
      const tail = drop.length * (0.72 + 0.45 * intensity);
      const px = x + distance * slope,
        py = y - distance;
      if (py < 0 || px > width) continue;
      ctx.globalAlpha = drop.opacity;
      ctx.lineWidth = drop.width;
      ctx.beginPath();
      ctx.moveTo(px + tail * slope, py - tail);
      ctx.lineTo(px, py);
      ctx.stroke();
    } else {
      if (y >= height) continue;
      const f = (age - fall) / 0.28;
      const pooled = water[Math.floor(y) * width + Math.floor(x)] > 1;
      ctx.lineWidth = 0.85;
      if (pooled) {
        const r = 1 + f * (3 + drop.width * 2);
        ctx.globalAlpha = (1 - f) * 0.68;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (f < 0.32 && drop.width > 1) {
        ctx.globalAlpha = (1 - f / 0.32) * 0.4;
        ctx.beginPath();
        ctx.moveTo(x - 1.6, y - 1.8);
        ctx.lineTo(x, y);
        ctx.lineTo(x + 1.8, y - 1);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}
