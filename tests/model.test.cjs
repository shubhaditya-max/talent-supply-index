const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { DATA, calculateScore, getBenchmark } = require('../model.js');

test('known example and supported coverage', () => {
  assert.equal(Object.keys(DATA).length, 9);
  for (const role of Object.values(DATA)) assert.equal(Object.keys(role.cities).length, 7);
  assert.equal(calculateScore(30, getBenchmark('Machine Learning Engineer', 'Bangalore')), 33);
});

test('all city scores stay bounded and never fall with rising budgets', () => {
  for (const role of Object.values(DATA)) {
    for (const benchmark of Object.values(role.cities)) {
      const [floor, mid, top] = benchmark.salary;
      assert.ok(0 < floor && floor < mid && mid < top);
      assert.ok(benchmark.scoreCap >= 0.1 && benchmark.scoreCap <= 1);
      assert.equal(calculateScore(floor, benchmark), 10);
      assert.equal(calculateScore(mid, benchmark), Math.round(Math.min(55, benchmark.scoreCap * 100)));
      assert.equal(calculateScore(top, benchmark), Math.round(benchmark.scoreCap * 100));
      let previous = 0;
      for (let budget = 0.25; budget <= top * 2; budget += 0.25) {
        const score = calculateScore(budget, benchmark);
        assert.ok(score >= previous && score <= 100, `Nonmonotonic score at ${budget}`);
        previous = score;
      }
    }
  }
});

test('invalid budgets and unsupported lookups fail explicitly', () => {
  const benchmark = getBenchmark('Machine Learning Engineer', 'Bangalore');
  for (const budget of [0, -1, NaN, Infinity, '30', null]) {
    assert.throws(() => calculateScore(budget, benchmark), RangeError);
  }
  assert.throws(() => getBenchmark('Unknown', 'Bangalore'), RangeError);
  assert.throws(() => getBenchmark('Machine Learning Engineer', 'Unknown'), RangeError);
  assert.throws(() => getBenchmark('__proto__', 'Bangalore'), RangeError);
});

test('browser render uses city bands and clamps low-budget marker', () => {
  const elements = new Map();
  const document = { getElementById(id) {
    if (!elements.has(id)) elements.set(id, { style: {}, innerHTML: '' });
    return elements.get(id);
  } };
  const context = vm.createContext({ document });
  vm.runInContext(fs.readFileSync(require.resolve('../model.js'), 'utf8'), context);
  const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
  vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], context);
  vm.runInContext("renderResults('Machine Learning Engineer', 'Hyderabad', 10)", context);
  const result = elements.get('results').innerHTML;
  assert.match(result, /₹20 LPA \(floor\)/);
  assert.match(result, /₹34 LPA \(mid\)/);
  assert.match(result, /₹58 LPA \(top\)/);
  assert.match(result, /salary-marker" style="left:0%/);
  assert.doesNotMatch(result, /left:-/);
  vm.runInContext("renderResults('Machine Learning Engineer', 'Hyderabad', 25)", context);
  assert.match(elements.get('results').innerHTML, /between the illustrative floor and midpoint/);
  assert.doesNotMatch(elements.get('results').innerHTML, /below the illustrative floor/);
});
