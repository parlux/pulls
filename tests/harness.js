// Test harness: serves a copy of the app over http and mocks Supabase, so tests run offline.
// Plain Node + the sandbox's preinstalled Playwright; no package.json needed. Run: node tests/<name>.test.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const SB = 'https://einebidktyptvgltctfi.supabase.co';

// html: optional override of index.html contents (e.g. an older version for comparisons)
function serve(html) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (url === '/' || url === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      return res.end(html ?? fs.readFileSync(path.join(ROOT, 'index.html')));
    }
    const file = path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200);
    res.end(fs.readFileSync(file));
  });
  return new Promise(r => server.listen(0, () => r(server)));
}

// tables: { tableName: [rows] } served on GET. Records every request; `online` toggles failures.
// now: optional fixed time (e.g. '2026-12-14T08:00:00+11:00') for tests that need a particular day
async function openApp({ html, tables = {}, signedIn = true, viewport = { width: 390, height: 844 }, now } = {}) {
  const server = await serve(html);
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport, serviceWorkers: 'block', deviceScaleFactor: Number(process.env.SCALE) || 1 });
  const page = await context.newPage();
  const state = { online: true, requests: [], tables };
  page.on('dialog', d => d.dismiss());
  await context.route(/cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  // Routes registered later win, so this one goes after the abort
  // Chart.js: the real file when CHARTJS points at a local copy (for screenshots), else a stub that records each chart
  if (process.env.CHARTJS) await context.route(/cdn\.jsdelivr\.net\/npm\/chart\.js/, r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(process.env.CHARTJS) }));
  else await context.addInitScript(() => {
    window.Chart = class { constructor(el, cfg) { this.canvas = el; this.config = cfg; this.data = cfg.data; this.options = cfg.options; } destroy() {} };
  });
  await context.route(SB + '/**', async route => {
    const req = route.request();
    const url = new URL(req.url());
    const table = url.pathname.replace('/rest/v1/', '');
    state.requests.push({ method: req.method(), table, search: url.search, body: req.postData() });
    if (!state.online) return route.abort('internetdisconnected');
    if (req.method() === 'GET') {
      const offset = Number(url.searchParams.get('offset') || 0);
      const rows = offset ? [] : (state.tables[table] || []);
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rows) });
    }
    // Upserts land in the mock tables, so a later fetch (e.g. after a reload) returns them
    if (req.method() === 'POST') {
      let rows = []; try { rows = [].concat(JSON.parse(req.postData() || '[]')); } catch (e) {}
      const t = state.tables[table] = state.tables[table] || [];
      rows.forEach(r => { const i = t.findIndex(x => x.id === r.id); if (i >= 0) t[i] = { ...t[i], ...r }; else t.push(r); });
    }
    return route.fulfill({ status: 201, body: '' });
  });
  if (signedIn) {
    await context.addInitScript(() => {
      if (!localStorage.getItem('greyskull_sb_session_v1')) localStorage.setItem('greyskull_sb_session_v1', JSON.stringify({
        access_token: 't', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, email: 'test@example.com' }));
      localStorage.setItem('greyskull_sb_migrated_v1', '2026-01-01T00:00:00Z');
    });
  }
  if (now) await page.clock.setFixedTime(new Date(now));
  const port = server.address().port;
  await page.goto(`http://localhost:${port}/`);
  await page.waitForFunction(() => document.getElementById('syncLabel')?.textContent.includes('✓'), null, { timeout: 15000 });
  return {
    page, state, port,
    posts: table => state.requests.filter(r => r.method === 'POST' && (!table || r.table === table)),
    close: async () => { await browser.close(); server.close(); },
  };
}

// Makes today a calf off day and a lifting day, so heavy's row is due (tests that are about heavy)
async function heavyFirst(page) {
  await page.evaluate(() => { calfPlan = () => []; HEAVY_PROGRAM.liftDays = [0, 1, 2, 3, 4, 5, 6]; renderToday(); });
  await page.waitForSelector('.today-row[data-program=heavy]');
}

// The next heavy session's lifts as text, e.g. "Bench 36 kg · Box squat 51 kg · Ring rows" (Today no longer shows them)
const heavyPlan = page => page.evaluate(() => heavyCardInfo().next.lifts.map(t => t.label + (t.weightKg != null ? ` ${t.weightKg} kg` : '')).join(' · '));

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '\n      ' + detail}`);
  if (!ok) failures++;
}
function done() {
  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
}

module.exports = { openApp, check, done, heavyFirst, heavyPlan, ROOT };
