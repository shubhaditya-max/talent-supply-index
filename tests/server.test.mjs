import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import model from '../model.js';

const { calculateScore, getBenchmark } = model;
const serverPath = fileURLToPath(new URL('../mcp/server.mjs', import.meta.url));

let client;
let transport;

before(async () => {
  client = new Client({
    name: 'talent-supply-index-test-client',
    version: '0.3.0',
  });
  transport = new StdioClientTransport({
    command: process.execPath,
    args: [serverPath],
  });
  await client.connect(transport);
});

after(async () => {
  if (client) {
    await client.close();
  }
});

function parseToolResult(result, expectDisclaimer = true) {
  assert.notEqual(result.isError, true, 'Expected a successful tool result');
  assert.ok(result.structuredContent, 'Expected structuredContent in tool result');
  assert.ok(Array.isArray(result.content) && result.content.length > 0, 'Expected content array');
  const textBlock = result.content.find((block) => block.type === 'text');
  assert.ok(textBlock, 'Expected a text content block');
  const parsedText = JSON.parse(textBlock.text);
  assert.deepEqual(parsedText, result.structuredContent);
  if (expectDisclaimer) {
    assert.ok(typeof result.structuredContent.disclaimer === 'string');
    assert.ok(result.structuredContent.disclaimer.length > 10);
  }
  return result.structuredContent;
}

async function assertToolError(name, args) {
  let result;
  try {
    result = await client.callTool({ name, arguments: args });
  } catch (err) {
    assert.ok(err instanceof Error);
    return;
  }
  assert.equal(
    result.isError,
    true,
    `Expected MCP error for ${name} with args ${JSON.stringify(args)}`
  );
}

test('lists exactly four read-only tools', async () => {
  const { tools } = await client.listTools();
  assert.equal(tools.length, 4);
  const names = tools.map((t) => t.name).sort();
  assert.deepEqual(names, [
    'compare_cities',
    'get_live_open_jobs',
    'list_roles_and_cities',
    'score_hiring_feasibility',
  ]);
  for (const tool of tools) {
    assert.equal(tool.annotations?.readOnlyHint, true);
  }

  const listResult = parseToolResult(
    await client.callTool({ name: 'list_roles_and_cities', arguments: {} })
  );
  assert.equal(listResult.roles.length, 9);
  assert.equal(listResult.cities.length, 7);
});

test('score_hiring_feasibility matches live model benchmarks for Bangalore ML Engineer', async () => {
  const benchmark = getBenchmark('Machine Learning Engineer', 'Bangalore');
  const [floor, midpoint, top] = benchmark.salary;

  for (const budget of [10, 30, midpoint, 100]) {
    const expectedScore = calculateScore(budget, benchmark);
    const data = parseToolResult(
      await client.callTool({
        name: 'score_hiring_feasibility',
        arguments: {
          role: 'Machine Learning Engineer',
          city: 'Bangalore',
          budget_lpa: budget,
        },
      })
    );
    assert.equal(data.score, expectedScore);
    assert.deepEqual(data.salary_band_lpa, { floor, midpoint, top });
    assert.ok(['live', 'fallback'].includes(data.data_status));
  }
});

test('compare_cities returns 7 cities sorted highest score first', async () => {
  const data = parseToolResult(
    await client.callTool({
      name: 'compare_cities',
      arguments: {
        role: 'Machine Learning Engineer',
        budget_lpa: 30,
      },
    })
  );

  assert.equal(data.results.length, 7);
  for (let i = 1; i < data.results.length; i++) {
    assert.ok(data.results[i - 1].score >= data.results[i].score);
  }
});

test('invalid inputs return MCP errors and the server keeps running', async () => {
  await assertToolError('score_hiring_feasibility', {
    role: 'Machine Learning Engineer',
    city: 'Bangalore',
    budget_lpa: 0,
  });
  await assertToolError('score_hiring_feasibility', {
    role: 'Unknown Role',
    city: 'Bangalore',
    budget_lpa: 30,
  });

  const stillAlive = parseToolResult(
    await client.callTool({
      name: 'score_hiring_feasibility',
      arguments: {
        role: 'Machine Learning Engineer',
        city: 'Bangalore',
        budget_lpa: 30,
      },
    })
  );
  assert.ok(stillAlive.score >= 0 && stillAlive.score <= 100);
});

test('get_live_open_jobs returns an MCP error when SERPAPI_API_KEY is missing', async () => {
  if (process.env.SERPAPI_API_KEY) return;
  await assertToolError('get_live_open_jobs', {
    role: 'Machine Learning Engineer',
    city: 'Bangalore',
    limit: 3,
  });
});