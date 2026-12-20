// Task 4: the GreySkull rules (spec/SPEC-heavy-program.md). Numbers here are made up, not real training data.
const { check, done } = require('./harness');
const P = require('./program-lib')();

// ── Helpers to build history ──
let n = 0;
const sessions = [], sets = [];
function session(date, lifts) {
  const id = `s${++n}`;
  sessions.push({ id, date, startedAt: date + 'T07:00:00.000Z' });
  let pos = 0;
  for (const [exercise, list] of lifts) list.forEach((x, i) => sets.push({
    id: `${id}-${pos}`, sessionId: id, date, exercise, position: ++pos,
    kind: x.kind || (exercise === 'deadlift' || i === list.length - 1) && P.HEAVY_PROGRAM.lifts[exercise]?.incKg ? (x.kind || 'amrap') : 'work',
    weightKg: x.w ?? null, reps: x.r ?? null, band: x.band || '', ringHeightCm: x.h ?? null, ringFeetCm: x.f ?? null, boxHeightCm: x.box ?? null, doubleJump: x.dj,
  }));
}
const five = (w, last, more = {}) => [{ w, r: 5 }, { w, r: 5 }, { w, r: last, ...more }];
const reset = () => { sessions.length = 0; sets.length = 0; };
const next = () => P.nextSession(sessions, sets).lifts;
const target = ex => P.nextTarget(ex, P.heavyHistory(sessions, sets));

// ── Plates (8 kg bar; 20, 10, 5, 5, 2.5, 1.5, 0.5, 0.5 per side) ──
const all = Array.from({ length: 91 }, (_, i) => 8 + i);
check('every 1 kg step from 8 to 98 kg can be loaded', all.every(kg => P.canLoad(kg)), all.filter(kg => !P.canLoad(kg)).join(','));
check('heaviest load is 98 kg; 99 cannot be loaded', P.maxLoadKg() === 98 && !P.canLoad(99));
check('empty bar is no plates', JSON.stringify(P.platesPerSide(8)) === '[]');
check('35 kg is 10 · 2.5 · 1 a side', JSON.stringify(P.platesPerSide(35)) === '[10,2.5,0.5,0.5]', JSON.stringify(P.platesPerSide(35)));
check('41.5 kg rounds to 41 (ties go lighter), 120 clamps to 98', P.nearestLoadable(41.5) === 41 && P.nearestLoadable(120) === 98);

