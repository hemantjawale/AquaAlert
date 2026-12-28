// Illustrative, equal-area street basins. Each tick is five simulated minutes.
export const END = 36;
export const OPENING = 10; // Begin the presentation 50 minutes into the storm.
export function defaultSites(roads) {
  // Pre-position one unit each at APMC, Palm Beach, Turbhe and Sanpada.
  return ["ST-01", "ST-03", "ST-22", "DEMO-01"].map((id) =>
    roads.findIndex((r) => r.id === id),
  );
}
export const DECISION = 18;
export const FLOOD_CM = 10;
export const pumpRates = [12000, 10000, 9000, 8500]; // litres per minute
const basinArea = 350; // square metres of pooled water per segment

export function rainAt(tick) {
  if (tick <= 10) return tick * 9;
  if (tick <= 20) return 90;
  return Math.max(0, 90 - (tick - 20) * 8);
}

export const MAX_RAIN = 150;

// Changes are recorded in fractional ticks so a short burst during playback
// contributes only the rain that fell before the next slider change.
export function changeRain(track, time, rate, end = END) {
  if (
    !Number.isFinite(time) ||
    time < 0 ||
    time >= end ||
    (rate !== null && (!Number.isFinite(rate) || rate < 0 || rate > MAX_RAIN))
  ) {
    throw new RangeError("Invalid storm time or rain rate");
  }
  const prior = track.filter((event) => event.time < time);
  if ((prior.at(-1)?.rate ?? null) !== rate) prior.push({ time, rate });
  return prior;
}

export function manualRate(track, time) {
  return track.findLast((event) => event.time <= time)?.rate ?? null;
}

function stepRain(track, tick) {
  if (!tick) return 0;
  const automatic = rainAt(tick);
  let cursor = tick - 1;
  let rate = manualRate(track, cursor) ?? automatic;
  let total = 0;
  for (const event of track) {
    if (event.time <= cursor) continue;
    if (event.time >= tick) break;
    total += (event.time - cursor) * rate;
    cursor = event.time;
    rate = event.rate ?? automatic;
  }
  return total + (tick - cursor) * rate;
}

export function deepestSites(depth) {
  return depth
    .map((_, i) => i)
    .sort((a, b) => depth[b] - depth[a])
    .slice(0, pumpRates.length);
}

// A vacant slot keeps the other pumps' IDs and capacities stable.
export function togglePump(slots, site) {
  const next = [...slots];
  const assigned = next.indexOf(site);
  if (assigned >= 0) next[assigned] = null;
  else {
    const free = next.indexOf(null);
    if (free >= 0) next[free] = site;
    else if (next.length < pumpRates.length) next.push(site);
    else return slots;
  }
  return next;
}

export function changePumps(track, time, slots) {
  // Editing after a rewind branches from the displayed plan.
  return [...track.filter((event) => event.time < time), { time, slots }];
}

function units(slots) {
  return slots.flatMap((site, k) =>
    site === null ? [] : [{ site, rate: pumpRates[k] }],
  );
}

// Manual sites are ordered by pump number, independent of the current risk ranking.
export function simulate(
  roads,
  deployAt = null,
  sites = null,
  rainTrack = [],
  end = END,
  pumpTrack = [],
) {
  if (
    sites !== null &&
    (!sites.length ||
      sites.length > pumpRates.length ||
      new Set(sites).size !== sites.length ||
      sites.some((i) => !Number.isInteger(i) || i < 0 || i >= roads.length))
  ) {
    throw new RangeError("Choose one to four distinct streets");
  }
  const neighbors = roads.map((a) =>
    roads.flatMap((b, j) =>
      a !== b && a.nodes.some((node) => b.nodes.includes(node)) ? [j] : [],
    ),
  );
  const drainage = roads.map((r) => r.capacity * (1 - r.load / 100));
  const catchments = roads.map((r) => Math.max(1, 4.8 - r.elevation * 0.45));
  let depth = roads.map(() => 0);
  let pumps = [];
  let eventIndex = 0;
  const frames = [];
  for (let tick = 0; tick <= end; tick++) {
    const rain = stepRain(rainTrack, tick);
    // Convert effective rainfall from mm/hour to pooled cm per tick.
    const water = depth.map((d, i) =>
      Math.max(0, d + ((rain - drainage[i]) * catchments[i]) / 120),
    );
    // Exchange overflow simultaneously across shared junctions. Lower streets
    // receive a larger share. Never transfer more than the source can supply.
    const transfers = [];
    const withdrawals = [];
    const inflow = roads.map(() => 0);
    depth = water
      .map((d, i) => {
        const links = neighbors[i].filter((j) => water[j] < d);
        const weights = links.map(
          (j) => (d - water[j]) / (1 + roads[j].elevation),
        );
        const sum = weights.reduce((a, b) => a + b, 0);
        if (!sum) return d;
        const spill = Math.min(Math.max(0, d - 6) * 0.19, sum * 0.28);
        links.forEach((j, k) => {
          const amount = (spill * weights[k]) / sum;
          if (amount <= 0) return;
          const node = roads[i].nodes.find((n) => roads[j].nodes.includes(n));
          transfers.push({ from: i, to: j, node, amount });
          inflow[j] += amount;
        });
        return d - spill;
      })
      .map((d, i) => d + inflow[i]);

    // Split pump runtime at live edits, including multiple clicks in one tick.
    function drain(duration) {
      if (!duration) return;
      for (const { site, rate } of pumps) {
        const group = [site, ...neighbors[site]];
        const total = group.reduce((sum, j) => sum + depth[j], 0);
        if (!total) continue;
        const fraction = Math.min(
          1,
          (rate * 5 * duration) / (10 * basinArea * total),
        );
        group.forEach((j) => {
          const amount = depth[j] * fraction;
          if (amount > 0) withdrawals.push({ from: j, site, amount });
          depth[j] *= 1 - fraction;
        });
      }
    }
    let cursor = tick - 1;
    while (
      eventIndex < pumpTrack.length &&
      pumpTrack[eventIndex].time <= tick
    ) {
      const event = pumpTrack[eventIndex++];
      drain(event.time - cursor);
      pumps = units(event.slots);
      cursor = event.time;
    }
    drain(tick - cursor);
    // A live override supersedes any pending scheduled deployment.
    if (!eventIndex && tick === deployAt) {
      pumps = units(sites ?? deepestSites(depth));
    }
    frames.push({
      tick,
      rain,
      pumps,
      inflow,
      transfers,
      withdrawals,
      pumpedLitres: Math.round(
        withdrawals.reduce((total, w) => total + w.amount, 0) * 10 * basinArea,
      ),
      depth: [...depth],
      flooded: depth.filter((d) => d >= FLOOD_CM).length,
      mean: depth.reduce((a, b) => a + b, 0) / roads.length,
    });
  }
  return frames;
}

// Continue from the current storm instead of loading an unrelated replay.
// Keep a full 90 minutes for drainage even when the storm has just finished.
export function startDrainage(track, time, deployed, end = END) {
  const start = Math.floor(time);
  const until = Math.max(end, Math.ceil(time) + 18);
  return {
    // Pumps change the drainage plan only. Preserve manual and automatic rain.
    track,
    deployed: Math.min(deployed, start),
    start,
    end: until,
  };
}
