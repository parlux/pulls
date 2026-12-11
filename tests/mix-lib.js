// Loads the MIXED CHIN-UPS section of index.html into a Node sandbox (it is pure: no DOM).
const fs = require('fs');
const path = require('path');
const vm = require('vm');
module.exports = function loadMix() {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const start = html.indexOf('// ─── MIXED CHIN-UPS ─');
  const end = html.indexOf('// ─── END MIXED CHIN-UPS');
  if (start < 0 || end < 0) throw new Error('MIXED CHIN-UPS section not found');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(html.slice(start, end) + '\n;Object.assign(this, { MIX_START, MIX_LADDER, MIX_STAGES, MIX_TARGET_KEY, mixedPlan, mixSegments, mixSetText, mixTargetLabel, mixSetHit });', ctx);
  return ctx;
};