// ── Progression (book Ch. 2 §4–5, in kg) ──
reset(); session('2026-01-05', [['bench', five(50, 7)]]);
check('success: bench +1 kg', target('bench').weightKg === 51);
reset(); session('2026-01-05', [['bench', [{ w: 60, r: 5 }, { w: 60, r: 4 }, { w: 60, r: 3 }]]]);
check('reset: 90% rounded down to an even kg (60 → 54)', target('bench').weightKg === 54, target('bench').weightKg);
reset(); session('2026-01-05', [['bench', [{ w: 95, r: 5 }, { w: 95, r: 5 }, { w: 95, r: 4 }]]]);
check('reset like the book\'s 210 lb bench: 95 → 85.5 → 84', target('bench').weightKg === 84);
reset(); session('2026-01-05', [['deadlift', [{ w: 70, r: 4, kind: 'amrap' }]]]);
check('deadlift reset: 70 → 63 → 62', target('deadlift').weightKg === 62);
reset(); session('2026-01-05', [['deadlift', [{ w: 30, r: 5, kind: 'warmup' }, { w: 70, r: 6, kind: 'amrap' }]]]);
check('deadlift success: +2 kg, warm-ups ignored', target('deadlift').weightKg === 72);
reset(); session('2026-01-05', [['seated-press', five(20, 11)]]);
check('press 10+ reps: double jump on by default (+2)', target('seated-press').weightKg === 22 && target('seated-press').from.doubleOffered);
reset(); session('2026-01-05', [['box-squat', five(30, 14)]]);
check('squat 10+ reps: double jump on by default (+2)', target('box-squat').weightKg === 32);
reset(); session('2026-01-05', [['box-squat', five(30, 14, { dj: false })]]);
check('squat double jump turned off on the AMRAP screen: +1', target('box-squat').weightKg === 31);
reset(); session('2026-01-05', [['seated-press', five(20, 12, { dj: false })]]);
check('press double jump declined: +1', target('seated-press').weightKg === 21);
reset(); session('2026-01-05', [['bench', [{ w: 30, r: 5 }, { w: 50, r: 5 }, { w: 50, r: 6 }]]]);
check('the weight actually lifted carries forward (last working set)', target('bench').weightKg === 51);
reset();
check('no history: asks for a starting weight', target('bench').needsStart && target('bench').weightKg === null);
reset(); session('2026-01-05', [['bench', five(97, 6)]]);
check('97 + 1 = 98 kg is still loadable', target('bench').weightKg === 98 && target('bench').loadable === true);
reset(); session('2026-01-05', [['bench', five(98, 12, { dj: true })]]);
check('100 kg cannot be loaded: nearest is 98', target('bench').weightKg === 100 && !target('bench').loadable && target('bench').nearestKg === 98);
// ── Box squat height: climb until e1RM reaches 50 kg, then lower the box 2 cm and drop 10% ──
const boxAt = (cm, sets) => sets.map(x => ({ ...x, box: cm }));
reset(); session('2026-01-05', [['box-squat', five(34, 6)]]);
check('box squat without a recorded height counts as 64 cm', target('box-squat').boxHeightCm === 64 && target('box-squat').weightKg === 35 && !target('box-squat').lowered);
reset(); session('2026-01-05', [['box-squat', boxAt(64, five(41, 6))]]);
check('41 kg × 6 (e1RM 49.2) at 64 cm → 42 kg, same box', target('box-squat').weightKg === 42 && target('box-squat').boxHeightCm === 64 && !target('box-squat').lowered);
reset(); session('2026-01-05', [['box-squat', boxAt(64, five(42, 6))]]);
check('42 kg × 6 (e1RM 50.4) at 64 cm → box 62 cm at 37 kg (42 − 10%, rounded down)', target('box-squat').boxHeightCm === 62 && target('box-squat').weightKg === 37 && target('box-squat').lowered);
reset(); session('2026-01-05', [['box-squat', boxAt(62, five(37, 6))]]);
check('then climbs again at the new height: 38 kg at 62 cm', target('box-squat').weightKg === 38 && target('box-squat').boxHeightCm === 62);
reset(); session('2026-01-05', [['box-squat', boxAt(64, five(42, 5))]]);
check('a 5 on the last set counts too: 42 × 5 is e1RM 49, so no drop', !target('box-squat').lowered);
reset(); session('2026-01-05', [['box-squat', boxAt(64, five(58, 4))]]);
check('a failed session resets as usual and keeps the box, whatever its e1RM', target('box-squat').weightKg === 52 && target('box-squat').boxHeightCm === 64 && !target('box-squat').lowered);

