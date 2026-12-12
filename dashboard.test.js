const test = require('node:test');
const assert = require('node:assert/strict');
const { prepare, totals, dashboard } = require('./metrics');
const dataset = prepare(require('./data/service-usage.json'));

test('remove one exact repeat, flag the case conflict and keep valid traffic', () => {
  assert.equal(dataset.originalCount, 241);
  assert.equal(dataset.rows.length, 239);
  assert.equal(dataset.services.length, 8);
  const payments = dataset.rows.filter(r => r.service === 'payments-api');
  assert.equal(payments.length, 30);
  assert.equal(payments.find(r => r.date === '2026-10-19').requests, 95398);
  assert.equal(dataset.rows.filter(r => r.p95_ms == null).length, 2);
  const suspect = dataset.rows.find(r => r.cost_usd == null);
  assert.equal(suspect.requests, 273809);
  assert.equal(suspect.service, 'search');
});

test('error rates weight each request equally and avoid division by zero', () => {
  const sample = [{ requests: 10, errors: 1 }, { requests: 90, errors: 0 }];
  assert.equal(totals(sample).rate, 1);
  assert.equal(totals([{ requests: 0, errors: 0 }]).rate, null);
});

test('use the latest file date and skip a comparison with a missing day', () => {
  const report = dashboard(dataset);
  assert.equal(report.latest, '2026-10-30');
  assert.equal(report.today.requests, 1693167);
  assert.equal(report.today.errors, 12884);
  assert.equal(report.today.rate.toFixed(2), '0.76');
  assert.equal(report.items.find(i => i.service === 'web-gateway').change, null);
});

test('daily error share uses all services even when filtering to search', () => {
  const report = dashboard(dataset);
  const search = report.items.find(item => item.service === 'search');
  assert.equal(search.dailyErrorShare.toFixed(2), '76.92');
  const filtered = dashboard(dataset, 'search');
  assert.equal(filtered.items[0].dailyErrorShare, search.dailyErrorShare);
});

test('daily error share is unavailable when there are no errors or no daily record', () => {
  const quietDay = { date: '2026-10-29', service: 'a', requests: 10, errors: 0 };
  assert.equal(dashboard(prepare([quietDay])).items[0].dailyErrorShare, null);

  const data = prepare([
    quietDay,
    { date: '2026-10-30', service: 'b', requests: 20, errors: 2 }
  ]);
  assert.equal(dashboard(data, 'a').items[0].dailyErrorShare, null);
});

test('the HTTP API filters rows and metrics and rejects unknown services', async t => {
  const server = require('./server');
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port;
  const result = await fetch(url + '/api/usage?service=search');
  assert.equal(result.status, 200);
  const data = await result.json();
  assert.equal(data.rows.length, 30);
  assert.ok(data.rows.every(r => r.service === 'search'));
  assert.equal(data.today.errors, 9911);
  assert.equal(data.items[0].dailyErrorShare.toFixed(2), '76.92');
  assert.equal(data.items[0].prior.toFixed(2), '0.84');
  assert.equal(data.items[0].current.toFixed(2), '2.70');
  assert.equal(data.items[0].change.toFixed(2), '1.85');
  assert.equal((await fetch(url + '/api/usage?service=unknown')).status, 400);
  for (const path of ['/', '/app.js', '/style.css', '/favicon.svg']) {
    assert.equal((await fetch(url + path)).status, 200);
  }
});
