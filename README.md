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

- All salary bands, pool counts, and score caps are **illustrative, unverified
  assumptions**, not live observations or sourced benchmarks.
- No candidate database, profile scan, or job-board connection exists.
- No trained model, probability calibration, or demonstrated accuracy exists.
- Seniority, skills, employer reputation, working arrangements, and hiring time
  horizons are not modeled. Validate inputs before real hiring decisions.
- This independent project does not imply affiliation with or access to TSI,
  GoodSpace, or any recruitment platform.

## MCP Server

This repository includes a local stdio MCP server (`mcp/server.mjs`) backed by
`model.js`. It runs locally with no network calls, database, API keys, or
telemetry.

### Setup (`npx`)

> **Note:** The `npx -y talent-supply-index-mcp` setup below works **only after**
> the package is published to npm.

#### Claude Desktop

Add this to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "talent-supply-index": {
      "command": "npx",
      "args": ["-y", "talent-supply-index-mcp"]
    }
  }
}