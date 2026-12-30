// Run inside a disposable VS Code extension test host, never the user's workspace.
const vscode = require('vscode');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const id = process.env.LENS_ID;
const chinese = process.env.LENS_LOCALE === 'zh-cn';
const showTests = chinese ? '显示测试' : 'Show tests';
const hideTests = chinese ? '隐藏测试' : 'Hide tests';
const exec = vscode.commands.executeCommand;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const log = (obj) => fs.appendFileSync(process.env.LENS_REPORT, JSON.stringify(obj) + '\n');
const position = (line, col = 1) => new vscode.Position(line - 1, col - 1);
const key = (loc) => path.basename(loc.uri.fsPath) + ':' + (loc.range.start.line + 1);
const lensLocations = (lens) => (lens?.command?.arguments?.[2] || []).map(key).sort();
const lineOf = (doc, pattern) => {
  const i = doc
    .getText()
    .split(/\r?\n/)
    .findIndex((line) => pattern.test(line));
  assert.ok(i >= 0, 'Missing ' + pattern + ' in ' + doc.fileName);
  return i + 1;
};
const setting = () => vscode.workspace.getConfiguration('goFocusLens').get('hideTestFiles');
const at = async (doc, line) =>
  ((await exec('vscode.executeCodeLensProvider', doc.uri, 100)) || []).filter(
    (lens) => lens.range.start.line === line - 1,
  );
const get = async (doc, line, kind) =>
  (await at(doc, line)).find((lens) =>
    kind === 'switch'
      ? lens.command?.command === 'goFocusLens.toggleTests'
      : kind === 'references'
        ? /references?/.test(lens.command?.title || '')
        : /implemented|from interface/.test(lens.command?.title || ''),
  );
