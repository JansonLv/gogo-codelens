# Go Focus Lens

Jump between Go interfaces and their implementations in VS Code. Click the reference count above a declaration to see where it’s used.

![Jump from Greeter to English and back, hide test implementations, then show test references](https://raw.githubusercontent.com/JansonLv/gogo-codelens/main/assets/go-focus-lens.webp)

- A single result opens directly. With multiple results, click to preview, then **double-click or press Enter** to jump and close the list.
- **Show tests** and **Hide tests** update counts and results for implementations, interfaces and references together. Go Focus Lens hides `*_test.go` by default and remembers your choice across projects and restarts in the same VS Code profile.

## 中文说明

在 VS Code 里，点击 Go 接口上方的实现数量，跳到具体实现。点击类型或方法上方的 `↑↑ from interface`，反查接口。点击引用数量，查看代码在哪里被使用。

- 只有一个结果时直接跳转。多个结果时，单击预览，**双击或按 Enter** 跳转并收起列表。
- 默认隐藏 `*_test.go`。点一次 **显示测试** 或 **隐藏测试**，接口、实现和引用的计数与列表同步更新。只要沿用同一个 VS Code 配置文件，切换项目或重启后都会保留选择。

---

Based on [GoGo CodeLens](https://github.com/XiaoXuxxxx/gogo-codelens). [Credits and licenses](https://github.com/JansonLv/gogo-codelens/blob/main/NOTICE.md)
