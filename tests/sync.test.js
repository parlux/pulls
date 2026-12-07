// Task 2: heavy_sessions / heavy_sets sync (spec/SPEC-heavy-data.md).
// Also a regression check: the existing tables push exactly what they did before heavy training
// existed (tests/fixtures/push-bodies.json, recorded from the app before Task 2).
const fs = require('fs');
const path = require('path');
const { openApp, check, done } = require('./harness');

// The same edits in every version: one row per existing table, with fixed values
async function pushExistingTables(page) {
  await page.evaluate(() => {
    const log = { id: '00000000-0000-4000-8000-000000000001', timestamp: '2026-12-01T20:00:00.000Z', date: '2026-12-02', notes: 'n' };
    EXERCISES.forEach(ex => { log[ex.key] = { variant: '', sets: null, reps: null }; });
    log.chinup = { variant: 'Band-Assisted', sets: 3, reps: 5, band: 'Purple + Orange' };
    log.pushup.height = null;
    markPending(log); logs.unshift(log); saveTableCache('logs');
    const calf = { id: '00000000-0000-4000-8000-000000000002', timestamp: '2026-12-01T20:00:00.000Z', date: '2026-12-02',
      dayType: 'Daily', assist: '', assistAvg: null, priorActivity: '', soreness: '', pogo: [{ reps: 20 }], seatedSingleLeft: [{ reps: 12, weight: 10 }] };
    markPending(calf); calfLogs.unshift(calf); saveTableCache('calf');
    const c = { id: '00000000-0000-4000-8000-000000000003', habit: 'pushup:rings', date: '2026-12-02', note: '60', timestamp: '2026-12-01T20:00:00.000Z' };
    markPending(c); checkins.unshift(c); saveTableCache('checkins');
  });
  await page.evaluate(() => pushPending());
}

