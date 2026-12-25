// Shared by the website and the MCP server. Holds no salary figures: every
// number comes from data/benchmarks.json, with its source page.
(function (root) {
  'use strict';
  const ROLES = ['Machine Learning Engineer', 'Backend Engineer (Node.js)', 'Product Manager',
    'Data Scientist', 'DevOps / SRE', 'Frontend Engineer (React)', 'iOS Developer',
    'Sales Manager (B2B SaaS)', 'UI/UX Designer'];
  const CITIES = ['Bangalore', 'Hyderabad', 'Pune', 'Delhi NCR', 'Mumbai', 'Chennai', 'Kolkata'];

  function compare(data, role, city, budget) {
    if (!ROLES.includes(role) || !CITIES.includes(city)) throw new RangeError('Unsupported role or city.');
    if (!Number.isFinite(budget) || budget <= 0) throw new RangeError('Budget must be greater than zero, in LPA.');
    const e = data?.roles?.[role]?.cities?.[city];
    if (!e || !(e.average > 0)) return { role, city, budget_lpa: budget, average_lpa: null, difference_percent: null };
    return {
      role, city, budget_lpa: budget, average_lpa: e.average,
      difference_percent: Math.round((budget / e.average - 1) * 100),
      source_title: e.source_title, source_url: e.source_url,
    };
  }
  const api = { ROLES, CITIES, compare };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TalentSupply = api;
})(globalThis);
