"""Exercise the packaged extension with gopls in disposable VS Code profiles."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile

BASE = Path(__file__).resolve().parent.parent
manifest = json.loads((BASE / 'package.json').read_text())
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--vsix', type=Path, default=BASE / f"{manifest['name']}-{manifest['version']}.vsix")
parser.add_argument('--gopls', type=Path, default=shutil.which('gopls'))
parser.add_argument('--benchmark', action='store_true', help='Measure real gopls calls and CodeLens latency')
parser.add_argument('--locale', choices=('en', 'zh-cn'), default='en')
parser.add_argument('--code', default='/Applications/Visual Studio Code.app/Contents/MacOS/Code',
                    help='Path to the VS Code desktop executable')
args = parser.parse_args()
if not args.gopls or not args.vsix.is_file():
    parser.error('Install gopls and run npm run package first.')
with zipfile.ZipFile(args.vsix) as archive:
    package = json.loads(archive.read('extension/package.json'))
    for key in ('name', 'publisher', 'version'):
        if package[key] != manifest[key]:
            parser.error(f'Packaged {key} does not match package.json')

def locate_extension(name):
    result = subprocess.check_output(['code', '--locate-extension', name], text=True).strip()
    if not result or not (Path(result) / 'package.json').is_file():
        parser.error(f'Install {name} in the default VS Code profile')
    return Path(result)

def go_env(key):
    return subprocess.check_output(['go', 'env', key], cwd=BASE / 'test/fixture', text=True).strip()

def index_language_pack(folder, profile):
    # Copying an installed extension skips VS Code's language pack install hook.
    # Give the isolated profile its own translation paths before its first launch.
    data = (folder / 'package.json').read_bytes()
    pack = json.loads(data)
    locale = next(loc for loc in pack['contributes']['localizations'] if loc['languageId'] == args.locale)
    extension = dict(extensionIdentifier=dict(id=f"{pack['publisher']}.{pack['name']}"), version=pack['version'])
    translations = {item['id']: str(folder / item['path']) for item in locale['translations']}
    entry = dict(hash=hashlib.sha256(data).hexdigest(), extensions=[extension],
                 translations=translations, label=locale.get('localizedLanguageName', args.locale))
    (profile / 'languagepacks.json').write_text(json.dumps({args.locale: entry}))

go = Path(go_env('GOROOT')) / 'bin/go'
gopls = args.gopls.absolute()
extensions = [locate_extension('golang.go')]
if args.locale == 'zh-cn':
    extensions.append(locate_extension('ms-ceintl.vscode-language-pack-zh-hans'))
env = {k: v for k, v in os.environ.items() if not k.startswith('VSCODE_') and k not in
       ('NODE_OPTIONS', 'ELECTRON_RUN_AS_NODE', 'VSCE_PAT', 'GH_TOKEN', 'GITHUB_TOKEN')}
env.update(PATH=f"{go.parent}:{gopls.parent}:{env['PATH']}", GOPROXY='off', GOPATH=go_env('GOPATH'),
           LENS_ID=f"{package['publisher']}.{package['name']}", LENS_VERSION=package['version'],
           LENS_LOCALE=args.locale)
subprocess.run([str(gopls), 'version'], env=env, check=True)

def execute(root, command, **kwargs):
    with (root / 'test-host.log').open('w') as logfile:
        result = subprocess.run(command, cwd=root, stdout=logfile, stderr=logfile, timeout=120, **kwargs)
    if result.returncode:
        print((root / 'test-host.log').read_text()[-1200:])
    return result.returncode

with tempfile.TemporaryDirectory(prefix='go-focus-lens-') as tmp:
    root = Path(tmp).resolve()
    extdir = root / 'extensions'
    for folder in (root / 'user/User', root / 'probe', extdir):
        folder.mkdir(parents=True)
    shutil.copytree(BASE / 'test/fixture', root / 'work')
    for extension in extensions:
        shutil.copytree(extension, extdir / extension.name)
    user = root / 'user/User/settings.json'
    settings = {
        'go.alternateTools': {'go': str(go), 'gopls': str(gopls)},
        'go.toolsManagement.autoUpdate': False, 'go.toolsManagement.checkForUpdates': 'off',
        'go.toolsEnvVars': {'GOPROXY': 'off'}, 'telemetry.telemetryLevel': 'off',
        'extensions.autoUpdate': False, 'extensions.autoCheckUpdates': False,
        'workbench.startupEditor': 'none', 'window.restoreWindows': 'none', 'git.enabled': False,
        'update.mode': 'none', 'window.title': 'Go Focus Lens test', 'workbench.editor.enablePreview': False,
    }
    if args.benchmark:
        # Request lenses explicitly so background rendering cannot skew the trace.
        settings['editor.codeLens'] = False
        settings['go.languageServerFlags'] = ['-rpc.trace', '-logfile=' + str(root / 'gopls.log')]
    user.write_text(json.dumps(settings))
    (root / 'probe/package.json').write_text(json.dumps(dict(name='go-filter-check', publisher='local',
        version='0.0.1', engines={'vscode': '^1.93.0'})))
    suite = 'benchmark.cjs' if args.benchmark else 'integration.cjs'
    shutil.copy2(BASE / 'test' / suite, root / 'probe/probe.js')
    common = ['--user-data-dir=' + str(root / 'user'), '--extensions-dir=' + str(extdir), '--locale=' + args.locale]
    ret = execute(root, ['code', *common, '--install-extension', str(args.vsix.resolve())], env=env)
    if ret:
        raise SystemExit(ret)
    if args.locale == 'zh-cn':
        index_language_pack(extdir / extensions[-1].name, root / 'user')
    phases = ('benchmark',) if args.benchmark else ('first', 'restart')
    for phase in phases:
        report = root / (phase + '.jsonl')
        steps = [args.code, *common, '--extensionDevelopmentPath=' + str(root / 'probe'),
                 '--extensionTestsPath=' + str(root / 'probe/probe.js'), '--skip-welcome', '--skip-release-notes',
                 '--disable-workspace-trust', '--new-window', str(root / 'work')]
        status = execute(root, steps, env=dict(env, LENS_REPORT=str(report), LENS_PHASE=phase))
        if not report.exists():
            raise SystemExit('No test results')
        records = [json.loads(line) for line in report.read_text().splitlines()]
        for entry in records:
            print(json.dumps(entry, ensure_ascii=False), flush=True)
        if status or not records or not records[-1].get('passed'):
            raise SystemExit(status or 1)
        assert not (root / 'work/.vscode/settings.json').exists()
        if phase == 'first':
            assert '"goFocusLens.hideTestFiles"' in user.read_text()
    print('PASS: benchmark' if args.benchmark else 'PASS: two independent VS Code sessions, no workspace settings written')
