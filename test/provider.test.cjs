// Run the built extension with a controllable subset of the VS Code API.
// The desktop integration suite exercises the same entry point with real gopls.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { compileFunction } = require('node:vm');
const { setImmediate: tick } = require('node:timers/promises');
const load = compileFunction(readFileSync(require.resolve('../dist/extension.js'), 'utf8'), [
  'module',
  'require',
  'performance',
]);
const defaults = require('../package.json').contributes.configuration.properties;

const token = () => ({ isCancellationRequested: false });
const doc = (name = 'source.go') => ({
  uri: { path: '/' + name, fsPath: '/' + name },
  languageId: 'go',
  version: 1,
  isClosed: false,
  lineAt: () => ({ text: 'func idle() {}' }),
});
class Position {
  constructor(line, character) {
    this.line = line;
    this.character = character;
  }
  isEqual(other) {
    return other.line === this.line && other.character === this.character;
  }
}
const location = (name, line) => ({ uri: doc(name).uri, range: { start: new Position(line, 0) } });
const iface = (count) => [
  {
    kind: 1,
    range: { start: new Position(0, 5) },
    children: Array.from({ length: count }, (_, i) => ({ kind: 2, range: { start: new Position(i + 1, 1) } })),
  },
];

async function host({ methods = 2, noCache = false } = {}) {
  const h = {
    calls: { symbols: 0, queries: 0, running: 0, peak: 0 },
    trace: [],
    time: 0,
    hidden: true,
    symbols: () => iface(methods),
    results: (_name, _uri, pos) => [location('other.go', pos.line), location('other_test.go', pos.line)],
  };
  const empty = () => ({ dispose() {} });
  const edits = new Set();
  const commands = new Map();
  let changed;
  const api = {
    ConfigurationTarget: { Global: 1 },
    Position,
    SymbolKind: { Interface: 1, Method: 2, Struct: 3, Class: 4, Variable: 5, Constant: 6, Function: 7 },
    CodeLens: class {
      constructor(range, command) {
        this.range = range;
        this.command = command;
      }
    },
    EventEmitter: class {
      fire() {
        h.trace.push('refresh');
      }
      dispose() {}
    },
    Disposable: { from: (...items) => ({ dispose: () => items.forEach((i) => i.dispose()) }) },
    languages: {
      registerCodeLensProvider: (_selector, p) => {
        h.provider = p;
        return empty();
      },
    },
    l10n: { t: (s) => s },
    window: { onDidChangeActiveTextEditor: empty, onDidChangeTextEditorSelection: empty },
    workspace: {
      onDidChangeConfiguration: (fn) => {
        changed = fn;
        return empty();
      },
      onDidChangeTextDocument: (fn) => {
        edits.add(fn);
        return { dispose: () => edits.delete(fn) };
      },
      getConfiguration: (section) => ({
        async update(key, value, target) {
          assert.equal(key, 'goFocusLens.hideTestFiles');
          assert.equal(target, api.ConfigurationTarget.Global);
          h.hidden = value;
          changed({ affectsConfiguration: (name) => name === key });
        },
        get: (key) => {
          if (key === 'goFocusLens.hideTestFiles') return h.hidden;
          if (noCache && key === 'codelens.cacheStrategy') return 'NO_CACHE';
          return defaults[section + '.' + key]?.default;
        },
      }),
    },
    commands: {
      registerCommand: (name, fn) => {
        commands.set(name, fn);
        return empty();
      },
      async executeCommand(name, uri, pos, results) {
        if (name === 'closeReferenceSearch') return h.trace.push('close');
        if (name === 'editor.action.goToLocations') return h.trace.push('open ' + results.length);
        if (name === 'vscode.executeDocumentSymbolProvider') {
          h.calls.symbols++;
          return h.symbols();
        }
        assert.match(name, /^vscode\.execute(Implementation|Reference)Provider$/);
        const c = h.calls;
        c.queries++;
        c.peak = Math.max(c.peak, ++c.running);
        try {
          return await h.results(name, uri, pos);
        } finally {
          c.running--;
        }
      },
    },
  };
  const mod = { exports: {} };
  load(
    mod,
    (name) => {
      assert.equal(name, 'vscode');
      return api;
    },
    { now: () => h.time },
  );
  await mod.exports.activate({ subscriptions: [] });
  h.run = ({ command }) => commands.get(command.command)(...command.arguments);
  h.listenerCount = () => edits.size;
  h.read = (file, caller = token()) => h.provider.provideCodeLenses(file, caller);
  h.edit = (file) => {
    file.version++;
    for (const fn of edits) fn({ document: file, contentChanges: [{}] });
  };
  return h;
}

