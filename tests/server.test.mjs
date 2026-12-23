import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const DISCLAIMER =
  'Illustrative, unverified demo data. The score is a planning heuristic, not a hiring probability. Candidate pool does not affect the score.';

const serverPath = fileURLToPath(new URL('../mcp/server.mjs', import.meta.url));

let client;
let transport;

before(async () => {
  client = new Client({
    name: 'talent-supply-index-test-client',
    version: '0.2.0',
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
    assert.equal(result.structuredContent.disclaimer, DISCLAIMER);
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
    if (tool.name !== 'get_live_open_jobs') {
      assert.match(tool.description ?? '', /illustrative/i);
    }
  }

  const listResult = parseToolResult(
    await client.callTool({ name: 'list_roles_and_cities', arguments: {} })
  );
  assert.equal(listResult.roles.length, 9);
  assert.equal(listResult.cities.length, 7);
});

test('score_hiring_feasibility matches expected Bangalore ML Engineer benchmarks', async () => {
  const cases = [
    { budget: 30, score: 33, verdict: 'Difficult' },
    { budget: 10, score: 5, verdict: 'Difficult' },
    { budget: 38, score: 55, verdict: 'Moderate' },
    { budget: 100, score: 90, verdict: 'Strong' },
  ];

  for (const tc of cases) {
    const data = parseToolResult(
      await client.callTool({
        name: 'score_hiring_feasibility',
        arguments: {
          role: 'Machine Learning Engineer',
          city: 'Bangalore',
          budget_lpa: tc.budget,
        },
      })
    );
    assert.equal(data.role, 'Machine Learning Engineer');
    assert.equal(data.city, 'Bangalore');
    assert.equal(data.budget_lpa, tc.budget);
    assert.equal(data.score, tc.score);
    assert.equal(data.verdict, tc.verdict);
    assert.deepEqual(data.salary_band_lpa, { floor: 22, midpoint: 38, top: 65 });
    assert.equal(data.max_score_for_city, 90);
    assert.equal(data.illustrative_pool, 4200);
  }
});

test('compare_cities returns expected order and scores for ML Engineer at 30 LPA', async () => {
  const data = parseToolResult(
    await client.callTool({
      name: 'compare_cities',
      arguments: {
        role: 'Machine Learning Engineer',
        budget_lpa: 30,
      },
    })
  );

  assert.equal(data.role, 'Machine Learning Engineer');
  assert.equal(data.budget_lpa, 30);

  const summary = data.results.map((r) => [r.city, r.score]);
  assert.deepEqual(summary, [
    ['Chennai', 49],
    ['Kolkata', 45],
    ['Hyderabad', 42],
    ['Pune', 36],
    ['Bangalore', 33],
    ['Delhi NCR', 33],
    ['Mumbai', 27],
  ]);
});

test('invalid inputs return MCP errors and the server keeps running', async () => {
  await assertToolError('score_hiring_feasibility', {
    role: 'Machine Learning Engineer',
    city: 'Bangalore',
    budget_lpa: 0,
  });
  await assertToolError('score_hiring_feasibility', {
    role: 'Machine Learning Engineer',
    city: 'Bangalore',
    budget_lpa: -1,
  });
  await assertToolError('score_hiring_feasibility', {
    role: 'Unknown Role',
    city: 'Bangalore',
    budget_lpa: 30,
  });
  await assertToolError('score_hiring_feasibility', {
    role: 'Machine Learning Engineer',
    city: 'Unknown City',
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
  assert.equal(stillAlive.score, 33);
});

test('get_live_open_jobs returns an MCP error when SERPAPI_API_KEY is missing', async () => {
  if (process.env.SERPAPI_API_KEY) return;
  await assertToolError('get_live_open_jobs', {
    role: 'Machine Learning Engineer',
    city: 'Bangalore',
    limit: 3,
  });
});