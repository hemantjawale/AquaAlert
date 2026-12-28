import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import { useMap } from "react-leaflet";
import { drawRain } from "./rain";
import roads from "./streets.json";
import { CELLS, waterProfiles } from "./water";

const last = CELLS - 1;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x) => Math.max(0, Math.min(1, x));

// Sample the road centreline once per view change. Intermediate vertices
// correspond to the same midpoints as the pump markers.
function project(map, road) {
  const points = road.coordinates.map((p) => map.latLngToContainerPoint(p));
  return Array.from({ length: CELLS }, (_, k) => {
    const pos = (k / last) * (points.length - 1);
    const j = Math.min(points.length - 2, Math.floor(pos));
    const a = points[j],
      b = points[j + 1];
    return { x: mix(a.x, b.x, pos - j), y: mix(a.y, b.y, pos - j) };
  });
}

// Merge pools into a single shoreline. The lateral falloff gives deep
// sections a wider footprint, without double counting junctions.
function pool(field, w, h, x, y, r, d) {
  const x0 = Math.max(0, Math.floor(x - r)),
    x1 = Math.min(w - 1, Math.ceil(x + r));
  const y0 = Math.max(0, Math.floor(y - r)),
    y1 = Math.min(h - 1, Math.ceil(y + r));
  const inv = 1 / (r * r);
  for (let v = y0; v <= y1; v++) {
    const dy = (v - y) ** 2;
    for (let u = x0; u <= x1; u++) {
      const q = ((u - x) ** 2 + dy) * inv;
      if (q < 1) {
        const n = v * w + u;
        field[n] = Math.max(field[n], d * (1 - q * q));
      }
    }
  }
}

function paintSurface(ctx, buffer, lines, a, b, t, time, scale, frame) {
  // Stagger the newly wet cells from each receiving junction inward.
  const arrival = new Map();
  for (const { to, node } of frame.transfers) {
    const end = roads[to].nodes[0] === node ? 0 : last;
    if (!arrival.has(to)) arrival.set(to, []);
    arrival.get(to).push(end);
  }
  const { field, image } = buffer;
  const { width: w, height: h, data } = image;
  field.fill(0);
  lines.forEach((line, i) => {
    let prior = 0;
    line.forEach(({ x, y }, k) => {
      let progress = t;
      if (arrival.has(i) && b[i][k] > a[i][k]) {
        const distance = Math.min(
          ...arrival.get(i).map((end) => Math.abs(end - k)),
        );
        const delay = Math.min(0.55, distance * 0.055);
        progress = clamp((t - delay) / (1 - delay));
      }
      const depth = mix(a[i][k], b[i][k], progress);
      const p = line[k - 1] ?? line[k];
      if (Math.max(prior, depth) > 0.15) {
        const steps = Math.max(1, Math.ceil(Math.hypot(x - p.x, y - p.y) / 3));
        for (let j = 1; j <= steps; j++) {
          const f = j / steps;
          const d = mix(prior, depth, f);
          const phase = k + f + i * 11;
          const irregular =
            1 +
            0.11 * Math.sin(phase * 0.64) +
            0.055 * Math.cos(phase * 1.6 + time * 1.8);
          const r = scale * (1.1 + Math.sqrt(d) * 2.35) * irregular;
          pool(field, w, h, mix(p.x, x, f), mix(p.y, y, f), r, d);
        }
      }
      prior = depth;
    });
  });
  for (let n = 0; n < field.length; n++) {
    const d = field[n],
      offset = n * 4;
    if (d < 0.15) {
      data[offset + 3] = 0;
      continue;
    }
    const x = n % w,
      y = Math.floor(n / w);
    const waves =
      Math.sin(
        y * 1.8 + time * 4 + 1.6 * Math.sin(x * 0.24 + y * 0.17 - time * 2),
      ) + Math.cos(y * 0.94 - x * 0.22 - time * 3);
    const deep = clamp(d / 27);
    const glint = Math.max(0, waves - 1.16) * 80;
    const shore = clamp(1 - d / 2.5) * 42;
    data[offset] = 10 + glint + shore;
    data[offset + 1] = 205 - 118 * deep + glint + shore + waves * 9;
    data[offset + 2] = 239 - 27 * deep + glint;
    data[offset + 3] = clamp(d / 3) * Math.min(228, 134 + d * 6);
  }
  ctx.putImageData(image, 0, 0);
}