test('overlapping reads share a scan, cancelling one caller leaves the others intact', async () => {
  const h = await host(),
    file = doc(),
    first = token();
  const reads = [h.read(file, first), h.read(file), h.read(file), h.read(file)];
  first.isCancellationRequested = true;
  const [cancelled, ...results] = await Promise.all(reads);
  assert.deepEqual(cancelled, []);
  assert.equal(h.calls.symbols, 1);
  assert.equal(h.calls.queries, 6);
  for (const result of results)
    assert.deepEqual(
      result.map((x) => x.command.title),
      Array(3).fill(['↓↓ implemented below', '1 reference', 'Show tests']).flat(),
    );
  h.hidden = false;
  const visible = await h.read(file);
  assert.equal(visible[0].command.title, '↓↓ implemented by 2');
  assert.equal(h.calls.queries, 6);
});

test('filtering a Peek refreshes the outer counts after the results tree takes focus', async () => {
  const h = await host({ methods: 0 });
  const file = doc();
  h.results = () => [location('english.go', 2), location('spanish.go', 2), location('mock_test.go', 2)];
  h.hidden = false;
  const row = await h.read(file);
  await h.run(row[0]);
  await h.run(row[2]);
  assert.deepEqual(h.trace.slice(-3), ['close', 'open 2', 'refresh']);
  const filtered = await h.read(file);
  assert.deepEqual(
    filtered.map((x) => x.command.title),
    ['↓↓ implemented by 2', '2 references', 'Show tests'],
  );
  await h.run(filtered[2]);
  assert.deepEqual(h.trace.slice(-3), ['close', 'open 3', 'refresh']);
  assert.equal(h.calls.queries, 2);
});

test('bounded dispatch includes interface children and stops when the last caller cancels', async () => {
  const h = await host({ methods: 90 }),
    file = doc(),
    caller = token();
  const gate = Promise.withResolvers();
  const original = h.results;
  h.results = async (...args) => {
    if (args[2].line) await gate.promise;
    return original(...args);
  };
  const result = h.read(file, caller);
  await tick();
  const sent = h.calls.queries;
  caller.isCancellationRequested = true;
  gate.resolve();
  assert.deepEqual(await result, []);
  assert.ok(sent > 2);
  assert.equal(h.calls.peak, 16);
  assert.equal(h.calls.queries, sent);
  const full = await h.read(file);
  assert.equal(full.length, 91 * 3);
  assert.equal(h.calls.queries, sent + 182);
});

test('a changed version never dispatches stale symbols or overwrites the new scan', async () => {
  const h = await host(),
    file = doc(),
    gate = Promise.withResolvers();
  h.symbols = () => gate.promise;
  const old = h.read(file);
  h.edit(file);
  h.symbols = () => iface(1);
  const fresh = await h.read(file);
  gate.resolve(iface(30));
  assert.deepEqual(await old, []);
  assert.equal(h.calls.queries, 4);
  assert.equal(fresh.length, 6);
  assert.deepEqual(await h.read(file), fresh);
  assert.equal(h.calls.symbols, 2);
});

test('a closed document cannot supply results for a reopened path and another Go edit invalidates results', async () => {
  const h = await host(),
    file = doc(),
    reopened = doc();
  await h.read(file);
  file.isClosed = true;
  await h.read(reopened);
  assert.equal(h.calls.symbols, 2);
  h.edit(doc('other.go'));
  await h.read(reopened);
  assert.equal(h.calls.symbols, 3);
});

