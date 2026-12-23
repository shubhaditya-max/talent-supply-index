# Talent Supply Index — Hiring Feasibility Demo

An independent planning demo comparing budgets across 9 roles and 7 Indian
cities. It returns a **Hiring Feasibility Score out of 100**, not a hiring
probability or a prediction of time to fill.

## Run the website

Clone or download this repository and open `index.html` in a browser. Keep
`model.js` beside it. No backend, API key, paid service, or build step is needed.
Google Fonts is optional; the page has local font fallbacks.

## Scoring method

`model.js` owns both the illustrative data and the calculation. For a positive
budget `b`, salary floor `f`, midpoint `m`, top `t`, and city score cap `c`
on a 0–100 scale, let `h = min(55, c)`. Salaries are INR lakhs per annum (LPA).

| Budget | Score before rounding |
| --- | --- |
| Below floor | `max(3, 10 × b / f)` |
| Floor to midpoint | `10 + (b − f) / (m − f) × (h − 10)` |
| Midpoint to top | `h + (b − m) / (t − m) × (c − h)` |
| At or above top | `c` |

Scores round to the nearest integer: 70 or more is Strong, 40–69 Moderate,
and below 40 Difficult. These labels describe the heuristic only.
The midpoint is capped so increasing the budget never lowers the score.

Example: ML Engineer in Bangalore at ₹30 LPA scores **33/100**, using the
illustrative ₹22/38/65 LPA band and a cap of 90.

The score, salary panel, and suggestions use the same city-specific band.
Candidate pools are display-only assumptions and do not affect the score.
Employer competition is not modeled. The former README's 40% supply + 40%
salary + 20% demand formula is not the website's model.

## Data and limitations

- All salary bands, pool counts, and score caps in `model.js` are **illustrative,
  unverified assumptions**, not live observations or sourced benchmarks.
- No candidate database, profile scan, or trained probability model exists.
- Seniority, skills, employer reputation, working arrangements, and hiring time
  horizons are not modeled. Validate inputs before real hiring decisions.
- The optional `get_live_open_jobs` tool queries Google Jobs via SerpApi only
  when you provide your own `SERPAPI_API_KEY` environment variable.
- This independent project does not imply affiliation with or access to TSI,
  GoodSpace, or any recruitment platform.

## MCP Server

This repository includes a local stdio MCP server (`mcp/server.mjs`) backed by
`model.js`. The three scoring tools run 100% locally with no API keys. The
optional fourth tool (`get_live_open_jobs`) fetches live Indian job listings
using your own free SerpApi key.

### Setup (`npx`)

#### Claude Desktop

Add this to your `claude_desktop_config.json` (the `env` block is optional and
only needed for `get_live_open_jobs`):

```json
{
  "mcpServers": {
    "talent-supply-index": {
      "command": "npx",
      "args": ["-y", "talent-supply-index-mcp"],
      "env": {
        "SERPAPI_API_KEY": "your_optional_serpapi_key"
      }
    }
  }
}
```

#### Cursor

Add this to your `.cursor/mcp.json` (or global Cursor MCP settings):

```json
{
  "mcpServers": {
    "talent-supply-index": {
      "command": "npx",
      "args": ["-y", "talent-supply-index-mcp"],
      "env": {
        "SERPAPI_API_KEY": "your_optional_serpapi_key"
      }
    }
  }
}
```

### Available tools

1. **`list_roles_and_cities`** — Lists the 9 supported roles and 7 Indian cities (illustrative data).
   - Example input: `{}`
   - Example output: `roles`, `cities`, and `disclaimer`.

2. **`score_hiring_feasibility`** — Returns the illustrative score, verdict, salary band, city cap, and display-only pool for one role, city, and budget in INR LPA.
   - Example input: `{"role": "Machine Learning Engineer", "city": "Bangalore", "budget_lpa": 30}`
   - Example output: `score: 33`, `verdict: "Difficult"`, `salary_band_lpa: { floor: 22, midpoint: 38, top: 65 }`, `max_score_for_city: 90`, `illustrative_pool: 4200`, `disclaimer`.

3. **`compare_cities`** — Scores a role and budget across all 7 cities, sorted highest score first (ties broken A–Z by city).
   - Example input: `{"role": "Machine Learning Engineer", "budget_lpa": 30}`
   - Example output: ranked list starting with Chennai (49), Kolkata (45), Hyderabad (42), Pune (36), Bangalore (33), Delhi NCR (33), Mumbai (27), plus `disclaimer`.

4. **`get_live_open_jobs`** — Fetches live open job listings in India from Google Jobs via SerpApi (requires `SERPAPI_API_KEY`).
   - Example input: `{"role": "Machine Learning Engineer", "city": "Bangalore", "limit": 5}`
   - Example output: `source`, `fetched_at`, `count`, and `jobs` (title, company, location, posted_at, salary, apply_link).

## Development checks

With Node.js 20 or later installed:

```sh
npm install
npm test
```

## Publishing

```sh
npm publish
mcp-publisher validate
mcp-publisher login github
mcp-publisher publish
```