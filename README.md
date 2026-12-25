# Placable — Salary budget checker

Compares a hiring budget with the average salary reported for 9 roles in 7 Indian
cities, linking each source page. No estimates are added: a pair without a matching
page shows "No reliable data".

## Refresh data

Set `SERPAPI_API_KEY`, run `npm run refresh-data`, and commit `data/benchmarks.json`.

## MCP tools
## Use it in Claude Desktop or Cursor

Add this to `claude_desktop_config.json` (Claude Desktop) or `.cursor/mcp.json` (Cursor), then restart the app. Requires Node.js 20 or later.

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

The salary tools need no key. `SERPAPI_API_KEY` is only needed for `get_live_open_jobs`, so remove the `env` block if you don't have one.

## About the data

Averages are as reported on AmbitionBox or Glassdoor pages, read from search snippets and not independently verified. They mix all experience levels and are not a hiring probability.

`list_roles_and_cities`, `compare_budget_to_average`, `compare_cities`, `get_live_open_jobs`.