// ── 6–8 lifts ──
reset(); session('2026-01-05', [['chin-up', [{ r: 8, band: 'Purple' }, { r: 8, band: 'Purple' }]]]);
check('chin-ups: both sets at 8 → next lighter band', target('chin-up').band === 'Orange');
reset(); session('2026-01-05', [['chin-up', [{ r: 8, band: 'Purple' }, { r: 7, band: 'Purple' }]]]);
check('chin-ups: short of 8 → same band', target('chin-up').band === 'Purple');
reset(); session('2026-01-05', [['chin-up', [{ r: 8, band: 'Purple + Orange + Red' }, { r: 8, band: 'Purple + Orange + Red' }]]]);
check('chin-ups: 2×8 on all three bands → Purple + Orange', target('chin-up').band === 'Purple + Orange');
reset(); session('2026-01-05', [['chin-up', [{ r: 10, band: 'Purple' }, { r: 7, band: 'Purple' }]]]);
check('chin-ups: first set past 8 → that set alone a lighter band', JSON.stringify(target('chin-up').bands) === '["Orange","Purple"]' && target('chin-up').band === 'Orange', JSON.stringify(target('chin-up')));
reset(); session('2026-01-05', [['chin-up', [{ r: 7, band: 'Orange' }, { r: 7, band: 'Purple' }]]]);
check('chin-ups: different bands per set, short of 8 → each set keeps its band', JSON.stringify(target('chin-up').bands) === '["Orange","Purple"]', JSON.stringify(target('chin-up').bands));
reset(); session('2026-01-05', [['chin-up', [{ r: 8, band: 'Orange' }, { r: 8, band: 'Purple' }]]]);
check('chin-ups: both at 8 on different bands → each a lighter band', JSON.stringify(target('chin-up').bands) === '["Red","Orange"]', JSON.stringify(target('chin-up').bands));
reset(); session('2026-01-05', [['chin-up', [{ r: 9, band: 'Red' }, { r: 6, band: 'Red' }]]]);
check('chin-ups: past 8 on Red → no band on set 1', JSON.stringify(target('chin-up').bands) === '["None","Red"]', JSON.stringify(target('chin-up').bands));
reset(); session('2026-01-05', [['chin-up', [{ r: 7, band: 'Purple' }, { r: 9, band: 'Purple' }]]]);
check('chin-ups: only the second set past 8 → same band', JSON.stringify(target('chin-up').bands) === '["Purple","Purple"]', JSON.stringify(target('chin-up').bands));
reset(); session('2026-01-05', [['chin-up', [{ r: 8 }, { r: 8 }]]]);
check('chin-ups with no band recorded → ask', target('chin-up').needsStart && target('chin-up').band === null);
reset(); session('2026-01-05', [['inverted-row', [{ r: 8, h: 65, f: 63 }, { r: 9, h: 65, f: 63 }]]]);
check('ring rows: both at 8 → heels 5 cm closer, same height', target('inverted-row').ringFeetCm === 58 && target('inverted-row').ringHeightCm === 65 && !target('inverted-row').needsStart);
reset(); session('2026-01-05', [['inverted-row', [{ r: 8, h: 65, f: 63 }, { r: 7, h: 65, f: 63 }]]]);
check('ring rows: short of 8 → same position', target('inverted-row').ringFeetCm === 63);
reset(); session('2026-01-05', [['inverted-row', [{ r: 8, h: 65, f: -60 }, { r: 8, h: 65, f: -60 }]]]);
check('ring rows: heels stop at the limit', target('inverted-row').ringFeetCm === -60);
reset(); session('2026-01-05', [['inverted-row', [{ r: 6, h: 60 }, { r: 6, h: 60 }]]]);
check('ring rows with no heel distance recorded → ask', target('inverted-row').needsStart && target('inverted-row').ringHeightCm === 60);
reset(); session('2026-01-05', [['inverted-row', [{ r: 6 }, { r: 6 }]]]);
check('ring rows with no height recorded → ask', target('inverted-row').needsStart);

