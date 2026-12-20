// Loads the HEAVY PROGRAM section of index.html into a Node sandbox (it is pure: no DOM).
const fs = require('fs');
const path = require('path');
const vm = require('vm');
module.exports = function loadProgram() {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const start = html.indexOf('// ─── HEAVY PROGRAM ─');
  const end = html.indexOf('// ─── END HEAVY PROGRAM');
  if (start < 0 || end < 0) throw new Error('HEAVY PROGRAM section not found');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(html.slice(start, end) + '\n;Object.assign(this, { HEAVY_PROGRAM, platesPerSide, maxLoadKg, canLoad, nearestLoadable, heavyHistory, outcome, nextWeight, nextTarget, baseTarget, lastBreak, nextRotation, nextSession, warmups, e1rm, depthAdj, liftStats, liftPRs, prTarget, repTarget, repMaxes });', ctx);
  return ctx;
};
