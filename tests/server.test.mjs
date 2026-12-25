import test from 'node:test';
import assert from 'node:assert';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

test('MCP tools respond', async () => {
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp/server.mjs'] }));
  try {
    const { tools } = await client.listTools();
    assert.equal(tools.length, 4);
    const one = await client.callTool({ name: 'compare_budget_to_average', arguments: { role: 'Product Manager', city: 'Pune', budget_lpa: 20 } });
    assert.ok(!one.isError);
    const all = await client.callTool({ name: 'compare_cities', arguments: { role: 'Product Manager', budget_lpa: 20 } });
    assert.equal(all.structuredContent.results.length, 7);
  } finally {
    await client.close();
  }
});