// ── Rotation: by session order, not weekday (book Ch. 3) ──
reset();
session('2026-01-05', [['bench', five(50, 6)], ['box-squat', five(40, 8)], ['inverted-row', [{ r: 6, h: 60, f: 40 }, { r: 6, h: 60, f: 40 }]]]);
let l = next();
check('after bench + squat: press, deadlift, chin-ups', l.map(x => x.exercise).join() === 'seated-press,deadlift,chin-up', l.map(x => x.exercise).join());
session('2026-01-07', [['seated-press', five(20, 6)], ['deadlift', [{ w: 60, r: 6, kind: 'amrap' }]], ['chin-up', [{ r: 6, band: 'Purple' }, { r: 6, band: 'Purple' }]]]);
l = next();
check('after deadlift: squat again (S D → S), bench, ring rows', l.map(x => x.exercise).join() === 'bench,box-squat,inverted-row', l.map(x => x.exercise).join());
session('2026-01-19', [['bench', five(51, 6)], ['box-squat', five(41, 8)], ['inverted-row', [{ r: 6, h: 60, f: 40 }, { r: 6, h: 60, f: 40 }]]]);
l = next();
check('after S D S: squat starts the next cycle (missed week makes no difference)', l[1].exercise === 'box-squat' && l[0].exercise === 'seated-press', l.map(x => x.exercise).join());
session('2026-01-21', [['seated-press', five(21, 6)], ['box-squat', five(42, 8)], ['chin-up', [{ r: 7, band: 'Purple' }, { r: 6, band: 'Purple' }]]]);
check('after S S: deadlift', next()[1].exercise === 'deadlift');
check('weights carry through the rotation', next()[0].weightKg === 52 && next()[1].weightKg === 62 && next()[2].ringHeightCm === 60 && next()[2].ringFeetCm === 40, JSON.stringify(next().map(x => [x.exercise, x.weightKg, x.band, x.ringHeightCm])));
reset();
check('first ever session: bench, squat, ring rows, all asking for a start', next().map(x => x.exercise).join() === 'bench,box-squat,inverted-row' && next().every(x => x.needsStart));

// ── Warm-ups ──
const w = (ex, kg) => P.warmups(ex, kg).map(s => s.seconds ? `${s.exercise}:${s.seconds}s` : s.weightKg == null ? `${s.exercise}x${s.reps}` : `${s.weightKg}x${s.reps}`).join(' ');
check('squat 40: prep (separate), then the standard 50% x5, 80% x3', w('box-squat', 40) === 'squat-assisted-full-depthx5 back-squat-overcoming:6s back-squat-overcoming:6s back-squat-overcoming:6s 20x5 32x3', w('box-squat', 40));
check('press 14: 50% is under the bar, so the bar x5, then 11x3', w('seated-press', 14) === '8x5 11x3', w('seated-press', 14));
check('deadlift 60: the same standard ramp, 30x5 48x3', w('deadlift', 60) === '30x5 48x3', w('deadlift', 60));
check('bench 10: no step repeats or reaches the working weight', w('bench', 10) === '8x5', w('bench', 10));
check('ring rows and chin-ups: no warm-ups', P.warmups('inverted-row', 0).length === 0 && P.warmups('chin-up', 0).length === 0);

// ── e1RM, lift history and new bests ──
check('e1RM: 30 × 6 = 36; reps past 12 count as 12; nothing for 0 kg or 0 reps',
  P.e1rm(30, 6) === 36 && P.e1rm(30, 20) === P.e1rm(30, 12) && P.e1rm(30, 12) === 42 && P.e1rm(0, 5) === null && P.e1rm(30, 0) === null && P.e1rm(null, 5) === null);
reset();
session('2026-02-02', [['bench', five(30, 8)], ['box-squat', five(40, 6, { box: 64 })]]);
session('2026-02-04', [['bench', five(31, 5)], ['back-squat', five(50, 5)]]);
session('2026-02-06', [['bench', [{ w: 32, r: 5 }, { w: 32, r: 4 }, { w: 32, r: 4 }]]]);
const st = P.liftStats('bench', P.heavyHistory(sessions, sets));
check('liftStats: bench sessions newest first, with best e1RM and top weight each',
  st.sessions.map(s => `${s.date}:${s.e1rm}:${s.topKg}`).join() === '2026-02-06:37.3:32,2026-02-04:36.2:31,2026-02-02:38:30', JSON.stringify(st.sessions.map(s => [s.date, s.e1rm, s.topKg])));
check('liftStats: best e1RM 38 (Feb 2), heaviest 32 (Feb 6), the miss marked as a reset',
  st.bestE1rm.value === 38 && st.bestE1rm.date === '2026-02-02' && st.heaviest.value === 32 && st.heaviest.date === '2026-02-06' && st.sessions[0].outcome.kind === 'reset');
