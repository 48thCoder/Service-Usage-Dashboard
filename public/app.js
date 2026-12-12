const $ = id => document.getElementById(id);
const choose = $('service');
const count = n => n == null ? '—' : n.toLocaleString('en-US');
const pct = n => n == null ? '—' : n.toFixed(2) + '%';
const date = iso => new Date(iso).toLocaleDateString('en-GB',
  { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const change = n => n == null ? '—' : (n > 0 ? '+' : '') + n.toFixed(2) + ' pp';

function row(container, values, header = false) {
  const tr = document.createElement('tr');
  for (const value of values) {
    const cell = document.createElement(header ? 'th' : 'td');
    if (value instanceof HTMLElement) cell.append(value);
    else cell.textContent = value;
    tr.append(cell);
  }
  $(container).append(tr);
}

function selectService(name) {
  choose.value = name;
  load();
}

function showInsight(data, selected) {
  const rising = data.items.filter(item => item.change >= 0.1)
    .sort((a, b) => b.change - a.change)[0];
  const focus = selected ? data.items[0] : rising;
  const box = $('signal').parentElement.parentElement;
  box.classList.toggle('warn', Boolean(rising));
  $('inspect').hidden = !selected && !rising;
  $('inspect').textContent = selected ? 'All services' : 'View daily data';
  $('inspect').onclick = () => selectService(selected ? '' : focus.service);
  if (!focus) {
    $('signal').textContent = 'No large increase detected';
    $('reason').textContent = 'No service with two complete weeks rose by 0.10 percentage points or more.';
    return;
  }
  $('signal').textContent = rising ? 'Investigate ' + focus.service + ' first' : focus.service + ' · Weekly review';
  $('reason').textContent = focus.change == null
    ? 'Two complete weeks are needed to compare error rates. Missing days appear as gaps below.'
    : 'Error rate moved from ' + pct(focus.prior) + ' to ' + pct(focus.current) +
      ' over the last two weeks (' + change(focus.change) + ').';
  if (rising && focus.dailyErrorShare != null) {
    $('reason').textContent += ' On ' + date(data.latest) + ', ' + focus.service +
      ' accounted for ' + pct(focus.dailyErrorShare) + ' of errors across all services.';
  }
}

function renderTable(data, selected) {
  $('head').replaceChildren();
  $('body').replaceChildren();
  if (selected) {
    $('table-title').textContent = selected + ' · Daily history';
    $('legend').textContent = 'Most recent first. A dash means unavailable.';
    row('head', ['Date', 'Requests', 'Errors', 'Error rate', 'P95 (ms)', 'Cost (USD)'], true);
    for (const day of data.dates.slice().reverse()) {
      const r = data.rows.find(entry => entry.date === day);
      row('body', [date(day), count(r?.requests), count(r?.errors),
        pct(r?.requests ? r.errors / r.requests * 100 : null), count(r?.p95_ms),
        r?.cost_usd == null ? '—' : '$' + r.cost_usd.toFixed(2)]);
    }
    return;
  }
  $('table-title').textContent = 'Services by error count';
  $('legend').textContent = 'Select a service for daily history. Change compares the last 7 days with the previous 7 in percentage points (pp).';
  row('head', ['Service', 'Requests', 'Errors', 'Error rate', 'P95 (ms)', '7-day change'], true);
  for (const item of data.items) {
    const link = document.createElement('button');
    link.textContent = item.service;
    link.onclick = () => selectService(item.service);
    const badge = document.createElement('span');
    badge.textContent = item.change == null ? 'Incomplete' : change(item.change);
    if (item.change >= 0.1) badge.className = 'alert';
    row('body', [link, count(item.today?.requests), count(item.today?.errors),
      pct(item.today?.rate), count(item.p95), badge]);
  }
}

async function load() {
  choose.disabled = true;
  $('status').hidden = false;
  $('status').textContent = 'Loading usage data…';
  $('report').hidden = true;
  try {
    const selected = choose.value;
    const response = await fetch('/api/usage?service=' + encodeURIComponent(selected));
    if (!response.ok) throw new Error('API error');
    const data = await response.json();
    if (choose.options.length === 1) {
      for (const name of data.services) choose.add(new Option(name, name));
    }
    if (!data.rows.length) {
      $('status').textContent = 'No records for this selection.';
      return;
    }
    $('date').textContent = 'Latest day in file · ' + date(data.latest);
    $('requests').textContent = count(data.today?.requests);
    $('errors').textContent = count(data.today?.errors);
    $('rate').textContent = pct(data.today?.rate);
    showInsight(data, selected);
    renderTable(data, selected);
    $('data-summary').textContent = 'Data notes · Full file · ' +
      data.cleanedCount + ' of ' + data.originalCount + ' rows retained';
    $('notes').replaceChildren();
    for (const note of data.notes) {
      const li = document.createElement('li');
      li.textContent = note;
      $('notes').append(li);
    }
    $('status').hidden = true;
    $('report').hidden = false;
  } catch {
    $('status').textContent = 'Could not load the dashboard. Check the server and refresh the page.';
  } finally {
    choose.disabled = false;
  }
}
choose.addEventListener('change', load);
load();
