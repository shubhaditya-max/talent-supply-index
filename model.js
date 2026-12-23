// Shared by the browser (index.html) and the Node.js MCP server.
// In Node.js, automatically overlays refreshed salary bands from data/benchmarks.json.
(function (root) {
  'use strict';

  const DATA = {
    "Machine Learning Engineer": {
      cities: {
        "Bangalore":  { pool: 4200, salary: [22, 38, 65], scoreCap: 0.9 },
        "Hyderabad":  { pool: 1800, salary: [20, 34, 58], scoreCap: 0.85 },
        "Pune":       { pool: 680, salary: [22, 36, 60], scoreCap: 0.6 },
        "Delhi NCR":  { pool: 1100, salary: [22, 38, 62], scoreCap: 0.75 },
        "Mumbai":     { pool: 920, salary: [24, 40, 68], scoreCap: 0.7 },
        "Chennai":    { pool: 540, salary: [18, 32, 55], scoreCap: 0.65 },
        "Kolkata":    { pool: 180, salary: [15, 26, 45], scoreCap: 0.45 },
      }
    },
    "Backend Engineer (Node.js)": {
      cities: {
        "Bangalore":  { pool: 8800, salary: [12, 22, 40], scoreCap: 0.95 },
        "Hyderabad":  { pool: 5200, salary: [10, 20, 36], scoreCap: 0.92 },
        "Pune":       { pool: 4100, salary: [10, 20, 36], scoreCap: 0.9 },
        "Delhi NCR":  { pool: 6200, salary: [12, 22, 40], scoreCap: 0.92 },
        "Mumbai":     { pool: 5800, salary: [14, 25, 44], scoreCap: 0.88 },
        "Chennai":    { pool: 3400, salary: [10, 20, 36], scoreCap: 0.88 },
        "Kolkata":    { pool: 1200, salary: [8, 16, 28], scoreCap: 0.75 },
      }
    },
    "Product Manager": {
      cities: {
        "Bangalore":  { pool: 3100, salary: [18, 32, 55], scoreCap: 0.85 },
        "Delhi NCR":  { pool: 2400, salary: [18, 32, 52], scoreCap: 0.83 },
        "Mumbai":     { pool: 2200, salary: [20, 34, 58], scoreCap: 0.80 },
        "Hyderabad":  { pool: 1200, salary: [16, 28, 48], scoreCap: 0.78 },
        "Pune":       { pool: 900, salary: [16, 28, 46], scoreCap: 0.72 },
        "Chennai":    { pool: 700, salary: [15, 26, 44], scoreCap: 0.68 },
        "Kolkata":    { pool: 280, salary: [12, 22, 38], scoreCap: 0.50 },
      }
    },
    "Data Scientist": {
      cities: {
        "Bangalore":  { pool: 5600, salary: [15, 28, 50], scoreCap: 0.9 },
        "Hyderabad":  { pool: 2800, salary: [14, 26, 46], scoreCap: 0.87 },
        "Delhi NCR":  { pool: 2200, salary: [15, 28, 50], scoreCap: 0.84 },
        "Mumbai":     { pool: 1800, salary: [16, 30, 52], scoreCap: 0.80 },
        "Pune":       { pool: 1400, salary: [14, 26, 46], scoreCap: 0.78 },
        "Chennai":    { pool: 980, salary: [12, 24, 42], scoreCap: 0.72 },
        "Kolkata":    { pool: 420, salary: [10, 20, 36], scoreCap: 0.55 },
      }
    },
    "DevOps / SRE": {
      cities: {
        "Bangalore":  { pool: 3800, salary: [14, 26, 48], scoreCap: 0.88 },
        "Hyderabad":  { pool: 1900, salary: [12, 24, 44], scoreCap: 0.84 },
        "Delhi NCR":  { pool: 2100, salary: [14, 26, 48], scoreCap: 0.84 },
        "Mumbai":     { pool: 1600, salary: [15, 28, 50], scoreCap: 0.80 },
        "Pune":       { pool: 1800, salary: [12, 24, 44], scoreCap: 0.82 },
        "Chennai":    { pool: 1100, salary: [11, 22, 40], scoreCap: 0.76 },
        "Kolkata":    { pool: 380, salary: [9, 18, 32], scoreCap: 0.58 },
      }
    },
    "Frontend Engineer (React)": {
      cities: {
        "Bangalore":  { pool: 9200, salary: [10, 18, 35], scoreCap: 0.95 },
        "Hyderabad":  { pool: 6100, salary: [9, 17, 32], scoreCap: 0.93 },
        "Pune":       { pool: 5400, salary: [9, 16, 30], scoreCap: 0.92 },
        "Delhi NCR":  { pool: 7100, salary: [10, 18, 34], scoreCap: 0.93 },
        "Mumbai":     { pool: 6200, salary: [11, 20, 36], scoreCap: 0.90 },
        "Chennai":    { pool: 3800, salary: [8, 16, 30], scoreCap: 0.88 },
        "Kolkata":    { pool: 1600, salary: [7, 14, 26], scoreCap: 0.78 },
      }
    },
    "iOS Developer": {
      cities: {
        "Bangalore":  { pool: 2100, salary: [14, 24, 44], scoreCap: 0.80 },
        "Hyderabad":  { pool: 900, salary: [12, 22, 40], scoreCap: 0.74 },
        "Pune":       { pool: 780, salary: [12, 22, 40], scoreCap: 0.72 },
        "Delhi NCR":  { pool: 1200, salary: [14, 24, 44], scoreCap: 0.76 },
        "Mumbai":     { pool: 1400, salary: [15, 26, 46], scoreCap: 0.75 },
        "Chennai":    { pool: 620, salary: [11, 20, 36], scoreCap: 0.68 },
        "Kolkata":    { pool: 240, salary: [9, 16, 28], scoreCap: 0.50 },
      }
    },
    "Sales Manager (B2B SaaS)": {
      cities: {
        "Bangalore":  { pool: 3400, salary: [12, 22, 40], scoreCap: 0.88 },
        "Delhi NCR":  { pool: 4200, salary: [12, 22, 40], scoreCap: 0.90 },
        "Mumbai":     { pool: 3800, salary: [13, 24, 42], scoreCap: 0.87 },
        "Hyderabad":  { pool: 1800, salary: [11, 20, 36], scoreCap: 0.82 },
        "Pune":       { pool: 1400, salary: [11, 20, 36], scoreCap: 0.80 },
        "Chennai":    { pool: 1100, salary: [10, 18, 32], scoreCap: 0.75 },
        "Kolkata":    { pool: 800, salary: [9, 16, 28], scoreCap: 0.70 },
      }
    },
    "UI/UX Designer": {
      cities: {
        "Bangalore":  { pool: 5200, salary: [8, 16, 30], scoreCap: 0.92 },
        "Delhi NCR":  { pool: 4100, salary: [8, 16, 30], scoreCap: 0.90 },
        "Mumbai":     { pool: 3800, salary: [9, 18, 32], scoreCap: 0.88 },
        "Hyderabad":  { pool: 2600, salary: [7, 15, 28], scoreCap: 0.86 },
        "Pune":       { pool: 2200, salary: [7, 14, 26], scoreCap: 0.84 },
        "Chennai":    { pool: 1800, salary: [6, 13, 24], scoreCap: 0.80 },
        "Kolkata":    { pool: 900, salary: [5, 11, 20], scoreCap: 0.70 },
      }
    },
  };

  let METADATA = {
    updated_at: null,
    source: 'Illustrative demo defaults',
    live_count: 0,
    fallback_count: 0,
  };

  if (typeof module !== 'undefined' && module.exports) {
    try {
      const benchmarks = require('./data/benchmarks.json');
      if (benchmarks && benchmarks.roles) {
        let liveCount = 0;
        let fallbackCount = 0;

        for (const [role, roleEntry] of Object.entries(benchmarks.roles)) {
          if (!Object.hasOwn(DATA, role)) continue;
          for (const [city, cityEntry] of Object.entries(roleEntry.cities || {})) {
            if (!Object.hasOwn(DATA[role].cities, city)) continue;
            if (Array.isArray(cityEntry.salary) && cityEntry.salary.length === 3) {
              DATA[role].cities[city].salary = cityEntry.salary;
            }
            DATA[role].cities[city].status = cityEntry.status || 'fallback';
            DATA[role].cities[city].source_url = cityEntry.source_url || null;
            if (cityEntry.status === 'live') liveCount++;
            else fallbackCount++;
          }
        }

        METADATA = {
          updated_at: benchmarks.updated_at || null,
          source: benchmarks.source || 'Public Indian salary benchmarks',
          live_count: liveCount,
          fallback_count: fallbackCount,
        };
      }
    } catch {
      // Fallback cleanly if data/benchmarks.json is absent
    }
  }

  function calculateScore(budget, benchmark) {
    if (typeof budget !== 'number' || !Number.isFinite(budget) || budget <= 0) {
      throw new RangeError('Budget must be a finite number greater than zero, in LPA.');
    }
    const [floor, midpoint, top] = benchmark.salary;
    const cap = benchmark.scoreCap * 100;
    const midpointScore = Math.min(55, cap);
    if (budget >= top) return Math.round(cap);
    if (budget >= midpoint) {
      return Math.round(midpointScore + (budget - midpoint) / (top - midpoint) * (cap - midpointScore));
    }
    if (budget >= floor) {
      return Math.round(10 + (budget - floor) / (midpoint - floor) * (midpointScore - 10));
    }
    return Math.round(Math.max(3, budget / floor * 10));
  }

  function getBenchmark(role, city) {
    if (!Object.hasOwn(DATA, role) || !Object.hasOwn(DATA[role].cities, city)) {
      throw new RangeError('Unsupported role or city.');
    }
    return DATA[role].cities[city];
  }

  const api = { DATA, METADATA, calculateScore, getBenchmark };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TalentSupply = api;
})(globalThis);