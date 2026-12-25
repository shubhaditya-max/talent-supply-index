#!/usr/bin/env node
import fs from 'node:fs';
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';
import model from '../model.js';

const { ROLES, CITIES, compare } = model;

let data = null;
try {
  data = JSON.parse(fs.readFileSync(new URL('../data/benchmarks.json', import.meta.url), 'utf8'));
} catch {
  // Every pair then reports no reliable data
}

const NOTE = 'Average salary as reported on the linked AmbitionBox or Glassdoor page, read from a search snippet and not independently verified. Mixes all experience levels. null means no reliable data. Not a hiring probability.';
const Row = z.object({
  role: z.string(), city: z.string(), budget_lpa: z.number(),
  average_lpa: z.number().nullable(), difference_percent: z.number().int().nullable(),
  source_title: z.string().optional(), source_url: z.string().optional(),
});
const Role = z.enum(ROLES);
const Budget = z.number().finite().positive().describe('Budget in INR lakhs per annum.');

function makeSuccessResult(output) {
  return {
    content: [{ type: 'text', text: JSON.stringify(output) }],
    structuredContent: output,
  };
}

function makeErrorResult(message) {
  return {
    content: [{ type: 'text', text: message }],
    isError: true,
  };
}

function createServer() {
  const server = new McpServer({ name: 'talent-supply-index', version: '0.3.0' });

  server.registerTool('list_roles_and_cities', {
    description: 'List supported roles and Indian cities.',
    annotations: { readOnlyHint: true },
    outputSchema: z.object({ roles: z.array(z.string()), cities: z.array(z.string()), updated_at: z.string().nullable(), note: z.string() }),
  }, async () => makeSuccessResult({ roles: ROLES, cities: CITIES, updated_at: data?.updated_at ?? null, note: NOTE }));

  server.registerTool('compare_budget_to_average', {
    description: 'Compare a budget with the reported average salary for a role and city.',
    annotations: { readOnlyHint: true },
    inputSchema: z.object({ role: Role, city: z.enum(CITIES), budget_lpa: Budget }),
    outputSchema: Row.extend({ note: z.string() }),
  }, async ({ role, city, budget_lpa }) => makeSuccessResult({ ...compare(data, role, city, budget_lpa), note: NOTE }));

  server.registerTool('compare_cities', {
    description: 'Compare a budget with the reported average in every supported city.',
    annotations: { readOnlyHint: true },
    inputSchema: z.object({ role: Role, budget_lpa: Budget }),
    outputSchema: z.object({ results: z.array(Row), note: z.string() }),
  }, async ({ role, budget_lpa }) => makeSuccessResult({ results: CITIES.map((city) => compare(data, role, city, budget_lpa)), note: NOTE }));

  server.registerTool(
    'get_live_open_jobs',
    {
      description:
        'Fetch live open job listings in India from Google Jobs via SerpApi (requires SERPAPI_API_KEY environment variable). Returns real hiring companies, titles, posted time, and apply links.',
      annotations: {
        readOnlyHint: true,
        openWorldHint: true,
      },
      inputSchema: z.object({
        role: z
          .string()
          .min(2)
          .describe('Job title or role to search for (e.g., "Machine Learning Engineer").'),
        city: z
          .string()
          .min(2)
          .describe('Indian city to search in (e.g., "Bangalore", "Delhi NCR", "Mumbai").'),
        limit: z
          .number()
          .int()
          .min(1)
          .max(10)
          .default(5)
          .describe('Number of live listings to return (1 to 10).'),
      }),
      outputSchema: z.object({
        role: z.string(),
        city: z.string(),
        source: z.string(),
        fetched_at: z.string(),
        count: z.number().int(),
        jobs: z.array(
          z.object({
            title: z.string(),
            company: z.string(),
            location: z.string(),
            via: z.string().nullable(),
            posted_at: z.string().nullable(),
            schedule_type: z.string().nullable(),
            salary: z.string().nullable(),
            apply_link: z.string().nullable(),
          })
        ),
      }),
    },
    async ({ role, city, limit }) => {
      const apiKey = process.env.SERPAPI_API_KEY;
      if (!apiKey) {
        return makeErrorResult(
          'SERPAPI_API_KEY environment variable is not set. Add your free SerpApi key to your MCP client env config to fetch live open jobs.'
        );
      }

      try {
        const params = new URLSearchParams({
          engine: 'google_jobs',
          q: role,
          location: city === 'Delhi NCR' ? 'Delhi,Delhi,India' : `${city}, India`,
          gl: 'in',
          hl: 'en',
          api_key: apiKey,
        });

        const res = await fetch(`https://serpapi.com/search.json?${params.toString()}`);
        if (!res.ok) {
          return makeErrorResult(`SerpApi HTTP error: ${res.status} ${res.statusText}`);
        }

        const data = await res.json();
        if (data.error) {
          return makeErrorResult(`SerpApi error: ${data.error}`);
        }

        const rawJobs = Array.isArray(data.jobs_results) ? data.jobs_results.slice(0, limit) : [];
        const jobs = rawJobs.map((job) => ({
          title: job.title ?? 'Untitled role',
          company: job.company_name ?? 'Unknown company',
          location: job.location ?? `${city}, India`,
          via: job.via ?? null,
          posted_at: job.detected_extensions?.posted_at ?? null,
          schedule_type: job.detected_extensions?.schedule_type ?? null,
          salary: job.detected_extensions?.salary ?? null,
          apply_link: job.apply_options?.[0]?.link ?? job.share_link ?? null,
        }));

        return makeSuccessResult({
          role,
          city,
          source: 'Google Jobs via SerpApi',
          fetched_at: new Date().toISOString(),
          count: jobs.length,
          jobs,
        });
      } catch (err) {
        return makeErrorResult(err instanceof Error ? err.message : String(err));
      }
    }
  );

  return server;
}

serveStdio(createServer);
console.error('talent-supply-index MCP server running on stdio');