const bs = P.liftStats('box-squat', P.heavyHistory(sessions, sets));
check('liftStats: variants kept apart (box squat ≠ back squat), box height carried', bs.sessions.length === 1 && bs.sessions[0].boxHeightCm === 64 && bs.bestE1rm.value === 48);
const prs = P.liftPRs('bench', sets);
const prList = Object.entries(prs).map(([id, x]) => `${id}:${x.e1rm ? 'e' + x.e1rm.value + '/' + x.e1rm.prev : ''}${x.weight ? 'w' + x.weight.value + '/' + x.weight.prev : ''}`).join(' ');
check('liftPRs: the first session sets none; 31 and 32 kg are weight bests (first set only); no e1RM beats 38',
  /^s\d+-\d+:w31\/30 s\d+-\d+:w32\/31$/.test(prList) && Object.keys(prs).every(id => sets.find(x => x.id === id).position === 1 + sets.filter(x => x.sessionId === sets.find(y => y.id === id).sessionId && x.position < sets.find(y => y.id === id).position).length && sets.find(x => x.id === id).date !== '2026-02-02'), prList);
const prs2 = P.liftPRs('bench', [...sets, { id: 'x', sessionId: 's9', date: '2026-02-08', exercise: 'bench', position: 3, kind: 'amrap', weightKg: 32, reps: 8 },
  { id: 'y', sessionId: 's9', date: '2026-02-08', exercise: 'bench', position: 0, kind: 'warmup', weightKg: 40, reps: 3 }]);
check('liftPRs: 32 × 8 = 40.5 beats 38 (+2.5); warm-ups ignored', prs2.x?.e1rm?.value === 40.5 && prs2.x.e1rm.prev === 38 && !prs2.x.weight && !prs2.y, JSON.stringify(prs2));

// prTarget: best so far is 38 (bench, Feb 2); 32 kg needs 6 reps (38.4), 35 kg needs 3 (38.5); 27 kg would need 13+, past the cap
const t32 = P.prTarget('bench', sets, 32, 'today'), t35 = P.prTarget('bench', sets, 35, 'today');
check('prTarget: 32 kg → 6 reps to beat 38; 35 kg → 3', t32?.reps === 6 && t32.best === 38 && t35?.reps === 3, JSON.stringify([t32, t35]));
check('prTarget: none when it needs more than 12 reps', P.prTarget('bench', sets, 27, 'today') === null);
check('prTarget: none in the first session of a lift', P.prTarget('bench', sets.filter(x => x.sessionId === sets[0].sessionId).map(x => ({ ...x })), 40, sets[0].sessionId) === null);
// Rep max: bench 30 × 8 (Feb 2), 31 × 5, 32 × 5/4/4 → 31 kg: best at 31+ is 5 → 6; 30 kg: 8 → 9; 33 kg: first time
const r31 = P.repTarget('bench', sets, 31, 'today'), r30 = P.repTarget('bench', sets, 30, 'today');
check('repTarget: 31 kg → 6 (best 5); 30 kg → 9 (best 8, Feb 2); 33 kg first time; none in the first session',
  r31?.reps === 6 && r31.best === 5 && r30?.reps === 9 && r30.date === '2026-02-02' && P.repTarget('bench', sets, 33, 'today')?.first === true
  && P.repTarget('bench', sets.filter(x => x.sessionId === sets[0].sessionId), 30, sets[0].sessionId) === null, JSON.stringify([r31, r30]));
check('repTarget: 32 × 8 then counts as a rep max of 32 × 5', prs2.x?.reps?.value === 8 && prs2.x.reps.prev === 5 && prs2.x.reps.weightKg === 32, JSON.stringify(prs2.x));
check('repMaxes: heaviest weights whose reps beat all heavier ones', JSON.stringify(P.repMaxes('bench', sets).map(r => `${r.weightKg}x${r.reps}`)) === '["30x8","32x5"]', JSON.stringify(P.repMaxes('bench', sets)));
check('prTarget: none for an unknown lift', P.prTarget('deadlift-x', sets, 40, 'today') === null);

