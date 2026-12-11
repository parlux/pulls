// Mixed-band chin-ups: the progression rules (hold, advance, stage complete, final unassisted stage,
// overrides). Pure functions only; made-up history, not real training data.
const { check, done } = require('./harness');
const M = require('./mix-lib')();

// History builders. A set is [leadReps, tailReps] on the given stage's bands (or explicit bands).
const DAYS = ['2026-12-14', '2026-12-16', '2026-12-18', '2026-12-21', '2026-12-23', '2026-12-25', '2026-12-28', '2026-12-30',
  '2027-01-01', '2027-01-04', '2027-01-06', '2027-01-08', '2027-01-11', '2027-01-13', '2027-01-15', '2027-01-18',
  '2027-01-20', '2027-01-22', '2027-01-25', '2027-01-27', '2027-01-29', '2027-02-01', '2027-02-03', '2027-02-05'];
const stageBands = i => ({ lead: M.MIX_LADDER[i + 1], tail: M.MIX_LADDER[i] });
const day = (date, sets, stage = 2) => sets.map(([l, t, bands], i) => {
  const b = bands || stageBands(stage);
  return { date, timestamp: `${date}T07:0${i}:00Z`, mix: [{ band: b.lead, reps: l }, { band: b.tail, reps: t }] };
});
const plan = (entries, today = '2027-03-01', overrides = []) => M.mixedPlan(entries, overrides, today);
const brief = p => `stage ${p.stage} ${p.leadBand}→${p.tailBand} ${p.sets}×${p.lead}+${p.tail}${p.complete ? ' complete' : ''}`;
// A full hit day at the given lead on a stage
const hitDay = (date, lead, stage = 2, sets = 3) => day(date, Array(sets).fill([lead, 5 - lead]), stage);

// ── Start ──
let p = plan([], '2026-12-14');
check('start: stage 3 of 6, Purple → Purple + Red, 3 × (2 + 3)',
  p.stage === 2 && p.leadBand === 'Purple' && p.tailBand === 'Purple + Red' && p.sets === 3 && p.lead === 2 && p.tail === 3 && !p.complete, brief(p));
check('label: 3 × (2 Purple + 3 Purple + Red)', M.mixTargetLabel(p) === '3 × (2 Purple + 3 Purple + Red)', M.mixTargetLabel(p));
check('set text: 2 × Purple, then 3 × Purple + Red', M.mixSetText(M.mixSegments(p)) === '2 × Purple, then 3 × Purple + Red', M.mixSetText(M.mixSegments(p)));
check('mixed sets before the start date are ignored', brief(plan(hitDay('2026-12-11', 2))) === brief(p));

// ── Advance ──
p = plan(hitDay(DAYS[0], 2));
check('all sets hit 2+3 → next 3+2', p.lead === 3 && p.tail === 2 && p.stage === 2, brief(p));
p = plan([...hitDay(DAYS[0], 2), ...hitDay(DAYS[1], 3), ...hitDay(DAYS[2], 4)]);
check('2+3 → 3+2 → 4+1 → 5+0', p.lead === 5 && p.tail === 0 && p.stage === 2, brief(p));
check('5+0 set text has no tail', M.mixSetText(M.mixSegments(p)) === '5 × Purple', M.mixSetText(M.mixSegments(p)));
p = plan(day(DAYS[0], [[3, 2], [2, 3], [4, 1]]));
check('beating the lead target advances by exactly 1', p.lead === 3, brief(p));
p = plan(day(DAYS[0], [[2, 3], [2, 3], [2, 3], [1, 4]]));
check('an extra set that misses doesn\'t hold a day whose target sets all hit', p.lead === 3, brief(p));
check('sets and total stay fixed when advancing', p.sets === 3 && p.total === 5);

// ── Hold ──
p = plan(day(DAYS[0], [[2, 3], [1, 4], [2, 3]]));
check('hold: one lead segment short (1 instead of 2)', p.lead === 2, brief(p));
check('hold result recorded for the day', p.days[0].result === 'hold' && p.days[0].leads.join() === '2,1,2', JSON.stringify(p.days[0]));
p = plan(day(DAYS[0], [[2, 3], [2, 2], [2, 3]]));
check('hold: lead hit but tail short (2+2)', p.lead === 2, brief(p));
p = plan(day(DAYS[0], [[2, 3], [2, 3]]));
check('hold: fewer sets than the target (2 of 3)', p.lead === 2, brief(p));
p = plan(day(DAYS[0], [[2, 3], [2, 3], [2, 3]].map(s => [...s, { lead: 'Purple + Red', tail: 'Purple + Orange' }])));
check('hold: sets on another stage\'s bands', p.lead === 2 && p.stage === 2, brief(p));
p = plan([...day(DAYS[0], [[2, 3], [1, 4], [1, 4]]), ...hitDay(DAYS[1], 2)]);
check('hold then hit: advances once', p.lead === 3, brief(p));
p = plan([...hitDay(DAYS[0], 2), ...day(DAYS[1], [[3, 2], [2, 3], [3, 2]]), ...hitDay(DAYS[2], 3)]);
check('advance, hold, advance: 2 → 3 → 3 → 4', p.lead === 4 && p.days.map(d => d.result).join() === 'advance,hold,advance', p.days.map(d => d.result).join());

