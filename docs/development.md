# Building and testing Go Focus Lens

Use Node.js 24 or newer and npm. The extension bundles its runtime code and uses the VS Code API for navigation.

```sh
npm ci --ignore-scripts
npm test
npm run package
```

The build produces `go-focus-lens-1.5.0.vsix`. To test the sample and the packaged extension with real Go navigation, install Go, `gopls`, Python 3 and the `code` CLI. The integration runner uses the desktop executable on macOS by default. Use `--code` to supply another executable. The default VS Code profile must contain `golang.go`. For the Chinese run it also needs the Simplified Chinese language pack.

```sh
(cd test/fixture && go test ./...)
python3 test/run-vscode.py
python3 test/run-vscode.py --locale zh-cn
```

Keep the temporary test window in the foreground during navigation checks. Each run uses two fresh VS Code processes sharing a disposable profile, an isolated extension directory and a copy of the sample Go module. The second process checks that the switch survived a restart.

## Measuring query performance

Run `python3 test/run-vscode.py --benchmark` after packaging. This uses an isolated Go module and reports seven samples for each scenario, including durations in milliseconds and counts of implementation and reference requests recorded by the Go language server. The benchmark covers repeated and overlapping requests, empty results and switching test visibility.

The cold cases reset the extension cache while keeping the language server running. Compare packages using the same VS Code version, Go tools and machine. The reported durations measure CodeLens requests in the extension host, excluding screen rendering.
