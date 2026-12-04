// Fixing a daily set from the log sheet: today's sets as chips, tap one to change or remove it, and Undo.
const { openApp, check, done } = require('./harness');

const text = (page, sel) => page.$eval(sel, el => el.innerText.replace(/\s+/g, ' ').trim()).catch(() => '');
const todays = page => page.evaluate(() => todayLogsFor('deadbug').map(l => ({ id: l.id, reps: l.deadbug.reps })));
const logSet = async page => {
  await page.click('#sheetLogBtn');
  await page.waitForSelector('#logSheetWrap:not(.sheet-open)', { state: 'attached' });
  await page.waitForSelector('#undoBar:not([hidden])', { state: 'attached' });
};

(async () => {
  const app = await openApp();
  const { page } = app;
  await page.waitForSelector('#loadingOverlay', { state: 'detached' }).catch(() => {});
  await page.click('.today-tile[data-program=easy]');

  // Two sets logged; the second with one rep too many
  await page.click('.ex-row[data-key=deadbug]');
  check('no sets yet: no Today row, no Remove', !(await page.isVisible('#sheetSets')) && !(await page.isVisible('#sheetRemoveBtn')));
  const r = await page.evaluate(() => num(state.deadbug.reps));
  await logSet(page);
  check('after logging: Undo bar', /Logged Dead ?bugs? · \d+ reps? Undo/i.test(await text(page, '#undoBar')), await text(page, '#undoBar'));
  await page.click('.ex-row[data-key=deadbug]');
  await page.click('.stepper-btn[aria-label="One more rep"]');
  await logSet(page);
  let sets = await todays(page);
  check('two sets logged', sets.length === 2 && sets[1].reps === r + 1, JSON.stringify(sets));

  // Open the sheet: both sets as chips, oldest first
  await page.click('.ex-row[data-key=deadbug]');
  check('Today row: S1, S2', /^TODAY S1 \d+ S2 \d+ Tap a set to fix it$/i.test(await text(page, '#sheetSets')), await text(page, '#sheetSets'));
  await page.click('#sheetSets .calf-chip >> nth=1');
  check('tap S2: changing set 2, UPDATE SET 2 and Remove', /Changing set 2 · logged \d\d:\d\d · was \d+ reps/.test(await text(page, '#sheetSub'))
    && (await text(page, '#sheetLogBtn')) === 'UPDATE SET 2' && await page.isVisible('#sheetRemoveBtn')
    && (await page.evaluate(() => num(state.deadbug.reps))) === r + 1, await text(page, '#sheetSub'));

  // Fix the reps in place: same record, pushed as an upsert
  const nPosts = app.posts('workouts').length;
  await page.click('.stepper-btn[aria-label="One fewer rep"]');
  await page.click('#sheetLogBtn');
  sets = await todays(page);
  check('UPDATE: set 2 now has the right reps, same id, sheet back to logging', sets.length === 2 && sets[1].reps === r && (await text(page, '#sheetLogBtn')) === 'LOG SET'
    && !(await page.isVisible('#sheetRemoveBtn')), JSON.stringify(sets));
  check('Undo bar says what changed', new RegExp(`Set 2 changed: ${r + 1} → ${r} reps`).test(await text(page, '#undoBar')), await text(page, '#undoBar'));
  await page.evaluate(() => pushPending());
  await page.waitForTimeout(300);
  check('the change is pushed for the same record', app.posts('workouts').slice(nPosts).some(p => p.body.includes(sets[1].id)));

  // Undo the change
  await page.click('#undoBar button');
  check('Undo puts the old reps back', (await todays(page))[1].reps === r + 1);

  // Remove set 1, then undo it
  await page.click('#sheetSets .calf-chip >> nth=0');
  await page.click('#sheetRemoveBtn');
  sets = await todays(page);
  check('Remove: one set left', sets.length === 1 && /Set 1 removed/.test(await text(page, '#undoBar')), JSON.stringify(sets));
  await page.evaluate(() => pushPending());
  await page.waitForTimeout(300);
  check('the removed set is deleted on the server', app.state.requests.some(q => q.method === 'DELETE' && q.table === 'workouts'));
  await page.click('#undoBar button');
  sets = await todays(page);
  check('Undo brings it back (as a new record), oldest first', sets.length === 2 && sets[0].reps === r, JSON.stringify(sets));

  // Closing mid-change leaves the sheet as it was for the next set
  await page.click('#sheetSets .calf-chip >> nth=1');
  await page.click('.quick-reps button >> nth=0');
  await page.evaluate(() => closeLogSheet());
  check('closing mid-change keeps the logged set and the next-set reps', (await todays(page))[1].reps === r + 1
    && (await page.evaluate(() => sheetEdit)) === null);

  // Undo straight after logging
  await page.click('.ex-row[data-key=deadbug]');
  await logSet(page);
  check('3 sets', (await todays(page)).length === 3);
  await page.click('#undoBar button');
  check('Undo after LOG SET removes it', (await todays(page)).length === 2 && !(await page.isVisible('#undoBar')));

  await app.close();
  done();
})();