// ── Today ──
p = plan(hitDay('2026-12-14', 2), '2026-12-14');
check('today\'s own sets don\'t move today\'s target', p.lead === 2, brief(p));
p = plan(hitDay('2026-12-14', 2), '2026-12-15');
check('they count from the next day', p.lead === 3, brief(p));

// ── Stage complete ──
const ladderTo = (stage, extra = []) => { // hit 2..5 on each stage from the start up to `stage`
  const out = []; let d = 0;
  for (let s = 2; s < stage; s++) for (let lead = 2; lead <= 5; lead++) out.push(...hitDay(DAYS[d++], lead, s));
  return { entries: [...out, ...extra], next: DAYS[d] };
};
let L = ladderTo(3);
p = plan(L.entries);
check('5+0 hit → next stage: lead Orange, tail Purple, reset to 2+3',
  p.stage === 3 && p.leadBand === 'Orange' && p.tailBand === 'Purple' && p.lead === 2 && p.tail === 3 && p.sets === 3, brief(p));
check('stage change recorded', p.days.at(-1).result === 'stage', p.days.at(-1).result);
p = plan([...ladderTo(2).entries, ...hitDay(DAYS[0], 2), ...hitDay(DAYS[1], 3), ...hitDay(DAYS[2], 4), ...day(DAYS[3], [[5, 0], [5, 0], [4, 1]])]);
check('5+0 with one set short holds the stage', p.stage === 2 && p.lead === 5, brief(p));
p = plan(ladderTo(5).entries);
check('stages run Purple → Orange → Red', p.stage === 5 && p.leadBand === null && p.tailBand === 'Red', brief(p));

// ── Final stage: lead unassisted ──
check('final stage label: 3 × (2 Full + 3 Red)', M.mixTargetLabel(p) === '3 × (2 Full + 3 Red)', M.mixTargetLabel(p));
check('final stage segments: unassisted lead, Red tail', JSON.stringify(M.mixSegments(p)) === '[{"band":null,"reps":2},{"band":"Red","reps":3}]', JSON.stringify(M.mixSegments(p)));
L = ladderTo(5);
p = plan([...L.entries, ...hitDay(DAYS[16], 2, 5)]);
check('final stage advances like the others', p.stage === 5 && p.lead === 3 && !p.complete, brief(p));
L = ladderTo(6);
p = plan(L.entries);
check('final stage at 5+0 → ladder complete', p.complete, brief(p));
check('complete: 3 × 5 Full, one unassisted segment', M.mixTargetLabel(p) === '3 × 5 Full' && JSON.stringify(M.mixSegments(p)) === '[{"band":null,"reps":5}]', M.mixTargetLabel(p));
p = plan([...L.entries, ...day('2027-03-01', [[5, 0]])], '2027-03-05');
check('complete stays complete', p.complete && p.days.at(-1).result === 'complete', brief(p));

// ── Overrides (targets rows 'chinup:Mixed': sets, reps = lead) ──
const ov = (effectiveDate, sets, reps) => ({ exercise: M.MIX_TARGET_KEY, effectiveDate, sets, reps });
p = plan([], '2026-12-14', [ov('2026-12-14', 4, 1)]);
check('override sets today\'s sets and lead', p.sets === 4 && p.lead === 1 && p.tail === 4, brief(p));
p = plan([], '2026-12-14', [ov('2026-12-15', 4, 1)]);
check('a future override doesn\'t apply yet', p.sets === 3 && p.lead === 2, brief(p));
p = plan(hitDay(DAYS[0], 2), '2026-12-16', [ov('2026-12-16', 3, 2)]);
check('override wins over the computed target', p.lead === 2, brief(p));
p = plan([...hitDay(DAYS[0], 2), ...hitDay(DAYS[1], 2)], '2026-12-18', [ov('2026-12-16', 3, 2)]);
check('progression carries on from the override', p.lead === 3, brief(p));
p = plan(day(DAYS[0], [[1, 4], [1, 4], [1, 4], [1, 4]]), '2026-12-16', [ov('2026-12-14', 4, 1)]);
check('override sets apply to the hit check (4 sets at 1+4 → 2+3)', p.sets === 4 && p.lead === 2, brief(p));
p = plan([], '2026-12-14', [ov('2026-12-14', 3, 4), ov('2026-12-14', 3, 1)]);
check('two overrides on one date: the newest (first) wins', p.lead === 4, brief(p));
p = plan([], '2026-12-14', [ov('2026-12-14', 3, 9)]);
check('override lead is capped at the set total', p.lead === 5 && p.tail === 0, brief(p));

// ── Hit rule ──
const t = plan([], '2026-12-14');
check('hit: 3+2 against 2+3', M.mixSetHit([{ band: 'Purple', reps: 3 }, { band: 'Purple + Red', reps: 2 }], t));
check('miss: 1+4 against 2+3', !M.mixSetHit([{ band: 'Purple', reps: 1 }, { band: 'Purple + Red', reps: 4 }], t));
check('miss: single segment', !M.mixSetHit([{ band: 'Purple', reps: 5 }], t));

done();
