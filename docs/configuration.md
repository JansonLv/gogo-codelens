# Go Focus Lens settings

You can configure the extension in your VS Code `settings.json` or through the settings UI.

## Installation

Use VS Code 1.93 or later, enable `editor.codeLens` and install the [Go extension](https://marketplace.visualstudio.com/items?itemName=golang.Go) with `gopls`. Open a local Go module and wait for the language server to load.

1. Disable the original **GoGo CodeLens** (`xiaoxuxxxx.gogo-codelens`) and any earlier local filter build in this profile to avoid duplicate counts or commands. Keep the official Go extension enabled.
2. Install **Go Focus Lens** by **JansonLv**. The extension ID is `JansonLv.go-focus-lens`. For a local build, run **Extensions: Install from VSIX…** and select the packaged file.
3. Open a Go file. If VS Code requests a reload, follow the prompt. To return to the original extension, disable Go Focus Lens and re-enable GoGo CodeLens.

## Shared test visibility

Set `goFocusLens.hideTestFiles` to `true` (the default) to omit destinations ending in `_test.go`. Change this in User Settings or click the inline switch. All Go files in the same profile use this value. The setting affects implementation and reference results together, including reverse interface lookups.

Only names ending in `_test.go` are filtered. Files such as `mock_provider.go`, `test.go` and `a_test_helper.go` remain visible. If filtering leaves fewer than two results in an open preview, the list closes and the cursor stays at the declaration. Built-in VS Code navigation keeps its usual behavior.

The switch updates the current profile on this machine across workspaces. It leaves workspace settings untouched. You can also use **Go Focus Lens: Toggle Test Files** from the Command Palette.

The examples below illustrate the upstream annotation styles. When a result includes test files, the fork adds a single **Show tests** or **Hide tests** control to the row.

## Custom labels

Use `{{ count }}` to show the visible result count in a label. To customize the interface implementation label and hide references to variables, add the following to your user settings.

```json
{
  "goFocusLens.codelens.interface.implementBy.pluralTemplate": "{{ count }} implementations",
  "goFocusLens.codelens.variable.references.isEnabled": false
}
```

## Caching Strategy

| Setting | Description | Default |
|---------|-------------|---------|
| `goFocusLens.codelens.cacheStrategy` | Control reuse of completed CodeLens queries | `VERSION_AND_TIMESTAMP` |

| Possible Value | Description |
|---------|-------------|
| `VERSION_AND_TIMESTAMP` | Reuses results for the open document and version until a Go edit or manual refresh. Empty results expire after 1.5 seconds. |
| `NO_CACHE` | Skips reuse of completed queries. Overlapping requests for the same version can still share a scan.  |

Both strategies limit concurrent implementation and reference lookups to 16 across open files. A cancelled caller does not interrupt other readers. Queued work stops if the document changes or all readers cancel. Commands already sent to VS Code may still finish.

The default strategy keeps the full set of locations, so showing or hiding tests does not need a new query on a cache hit. A missing document symbol provider, a failed scan or a cancelled scan is never cached. If files change outside the editor, run **Go Focus Lens: Refresh Implementations and References** to clear the cache.

## Main switches

| Setting | Description | Default |
|---------|-------------|---------|
| `goFocusLens.codelens.enabled.showReferences` | Enable CodeLens annotations for all supported symbols to show how many times they are referenced. | `true` |
| `goFocusLens.codelens.enabled.showImplementations` | Enable CodeLens annotations for all supported symbols to show their implementations. | `true` |

### Function Configuration - `references`

| Enable Only `references`|
|---------|
|![function_ref](./images/function_ref.png)|

| Setting | Description | Default |
|---------|-------------|---------|
| `goFocusLens.codelens.function.references.isEnabled` | Enable CodeLens annotations above functions to show how many times they are referenced. | `true` |
| `goFocusLens.codelens.function.references.singularTemplate` | Template text displayed above a function with exactly one reference. | `{{ count }} reference` |
| `goFocusLens.codelens.function.references.pluralTemplate` | Template text displayed above a function with multiple references. | `{{ count }} references` |
| `goFocusLens.codelens.function.references.emptyText` | Text displayed above a function when no references are found. Leave empty to disable the annotation. | *(empty - hides CodeLens)* |

### Interface Configuration - `references`

| Enable Only `references` | Enable Both `implementBy` and `references` |
|---------|-------------|
|![interface_ref](./images/interface_ref.png)|![interface_all](./images/interface_all.png)|

| Setting | Description | Default |
|---------|-------------|---------|
| `goFocusLens.codelens.interface.references.isEnabled` | Enable CodeLens annotations above interfaces to show how many times they are referenced. | `true` |
| `goFocusLens.codelens.interface.references.singularTemplate` | Template text displayed above an interface with exactly one reference. | `{{ count }} reference` |
| `goFocusLens.codelens.interface.references.pluralTemplate` | Template text displayed above an interface with multiple references. | `{{ count }} references` |
| `goFocusLens.codelens.interface.references.emptyText` | Text displayed above an interface when no references are found. Leave empty to disable the annotation. | *(empty - hides CodeLens)* |

### Interface Configuration - `implementBy`

| Enable Only `implementBy` | Enable Both `implementBy` and `references` |
|---------|-------------|
|![interface_impl](./images/interface_impl.png)|![interface_all](./images/interface_all.png)|

| Setting | Description | Default |
|---------|-------------|---------|
| `goFocusLens.codelens.interface.implementBy.isEnabled` | Enable CodeLens annotations above interfaces to show how many types implement them. | `true` |
| `goFocusLens.codelens.interface.implementBy.singularTemplate` | Template text displayed above an interface with exactly one implementation. | `↓↓ implemented below` |
| `goFocusLens.codelens.interface.implementBy.pluralTemplate` | Template text displayed above an interface with multiple implementations. | `↓↓ implemented by {{ count }}` |
| `goFocusLens.codelens.interface.implementBy.emptyText` | Text displayed above an interface when no implementations are found. Leave empty to disable the annotation. | *(empty - hides CodeLens)* |

### Child method interface Configuration - `references`

| Enable Only `references` | Enable Both `implementBy` and `references` |
|---------|-------------|
|![method_interface_ref](./images/method_interface_ref.png)|![method_interface_all](./images/method_interface_all.png)|

| Setting | Description | Default |
|---------|-------------|---------|
| `goFocusLens.codelens.childMethodInterface.references.isEnabled` | Enable CodeLens annotations above interface methods to show how many times they are referenced. | `true` |
| `goFocusLens.codelens.childMethodInterface.references.singularTemplate` | Template text displayed above an interface method with exactly one reference. | `{{ count }} reference` |
| `goFocusLens.codelens.childMethodInterface.references.pluralTemplate` | Template text displayed above an interface method with multiple references. | `{{ count }} references` |
| `goFocusLens.codelens.childMethodInterface.references.emptyText` | Text displayed above an interface method when no references are found. Leave empty to disable the annotation. | `0 references` |

### Child method interface Configuration - `implementBy`

| Enable Only `implementBy` | Enable Both `implementBy` and `references` |
|---------|-------------|
|![method_interface_impl](./images/method_interface_impl.png)|![method_interface_all](./images/method_interface_all.png)|

| Setting | Description | Default |
|---------|-------------|---------|
| `goFocusLens.codelens.childMethodInterface.implementBy.isEnabled` | Enable CodeLens annotations above interface methods to show how many types implement them. | `true` |
| `goFocusLens.codelens.childMethodInterface.implementBy.singularTemplate` | Template text displayed above an interface method with exactly one implementation. | `↓↓ implemented below` |
| `goFocusLens.codelens.childMethodInterface.implementBy.pluralTemplate` | Template text displayed above an interface method with multiple implementations. | `↓↓ implemented by {{ count }}` |
| `goFocusLens.codelens.childMethodInterface.implementBy.emptyText` | Text displayed above an interface method when no implementations are found. Leave empty to disable the annotation. | `no implementation` |

### Method Configuration - `references`

| Enable Only `references` | Enable Both `implementFrom` and `references` |
|---------|-------------|
|![method_ref](./images/method_ref.png)|![method_all](./images/method_all.png)|

| Setting | Description | Default |
|---------|-------------|---------|
| `goFocusLens.codelens.method.references.isEnabled` | Enable CodeLens annotations above methods to show how many times they are referenced. | `true` |
| `goFocusLens.codelens.method.references.singularTemplate` | Template text displayed above a method with exactly one reference. | `{{ count }} reference` |
| `goFocusLens.codelens.method.references.pluralTemplate` |  Template text displayed above a method with multiple references. | `{{ count }} references` |
| `goFocusLens.codelens.method.references.emptyText` | Text displayed above a method when no references are found. Leave empty to disable the annotation. | *(empty - hides CodeLens)* |

### Method Configuration - `implementFrom`

| Enable Only `implementFrom` | Enable Both `implementFrom` and `references` |
|---------|-------------|
|![method_impl](./images/method_impl.png)|![method_all](./images/method_all.png)|

| Setting | Description | Default |
|---------|-------------|---------|
| `goFocusLens.codelens.method.implementFrom.isEnabled` | Enable CodeLens annotations above methods to show how many interface methods they implement. | `true` |
| `goFocusLens.codelens.method.implementFrom.singularTemplate` | Template text displayed above a method that implements exactly one interface method. | `↑↑ from interface` |
| `goFocusLens.codelens.method.implementFrom.pluralTemplate` | Template text displayed above a method that implements multiple interface methods. | `↑↑ from interface ({{ count }})` |
| `goFocusLens.codelens.method.implementFrom.emptyText` | Text displayed above a method that does not implement any interface methods. Leave empty to disable the annotation. | *(empty - hides CodeLens)* |

### Struct Configuration - `references`

| Enable Only `references` | Enable Both `implementFrom` and `references` |
|---------|-------------|
|![struct_ref](./images/struct_ref.png)|![struct_all](./images/struct_all.png)|

| Setting | Description | Default |
|---------|-------------|---------|
| `goFocusLens.codelens.struct.references.isEnabled` | Enable CodeLens annotations above structs to show how many times they are referenced. | `true` |
| `goFocusLens.codelens.struct.references.singularTemplate` | Template text displayed above a struct with exactly one reference. | `{{ count }} reference` |
| `goFocusLens.codelens.struct.references.pluralTemplate` | Template text displayed above a struct with multiple references. | `{{ count }} references` |
| `goFocusLens.codelens.struct.references.emptyText` | Text displayed above a struct when no references are found. Leave empty to disable the annotation. | *(empty - hides CodeLens)* |

### Struct Configuration - `implementFrom`

| Enable Only `implementFrom` | Enable Both `implementFrom` and `references` |
|---------|-------------|
|![struct_impl](./images/struct_impl.png)|![struct_all](./images/struct_all.png)|

| Setting | Description | Default |
|---------|-------------|---------|
| `goFocusLens.codelens.struct.implementFrom.isEnabled` | Enable CodeLens annotations above structs to show how many interfaces they implement. | `true` |
| `goFocusLens.codelens.struct.implementFrom.singularTemplate` | Template text displayed above a struct that implements exactly one interface. | `↑↑ from interface` |
| `goFocusLens.codelens.struct.implementFrom.pluralTemplate` | Template text displayed above a struct that implements multiple interfaces. | `↑↑ from interface ({{ count }})` |
| `goFocusLens.codelens.struct.implementFrom.emptyText` | Text displayed above a struct that does not implement any interfaces. Leave empty to disable the annotation. | *(empty - hides CodeLens)* |

### Type alias Configuration - `references`

| Enable Only `references` | Enable Both `implementFrom` and `references` |
|---------|-------------|
|![type_alias_ref](./images/type_alias_ref.png)|![type_alias_all](./images/type_alias_all.png)|

| Setting | Description | Default |
|---------|-------------|---------|
| `goFocusLens.codelens.typeAlias.references.isEnabled` | Enable CodeLens annotations above type aliases to show how many times they are referenced. | `true` |
| `goFocusLens.codelens.typeAlias.references.singularTemplate` | Template text displayed above a type alias with exactly one reference. | `{{ count }} reference` |
| `goFocusLens.codelens.typeAlias.references.pluralTemplate` | Template text displayed above a type alias with multiple references. | `{{ count }} references` |
| `goFocusLens.codelens.typeAlias.references.emptyText` | Text displayed above a type alias when no references are found. Leave empty to disable the annotation. | *(empty - hides CodeLens)* |

### Type alias Configuration - `implementFrom`

| Enable Only `implementFrom` | Enable Both `implementFrom` and `references` |
|---------|-------------|
|![type_alias_impl](./images/type_alias_impl.png)|![type_alias_all](./images/type_alias_all.png)|

| Setting | Description | Default |
|---------|-------------|---------|
| `goFocusLens.codelens.typeAlias.implementFrom.isEnabled` | Enable CodeLens annotations above type aliases to show how many interfaces they implement. | `true` |
| `goFocusLens.codelens.typeAlias.implementFrom.singularTemplate` | Template text displayed above a type alias that implements exactly one interface. | `↑↑ from interface` |
| `goFocusLens.codelens.typeAlias.implementFrom.pluralTemplate` | Template text displayed above a type alias that implements multiple interfaces. | `↑↑ from interface ({{ count }})` |
| `goFocusLens.codelens.typeAlias.implementFrom.emptyText` | Text displayed above a type alias that does not implement any interfaces. Leave empty to disable the annotation. | *(empty - hides CodeLens)* |

### Constant Configuration - `references`

| Enable Only `references` |
|---------|
|![constant_ref](./images/constant_ref.png)|

| Setting | Description | Default |
|---------|-------------|---------|
| `goFocusLens.codelens.constant.references.isEnabled` | Enable CodeLens annotations above constants to show how many times they are referenced. | `true` |
| `goFocusLens.codelens.constant.references.singularTemplate` | Template text displayed above a constant with exactly one reference. | `{{ count }} reference` |
| `goFocusLens.codelens.constant.references.pluralTemplate` | Template text displayed above a constant with multiple references. | `{{ count }} references` |
| `goFocusLens.codelens.constant.references.emptyText` | Text displayed above a constant when no references are found. Leave empty to disable the annotation. | *(empty - hides CodeLens)* |

### Variable Configuration - `references`

| Enable Only `references` |
|---------|
|![variable_ref](./images/variable_ref.png)|

| Setting | Description | Default |
|---------|-------------|---------|
| `goFocusLens.codelens.variable.references.isEnabled` | Enable CodeLens annotations above variables to show how many times they are referenced. | `true` |
| `goFocusLens.codelens.variable.references.singularTemplate` | Template text displayed above a variable with exactly one reference. | `{{ count }} reference` |
| `goFocusLens.codelens.variable.references.pluralTemplate` | Template text displayed above a variable with multiple references. | `{{ count }} references` |
| `goFocusLens.codelens.variable.references.emptyText` | Text displayed above a variable when no references are found. Leave empty to disable the annotation. | *(empty - hides CodeLens)* |