(async () => {
  const FIXTURE = path.join(__dirname, 'fixtures', 'push-bodies.json');

  // ── Regression: existing tables (record with RECORD=1 against the pre-Task-2 app) ──
  {
    const app = await openApp();
    await pushExistingTables(app.page);
    const bodies = Object.fromEntries(['workouts', 'calf_rehab', 'checkins'].map(t => [t, app.posts(t).map(p => p.body)]));
    if (process.env.RECORD) {
      fs.writeFileSync(FIXTURE, JSON.stringify(bodies, null, 2) + '\n');
      console.log('recorded', FIXTURE);
    } else {
      const want = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
      for (const t of Object.keys(want)) check(`existing table ${t} pushes the same body as before`, JSON.stringify(bodies[t]) === JSON.stringify(want[t]), `got ${bodies[t]}\n      want ${want[t]}`);
    }
    await app.close();
    if (process.env.RECORD) return done();
  }

  // ── First sync after the update fetches the new tables ──
  const serverSession = { id: '10000000-0000-4000-8000-000000000001', date: '2026-11-30', started_at: '2026-11-29T19:44:00+00:00', finished_at: null,
    day: null, program: 'hevy', note: 'Day A/C', source: 'hevy', timestamp: '2026-11-29T19:44:00+00:00' };
  const serverSet = { id: '10000000-0000-4000-8000-000000000002', session_id: serverSession.id, date: '2026-11-30', exercise: 'box-squat', lift: 'squat',
    position: 4, kind: 'amrap', weight_kg: '33.00', reps: 11, seconds: null, band: null, ring_height_cm: null, target_weight_kg: null, target_reps: null,
    note: '', timestamp: '2026-11-29T19:44:00+00:00' };
  const app = await openApp({ tables: { heavy_sessions: [serverSession], heavy_sets: [serverSet] } });
  const { page } = app;
  const gets = app.state.requests.filter(r => r.method === 'GET').map(r => r.table);
  check('sync fetches heavy_sessions and heavy_sets', gets.includes('heavy_sessions') && gets.includes('heavy_sets'), gets.join(','));
  const loaded = await page.evaluate(() => ({ s: heavySessions[0], set: heavySets[0] }));
  check('fetched session is normalised', loaded.s?.note === 'Day A/C' && loaded.s?.source === 'hevy' && loaded.s?.finishedAt === '', JSON.stringify(loaded.s));
  check('fetched set has a numeric weight', loaded.set?.weightKg === 33 && loaded.set?.reps === 11 && loaded.set?.kind === 'amrap', JSON.stringify(loaded.set));

  // ── Offline writes survive a reload, then push sessions before sets ──
  app.state.online = false;
  await page.evaluate(() => {
    // The current time: an open session whose last set is over an hour old gets auto-finished (see below)
    const now = new Date().toISOString(), date = localDateKey(new Date());
    saveHeavySession({ id: '20000000-0000-4000-8000-000000000001', date, startedAt: now, finishedAt: '', day: '', program: 'gslp-v1', note: '', source: 'app', timestamp: now });
    saveHeavySets([1, 2, 3].map(i => ({ id: `20000000-0000-4000-8000-00000000000${i + 1}`, sessionId: '20000000-0000-4000-8000-000000000001', date,
      exercise: 'seated-press', lift: 'press', position: i, kind: i === 3 ? 'amrap' : 'work', weightKg: 14, reps: 5, seconds: null, band: '',
      ringHeightCm: null, targetWeightKg: 14, targetReps: 5, note: '', timestamp: now })));
  });
  await page.waitForTimeout(500);
  await page.reload();
  await page.waitForTimeout(1500);
  const afterReload = await page.evaluate(() => ({
    sessions: heavySessions.filter(r => r.pending).length, sets: heavySets.filter(r => r.pending).length, total: heavySets.length }));
  check('offline session and sets survive a reload, still unsent', afterReload.sessions === 1 && afterReload.sets === 3 && afterReload.total === 4, JSON.stringify(afterReload));

  app.state.online = true;
  app.state.requests.length = 0;
  await page.evaluate(() => pushPending());
  const order = app.posts().map(p => p.table);
  check('sessions are pushed before sets', order.indexOf('heavy_sessions') >= 0 && order.indexOf('heavy_sessions') < order.indexOf('heavy_sets'), order.join(','));
  const setBody = JSON.parse(app.posts('heavy_sets')[0]?.body || '[]');
  const cols = Object.keys(setBody[0] || {}).sort().join(',');
  const want = 'band,box_height_cm,date,double_jump,exercise,id,kind,lift,note,position,reps,ring_feet_cm,ring_height_cm,seconds,session_id,target_reps,target_weight_kg,timestamp,weight_kg';
  check('heavy_sets push has the spec columns', cols === want, cols);
  check('all 3 sets pushed with values', setBody.length === 3 && setBody.every(s => s.weight_kg === 14 && s.reps === 5) && setBody.find(s => s.position === 3)?.kind === 'amrap', JSON.stringify(setBody));
  const sessBody = JSON.parse(app.posts('heavy_sessions')[0]?.body || '[]')[0] || {};
  check('heavy_sessions push has the spec columns', Object.keys(sessBody).sort().join(',') === 'date,day,finished_at,id,note,program,source,started_at,timestamp' && sessBody.finished_at === null, JSON.stringify(sessBody));
  check('nothing left unsent', await page.evaluate(() => pendingCount()) === 0);

  // ── Deleting a session deletes its sets ──
  app.state.requests.length = 0;
  await page.evaluate(() => { deleteHeavySession('20000000-0000-4000-8000-000000000001'); return pushPending(); });
  const dels = app.state.requests.filter(r => r.method === 'DELETE');
  check('deleting a session queues its 3 sets and the session', dels.some(d => d.table === 'heavy_sets' && (d.search.match(/20000000/g) || []).length === 3) && dels.some(d => d.table === 'heavy_sessions'),
    dels.map(d => d.table + d.search).join(' | '));
  check('session and sets gone locally', await page.evaluate(() => heavySets.length === 1 && heavySessions.length === 1));

  // ── An open session with no set for an hour is finished at its last set, and pushed that way ──
  app.state.requests.length = 0;
  const auto = await page.evaluate(() => {
    const ago = m => new Date(Date.now() - m * 60000).toISOString(), sid = '30000000-0000-4000-8000-000000000001';
    saveHeavySession({ id: sid, date: localDateKey(new Date()), startedAt: ago(180), finishedAt: '', day: '', program: 'gslp-v1', note: '', source: 'app', timestamp: ago(180) });
    saveHeavySets([1, 2].map(i => ({ id: `30000000-0000-4000-8000-00000000000${i + 1}`, sessionId: sid, date: localDateKey(new Date()), exercise: 'bench', lift: 'bench',
      position: 150 + i, kind: 'work', weightKg: 30, reps: 5, seconds: null, band: '', ringHeightCm: null, targetWeightKg: 30, targetReps: 5, note: '', timestamp: ago(170 - i * 5) })));
    return { changed: heavyAutoFinish(), lastSet: ago(160), finishedAt: heavySessions.find(r => r.id === sid).finishedAt };
  });
  check('auto-finish: a session idle for over an hour is finished at its last set', auto.changed && Math.abs(Date.parse(auto.finishedAt) - Date.parse(auto.lastSet)) < 5000, JSON.stringify(auto));
  await page.evaluate(() => pushPending());
  const autoBody = app.posts('heavy_sessions').map(p => JSON.parse(p.body)).flat().find(r => r.id === '30000000-0000-4000-8000-000000000001');
  check('auto-finish: pushed with that finished_at', autoBody?.finished_at === auto.finishedAt, JSON.stringify(autoBody));
  const fresh = await page.evaluate(() => {
    const sid = '30000000-0000-4000-8000-000000000009', now = new Date().toISOString();
    saveHeavySession({ id: sid, date: localDateKey(new Date()), startedAt: now, finishedAt: '', day: '', program: 'gslp-v1', note: '', source: 'app', timestamp: now });
    heavyAutoFinish();
    return heavySessions.find(r => r.id === sid).finishedAt;
  });
  check('auto-finish: a session started just now stays open', fresh === '', JSON.stringify(fresh));

  await app.close();
  done();
})();