function pointAt(line, k) {
  const j = Math.min(last - 1, Math.floor(k));
  return [
    mix(line[j].x, line[j + 1].x, k - j),
    mix(line[j].y, line[j + 1].y, k - j),
  ];
}

// Tracers follow recorded transfers through the shared endpoint, then
// continue down the receiving road. Pump currents run toward the intake.
function currents(ctx, lines, frame, time, intakes) {
  ctx.lineCap = "round";
  function streak(from, to, node, amount, pumping) {
    if (amount < 0.035) return;
    const start = roads[from].nodes[0] === node ? 0 : last;
    const end = roads[to].nodes[0] === node ? 0 : last;
    const phase = (time * 0.72 + from * 0.618 + to * 0.34) % 1;
    const length = pumping ? 12 : 9;
    function location(f) {
      const incoming = f < 0.5;
      const edge = incoming ? start : end;
      const k = edge + (edge === 0 ? 1 : -1) * Math.abs(2 * f - 1) * length;
      return pointAt(lines[incoming ? from : to], k);
    }
    ctx.strokeStyle = pumping ? "#83ffda" : "#f0fdff";
    ctx.globalAlpha = Math.min(1, amount * 3) * Math.sin(phase * Math.PI);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(...location(Math.max(0, phase - 0.095)));
    if (phase > 0.5 && phase < 0.595) ctx.lineTo(...location(0.5));
    ctx.lineTo(...location(phase));
    ctx.stroke();
  }
  frame.transfers.forEach(({ from, to, node, amount }) =>
    streak(from, to, node, amount, false),
  );
  frame.withdrawals.forEach(({ from, site, amount }) => {
    if (from === site || !intakes.includes(site)) return;
    const node = roads[from].nodes.find((n) => roads[site].nodes.includes(n));
    streak(from, site, node, amount, true);
  });
  for (const site of intakes) {
    if (!frame.withdrawals.some((w) => w.site === site)) continue;
    const p = lines[site][last / 2];
    const f = time % 1;
    ctx.globalAlpha = f * 0.85;
    ctx.strokeStyle = "#69ffcf";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 11 + 13 * (1 - f), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export default function WaterLayer({
  frames,
  clock,
  tick,
  playing,
  rain,
  intakes,
}) {
  const map = useMap();
  const profiles = useMemo(() => waterProfiles(roads, frames), [frames]);
  const draw = useRef(null);
  const intensity = useRef(rain);
  const activeSites = useRef(intakes);
  useEffect(() => {
    activeSites.current = intakes;
    intensity.current = rain;
    draw.current?.();
  }, [rain, intakes]);
  useEffect(() => {
    const canvas = L.DomUtil.create(
      "canvas",
      "flood-water leaflet-zoom-hide",
      map.getPanes().mapPane,
    );
    const ctx = canvas.getContext("2d");
    let lines, buffer, scale;
    function layout() {
      const size = map.getSize();
      if (!size.x || !size.y) return;
      L.DomUtil.setPosition(canvas, map.containerPointToLayerPoint([0, 0]));
      if (size.x !== canvas.width || size.y !== canvas.height || !buffer) {
        canvas.width = size.x;
        canvas.height = size.y;
        buffer = {
          field: new Float32Array(size.x * size.y),
          image: ctx.createImageData(size.x, size.y),
        };
      }
      scale = Math.min(2.2, Math.max(0.5, 2 ** (map.getZoom() - 14.25)));
      lines = roads.map((road) => project(map, road));
      draw.current();
    }
    draw.current = () => {
      if (!buffer) return;
      const time = clock.current.position;
      const i = Math.floor(time),
        next = Math.min(i + 1, frames.length - 1);
      paintSurface(
        ctx,
        buffer,
        lines,
        profiles[i],
        profiles[next],
        time - i,
        time,
        scale,
        frames[next],
      );
      currents(
        ctx,
        lines,
        frames[time === i ? i : next],
        time,
        activeSites.current,
      );
      drawRain(ctx, buffer.field, clock.current.sky, intensity.current);
    };
    map.on("move resize zoomend", layout);
    layout();
    return () => {
      map.off("move resize zoomend", layout);
      canvas.remove();
      draw.current = null;
    };
  }, [map, frames, profiles, clock]);
  useEffect(() => {
    draw.current?.();
    if (!playing) return;
    let id,
      prev = 0;
    function animate(now) {
      if (now - prev >= 32) {
        draw.current?.();
        prev = now;
      }
      id = requestAnimationFrame(animate);
    }
    id = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(id);
  }, [tick, playing]);
  return null;
}
