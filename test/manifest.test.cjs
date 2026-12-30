const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const manifest = require('../package.json');

test('the public fork has its own identity, commands and one profile-wide test switch', () => {
  assert.notEqual(manifest.publisher.toLowerCase(), 'xiaoxuxxxx');
  assert.equal(manifest.name, 'go-focus-lens');
  const props = manifest.contributes.configuration.properties;
  assert.equal(props['goFocusLens.hideTestFiles'].scope, 'machine');
  assert.equal(props['goFocusLens.hideTestFiles'].default, true);
  assert.deepEqual(
    Object.keys(props).filter((key) => /TestFiles/.test(key)),
    ['goFocusLens.hideTestFiles'],
  );
  assert.ok(Object.keys(props).every((key) => key.startsWith('goFocusLens.')));
  assert.deepEqual(manifest.contributes.commands.map((c) => c.command).sort(), [
    'goFocusLens.restart',
    'goFocusLens.toggleTests',
  ]);
  assert.ok(fs.existsSync(manifest.icon));
});

test('English and Simplified Chinese labels are packaged for command and inline controls', () => {
  const keys = JSON.stringify(manifest).match(/%[\w.]+%/g);
  assert.ok(keys?.length);
  for (const lang of ['', '.zh-cn']) {
    const labels = require('../package.nls' + lang + '.json');
    for (const key of keys) assert.ok(labels[key.slice(1, -1)], key);
  }
  const bundle = require('../l10n/bundle.l10n.zh-cn.json');
  assert.equal(bundle['Show tests'], '显示测试');
  assert.equal(bundle['Hide tests'], '隐藏测试');
});

test('every documented setting is a real setting and the guide covers all of them', () => {
  const guide = fs.readFileSync('docs/configuration.md', 'utf8');
  const names = [...guide.matchAll(/`(goFocusLens\.[\w.]+)`/g)].map((m) => m[1]);
  assert.deepEqual(new Set(names), new Set(Object.keys(manifest.contributes.configuration.properties)));
});