test('empty results have a short lifetime, a missing symbol provider is always retried', async () => {
  const h = await host(),
    file = doc();
  h.symbols = () => [];
  assert.deepEqual(await h.read(file), []);
  h.symbols = () => Array.from({ length: 6 }, (_, line) => ({ kind: 7, range: { start: new Position(line, 0) } }));
  h.results = () => [];
  assert.deepEqual(await h.read(file), []);
  await h.read(file);
  assert.equal(h.calls.symbols, 2);
  assert.equal(h.calls.queries, 6);
  h.time += 1499;
  await h.read(file);
  assert.equal(h.calls.queries, 6);
  h.time++;
  h.results = () => [location('new.go', 3)];
  assert.ok((await h.read(file)).length);
  assert.equal(h.calls.symbols, 3);
});

test('failed requests never leave poisoned cache entries or occupied query slots', async () => {
  const h = await host(),
    file = doc(),
    normal = h.results;
  h.results = () => {
    throw Error('provider failed');
  };
  for (let i = 0; i < 10; i++) await assert.rejects(h.read(file), /provider failed/);
  h.results = normal;
  assert.equal((await h.read(file)).length, 9);
  assert.equal(h.calls.symbols, 11);
  assert.equal(h.calls.running, 0);
});

test('NO_CACHE shares overlapping work only', async () => {
  const h = await host({ noCache: true }),
    file = doc();
  await Promise.all([h.read(file), h.read(file)]);
  assert.equal(h.calls.symbols, 1);
  await h.read(file);
  assert.equal(h.calls.symbols, 2);
});

test('two files share the limit and an edit in one does not blank the other editor', async () => {
  const h = await host({ methods: 20 });
  const one = doc('one.go'),
    two = doc('two.go'),
    gate = Promise.withResolvers();
  const original = h.results;
  h.results = async (...args) => {
    if (args[2].line) await gate.promise;
    return original(...args);
  };
  const first = h.read(one),
    second = h.read(two);
  await tick();
  assert.equal(h.calls.peak, 16);
  h.edit(one);
  gate.resolve();
  assert.deepEqual(await first, []);
  assert.equal((await second).length, 63);
  // Data sampled across a Go edit may be shown for the unchanged file
  // but must not be cached as a fresh view of the updated workspace.
  await h.read(two);
  assert.equal(h.calls.symbols, 3);
  h.edit({ ...doc('readme.md'), languageId: 'markdown' });
  await h.read(two);
  assert.equal(h.calls.symbols, 3);
});

test('a late cancelled scan cannot delete a live replacement for the same document', async () => {
  const h = await host(),
    file = doc(),
    caller = token();
  const oldSymbols = Promise.withResolvers(),
    newSymbols = Promise.withResolvers();
  h.symbols = () => oldSymbols.promise;
  const old = h.read(file, caller);
  caller.isCancellationRequested = true;
  h.symbols = () => newSymbols.promise;
  const latest = h.read(file);
  oldSymbols.resolve(iface(2));
  assert.deepEqual(await old, []);
  const next = h.read(file);
  newSymbols.resolve(iface(2));
  const [a, b] = await Promise.all([latest, next]);
  assert.equal(a.length, 9);
  assert.deepEqual(a, b);
  assert.equal(h.calls.symbols, 2);
  assert.equal(h.calls.queries, 6);
});

test('disposing a provider drops work queued behind a query and releases the edit listener', async () => {
  const h = await host({ methods: 40 }),
    gate = Promise.withResolvers();
  const normal = h.results;
  h.results = async (...args) => {
    await gate.promise;
    return normal(...args);
  };
  const old = h.read(doc());
  await tick();
  const issued = h.calls.queries;
  h.provider.dispose();
  assert.equal(h.listenerCount(), 1);
  gate.resolve();
  assert.deepEqual(await old, []);
  assert.equal(h.calls.queries, issued);
});
