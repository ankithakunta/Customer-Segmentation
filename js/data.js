// ─── DATA MODULE ───────────────────────────────────────────────────
'use strict';

const REGIONS = ['North', 'South', 'East', 'West', 'Central'];
const GENDERS = ['M', 'F', 'Other'];
const CATEGORIES = ['Electronics', 'Fashion', 'Grocery', 'Sports', 'Home', 'Beauty'];

// Seeded pseudo-random for reproducibility
function seededRandom(seed) {
  let s = seed;
  return function () {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return ((s >>> 0) / 0xffffffff);
  };
}

function gaussianRandom(mean, std, rng) {
  let u = 0, v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return mean + std * Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function clamp(val, min, max) { return Math.max(min, Math.min(max, val)); }

/**
 * Generate realistic multi-cluster customer data
 * @param {number} n - number of customers
 * @param {number} seed
 * @returns {Array} customers
 */
function generateSampleData(n = 300, seed = 42) {
  const rng = seededRandom(seed);

  // Define 4 archetypes
  const archetypes = [
    { name: 'High-Value', weight: 0.20, spend: [3000, 800], freq: [24, 5], recency: [15, 8], age: [35, 8] },
    { name: 'Regular', weight: 0.35, spend: [800, 200], freq: [10, 3], recency: [45, 20], age: [28, 7] },
    { name: 'Occasional', weight: 0.25, spend: [300, 100], freq: [3, 1.5], recency: [90, 30], age: [42, 12] },
    { name: 'Dormant', weight: 0.20, spend: [120, 60], freq: [1.2, 0.8], recency: [180, 60], age: [55, 15] },
  ];

  const customers = [];

  for (let i = 0; i < n; i++) {
    // Pick archetype
    const r = rng();
    let cumWeight = 0;
    let arch = archetypes[0];
    for (const a of archetypes) {
      cumWeight += a.weight;
      if (r < cumWeight) { arch = a; break; }
    }

    const age = Math.round(clamp(gaussianRandom(arch.age[0], arch.age[1], rng), 18, 80));
    const spend = Math.round(clamp(gaussianRandom(arch.spend[0], arch.spend[1], rng), 10, 10000));
    const frequency = Math.round(clamp(gaussianRandom(arch.freq[0], arch.freq[1], rng), 1, 52));
    const recency = Math.round(clamp(gaussianRandom(arch.recency[0], arch.recency[1], rng), 1, 365));
    const gender = GENDERS[Math.floor(rng() * GENDERS.length)];
    const region = REGIONS[Math.floor(rng() * REGIONS.length)];
    const category = CATEGORIES[Math.floor(rng() * CATEGORIES.length)];

    customers.push({
      customer_id: `C${String(i + 1).padStart(4, '0')}`,
      age,
      spend,
      frequency,
      recency,
      gender,
      region,
      category,
      _archetype: arch.name // used internally
    });
  }
  return customers;
}

/**
 * Parse CSV text into array of objects
 */
function parseCSV(text) {
  const result = Papa.parse(text, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: true,
    transformHeader: h => h.trim().toLowerCase().replace(/\s+/g, '_')
  });
  return result.data;
}

/**
 * Validate that required columns exist
 */
function validateData(rows) {
  const required = ['age', 'spend', 'frequency', 'recency'];
  const keys = Object.keys(rows[0] || {});
  const missing = required.filter(r => !keys.includes(r));
  if (missing.length) return { valid: false, missing };
  return { valid: true };
}

/**
 * Compute basic statistics for the dataset
 */
function computeStats(data, features = ['spend', 'frequency', 'recency', 'age']) {
  const stats = {};
  for (const f of features) {
    const vals = data.map(d => +d[f]).filter(v => !isNaN(v));
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const sorted = [...vals].sort((a, b) => a - b);
    stats[f] = {
      mean,
      min: sorted[0],
      max: sorted[sorted.length - 1],
      median: sorted[Math.floor(sorted.length / 2)],
      std: Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length)
    };
  }
  return stats;
}

window.DataModule = { generateSampleData, parseCSV, validateData, computeStats };