// ── Box depth: bests count against sets at the same box or lower; e1RM adjusted to 64 cm at 1.5%/cm ──
reset();
session('2026-03-02', [['box-squat', boxAt(64, five(50, 8))]]);   // 63.3
session('2026-03-04', [['box-squat', boxAt(64, five(51, 6))]]);   // 61.2, heaviest 51
session('2026-03-06', [['box-squat', boxAt(62, five(52, 6))]]);   // 60.7, 60.7, 62.4 — first time at 62 cm
session('2026-03-09', [['box-squat', boxAt(62, five(47, 9))]]);   // 61.1 after the drop
const dp = P.liftPRs('box-squat', sets);
const s3 = sets.filter(x => x.date === '2026-03-06');
check('depth: first set at 62 cm is a lowest-box best (−2) and heaviest overall; its e1RM doesn\'t beat 63.3',
  dp[s3[0].id]?.deeper?.value === 62 && dp[s3[0].id].deeper.prev === 64 && dp[s3[0].id].weight?.value === 52 && dp[s3[0].id].weight.at === undefined && !dp[s3[0].id].e1rm, JSON.stringify(dp[s3[0].id]));
check('depth: 52 × 6 at 62 cm is a best e1RM at 62 cm (62.4 over 60.7), not overall',
  dp[s3[2].id]?.e1rm?.value === 62.4 && dp[s3[2].id].e1rm.prev === 60.7 && dp[s3[2].id].e1rm.at === 62 && !dp[s3[2].id].deeper, JSON.stringify(dp[s3[2].id]));
const s4 = sets.filter(x => x.date === '2026-03-09');
check('depth: after the drop, 47 × 9 (61.1) sets no e1RM, weight or depth best at 62 cm', s4.every(x => !dp[x.id] || (!dp[x.id].e1rm && !dp[x.id].weight && !dp[x.id].deeper)));
check('depth: 47 × 9 is a rep max (9 beats 8 × 50 at 64 cm, overall); the 47 × 5s are not', !dp[s4[0].id] && !dp[s4[1].id]
  && dp[s4[2].id]?.reps?.value === 9 && dp[s4[2].id].reps.prev === 6 && dp[s4[2].id].reps.weightKg === 47 && dp[s4[2].id].reps.at === undefined, JSON.stringify(dp[s4[2].id]));
// repTarget at the box: at 62 cm, 47 kg's best (52 × 6 at 62 cm) → 7, a best only at 62; at 64 cm, 50 × 8 → 9
const r62 = P.repTarget('box-squat', sets.filter(x => x.date !== '2026-03-09'), 47, 'today', 62), r64 = P.repTarget('box-squat', sets.filter(x => x.date !== '2026-03-09'), 47, 'today', 64);
check('repTarget: depth-aware, with the record\'s weight and date', r62?.reps === 7 && r62.best === 6 && r62.weightKg === 52 && r62.date === '2026-03-06' && r62.at === 62
  && r64?.reps === 9 && r64.weightKg === 50 && r64.at === undefined, JSON.stringify([r62, r64]));
check('repTarget: first time this heavy → any reps', P.repTarget('box-squat', sets, 60, 'today', 62)?.first === true);

check('depthAdj: 62.4 at 62 cm → 64.3 at 64 cm; nothing for bench or without a box',
  P.depthAdj('box-squat', 62.4, 62) === 64.3 && P.depthAdj('box-squat', 60, 64) === 60 && P.depthAdj('bench', 60, 62) === null && P.depthAdj('box-squat', 60, null) === null);
const ds = P.liftStats('box-squat', P.heavyHistory(sessions, sets));
check('liftStats: best adjusted e1RM 64.3 (Mar 6) beats the raw best 63.3; lowest box 62 since Mar 6',
  ds.bestE1rm.value === 63.3 && ds.bestAdj.value === 64.3 && ds.bestAdj.date === '2026-03-06' && ds.lowestBox.value === 62 && ds.lowestBox.date === '2026-03-06', JSON.stringify([ds.bestAdj, ds.lowestBox]));
