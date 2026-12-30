const { test } = require('node:test');
const assert = require('node:assert/strict');
const { splitLocations, visibleTargets } = require('../src/filter.ts');
const asLocation = (path) => ({ uri: { path } });
test('filter only the exact Go test suffix; mock implementations and test-like names survive', () => {
  const keep = [
    '/repo/mock_provider.go',
    '/test/code.go',
    '/src/test.go',
    '/repo/a_test.go.bak',
    '/repo/a_test_helper.go',
    '/repo/a_test.go/f.go',
    '/repo/x_TEST.go',
  ].map(asLocation);
  const tests = ['/repo/a_test.go', '/repo/自测 1_test.go'].map(asLocation);
  const input = Object.freeze([keep[0], tests[0], ...keep.slice(1), tests[1]]);
  const split = splitLocations(input);
  assert.equal(split.testCount, 2);
  assert.deepEqual(visibleTargets(split, true), keep);
  assert.deepEqual(visibleTargets(split, false), input);
});
test('zero, single and repeated references in one file preserve original order', () => {
  const a = asLocation('/x.go'),
    b = asLocation('/x_test.go');
  assert.deepEqual(visibleTargets(splitLocations([]), true), []);
  assert.deepEqual(visibleTargets(splitLocations([b]), true), []);
  assert.deepEqual(visibleTargets(splitLocations([b, a]), true), [a]);
  assert.deepEqual(visibleTargets(splitLocations([a, b, a]), true), [a, a]);
  assert.deepEqual(visibleTargets(splitLocations([b, a, b]), false), [b, a, b]);
});
