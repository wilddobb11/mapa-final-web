// One line per related pair of drawn characters, for the relation map and the physical ones.
export function pairEdges(relations, nodes) {
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const count = nodes.length;
  // One pass over the relations, no split: each related pair gets one edge, created at the first
  // key met (so edge order and direction follow the key order) and completed by the reverse key.
  const pairs = new Map(); // low * count + high -> edge
  for (const key of Object.keys(relations)) {
    const cut = key.indexOf('|');
    const i = index.get(key.slice(0, cut));
    const j = index.get(key.slice(cut + 1));
    if (i === undefined || j === undefined || i === j) continue;
    const pair = i < j ? i * count + j : j * count + i;
    const edge = pairs.get(pair);
    if (edge) edge.ba = relations[key];
    else pairs.set(pair, { a: nodes[i], b: nodes[j], ab: relations[key], ba: null, w: 0 });
  }
  const edges = [];
  for (const edge of pairs.values()) {
    edge.ba ??= { v: 0, t: '' };
    if (edge.ab.v === 0 && edge.ba.v === 0) continue;
    edge.w = (edge.ab.v + edge.ba.v) / 2;
    edges.push(edge);
  }
  return edges;
}
