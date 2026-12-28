// Reconstruct along-road pooling while preserving each simulated mean depth.
// The shallow dips are illustrative terrain, not surveyed cross sections.
export const CELLS = 25;
const middle = (CELLS - 1) / 2;

function bedProfile(index) {
  return Array.from({ length: CELLS }, (_, k) => {
    const x = k / (CELLS - 1);
    const low = 0.5 + 0.24 * Math.sin(index * 3.7);
    return 48 * (x - low) ** 2 + 1.6 * Math.sin(x * 9 + index);
  });
}

function remove(cells, center, volume) {
  for (let offset = 0; offset < CELLS && volume > 0; offset++) {
    for (const k of offset ? [center - offset, center + offset] : [center]) {
      if (k < 0 || k >= CELLS) continue;
      const take = Math.min(volume, cells[k]);
      cells[k] -= take;
      volume -= take;
    }
  }
}

// Move water downhill across cell boundaries without borrowing from dry cells.
function settle(cells, bed, passes) {
  for (let pass = 0; pass < passes; pass++) {
    for (let k = pass % 2; k < CELLS - 1; k += 2) {
      const slope = bed[k] + cells[k] - bed[k + 1] - cells[k + 1];
      const movement = Math.min(
        cells[k],
        Math.max(-cells[k + 1], slope * 0.45),
      );
      cells[k] -= movement;
      cells[k + 1] += movement;
    }
  }
}

export function waterProfiles(roads, frames) {
  const beds = roads.map((_, i) => bedProfile(i));
  let previous = roads.map(() => Array(CELLS).fill(0));
  const end = (i, node) => (roads[i].nodes[0] === node ? 0 : CELLS - 1);
  return frames.map((frame) => {
    const budget = frame.depth.map((d, i) => d - frame.inflow[i]);
    for (const { from, amount } of frame.transfers) budget[from] += amount;
    for (const { from, amount } of frame.withdrawals) budget[from] += amount;

    // Undo transfers to recover local rain minus natural drainage for this step.
    const cells = previous.map((line, i) => {
      const mean = line.reduce((a, b) => a + b, 0) / CELLS;
      const target = Math.max(0, budget[i]);
      return line.map((d) =>
        target < mean ? (d * target) / mean : d + (target - mean),
      );
    });
    cells.forEach((line, i) => settle(line, beds[i], 16));
    for (const { from, to, node, amount } of frame.transfers) {
      remove(cells[from], end(from, node), amount * CELLS);
      cells[to][end(to, node)] += amount * CELLS;
    }
    for (const { from, site, amount } of frame.withdrawals) {
      const shared = roads[from].nodes.find((n) =>
        roads[site].nodes.includes(n),
      );
      remove(
        cells[from],
        from === site ? middle : end(from, shared),
        amount * CELLS,
      );
    }
    cells.forEach((line, i) => settle(line, beds[i], 8));
    previous = cells;
    return cells;
  });
}
