// ─── CLUSTERING MODULE ─────────────────────────────────────────────
'use strict';

// ── Normalization ──────────────────────────────────────────────────

function normalize(data, features, method = 'minmax') {
  const stats = {};
  for (const f of features) {
    const vals = data.map(d => +d[f]);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const std = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length) || 1;
    stats[f] = { min, max, mean, std };
  }

  return data.map(row => {
    const norm = {};
    for (const f of features) {
      const v = +row[f];
      if (method === 'minmax') {
        const range = stats[f].max - stats[f].min || 1;
        norm[f] = (v - stats[f].min) / range;
      } else if (method === 'zscore') {
        norm[f] = (v - stats[f].mean) / stats[f].std;
      } else {
        norm[f] = v;
      }
    }
    return norm;
  });
}

function euclidean(a, b, features) {
  return Math.sqrt(features.reduce((sum, f) => sum + (a[f] - b[f]) ** 2, 0));
}

// ── K-Means ────────────────────────────────────────────────────────

function kmeans(normData, k, features, maxIter = 100) {
  // Random init: pick k unique indices
  const n = normData.length;
  const initIdxs = [];
  while (initIdxs.length < k) {
    const idx = Math.floor(Math.random() * n);
    if (!initIdxs.includes(idx)) initIdxs.push(idx);
  }

  let centroids = initIdxs.map(i => {
    const c = {};
    for (const f of features) c[f] = normData[i][f];
    return c;
  });

  let labels = new Array(n).fill(0);
  let changed = true;
  let iter = 0;

  while (changed && iter < maxIter) {
    changed = false;
    iter++;

    // Assign step
    const newLabels = normData.map(point => {
      let minDist = Infinity, bestK = 0;
      centroids.forEach((c, ci) => {
        const d = euclidean(point, c, features);
        if (d < minDist) { minDist = d; bestK = ci; }
      });
      return bestK;
    });

    if (JSON.stringify(newLabels) !== JSON.stringify(labels)) {
      labels = newLabels;
      changed = true;
    }

    // Update step
    centroids = centroids.map((_, ci) => {
      const members = normData.filter((_, i) => labels[i] === ci);
      if (members.length === 0) return centroids[ci];
      const c = {};
      for (const f of features) {
        c[f] = members.reduce((s, m) => s + m[f], 0) / members.length;
      }
      return c;
    });
  }

  return labels;
}

function computeInertia(normData, labels, features, k) {
  const centroids = [];
  for (let ci = 0; ci < k; ci++) {
    const members = normData.filter((_, i) => labels[i] === ci);
    if (members.length === 0) { centroids.push(null); continue; }
    const c = {};
    for (const f of features) c[f] = members.reduce((s, m) => s + m[f], 0) / members.length;
    centroids.push(c);
  }
  return normData.reduce((sum, p, i) => {
    const c = centroids[labels[i]];
    if (!c) return sum;
    return sum + features.reduce((s, f) => s + (p[f] - c[f]) ** 2, 0);
  }, 0);
}

// ── Hierarchical (Single Linkage, for small n) ────────────────────

function hierarchical(normData, k, features) {
  const n = normData.length;
  // Build distance matrix
  const dist = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => euclidean(normData[i], normData[j], features))
  );

  // Union-Find
  const parent = Array.from({ length: n }, (_, i) => i);
  function find(x) { return parent[x] === x ? x : (parent[x] = find(parent[x])); }
  function union(a, b) { parent[find(a)] = find(b); }

  let clusters = n;

  while (clusters > k) {
    let minD = Infinity, minI = -1, minJ = -1;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (find(i) !== find(j) && dist[i][j] < minD) {
          minD = dist[i][j]; minI = i; minJ = j;
        }
      }
    }
    union(minI, minJ);
    clusters--;
  }

  // Remap roots to 0..k-1
  const rootMap = {};
  let counter = 0;
  return normData.map((_, i) => {
    const root = find(i);
    if (!(root in rootMap)) rootMap[root] = counter++;
    return rootMap[root];
  });
}

// ── DBSCAN ─────────────────────────────────────────────────────────

