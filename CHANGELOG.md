# Change Log

## [1.5.0] - 2026-12-30

### Go Focus Lens

- Use one persistent switch to show or hide `*_test.go` in implementation, reverse interface and reference results. Counts and jump targets update together.
- Refresh a result list in place from the same declaration. Keep the cursor at the source if filtering leaves fewer than two results.
- Close the preview after a double-click or Enter. Keep single-click preview and direct navigation to one result.
- Share overlapping lookups, bound simultaneous implementation and reference requests to 16, and skip queued work for obsolete documents.
- Expire empty results after 1.5 seconds and prevent a reopened file from inheriting old locations. Add a benchmark that measures requests against a real Go language server.
- Add English and Simplified Chinese controls and a self-contained Go module for integration tests.
- Publish this fork under the separate `JansonLv.go-focus-lens` identifier. The earlier entries below are the history of upstream GoGo CodeLens.

## [1.4.4] - 2026-11-17

### Changed

- Use OIDC trusted publishing for Visual Studio Marketplace and Open VSX releases instead of personal access tokens.

## [1.4.3] - 2026-11-16

### Fixed

- Fix CodeLens errors when VS Code language providers return `undefined`. ([#5](https://github.com/XiaoXuxxxx/gogo-codelens/pull/5), thanks [@caiflower](https://github.com/caiflower))

## [1.4.2] - 2026-01-01

- (Docs) Add Open VSX Marketplace url in README file

## [1.4.1] - 2026-01-01

- Add Github action step to publish at https://open-vsx.org/

## [1.4.0] - 2025-12-18

- (Docs) Add acknowledgement section
- (Docs) Add troubleshooting section
- Add command for restart extension

## [1.3.1] - 2025-08-10

### Added

- (Docs) Add changelog of 1.3.1

## [1.3.0] - 2025-08-10

### Added

- Added type alias, constant and variable codelens

## [1.2.0] - 2025-08-06

### Added

- (Docs) Initial changelog document
- Implement caching for calculated CodeLens results.
- Added an option to choose the caching strategy.

## [1.0.1] - 2025-06-24

### Added

- (Docs) Add marketplace url

### Fixed

- Improve minor performance (some early return)

## [1.0.0] - 2025-06-23

### Added

- Initial release
