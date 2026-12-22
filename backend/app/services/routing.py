"""Flood-aware Dijkstra routing across the Vashi, Navi Mumbai street graph."""

from __future__ import annotations

import heapq
from typing import Any

from app.seed_data import NODES


def _dijkstra(
    adj: dict[str, list[tuple[str, dict[str, Any], float]]],
    start: str,
    goal: str,
) -> tuple[list[dict[str, Any]], float] | None:
    pq: list[tuple[float, str, list[dict[str, Any]]]] = [(0.0, start, [])]
    best: dict[str, float] = {start: 0.0}

    while pq:
        cost, node, path = heapq.heappop(pq)
        if node == goal:
            return path, cost
        if cost > best.get(node, float("inf")):
            continue
        for nxt, street, edge_cost in adj.get(node, []):
            new_cost = cost + edge_cost
            if new_cost < best.get(nxt, float("inf")):
                best[nxt] = new_cost
                heapq.heappush(pq, (new_cost, nxt, path + [street]))
    return None


def _build_polyline(path_streets: list[dict[str, Any]], start_node: str) -> list[list[float]]:
    coords: list[list[float]] = []
    cur = start_node
    for st in path_streets:
        seg = st["coordinates"]
        ordered = seg if st["from_node"] == cur else list(reversed(seg))
        if not coords:
            coords.extend(ordered)
        else:
            coords.extend(ordered[1:])
        cur = st["to_node"] if st["from_node"] == cur else st["from_node"]
    return coords


def compute_routes(
    origin: str,
    destination: str,
    scored_streets: list[dict[str, Any]],
) -> dict[str, Any]:
    """Compare standard shortest route vs. flood-safe route avoiding High/Severe streets."""
    if origin not in NODES or destination not in NODES:
        raise ValueError("Invalid origin or destination node ID.")
    if origin == destination:
        raise ValueError("Origin and destination must be different.")

    adj_normal: dict[str, list[tuple[str, dict[str, Any], float]]] = {}
    adj_safe: dict[str, list[tuple[str, dict[str, Any], float]]] = {}

    severity_penalty = {
        "Low": 1.0,
        "Medium": 1.35,
        "High": 4.5,
        "Severe": 25.0,
    }

    for st in scored_streets:
        u, v = st["from_node"], st["to_node"]
        dist = float(st["length_m"])
        safe_weight = dist * severity_penalty.get(st["severity"], 1.0)

        adj_normal.setdefault(u, []).append((v, st, dist))
        adj_normal.setdefault(v, []).append((u, st, dist))

        # Strongly avoid Severe streets unless no other path exists
        adj_safe.setdefault(u, []).append((v, st, safe_weight))
        adj_safe.setdefault(v, []).append((u, st, safe_weight))

    norm_res = _dijkstra(adj_normal, origin, destination)
    safe_res = _dijkstra(adj_safe, origin, destination)

    if not norm_res or not safe_res:
        raise ValueError("No connected path found between selected points.")

    norm_streets, _ = norm_res
    safe_streets, _ = safe_res

    def _summarize(path: list[dict[str, Any]]) -> dict[str, Any]:
        total_m = round(sum(s["length_m"] for s in path), 1)
        # Base 28 km/h urban speed; slowed by flooded segments
        eta_min = 0.0
        for s in path:
            speed_mps = 7.8 if s["severity"] == "Low" else (5.5 if s["severity"] == "Medium" else (2.8 if s["severity"] == "High" else 1.2))
            eta_min += (s["length_m"] / speed_mps) / 60.0
        flooded = [
            {"id": s["id"], "name": s["name"], "severity": s["severity"], "depth_cm": s["predicted_depth_cm"]}
            for s in path
            if s["severity"] in ("High", "Severe")
        ]
        return {
            "street_ids": [s["id"] for s in path],
            "street_names": [s["name"] for s in path],
            "coordinates": _build_polyline(path, origin),
            "distance_m": total_m,
            "eta_min": round(eta_min, 1),
            "flooded_segments": flooded,
            "is_safe": len(flooded) == 0,
        }

    normal_summary = _summarize(norm_streets)
    safe_summary = _summarize(safe_streets)

    safe_set = set(safe_summary["street_ids"])
    avoided = [
        {"id": s["id"], "name": s["name"], "severity": s["severity"], "reason": s["reason"]}
        for s in norm_streets
        if s["id"] not in safe_set and s["severity"] in ("High", "Severe")
    ]

    return {
        "origin": {"id": origin, **NODES[origin]},
        "destination": {"id": destination, **NODES[destination]},
        "normal_route": normal_summary,
        "safe_route": safe_summary,
        "avoided_flooded_streets": avoided,
        "detour_recommended": len(avoided) > 0,
    }
