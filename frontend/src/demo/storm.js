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

function rainAt(tick) {
  if (tick <= 10) return tick * 9;
  if (tick <= 20) return 90;
  return Math.max(0, 90 - (tick - 20) * 8);
}

export function deepestSites(depth) {
  return depth
    .map((_, i) => i)
    .sort((a, b) => depth[b] - depth[a])
    .slice(0, pumpRates.length);
}

// Manual sites are ordered by pump number, independent of the current risk ranking.
export function simulate(roads, deployAt = null, sites = null) {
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
  const frames = [];
  for (let tick = 0; tick <= END; tick++) {
    const rain = rainAt(tick);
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

    // Deployment takes effect only after the decision frame.
    for (const { site, rate } of pumps) {
      const group = [site, ...neighbors[site]];
      const total = group.reduce((sum, j) => sum + depth[j], 0);
      if (!total) continue;
      const fraction = Math.min(1, (rate * 5) / (10 * basinArea * total));
      group.forEach((j) => {
        const amount = depth[j] * fraction;
        if (amount > 0) withdrawals.push({ from: j, site, amount });
        depth[j] *= 1 - fraction;
      });
    }
    if (tick === deployAt) {
      pumps = (sites ?? deepestSites(depth)).map((site, k) => ({
        site,
        rate: pumpRates[k],
      }));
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
