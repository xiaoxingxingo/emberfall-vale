// Emberfall Vale — the guide route. The dashed line to the current errand is
// not a straight crow-flight: it follows the road network (Dijkstra over the
// road waypoints from world-data.js), because carts roll faster on roads and
// the bridge is the only dry way over the river. Off-road shortcuts are
// allowed but priced dearer, so the guide prefers a good road.

import { ROADS } from './world-data.js';
import { distance } from './terrain.js';

let cachedGraph = null;

function buildRoadGraph() {
  if (cachedGraph) return cachedGraph;
  const nodes = [];
  const indexByKey = new Map();
  const nodeFor = (x, y) => {
    const key = `${Math.round(x)},${Math.round(y)}`;
    if (!indexByKey.has(key)) {
      indexByKey.set(key, nodes.length);
      nodes.push({ x, y, edges: [] });
    }
    return indexByKey.get(key);
  };
  for (const road of ROADS) {
    for (let i = 0; i + 1 < road.length; i++) {
      const a = nodeFor(road[i][0], road[i][1]);
      const b = nodeFor(road[i + 1][0], road[i + 1][1]);
      const cost = distance(road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]);
      nodes[a].edges.push({ to: b, cost });
      nodes[b].edges.push({ to: a, cost });
    }
  }
  cachedGraph = nodes;
  return nodes;
}

function nearestRoadNodes(nodes, x, y, count) {
  return nodes
    .map((node, i) => ({ i, d: distance(x, y, node.x, node.y) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, count);
}

// Shortest sensible route from (fromX, fromY) to (toX, toY) as a list of
// points starting at the traveller and ending at the target.
export function findRoute(fromX, fromY, toX, toY) {
  const nodes = buildRoadGraph();
  const start = nodes.length;
  const goal = nodes.length + 1;
  const total = nodes.length + 2;
  const edgesOf = (i) => {
    if (i === start || i === goal) {
      const px = i === start ? fromX : toX;
      const py = i === start ? fromY : toY;
      const links = nearestRoadNodes(nodes, px, py, 3).map(({ i: nodeIndex, d }) => ({
        to: nodeIndex,
        cost: d * 1.35,
      }));
      links.push({ to: i === start ? goal : start, cost: distance(fromX, fromY, toX, toY) * 1.9 });
      return links;
    }
    const links = nodes[i].edges.slice();
    links.push({ to: start, cost: distance(nodes[i].x, nodes[i].y, fromX, fromY) * 1.35 });
    links.push({ to: goal, cost: distance(nodes[i].x, nodes[i].y, toX, toY) * 1.35 });
    return links;
  };

  const dist = new Array(total).fill(Infinity);
  const prev = new Array(total).fill(-1);
  const settled = new Array(total).fill(false);
  dist[start] = 0;
  for (let step = 0; step < total; step++) {
    let current = -1;
    let best = Infinity;
    for (let i = 0; i < total; i++) {
      if (!settled[i] && dist[i] < best) { best = dist[i]; current = i; }
    }
    if (current === -1 || current === goal) break;
    settled[current] = true;
    for (const edge of edgesOf(current)) {
      const next = dist[current] + edge.cost;
      if (next < dist[edge.to]) {
        dist[edge.to] = next;
        prev[edge.to] = current;
      }
    }
  }

  const chain = [];
  let cursor = goal;
  while (cursor !== -1) {
    chain.push(cursor);
    if (cursor === start) break;
    cursor = prev[cursor];
  }
  chain.reverse();
  return chain.map((i) => {
    if (i === start) return { x: fromX, y: fromY };
    if (i === goal) return { x: toX, y: toY };
    return { x: nodes[i].x, y: nodes[i].y };
  });
}

export function routeLength(points) {
  let sum = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    sum += distance(points[i].x, points[i].y, points[i + 1].x, points[i + 1].y);
  }
  return sum;
}
