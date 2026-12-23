#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';
import model from '../model.js';

const { DATA, calculateScore, getBenchmark } = model;

const DISCLAIMER =
  'Illustrative, unverified demo data. The score is a planning heuristic, not a hiring probability. Candidate pool does not affect the score.';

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
    version: '0.1.0',
  });

  server.registerTool(
    'list_roles_and_cities',
    {
      description:
        'List all supported roles and Indian cities in the illustrative, unverified Talent Supply Index demo dataset.',
      annotations: {
        readOnlyHint: true,
      },
      outputSchema: z.object({
        roles: z.array(z.string()),
        cities: z.array(z.string()),
        disclaimer: z.string(),
      }),
    },
    async () => {
      return makeSuccessResult({
        roles: ROLES,
        cities: CITIES,
        disclaimer: DISCLAIMER,
      });
    }
  );

  server.registerTool(
    'score_hiring_feasibility',
    {
      description:
        'Calculate an illustrative Hiring Feasibility Score (0 to 100) and salary band for a role, city, and budget in INR LPA using unverified demo data.',
      annotations: {
        readOnlyHint: true,
      },
      inputSchema: z.object({
        role: RoleSchema.describe('Role name from the illustrative dataset.'),
        city: CitySchema.describe('Indian city name from the illustrative dataset.'),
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
        illustrative_pool: z.number().int(),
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
          illustrative_pool: benchmark.pool,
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
        'Compare illustrative Hiring Feasibility Scores across all supported Indian cities for a role and budget in INR LPA using unverified demo data.',
      annotations: {
        readOnlyHint: true,
      },
      inputSchema: z.object({
        role: RoleSchema.describe('Role name from the illustrative dataset.'),
        budget_lpa: BudgetLpaSchema,
      }),
      outputSchema: z.object({
        role: z.string(),
        budget_lpa: z.number(),
        results: z.array(
          z.object({
            city: z.string(),
            score: z.number().int(),
            verdict: VerdictSchema,
            salary_midpoint_lpa: z.number(),
            illustrative_pool: z.number().int(),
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
              illustrative_pool: benchmark.pool,
            };
          })
          .sort((a, b) => b.score - a.score || a.city.localeCompare(b.city, 'en'));

        return makeSuccessResult({
          role,
          budget_lpa,
          results,
          disclaimer: DISCLAIMER,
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