const t62 = P.prTarget('box-squat', sets, 50, 'today', 62), t64 = P.prTarget('box-squat', sets, 50, 'today', 64);
check('prTarget: 50 kg at 62 cm needs 8 reps (beats 62.4, a best for 62 cm); at 64 cm needs 9 (beats 63.3)',
  t62?.reps === 8 && t62.best === 62.4 && t62.at === 62 && t64?.reps === 9 && t64.best === 63.3 && t64.at === undefined, JSON.stringify([t62, t64]));
reset();
session('2026-03-02', [['box-squat', five(50, 8)]]);
session('2026-03-04', [['box-squat', boxAt(64, five(51, 9))]]);
check('depth: box squats without a height count as 64 cm', P.liftPRs('box-squat', sets)[sets[5].id]?.e1rm?.prev === 63.3 && !P.liftPRs('box-squat', sets)[sets[5].id].deeper);

// Chin-ups: rep maxes by band (the real Dec sets). Sets before bands were tracked (no band) are left out.
const chin = (id, sessionId, date, band, reps) => ({ id, sessionId, date, exercise: 'chin-up', position: 350, kind: 'work', weightKg: null, reps, band });
const cs = [chin('o1', 'o', '2026-09-19', null, 10),
  chin('a1', 'a', '2026-12-04', 'Purple + Orange + Red', 9), chin('a2', 'a', '2026-12-04', 'Purple + Orange + Red', 6),
  chin('b1', 'b', '2026-12-09', 'Purple + Orange', 5), chin('b2', 'b', '2026-12-09', 'Purple + Orange + Red', 7),
  chin('c1', 'c', '2026-12-14', 'Purple + Orange', 5), chin('c2', 'c', '2026-12-14', 'Purple + Orange + Red', 6),
  chin('d1', 'd', '2026-12-18', 'Purple + Orange', 8), chin('d2', 'd', '2026-12-18', 'Purple', 3)];
const cp = P.liftPRs('chin-up', cs);
check('chin-up: 8 on Purple + Orange beats 5 (old no-band 10 ignored; easier band ignored)',
  cp.d1?.reps?.value === 8 && cp.d1.reps.prev === 5 && cp.d1.reps.band === 'Purple + Orange', JSON.stringify(cp.d1));
check('chin-up: first time on a harder band and equal reps are not PRs; first band session sets none',
  !cp.d2 && !cp.c1 && !cp.a1 && !cp.b1 && !cp.b2, JSON.stringify(cp));

// ── Comeback after a break (spec/SPEC-away.md) ──
const tAt = (ex, asOf) => P.nextTarget(ex, P.heavyHistory(sessions, sets), P.HEAVY_PROGRAM, asOf);
reset();
session('2026-12-21', [['bench', five(36, 7)], ['box-squat', boxAt(62, five(34, 8))], ['inverted-row', [{ h: 60, f: 40, r: 7 }, { h: 60, f: 40, r: 6 }]]]);
session('2026-12-23', [['seated-press', five(14, 6)], ['deadlift', [{ w: 46, r: 7 }]], ['chin-up', [{ band: 'Purple', r: 7 }, { band: 'Purple + Red', r: 6 }]]]);
check('14 days off: no change', tAt('bench', '2027-01-06').weightKg === 37 && !tAt('bench', '2027-01-06').ret);
const b15 = tAt('bench', '2027-01-07');
check('15 days off: bench at 90% of the next 37 kg, rounded down to an even kg → 32, back to 37',
  b15.weightKg === 32 && b15.ret?.first && b15.ret.backTo === 37 && b15.ret.pct === 0.9 && b15.ret.days === 15, JSON.stringify(b15.ret));
check('21 days off (Wed 13 Jan): press 15 → 12, deadlift 48 → 42, box squat 35 → 30 at the same box',
  tAt('seated-press', '2027-01-13').weightKg === 12 && tAt('deadlift', '2027-01-13').weightKg === 42
  && tAt('box-squat', '2027-01-13').weightKg === 30 && tAt('box-squat', '2027-01-13').boxHeightCm === 62);