const click = (lens) => {
  assert.ok(lens?.command?.command, 'Missing clickable lens');
  return exec(lens.command.command, ...lens.command.arguments);
};
async function eventually(action, timeout = 10000) {
  const until = Date.now() + timeout;
  let last;
  do {
    try {
      const out = await action();
      if (out) return out;
    } catch (error) {
      last = error;
    }
    await sleep(150);
  } while (Date.now() < until);
  throw last || Error('Timed out waiting for editor');
}
async function run() {
  const go = vscode.extensions.getExtension('golang.go');
  const fork = vscode.extensions.getExtension(id);
  assert.ok(go && fork, 'Both the official Go extension and Go Focus Lens must be installed');
  const directory = vscode.workspace.workspaceFolders[0].uri.fsPath;
  assert.equal(vscode.env.language, process.env.LENS_LOCALE);
  assert.equal(fork.packageJSON.version, process.env.LENS_VERSION);
  const doc = (name) => vscode.workspace.openTextDocument(vscode.Uri.file(path.join(directory, name)));
  const provider = await doc('greeter.go');
  const decl = lineOf(provider, /^type Greeter interface/);
  const methods = ['Greet', 'Language'].map((name) => lineOf(provider, new RegExp('^\\s*' + name + '\\(')));
  const show = async (file) => vscode.window.showTextDocument(file, { preview: false });
  const native = async (command) =>
    (await exec('vscode.execute' + command + 'Provider', provider.uri, position(decl, 6))) || [];
  await show(provider);
  await Promise.all([go.activate(), fork.activate()]);
  await eventually(async () => (await native('Implementation')).length === 4, 40000);
  await sleep(380);
  const fullImpl = (await native('Implementation')).map(key).sort();
  const fullRef = (await native('Reference')).map(key).sort();
  assert.equal(fullRef.filter((r) => r.includes('_test.go:')).length, 4);
  assert.equal(fullImpl.filter((r) => r.includes('_test.go:')).length, 2);
  const keep = (all, hide) => all.filter((file) => !hide || !file.includes('_test.go:'));
  const phase = process.env.LENS_PHASE;
  log({
    phase,
    locale: vscode.env.language,
    code: vscode.version,
    go: go.packageJSON.version,
    extension: fork.packageJSON.version,
    preference: setting(),
    fullImpl,
    fullRef,
    initial: (await at(provider, decl)).map((l) => l.command.title),
  });
  async function check(hide) {
    assert.equal(setting(), hide);
    return eventually(async () => {
      const row = await at(provider, decl);
      const sw = row.filter((x) => x.command?.command === 'goFocusLens.toggleTests');
      assert.equal(sw.length, 1, 'Only one shared control per line');
      assert.equal(sw[0].command.title, hide ? showTests : hideTests);
      const impl = await get(provider, decl, 'implementation'),
        refs = await get(provider, decl, 'references');
      assert.deepEqual(lensLocations(impl), keep(fullImpl, hide));
      assert.deepEqual(lensLocations(refs), keep(fullRef, hide));
      assert.equal(impl.command.title, '↓↓ implemented by ' + keep(fullImpl, hide).length);
      assert.equal(refs.command.title, keep(fullRef, hide).length + ' references');
      for (const n of methods) {
        assert.equal(lensLocations(await get(provider, n, 'implementation')).length, hide ? 2 : 4);
        const methodReferences = (await exec('vscode.executeReferenceProvider', provider.uri, position(n, 2)))
          .map(key)
          .filter((k) => k !== 'greeter.go:' + n);
        assert.deepEqual(lensLocations(await get(provider, n, 'references')), keep(methodReferences, hide).sort());
      }
      assert.deepEqual((await native('Implementation')).map(key).sort(), fullImpl);
      assert.deepEqual((await native('Reference')).map(key).sort(), fullRef);
      log({
        hidden: hide,
        labels: row.map((x) => x.command.title),
        targets: lensLocations(impl),
        references: lensLocations(refs),
      });
      return true;
    }, 5000);
  }
  const where = () => {
    const ed = vscode.window.activeTextEditor;
    return ed && path.basename(ed.document.fileName) + ':' + (ed.selection.active.line + 1);
  };
  async function requireFocus() {
    if (!vscode.window.state.focused) {
      log({ waitingForFocus: true });
      await eventually(() => {
        assert.ok(vscode.window.state.focused, 'Keep the Go Focus Lens test window in the foreground');
        return true;
      }, 30000);
    }
  }
  async function expectClosed(label) {
    // The native next-result command is a no-op after the Peek widget closes.
    // Never close the widget ourselves until we have checked for the regression.
    await requireFocus();
    await exec('workbench.action.focusActiveEditorGroup');
    await sleep(260);
    const landed = where();
    assert.ok(landed);
    assert.ok(vscode.window.state.focused, 'The VS Code test window must have focus for next-result navigation');
    await exec('goToNextReference');
    await sleep(650);
    const afterNext = where();
    log({ label, landed, afterNext, closed: afterNext === landed });
    assert.equal(afterNext, landed, label + ': Peek followed the jump and still accepted Next');
  }
  async function jump(file, line, kind, refresh = false) {
    await show(file);
    await requireFocus();
    await exec('workbench.action.focusActiveEditorGroup');
    await sleep(240);
    const lens = await get(file, line, kind);
    assert.ok(lensLocations(lens).length > 1, kind + ' must have multiple results');
    await click(lens);
    await sleep(550);
    const origin = path.basename(file.fileName) + ':' + line;
    assert.equal(where(), origin, 'Opening a list must keep the source editor in place');
    if (refresh) {
      await click(await get(file, line, 'switch'));
      await sleep(560);
      assert.equal(where(), origin, 'Filtering must not jump to another file');
    }
    const targets = lensLocations(await get(file, line, kind));
    assert.ok(targets.length > 1 && !targets.includes(origin));
    // Enter and a double-click in the results tree both dispatch a goto event.
    await requireFocus();
    log({ action: 'revealReference', origin, targets, focus: vscode.window.state.focused, at: where() });
    await exec('revealReference');
    try {
      await eventually(() => targets.includes(where()), 3500);
    } catch (err) {
      log({ failed: 'jump', at: where(), focus: vscode.window.state.focused });
      throw err;
    }
    await expectClosed(origin + ' ' + kind + (refresh ? ' after refresh' : ''));
    await show(file);
    await sleep(250);
  }
  async function cycle(kind, hide, switchKind = false) {
    await show(provider);
    await requireFocus();
    await exec('workbench.action.focusActiveEditorGroup');
    await sleep(240);
    if (switchKind) {
      await click(await get(provider, decl, kind === 'references' ? 'implementation' : 'references'));
      await sleep(480);
    }
    await click(await get(provider, decl, kind));
    await sleep(520);
    if (!switchKind) await click(await get(provider, decl, 'switch'));
    await sleep(520);
    await check(hide);
    await requireFocus();
    await exec('workbench.action.focusActiveEditorGroup');
    await sleep(230);
    const want = keep(kind === 'references' ? fullRef : fullImpl, hide),
      visited = [];
    for (let i = 0; i < want.length; i++) {
      const prior = where();
      await requireFocus();
      await exec('goToNextReference');
      try {
        await eventually(() => where() !== prior, 2600);
      } catch (e) {
        log({ step: i, prior, kind, visited, now: where() });
        throw e;
      }
      await sleep(175);
      visited.push(where());
    }
    log({ kind, switchKind, visited });
    assert.deepEqual(
      visited.slice().sort(),
      want,
      'Peek must stay on the selected result kind and visit only visible targets',
    );
    await exec('closeReferenceSearch');
    await show(provider);
    await sleep(250);
  }
  if (phase === 'restart') {
    await check(false);
    await exec('goFocusLens.toggleTests');
    await check(true);
    log({ restartRestored: true });
    return;
  }
  assert.equal(setting(), true);
  await check(true);
  const second = await doc('english.go');
  const secondLine = lineOf(second, /^type English struct/);
  const checkOther = async (hide) => {
    await eventually(async () => {
      const sw = await get(second, secondLine, 'switch');
      assert.equal(sw?.command?.title, hide ? showTests : hideTests);
      const refs = lensLocations(await get(second, secondLine, 'references'));
      assert.equal(
        refs.some((x) => x.includes('_test.go:')),
        !hide,
      );
      return true;
    });
  };
  await checkOther(true);
  const reverseTargets = async (hide) => {
    const row = await get(second, secondLine, 'implementation');
    assert.deepEqual(lensLocations(row), hide ? ['greeter.go:3'] : ['greeter.go:3', 'greeter_test.go:10']);
  };
  await reverseTargets(true);
  await jump(provider, decl, 'implementation');
  await jump(provider, methods[0], 'references');
  await jump(provider, decl, 'implementation', true);
  await jump(provider, methods[0], 'references', true);
  await check(true);
  await cycle('references', false);
  await checkOther(false);
  await reverseTargets(false);
  await cycle('implementation', true);
  await checkOther(true);
  await cycle('references', true, true);
  await show(second);
  await click(await get(second, secondLine, 'switch'));
  await check(false);
  const fresh = await doc('spanish.go');
  const freshLine = lineOf(fresh, /^type Spanish struct/);
  await show(fresh);
  assert.equal((await get(fresh, freshLine, 'switch'))?.command?.title, hideTests);
  await click(await get(fresh, freshLine, 'switch'));
  await check(true);
  const languageLine = lineOf(fresh, /^func .*Spanish.*\) Language\(/);
  await click(await get(fresh, languageLine, 'implementation'));
  await eventually(
    () =>
      vscode.window.activeTextEditor?.document.uri.toString() === provider.uri.toString() &&
      vscode.window.activeTextEditor.selection.active.line === methods[1] - 1,
  );
  log({ reverse: 'spanish.go:' + languageLine + ' -> greeter.go:' + methods[1], crossFile: true });
  const fixture = await doc('lens_examples.go');
  await show(fixture);
  await exec('goFocusLens.restart');
  await eventually(async () => {
    assert.deepEqual(lensLocations(await get(fixture, 3, 'implementation')), ['lens_examples.go:11']);
    assert.deepEqual(lensLocations(await get(fixture, 4, 'implementation')), ['lens_examples.go:13']);
    assert.equal((await get(fixture, 7, 'switch'))?.command.title, showTests);
    assert.equal((await get(fixture, 7, 'implementation'))?.command?.command, undefined);
    assert.equal((await get(fixture, 17, 'switch'))?.command.title, showTests);
    assert.equal((await get(fixture, 17, 'references'))?.command?.command, undefined);
    assert.equal(await get(fixture, 21, 'switch'), undefined);
    return true;
  });
  await jump(fixture, lineOf(fixture, /^type SharedReader struct/), 'implementation');
  await show(fixture);
  await click(await get(fixture, 3, 'implementation'));
  await eventually(() => vscode.window.activeTextEditor?.selection.active.line === 10);
  await expectClosed('single implementation');
  await click(await get(fixture, 17, 'switch'));
  await check(false);
  assert.deepEqual(lensLocations(await get(fixture, 17, 'references')), ['lens_examples_test.go:13']);
  assert.equal((await get(fixture, 7, 'implementation'))?.command?.title, '↓↓ implemented below');
  await click(await get(fixture, 3, 'implementation'));
  await sleep(520);
  await click(await get(fixture, 3, 'switch'));
  await sleep(520);
  assert.equal(where(), 'lens_examples.go:3', 'Filtering to a single result must not jump');
  await expectClosed('filtered to a single target');
  await click(await get(fixture, 3, 'switch'));
  await check(false);
  log({ singleTarget: true, testOnly: true, referenceOnly: true, noClutter: true });
}
exports.run = async () => {
  try {
    await run();
    log({ passed: true });
  } catch (error) {
    log({ error: String(error), detail: error.stack?.slice(0, 900) });
    throw error;
  }
};
