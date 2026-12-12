// The example file has one daily record per service, in a single region.
function prepare(raw) {
  const seen = new Set();
  const rows = [];
  const notes = [];
  const key = r => [r.date, r.region, r.service].join('|');
  const keys = new Set(raw.map(key));
  for (const r of raw) {
    const label = r.date + ' · ' + r.service + ' — ';
    const fingerprint = JSON.stringify([key(r), r.requests, r.errors, r.p95_ms, r.cost_usd]);
    if (seen.has(fingerprint)) {
      notes.push(label + 'removed one exact repeat.');
      continue;
    }
    seen.add(fingerprint);
    const service = r.service.trim().toLowerCase();
    if (r.service !== service && keys.has(key({ ...r, service }))) {
      notes.push(label + 'set aside a conflicting label. The lowercase service already has a record.');
      continue;
    }
    if (r.p95_ms == null) notes.push(label + 'no p95 value. Traffic counts are still usable.');
    if (r.cost_usd < 0) notes.push(label + 'negative cost needs review. Traffic counts are still usable.');
    rows.push({ ...r, service, cost_usd: r.cost_usd < 0 ? null : r.cost_usd });
  }
  const services = [...new Set(rows.map(r => r.service))].sort();
  const dates = [...new Set(rows.map(r => r.date))].sort();
  for (const service of services) {
    const reported = new Set(rows.filter(r => r.service === service).map(r => r.date));
    for (const date of dates) {
      if (!reported.has(date)) notes.push(date + ' · ' + service + ' — no record. Left as a gap.');
    }
  }
  return { rows, services, dates, notes: notes.sort(), originalCount: raw.length };
}

function totals(rows) {
  const requests = rows.reduce((n, r) => n + r.requests, 0);
  const errors = rows.reduce((n, r) => n + r.errors, 0);
  return { requests, errors, rate: requests ? errors / requests * 100 : null };
}

// Compare complete calendar weeks ending on the last day in the file.
function compareWeeks(rows, end) {
  const day = 86400000;
  const windowRate = offset => {
    const dates = Array.from({ length: 7 }, (_, i) =>
      new Date(Date.parse(end) - (i + offset) * day).toISOString().slice(0, 10));
    const week = rows.filter(r => dates.includes(r.date));
    if (new Set(week.map(r => r.date)).size !== 7) return null;
    return totals(week).rate;
  };
  const current = windowRate(0);
  const prior = windowRate(7);
  return { current, prior, change: current == null || prior == null ? null : current - prior };
}

function dashboard(data, filter = '') {
  const { rows, services, dates, notes, originalCount } = data;
  const latest = dates.at(-1);
  // Keep the same denominator when the user opens a single service.
  const allDailyErrors = totals(rows.filter(r => r.date === latest)).errors;
  const visible = filter ? rows.filter(r => r.service === filter) : rows;
  const items = services.filter(s => !filter || s === filter).map(service => {
    const history = visible.filter(r => r.service === service);
    const last = history.find(r => r.date === latest);
    const dailyErrorShare = last && allDailyErrors > 0 ? last.errors / allDailyErrors * 100 : null;
    return { service, ...compareWeeks(history, latest), dailyErrorShare, p95: last?.p95_ms ?? null,
      today: last ? totals([last]) : null };
  }).sort((a, b) => (b.today?.errors ?? -1) - (a.today?.errors ?? -1));

  const lastRows = visible.filter(r => r.date === latest);
  return { services, dates, latest, items, rows: visible, notes, originalCount,
    cleanedCount: rows.length, today: lastRows.length ? totals(lastRows) : null };
}

module.exports = { prepare, totals, compareWeeks, dashboard };
