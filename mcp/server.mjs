#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';
import model from '../model.js';

const { DATA, METADATA, calculateScore, getBenchmark } = model;

const UPDATED_DATE = METADATA?.updated_at
  ? METADATA.updated_at.slice(0, 10)
  : 'unverified';

const DISCLAIMER =
  METADATA?.live_count > 0
    ? `Unverified estimate from search snippets (${METADATA.source}; refreshed ${UPDATED_DATE}; ${METADATA.live_count} unverified estimates from search snippets, ${METADATA.fallback_count} illustrative fallback). The score is a planning heuristic, not a hiring probability. Candidate pool sizes and score caps are illustrative.`
    : 'Illustrative, unverified demo data. The score is a planning heuristic, not a hiring probability. Candidate pool does not affect the score.';

function getDataLabel(status) {
  return status === 'live'
    ? 'Unverified estimate from search snippets'
    : 'Illustrative fallback';
}

const ROLES = Object.keys(DATA);
const CITIES = [
  ...new Set(Object.values(DATA).flatMap((role) => Object.keys(role.cities))),
].sort();

const RoleSchema = z.enum(ROLES);
const CitySchema = z.enum(CITIES);
const BudgetLpaSchema = z
  .number()
  .finite()
  .positive()
  .describe('Hiring budget in INR lakhs per annum (LPA). Must be a finite number greater than 0.');
const VerdictSchema = z.enum(['Strong', 'Moderate', 'Difficult']);

function getVerdict(score) {
  if (score >= 70) return 'Strong';
  if (score >= 40) return 'Moderate';
  return 'Difficult';
}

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
  const server = new McpServer({
    name: 'talent-supply-index',
    version: '0.3.0',
  });

  server.registerTool(
    'list_roles_and_cities',
    {
      description:
        'List all supported roles and Indian cities in the Talent Supply Index dataset along with benchmark freshness metadata.',
      annotations: {
        readOnlyHint: true,
      },
      outputSchema: z.object({
        roles: z.array(z.string()),
        cities: z.array(z.string()),
        updated_at: z.string().nullable(),
        disclaimer: z.string(),
      }),
    },
    async () => {
      return makeSuccessResult({
        roles: ROLES,
        cities: CITIES,
        updated_at: METADATA?.updated_at ?? null,
        disclaimer: DISCLAIMER,
      });
    }
  );

  server.registerTool(
    'score_hiring_feasibility',
    {
      description:
        'Calculate a Hiring Feasibility Score (0 to 100) and salary band for a role, city, and budget in INR LPA using unverified estimates from search snippets (or illustrative fallback defaults).',
      annotations: {
        readOnlyHint: true,
      },
      inputSchema: z.object({
        role: RoleSchema.describe('Role name from the dataset.'),
        city: CitySchema.describe('Indian city name from the dataset.'),
        budget_lpa: BudgetLpaSchema,
      }),
      outputSchema: z.object({
        role: z.string(),
        city: z.string(),
        budget_lpa: z.number(),
        score: z.number().int(),
        verdict: VerdictSchema,
        salary_band_lpa: z.object({
          floor: z.number(),
          midpoint: z.number(),
          top: z.number(),
        }),
        max_score_for_city: z.number().int(),
        data_status: z.string(),
        data_label: z.string(),
        source_url: z.string().nullable(),
        updated_at: z.string().nullable(),
        disclaimer: z.string(),
      }),
    },
    async ({ role, city, budget_lpa }) => {
      try {
        const benchmark = getBenchmark(role, city);
        const score = calculateScore(budget_lpa, benchmark);
        const [floor, midpoint, top] = benchmark.salary;

        return makeSuccessResult({
          role,
          city,
          budget_lpa,
          score,
          verdict: getVerdict(score),
          salary_band_lpa: { floor, midpoint, top },
          max_score_for_city: Math.round(benchmark.scoreCap * 100),
          data_status: benchmark.status ?? 'fallback',
          data_label: getDataLabel(benchmark.status),
          source_url: benchmark.source_url ?? null,
          updated_at: METADATA?.updated_at ?? null,
          disclaimer: DISCLAIMER,
        });
      } catch (err) {
        return makeErrorResult(err instanceof Error ? err.message : String(err));
      }
    }
  );

  server.registerTool(
    'compare_cities',
    {
      description:
        'Compare Hiring Feasibility Scores across all supported Indian cities for a role and budget in INR LPA using unverified estimates from search snippets (or illustrative fallback defaults).',
      annotations: {
        readOnlyHint: true,
      },
      inputSchema: z.object({
        role: RoleSchema.describe('Role name from the dataset.'),
        budget_lpa: BudgetLpaSchema,
      }),
      outputSchema: z.object({
        role: z.string(),
        budget_lpa: z.number(),
        updated_at: z.string().nullable(),
        results: z.array(
          z.object({
            city: z.string(),
            score: z.number().int(),
            verdict: VerdictSchema,
            salary_midpoint_lpa: z.number(),
            data_status: z.string(),
            data_label: z.string(),
          })
        ),
        disclaimer: z.string(),
      }),
    },
    async ({ role, budget_lpa }) => {
      try {
        const roleCities = Object.keys(DATA[role].cities);
        const results = roleCities
          .map((city) => {
            const benchmark = getBenchmark(role, city);
            const score = calculateScore(budget_lpa, benchmark);
            return {
              city,
              score,
              verdict: getVerdict(score),
              salary_midpoint_lpa: benchmark.salary[1],
              data_status: benchmark.status ?? 'fallback',
              data_label: getDataLabel(benchmark.status),
            };
          })
          .sort((a, b) => b.score - a.score || a.city.localeCompare(b.city, 'en'));

        return makeSuccessResult({
          role,
          budget_lpa,
          updated_at: METADATA?.updated_at ?? null,
          results,
          disclaimer: DISCLAIMER,
        });
      } catch (err) {
        return makeErrorResult(err instanceof Error ? err.message : String(err));
      }
    }
  );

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
          location: `${city}, India`,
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