check('28 days off is still 90%; 29 days is 80% (bench 37 → 28)',
  tAt('bench', '2027-01-20').weightKg === 32 && tAt('bench', '2027-01-21').weightKg === 28 && tAt('bench', '2027-01-21').ret.pct === 0.8);
const ch = tAt('chin-up', '2027-01-13'), ch2 = tAt('chin-up', '2027-01-25'), rw = tAt('inverted-row', '2027-01-13');
check('chin-ups: each band one step more assist (Purple → Purple + Red, Purple + Red → Purple + Orange); two steps after 28 days',
  ch.bands.join('|') === 'Purple + Red|Purple + Orange' && ch2.bands.join('|') === 'Purple + Orange|Purple + Orange + Red', JSON.stringify([ch.bands, ch2.bands]));
check('ring rows: heels one step (5 cm) further back, same height', rw.ringFeetCm === 45 && rw.ringHeightCm === 60 && rw.ret?.steps === 1);
check('without asOf, no break is seen yet', P.nextTarget('bench', P.heavyHistory(sessions, sets)).weightKg === 37);
check('rotation is unchanged by a break', P.nextSession(sessions, sets, P.HEAVY_PROGRAM, '2027-01-13').lifts.map(l => l.exercise).join(',') === 'bench,box-squat,inverted-row');

// First session back done: bench builds back with double increments, capped at 37
session('2027-01-13', [['bench', five(32, 8)], ['box-squat', boxAt(62, five(30, 9))], ['inverted-row', [{ h: 60, f: 45, r: 8 }, { h: 60, f: 45, r: 8 }]]]);
const bb = tAt('bench', '2027-01-15');
check('building: bench 32 → 34 (+2, double the 1 kg), back to 37', bb.weightKg === 34 && bb.ret?.building && bb.ret.backTo === 37, JSON.stringify([bb.weightKg, bb.ret]));
check('a lift not done since the break still gets its first-session-back weight (deadlift 42, press 12)',
  tAt('deadlift', '2027-01-15').weightKg === 42 && tAt('seated-press', '2027-01-15').weightKg === 12 && tAt('deadlift', '2027-01-15').ret.first);
check('ring rows after the return session: normal progression from there (45 → 40)', tAt('inverted-row', '2027-01-15').ringFeetCm === 40 && !tAt('inverted-row', '2027-01-15').ret);
session('2027-01-15', [['seated-press', five(12, 8)], ['deadlift', [{ w: 42, r: 8 }]], ['chin-up', [{ band: 'Purple + Red', r: 7 }, { band: 'Purple + Orange', r: 7 }]]]);
session('2027-01-18', [['bench', five(34, 8)], ['box-squat', boxAt(62, five(32, 8))], ['inverted-row', [{ h: 60, f: 40, r: 7 }, { h: 60, f: 40, r: 7 }]]]);
check('building: bench 34 → 36, deadlift 42 → 46 (+4), box squat 32 → 34',
  tAt('bench', '2027-01-20').weightKg === 36 && tAt('deadlift', '2027-01-20').weightKg === 46 && tAt('box-squat', '2027-01-20').weightKg === 34);
session('2027-01-20', [['bench', five(36, 7)]]);
check('the step is capped at the pre-break weight: bench 36 → 37', tAt('bench', '2027-01-22').weightKg === 37 && tAt('bench', '2027-01-22').ret?.building);
session('2027-01-22', [['bench', five(37, 6)]]);
check('back at the pre-break weight: normal GreySkull again (37 → 38, no comeback)', tAt('bench', '2027-01-25').weightKg === 38 && !tAt('bench', '2027-01-25').ret);
session('2027-01-25', [['box-squat', boxAt(62, [{ w: 34, r: 5 }, { w: 34, r: 4 }, { w: 34, r: 4 }])]]);
check('a failed set during the build-up resets as normal and ends it (box squat 34 → 30)', tAt('box-squat', '2027-01-27').weightKg === 30 && !tAt('box-squat', '2027-01-27').ret);

done();
