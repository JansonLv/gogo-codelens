// Run via test/run-vscode.py --benchmark. All sources and the RPC trace live
// inside its disposable directory. Do not log code or request payloads.
const vscode = require('vscode');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: wait } = require('node:timers/promises');

const exec = vscode.commands.executeCommand;
const report = process.env.LENS_REPORT;
const trace = path.join(path.dirname(report), 'gopls.log');
const log = (entry) => fs.appendFileSync(report, JSON.stringify(entry) + '\n');

function fixtures(folder) {
  const write = (name, body) => fs.writeFileSync(path.join(folder, name + '.go'), 'package greeting\n\n' + body);
  const repeat = (n, line) => Array.from({ length: n }, (_, i) => line(i)).join('\n');
  write('wide', 'type Wide interface {\n' + repeat(64, (i) => 'Step' + i + '()') + '\n}');
  for (const [suffix, name] of [
    ['', 'RealWorker'],
    ['_test', 'FakeWorker'],
  ]) {
    write(
      'wide_impl' + suffix,
      'type ' +
        name +
        ' struct{}\n' +
        repeat(64, (i) => 'func (' + name + ') Step' + i + '() {}') +
        '\nfunc Run' +
        name +
        '(w Wide) {\n' +
        repeat(64, (i) => 'w.Step' + i + '()') +
        '\n}',
    );
  }
  write(
    'none',
    repeat(72, (i) => 'func unused' + i + '() {}'),
  );
  write(
    'many',
    repeat(96, (i) => 'func Many' + i + '() {}'),
  );
  write('consumers', 'func Each() {\n' + repeat(96, (i) => 'Many' + i + '()') + '\n}');
}

function countQueries(start) {
  const fd = fs.openSync(trace, 'r');
  try {
    const buf = Buffer.alloc(fs.fstatSync(fd).size - start);
    fs.readSync(fd, buf, 0, buf.length, start);
    const queries = buf
      .toString()
      .match(/(?:Sending|Received) request 'textDocument\/(?:implementation|references)\b/gi);
    return queries?.length ?? 0;
  } finally {
    fs.closeSync(fd);
  }
}

async function run() {
  const folder = vscode.workspace.workspaceFolders[0].uri;
  assert.equal(path.resolve(folder.fsPath), path.join(path.dirname(report), 'work'));
  fixtures(folder.fsPath);
  const open = (name) => vscode.workspace.openTextDocument(vscode.Uri.joinPath(folder, name + '.go'));
  const sample = await open('greeter');
  await vscode.window.showTextDocument(sample);
  for (const id of ['golang.go', process.env.LENS_ID]) await vscode.extensions.getExtension(id).activate();
  const ready = () => exec('vscode.executeImplementationProvider', sample.uri, new vscode.Position(2, 6));
  const deadline = Date.now() + 40000;
  while ((await ready())?.length !== 4) {
    assert.ok(Date.now() < deadline, 'Sample module did not load');
    await wait(200);
  }
  await wait(400);
  const restart = () => exec('goFocusLens.restart');
  const read = async (doc) =>
    (await exec('vscode.executeCodeLensProvider', doc.uri, 500)).filter((l) =>
      l.command?.command.startsWith('goFocusLens.'),
    );
  const cases = [
    ['greeter', 'cold'],
    ['many', 'cold'],
    ['wide', 'cold'],
    ['wide', 'concurrent'],
    ['wide', 'cached'],
    ['wide', 'toggle'],
    ['none', 'cached'],
  ];
  for (const [name, mode] of cases) {
    const doc = await open(name),
      width = mode === 'concurrent' ? 4 : 1;
    await restart();
    const warm = await read(doc);
    if (name === 'wide') assert.equal(warm.length, 195);
    if (name === 'many') assert.equal(warm.length, 96);
    if (name === 'none') assert.equal(warm.length, 0);
    await wait(80);
    const ms = [],
      requests = [];
    for (let i = 0; i < 7; i++) {
      if (mode === 'cold' || mode === 'concurrent') await restart();
      const offset = fs.statSync(trace).size;
      const start = performance.now();
      if (mode === 'toggle') await exec('goFocusLens.toggleTests');
      const results = await Promise.all(Array.from({ length: width }, () => read(doc)));
      ms.push(+(performance.now() - start).toFixed(1));
      const titles = (rows) => rows.map((l) => l.command.title);
      assert.equal(results[0].length, warm.length);
      for (const rows of results.slice(1)) assert.deepEqual(titles(rows), titles(results[0]));
      await wait(35);
      requests.push(countQueries(offset));
    }
    if (mode === 'cold')
      assert.ok(
        requests.every((n) => n > 0),
        'No gopls requests found in trace',
      );
    log({ name, mode, width, ms, median: ms.slice().sort((a, b) => a - b)[3], requests });
  }
}

exports.run = async () => {
  try {
    await run();
    log({ passed: true });
  } catch (error) {
    log({ error: String(error) });
    throw error;
  }
};
