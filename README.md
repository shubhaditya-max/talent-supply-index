# Placable — Salary budget checker

Compares a hiring budget with the average salary reported for 9 roles in 7 Indian
cities, linking each source page. No estimates are added: a pair without a matching
page shows "No reliable data".

## Refresh data

Set `SERPAPI_API_KEY`, run `npm run refresh-data`, and commit `data/benchmarks.json`.

## MCP tools

`list_roles_and_cities`, `compare_budget_to_average`, `compare_cities`, `get_live_open_jobs`.
