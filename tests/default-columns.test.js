const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Read renderer.js and verify DEFAULT_COLUMNS
const rendererContent = fs.readFileSync(path.join(__dirname, '../renderer.js'), 'utf-8').replace(/\r\n/g, '\n'); // git on Windows may add CR

// Match DEFAULT_COLUMNS array
const match = rendererContent.match(/const DEFAULT_COLUMNS = (\[[\s\S]*?\]);/);
assert.ok(match, 'DEFAULT_COLUMNS should be defined in renderer.js');

// Parse DEFAULT_COLUMNS safely
const defaultCols = eval(match[1]);
assert.equal(defaultCols.length, 6, 'Should have exactly 6 default columns');

assert.equal(defaultCols[0].title, '主页');
assert.equal(defaultCols[0].url, 'https://x.com/home');

assert.equal(defaultCols[1].title, 'AI');
assert.equal(defaultCols[1].url, 'https://x.com/i/lists/2062302318897611056');

assert.equal(defaultCols[2].title, '美股');
assert.equal(defaultCols[2].url, 'https://x.com/i/lists/2059566674173743297');

assert.equal(defaultCols[3].title, '数字游民');
assert.equal(defaultCols[3].url, 'https://x.com/i/lists/2129474075710091447');

assert.equal(defaultCols[4].title, '搜索');
assert.equal(defaultCols[4].url, 'https://x.com/explore');

assert.equal(defaultCols[5].title, '书签');
assert.equal(defaultCols[5].url, 'https://x.com/i/bookmarks');

// Saved default orders get 书签 once, right after 搜索.
const DEFAULT_WIDTH = 380;
const DEFAULT_COLUMNS = defaultCols;
const up = rendererContent.match(/const DEFAULTS_VERSION = \d+;[\s\S]*?\nfunction upgradeSavedDefaults[\s\S]*?\n}\n/);
assert.ok(up, 'upgradeSavedDefaults should be defined');
const upgradeSavedDefaults = new Function('DEFAULT_COLUMNS', 'DEFAULT_WIDTH', up[0] + 'return upgradeSavedDefaults;')(DEFAULT_COLUMNS, DEFAULT_WIDTH);
const acc = { defaultColumns: defaultCols.slice(0, 5).map(c => ({ ...c })), defaultsVersion: 0 };
acc.defaultColumns.splice(2, 0, acc.defaultColumns.splice(4, 1)[0]); // user moved 搜索 to slot 3
upgradeSavedDefaults(acc);
assert.deepEqual(acc.defaultColumns.map(c => c.title), ['主页', 'AI', '搜索', '书签', '美股', '数字游民']);
acc.defaultColumns = acc.defaultColumns.filter(c => c.title !== '书签'); // user removes it later
upgradeSavedDefaults(acc);
assert.ok(!acc.defaultColumns.some(c => c.title === '书签'), 'not re-added after removal');
const noSearch = { defaultColumns: [{ title: '主页', url: 'https://x.com/home' }] };
upgradeSavedDefaults(noSearch);
assert.equal(noSearch.defaultColumns[1].url, 'https://x.com/i/bookmarks');
const already = { defaultColumns: [{ title: 'B', url: 'https://x.com/i/bookmarks' }] };
upgradeSavedDefaults(already);
assert.equal(already.defaultColumns.length, 1);

console.log('default-columns tests passed');
