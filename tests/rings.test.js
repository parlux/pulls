// Ring push-ups: ring height + toe distance on the log sheet, the body angle, and keeping the angle
// when the rings move. Run: node tests/rings.test.js
const { openApp, check, done } = require('./harness');
(async () => {
  const errs = [];
  const app = await openApp();
  const page = app.page;
  page.on('pageerror', e => errs.push(e.message));
  await page.waitForSelector('#loadingOverlay', { state: 'detached' }).catch(() => {});

  // The geometry: 200 cm anchor, 125 cm sternum
  const a = await page.evaluate(() => ({
    push: ringAngle(65, 0), pushBack: ringAngle(65, 30), row: ringAngle(65, 63, true), rowCloser: ringAngle(65, 40, true),
    lowRings: ringAngle(40, 0), back: ringFeetForAngle(ringAngle(65, 0), 65), rowBack: ringFeetForAngle(ringAngle(65, 63, true), 65, true),
    at50: ringFeetForAngle(ringAngle(65, 0), 50), unreachable: ringAngle(65, 300),
  }));
  check('push-ups at 65 cm, toes 0 → 48°', Math.round(a.push) === 48, JSON.stringify(a));
  check('rows at 65 cm, heels 63 → 70°', Math.round(a.row) === 70, JSON.stringify(a));
  check('feet further back (push-ups) / closer (rows) / lower rings → lower angle', a.pushBack < a.push && a.rowCloser < a.row && a.lowRings < a.push, JSON.stringify(a));
  check('the inverse gives back the same feet', a.back === 0 && a.rowBack === 63, JSON.stringify(a));
  check('lower rings → toes move in for the same angle', a.at50 < 0, JSON.stringify(a));
  check('out of reach → no angle', a.unreachable === null, JSON.stringify(a));

  await page.click('.today-row[data-program=easy]');
  await page.click('.ex-row[data-key=pushup]');
  await page.click('#sheetVariants button:has-text("Rings")');
  let t = (await page.textContent('#logSheetWrap')).replace(/\s+/g, ' ');
  check('sheet: ring height 65, toes 0, target at 48°', /Ring height\s*−?\s*65 cm/.test(t) && /Toes back from rings/.test(t) && /65 cm · toes 0 cm \(48°\)/.test(t), t.slice(0, 500));
  await page.click('button[aria-label="Feet further back (harder)"]');
  t = (await page.textContent('#logSheetWrap')).replace(/\s+/g, ' ');
  check('one-off step shows "this set" with its angle', /this set toes 5 cm \(47°\)/.test(t), t.slice(0, 500));
  await page.click('#sheetLogBtn');
  const l = await page.evaluate(() => logs[0].pushup);
  check('logged with height 65, feet 5', l.height === 65 && l.feet === 5, JSON.stringify(l));
  await page.evaluate(() => closeLogSheet());
  const st = await page.evaluate(() => state.pushup);
  check('closing returns to planned toes 0', st.feet === 0 && st.height === 65, JSON.stringify(st));
  await page.evaluate(() => pushPending()); await page.waitForTimeout(300);
  const body = app.posts('workouts').map(p => p.body).join();
  check('push includes pushup_feet', /"pushup_feet":5/.test(body), body);

  // Moving the rings: the sheet offers the toe distance for the same angle
  await page.waitForTimeout(1000);
  await page.evaluate(() => openLogSheet('pushup'));
  await page.waitForTimeout(400);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/rings-open.png` });
  for (let i = 0; i < 3; i++) await page.evaluate(() => stepRingHeight(-1));
  t = (await page.textContent('#logSheetWrap')).replace(/\s+/g, ' ');
  const want = await page.evaluate(() => ringFeetForAngle(ringAngle(65, 0), 50));
  check('rings at 50 cm: same as before (48°) offered', new RegExp(`Same as before \\(48°\\): toes ${want} cm`).test(t), t.slice(0, 600));
  await page.click('.ring-same button');
  const st2 = await page.evaluate(() => ({ ...state.pushup, deg: ringAngle(state.pushup.height, state.pushup.feet), was: ringAngle(65, 0) }));
  check('Use sets the toes and keeps the angle (within ½°)', st2.height === 50 && st2.feet === want && Math.abs(st2.deg - st2.was) < 0.5, JSON.stringify(st2));
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/rings-sheet.png` });
  check('no page errors', errs.length === 0, errs.join('; '));
  await app.close(); done();
})();
