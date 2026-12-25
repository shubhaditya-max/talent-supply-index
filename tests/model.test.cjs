const test = require('node:test');
const assert = require('node:assert');
const { compare } = require('../model.js');

const data = { roles: { 'Product Manager': { cities: { Pune: { average: 20, source_title: 't', source_url: 'https://x' } } } } };

test('compares a budget with the reported average', () => {
  assert.equal(compare(data, 'Product Manager', 'Pune', 25).difference_percent, 25);
});
test('missing or old-format data is never filled in', () => {
  const old = { roles: { 'Product Manager': { cities: { Pune: { salary: [1, 2, 3] } } } } };
  for (const d of [null, old]) assert.equal(compare(d, 'Product Manager', 'Pune', 25).average_lpa, null);
});
test('accepts only the matching role and city page', async () => {
  const { pickAverage } = await import('../scripts/refresh-benchmarks.mjs');
  const page = (title, path, amount) => ({ title, link: `https://www.ambitionbox.com${path}`,
    snippet: `The average salary for a Machine Learning Engineer in Pune is ₹${amount} Lakhs per year (₹87.3k per month).` });
  const results = [
    page('Senior Machine Learning Engineer salaries in Pune', '/profile/a', 21),
    page('Data Scientist and Machine Learning Engineer salaries in Pune', '/profile/b', 11),
    page('Machine Learning Engineer Tensorflow Jobs in Pune', '/jobs/c', 9),
    page('Machine Learning Engineer salaries in Pune (Updated 2026)', '/profile/d', 10.5),
  ];
  assert.equal(pickAverage(results, 'Machine Learning Engineer', 'Pune').average, 10.5);
  assert.equal(pickAverage(results.slice(0, 3), 'Machine Learning Engineer', 'Pune'), null);
  const gd = { title: 'Machine Learning Engineer salaries in Bangalore - Glassdoor', link: 'https://www.glassdoor.co.in/Salaries/x.htm',
    snippet: 'The average salary for a Machine Learning Engineer is ₹12,00,000 per year or ₹577 per hour in Bangalore.' };
  assert.equal(pickAverage([gd], 'Machine Learning Engineer', 'Bangalore').average, 12);
});
