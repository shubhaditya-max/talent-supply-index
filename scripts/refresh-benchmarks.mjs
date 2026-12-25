#!/usr/bin/env node
// Records the average salary a role-and-city page reports. Nothing is estimated.
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import model from '../model.js';

const OUT = new URL('../data/benchmarks.json', import.meta.url);
const CACHE = new URL('../.cache/serp/', import.meta.url);

// Job title used on salary pages, where it differs from our role name
const TERMS = {
  'Backend Engineer (Node.js)': 'Node.js Developer', 'DevOps / SRE': 'DevOps Engineer',
  'Frontend Engineer (React)': 'React Developer', 'Sales Manager (B2B SaaS)': 'B2B Sales Manager',
  'UI/UX Designer': 'UI UX Designer',
};
const TITLES = {
  'Backend Engineer (Node.js)': 'Node[. ]?(js)? (Backend )?Developer',
  'DevOps / SRE': 'DevOps Engineer', 'Frontend Engineer (React)': 'React(\\.?js)? Developer',
  'iOS Developer': 'iOS Developer', 'Sales Manager (B2B SaaS)': 'B2B Sales Manager',
  'UI/UX Designer': 'UI ?[/&]? ?UX Designer',
};
const CITY = { Bangalore: '(Bangalore|Bengaluru)', 'Delhi NCR': '(New Delhi|Delhi(.NCR)?)' };

export function pickAverage(results, role, city) {
  const title = new RegExp(`^${TITLES[role] ?? role} salar(y|ies) in ${CITY[city] ?? city}\\b`, 'i');
  const found = [];
  for (const r of results) {
    let url;
    try { url = new URL(r.link); } catch { continue; }
    const ambitionbox = /(^|\.)ambitionbox\.com$/.test(url.hostname) && url.pathname.startsWith('/profile/');
    const glassdoor = /(^|\.)glassdoor\.co\.in$/.test(url.hostname) && url.pathname.startsWith('/Salaries/');
    if (!(ambitionbox || glassdoor) || !title.test(r.title ?? '')) continue;
    const m = (r.snippet ?? '').match(/average salary (?:for|of) [^₹]{0,90}₹\s*([\d,.]+)\s*(Lakhs?)?[^.]{0,20}?per year/i);
    if (!m) continue;
    const n = Number(m[1].replaceAll(',', ''));
    const average = m[2] ? n : n / 100000;
    if (average >= 1 && average <= 200) {
      found.push({ average, source_title: r.title, source_url: r.link, rank: ambitionbox ? 0 : 1 });
    }
  }
  if (!found.length) return null;
  const { rank, ...best } = found.sort((a, b) => a.rank - b.rank)[0];
  return best;
}

async function search(apiKey, term, city) {
  const file = new URL(`${term}-${city}`.replace(/[^a-z0-9]+/gi, '-') + '.json', CACHE);
  try { return JSON.parse(await fs.readFile(file, 'utf8')).results; } catch { /* not cached */ }
  const params = new URLSearchParams({
    engine: 'google', q: `"${term}" salary in ${city} India site:ambitionbox.com OR site:glassdoor.co.in`,
    gl: 'in', hl: 'en', google_domain: 'google.co.in', api_key: apiKey,
  });
  const res = await fetch(`https://serpapi.com/search.json?${params}`);
  const data = await res.json();
  if (!res.ok || data.error) throw new Error(data.error ?? `HTTP ${res.status}`);
  const results = (data.organic_results ?? []).map(({ title, link, snippet }) => ({ title, link, snippet }));
  await fs.mkdir(CACHE, { recursive: true });
  await fs.writeFile(file, JSON.stringify({ results }));
  return results;
}

async function main() {
  const apiKey = process.env.SERPAPI_API_KEY;
  if (!apiKey) throw new Error('SERPAPI_API_KEY environment variable is required.');
  const output = { updated_at: new Date().toISOString(), roles: {} };
  let found = 0;
  for (const role of model.ROLES) {
    output.roles[role] = { cities: {} };
    for (const city of model.CITIES) {
      const match = pickAverage(await search(apiKey, TERMS[role] ?? role, city), role, city);
      if (match) { output.roles[role].cities[city] = match; found++; }
      console.log(`${role} — ${city}: ${match ? `${match.average} LPA` : 'no reliable data'}`);
    }
  }
  await fs.mkdir(new URL('.', OUT), { recursive: true });
  await fs.writeFile(OUT, JSON.stringify(output, null, 2));
  console.log(`\nSaved. ${found} of ${model.ROLES.length * model.CITIES.length} pairs have a reported average.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => { console.error(`Stopped, nothing written: ${err.message}`); process.exitCode = 1; });
}
