#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import model from '../model.js';

const { DATA } = model;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, '../data/benchmarks.json');

const apiKey = process.env.SERPAPI_API_KEY;
if (!apiKey) {
  console.error('Error: SERPAPI_API_KEY environment variable is required.');
  process.exit(1);
}

// Optional: pass --limit=3 to test on 3 pairs before spending 63 credits
const limitArg = process.argv.find((a) => a.startsWith('--limit='));
const MAX_CALLS = limitArg ? Number(limitArg.split('=')[1]) : Infinity;

function extractLpaValues(text) {
  if (!text) return [];
  const values = [];

  // Match patterns like "₹ 12.5 Lakhs", "15L", "22.0 LPA", "12 - 35 Lakhs"
  const rangeRegex =
    /(?:₹|INR|Rs\.?)?\s*(\d{1,2}(?:\.\d{1,2})?)\s*(?:L|Lakhs?|LPA)?\s*(?:-|to|–)\s*(?:₹|INR|Rs\.?)?\s*(\d{1,2}(?:\.\d{1,2})?)\s*(?:L\b|Lakhs?|LPA)/gi;
  for (const match of text.matchAll(rangeRegex)) {
    const low = parseFloat(match[1]);
    const high = parseFloat(match[2]);
    if (low >= 2 && low <= 150 && high >= low && high <= 200) {
      values.push(low, high);
    }
  }

  // Match single values like "Average salary is ₹ 24.5 Lakhs" or "₹28L/yr"
  const singleRegex = /(?:₹|INR|Rs\.?)\s*(\d{1,2}(?:\.\d{1,2})?)\s*(?:L\b|Lakhs?|LPA)/gi;
  for (const match of text.matchAll(singleRegex)) {
    const val = parseFloat(match[1]);
    if (val >= 2 && val <= 150) {
      values.push(val);
    }
  }

  return values;
}

function deriveBand(values) {
  if (values.length < 2) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const floor = Math.round(sorted[Math.floor(sorted.length * 0.15)]);
  const midpoint = Math.round(sorted[Math.floor(sorted.length * 0.5)]);
  const top = Math.round(sorted[Math.floor(sorted.length * 0.85)]);

  // Ensure strictly increasing band for model.js math
  const safeMid = Math.max(midpoint, floor + 2);
  const safeTop = Math.max(top, safeMid + 3);
  return [floor, safeMid, safeTop];
}

async function fetchSalaryBand(role, city) {
  const query = `"${role}" salary in ${city} India site:ambitionbox.com OR site:glassdoor.co.in`;
  const params = new URLSearchParams({
    engine: 'google',
    q: query,
    gl: 'in',
    hl: 'en',
    google_domain: 'google.co.in',
    api_key: apiKey,
  });

  const res = await fetch(`https://serpapi.com/search.json?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`SerpApi HTTP ${res.status}: ${res.statusText}`);
  }
  const data = await res.json();
  if (data.error) {
    throw new Error(`SerpApi error: ${data.error}`);
  }

  const texts = [];
  if (data.answer_box?.snippet) texts.push(data.answer_box.snippet);
  if (data.answer_box?.answer) texts.push(data.answer_box.answer);

  const sources = [];
  for (const r of (data.organic_results || []).slice(0, 5)) {
    if (r.snippet) texts.push(r.snippet);
    if (r.title) texts.push(r.title);
    if (r.link) sources.push(r.link);
  }

  const values = texts.flatMap(extractLpaValues);
  const band = deriveBand(values);

  return {
    band,
    sample_count: values.length,
    source_url: sources[0] ?? null,
    snippet: data.organic_results?.[0]?.snippet ?? null,
  };
}

async function main() {
  const output = {
    updated_at: new Date().toISOString(),
    source: 'Public Indian salary benchmarks (AmbitionBox / Glassdoor via SerpApi)',
    roles: {},
  };

  let calls = 0;
  let liveCount = 0;
  let fallbackCount = 0;

  for (const [role, roleData] of Object.entries(DATA)) {
    output.roles[role] = { cities: {} };

    for (const [city, existing] of Object.entries(roleData.cities)) {
      if (calls >= MAX_CALLS) {
        output.roles[role].cities[city] = {
          salary: existing.salary,
          scoreCap: existing.scoreCap,
          status: 'skipped_limit',
        };
        continue;
      }

      calls++;
      process.stdout.write(`[${calls}] Fetching ${role} — ${city}... `);

      try {
        const result = await fetchSalaryBand(role, city);
        if (result.band) {
          liveCount++;
          console.log(`OK -> ${JSON.stringify(result.band)} LPA (${result.sample_count} values)`);
          output.roles[role].cities[city] = {
            salary: result.band,
            scoreCap: existing.scoreCap,
            status: 'live',
            source_url: result.source_url,
          };
        } else {
          fallbackCount++;
          console.log(`FALLBACK -> ${JSON.stringify(existing.salary)} LPA`);
          output.roles[role].cities[city] = {
            salary: existing.salary,
            scoreCap: existing.scoreCap,
            status: 'fallback',
            source_url: result.source_url,
          };
        }
      } catch (err) {
        fallbackCount++;
        console.log(`ERROR (${err.message}) -> FALLBACK`);
        output.roles[role].cities[city] = {
          salary: existing.salary,
          scoreCap: existing.scoreCap,
          status: 'error_fallback',
        };
      }

      // Small delay to stay polite on rate limits
      await new Promise((r) => setTimeout(r, 300));
    }
  }

  await fs.mkdir(path.dirname(OUT_PATH), { recursive: true });
  await fs.writeFile(OUT_PATH, JSON.stringify(output, null, 2), 'utf8');

  console.log(`\nSaved ${OUT_PATH}`);
  console.log(`Summary: ${liveCount} live, ${fallbackCount} fallback, ${calls} SerpApi calls used.`);
}

main();