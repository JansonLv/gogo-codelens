# Go Focus Lens

![Go Gopher holding a connecting wire and a magnifying glass](./assets/go-focus-lens.png)

Follow Go interfaces in both directions and jump to references in VS Code. Click **Show tests** or **Hide tests** once to change every count and destination across your current profile. Test files are hidden by default.

[中文说明](#中文说明) · [Settings](https://github.com/JansonLv/gogo-codelens/blob/main/docs/configuration.md) · [Build and test](#build-and-test) · [Changelog](https://github.com/JansonLv/gogo-codelens/blob/main/CHANGELOG.md)

## Try it on an interface

Open [the sample module](https://github.com/JansonLv/gogo-codelens/tree/main/test/fixture) and look above the `Greeter` declaration in `greeter.go`. The module defines two production implementations and two test doubles.

```go
type Greeter interface {
    Greet(string) string
    Language() string
}
```

| What you see above `Greeter` | Where the implementation count takes you |
| --- | --- |
| `↓↓ implemented by 2` · `3 references` · **Show tests** | `english.go` and `spanish.go` |
| `↓↓ implemented by 4` · `7 references` · **Hide tests** | Both Go files plus `greeter_test.go` and `spanish_test.go` |

In this example the reference provider includes the interface declaration. Multiple locations in a file count separately. The actual locations come from your Go language server.

- **Follow an implementation** by clicking `↓↓ implemented by` above an interface or one of its methods.
- **Find the interface** by clicking `↑↑ from interface` above a type or method. Test-only interfaces follow the same switch.
- **Explore usages** by clicking the reference count. A single result opens directly. With several results, click once to preview a result, then double-click that result or press **Enter** to jump and close the list. **Esc** dismisses the preview.

## Install

Use VS Code 1.93 or later, enable `editor.codeLens` and install the [Go extension](https://marketplace.visualstudio.com/items?itemName=golang.Go) with `gopls`. Open a local Go module and wait for the language server to load.

1. Disable the original **GoGo CodeLens** (`xiaoxuxxxx.gogo-codelens`) and any earlier local filter build in this profile to avoid duplicate counts or commands. Keep the official Go extension enabled.
2. Install **Go Focus Lens** by **JansonLv**. The extension ID is `JansonLv.go-focus-lens`. For a local build, run **Extensions: Install from VSIX…** and select the packaged file.
3. Open a Go file. If VS Code requests a reload, follow the prompt. To return to the original extension, disable Go Focus Lens and re-enable GoGo CodeLens.

## One switch for all results

Only destination paths ending in `_test.go` are filtered. Files such as `mock_provider.go`, `test.go` and `a_test_helper.go` remain visible. A declaration with test results gets one switch next to its counts. Hover over the switch for the number of affected locations. When all results are hidden, the switch remains available.

Clicking the switch on the same declaration refreshes an open results list. If zero or one result remains, the list closes and the cursor stays at the declaration. Click the remaining count to jump. Built-in VS Code navigation commands continue to show the full results.

The switch changes `goFocusLens.hideTestFiles` in your current profile on this machine. It survives restarts and applies across workspaces. The extension does not write workspace settings. To include tests by default, change the user setting to `false`.

```json
{
  "goFocusLens.hideTestFiles": false
}
```

| Command Palette | Command ID |
| --- | --- |
| Go Focus Lens: Toggle Test Files | `goFocusLens.toggleTests` |
| Go Focus Lens: Refresh Implementations and References | `goFocusLens.restart` |

If a count looks stale after changing files outside VS Code, run the refresh command. If the built-in Go navigation also returns no results, run **Go: Restart Language Server**. See the [configuration guide](https://github.com/JansonLv/gogo-codelens/blob/main/docs/configuration.md) for per-symbol labels, visibility and caching.

## 中文说明

**Go Focus Lens** 在 Go 声明上方显示实现、接口和引用。默认隐藏 `*_test.go` 中的结果，在任意一处点 **显示测试** 或 **隐藏测试**，当前 VS Code 配置文件中的所有项目都会一起切换，重启后仍保留选择。

### 安装与使用

1. 使用 VS Code 1.93 或更高版本，启用官方 Go 扩展、`gopls` 和 `editor.codeLens`。如果已安装原版 GoGo CodeLens 或早期本地过滤版，请先停用它们，避免重复提示或命令冲突。
2. 安装 **JansonLv** 的 **Go Focus Lens**，扩展 ID 为 `JansonLv.go-focus-lens`。使用本地安装包时，在扩展视图的菜单中选择 **从 VSIX 安装**。
3. 在本地 Go 项目里打开接口声明，点 `↓↓ implemented by` 查实现，点结构体或方法上方的 `↑↑ from interface` 反查接口，点 `references` 查看引用。只有一个结果时直接跳转。多个结果时，单击具体结果预览，双击或按 **Enter** 跳转并收起列表。按 **Esc** 取消预览。
4. 需要回退时，停用 Go Focus Lens 并重新启用原版。原版使用 `gogoCodeLens` 设置，本扩展使用 `goFocusLens`，两者分别管理。

### 过滤示例

打开仓库中的 [test/fixture](https://github.com/JansonLv/gogo-codelens/tree/main/test/fixture) 目录，查看 `greeter.go` 里的 `Greeter`。隐藏测试时显示 **2 个实现、3 处引用**，点 **显示测试** 后变成 **4 个实现、7 处引用**。示例中的引用包含语言服务返回的接口声明，同一文件不同位置分别计数。

- 过滤依据是目标文件名的 `_test.go` 后缀。`mock_provider.go`、`test.go` 和 `a_test_helper.go` 都会保留。
- 有测试结果的声明上方只出现一个开关。即使结果全部被过滤，仍可点开关恢复。没有测试结果时，可在命令面板使用 **Go Focus Lens: 切换测试文件显示**。
- 在预览打开时，点同一声明上的开关可刷新当前列表。过滤后只剩一项或没有结果时，列表会收起，光标留在原处。开关位于声明上方，VS Code 原生预览标题栏和内置查找命令保持原样。
- 共享状态保存在当前配置文件的用户设置 `goFocusLens.hideTestFiles`，不会写入项目设置。如果外部改动后计数没有更新，可运行 **Go Focus Lens: 刷新实现和引用**。

## Build and test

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

## Credits and license

Go Focus Lens is an independent fork of [GoGo CodeLens 1.4.4](https://github.com/XiaoXuxxxx/gogo-codelens/tree/dd3ff2f27df047d8ac458b2b083f4e10c22a6f42) by Keeratikorn Pukayaporn. It retains the [MIT license](https://github.com/JansonLv/gogo-codelens/blob/main/LICENSE.md). The upstream project credits JetBrains IDEs, [VS Code TypeScript CodeLens](https://code.visualstudio.com/docs/typescript/typescript-editing#_implementations-codelens) and [go-interface-annotations](https://github.com/tkgalk/go-interface-annotations).

The icon adapts the [Go Gopher by Renee French](https://go.dev/blog/gopher) with a connecting wire and a magnifying glass. The mascot and the adapted icon are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Go Focus Lens is an independent community extension. See [NOTICE.md](https://github.com/JansonLv/gogo-codelens/blob/main/NOTICE.md) for details.