function dbscan(normData, eps, minPts, features) {
  const n = normData.length;
  const labels = new Array(n).fill(-1); // -1 = unvisited
  let clusterId = 0;

  function rangeQuery(idx) {
    return normData.reduce((neighbors, p, j) => {
      if (euclidean(normData[idx], p, features) <= eps) neighbors.push(j);
      return neighbors;
    }, []);
  }

  for (let i = 0; i < n; i++) {
    if (labels[i] !== -1) continue;
    const neighbors = rangeQuery(i);
    if (neighbors.length < minPts) { labels[i] = -2; continue; } // noise
    labels[i] = clusterId;
    const queue = [...neighbors];
    while (queue.length) {
      const q = queue.shift();
      if (labels[q] === -2) labels[q] = clusterId;
      if (labels[q] !== -1) continue;
      labels[q] = clusterId;
      const qNeighbors = rangeQuery(q);
      if (qNeighbors.length >= minPts) queue.push(...qNeighbors);
    }
    clusterId++;
  }

  // Remap -2 (noise) to clusterId (its own group)
  for (let i = 0; i < n; i++) {
    if (labels[i] === -2) labels[i] = clusterId++;
  }

  return labels;
}

// ── Elbow Method ───────────────────────────────────────────────────

function elbowCurve(normData, features, kMin = 2, kMax = 8, runs = 3) {
  const inertias = [];
  for (let k = kMin; k <= kMax; k++) {
    let best = Infinity;
    for (let r = 0; r < runs; r++) {
      const labels = kmeans(normData, k, features);
      const inertia = computeInertia(normData, labels, features, k);
      if (inertia < best) best = inertia;
    }
    inertias.push({ k, inertia: best });
  }
  return inertias;
}

// ── Segment Profiles ───────────────────────────────────────────────

const SEGMENT_NAMES = [
  'Champions',
  'Loyal Customers',
  'At-Risk Customers',
  'Lost Customers',
  'New Customers',
  'Potential Loyalists',
  'Need Attention',
  'About To Sleep',
];

const SEGMENT_ICONS = ['👑', '💎', '⚠️', '😴', '🌱', '⭐', '🔔', '🌙'];

const SEGMENT_DESCS = [
  'Highest spend, most frequent. Your most valuable customers. Reward and retain them with exclusive offers.',
  'Buy often, respond well to promotions. Upsell higher-value products to move them to Champions.',
  'Used to be frequent. Recency has dropped. Send win-back campaigns urgently before they churn.',
  'Lost a long time ago. Very low recency and frequency. Consider a re-engagement email campaign.',
  'Bought recently for the first time. Focus on onboarding to convert them into loyal customers.',
  'Recent buyers with moderate frequency. Nurture with relevant content and loyalty programs.',
  'Above average metrics but low recent engagement. Time limited offers may re-engage.',
  'Below average recency. Not as low as lost but heading there. Send personalized messages.',
];

function assignSegmentNames(segments) {
  // Sort segments by avg spend descending to assign meaningful names
  const sorted = [...segments].sort((a, b) => b.metrics.spend - a.metrics.spend);
  const nameMap = {};
  sorted.forEach((seg, i) => {
    nameMap[seg.id] = {
      name: SEGMENT_NAMES[i % SEGMENT_NAMES.length],
      icon: SEGMENT_ICONS[i % SEGMENT_ICONS.length],
      desc: SEGMENT_DESCS[i % SEGMENT_DESCS.length],
    };
  });
  return nameMap;
}

function computeSegments(data, labels, features) {
  const uniqueLabels = [...new Set(labels)].sort((a, b) => a - b);
  const segments = uniqueLabels.map(id => {
    const members = data.filter((_, i) => labels[i] === id);
    const metrics = {};
    const numFeatures = ['age', 'spend', 'frequency', 'recency'];
    for (const f of numFeatures) {
      const vals = members.map(m => +m[f]).filter(v => !isNaN(v));
      metrics[f] = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    }
    const genderCounts = {};
    members.forEach(m => { if (m.gender) genderCounts[m.gender] = (genderCounts[m.gender] || 0) + 1; });
    const regionCounts = {};
    members.forEach(m => { if (m.region) regionCounts[m.region] = (regionCounts[m.region] || 0) + 1; });
    return { id, count: members.length, metrics, genderCounts, regionCounts };
  });

  const nameMap = assignSegmentNames(segments);
  segments.forEach(seg => Object.assign(seg, nameMap[seg.id]));
  return segments;
}

window.ClusteringModule = {
  normalize, kmeans, hierarchical, dbscan, elbowCurve, computeSegments
};
