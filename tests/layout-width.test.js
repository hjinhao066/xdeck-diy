const assert = require('node:assert/strict');
const {
  computeFittedColumnWidth,
  computeColumnZoom,
  migrateTextScale,
  DEFAULT_VISIBLE_COLUMNS,
  MIN_FITTED_COLUMN_WIDTH,
  ZOOM_BASE_COLUMN_WIDTH,
} = require('../shared-layout');

assert.equal(DEFAULT_VISIBLE_COLUMNS, 3);
assert.equal(computeFittedColumnWidth(1400), 466);
assert.equal(computeFittedColumnWidth(1411), 470);
assert.equal(computeFittedColumnWidth(960), 320);
assert.equal(computeFittedColumnWidth(320), MIN_FITTED_COLUMN_WIDTH);
assert.equal(computeFittedColumnWidth(1500, 5), 300);
assert.equal(computeFittedColumnWidth(0), MIN_FITTED_COLUMN_WIDTH);
assert.equal(computeFittedColumnWidth(Number.NaN), MIN_FITTED_COLUMN_WIDTH);

assert.equal(ZOOM_BASE_COLUMN_WIDTH, 380);
assert.equal(computeColumnZoom(380, 1), 1);           // zoom = text size
assert.equal(computeColumnZoom(760, 1), 1);           // a wider column no longer enlarges text
assert.equal(computeColumnZoom(460, 1.3), 1.3);       // 27" 4-col column
assert.equal(computeColumnZoom(600, 1.3), 1.3);       // any roomy column: same size
assert.equal(computeColumnZoom(290, 1.3), 1);         // narrow column: page kept >= 290 CSS px
assert.ok(Math.abs(computeColumnZoom(360, 1.3) - 360 / 290) < 1e-9); // laptop 4-col: 1.24
assert.equal(computeColumnZoom(380, 0.1), 0.25);      // clamped to Electron min
assert.equal(computeColumnZoom(5000, 9), 5);          // clamped to Electron max
assert.equal(computeColumnZoom(Number.NaN, 1.2), 1.2);
assert.equal(computeColumnZoom(760, Number.NaN), 1);  // bad textScale treated as 1
assert.equal(migrateTextScale(1.1), 1.3);
assert.equal(migrateTextScale(1), 1.2);
assert.equal(migrateTextScale(Number.NaN), 1.2);

console.log('layout-width tests passed');
