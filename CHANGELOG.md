# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-16

### Added

- First version of the ABUS Smartvest / caméras integration (cloud): control panel (arm, home mode, alarm, tamper), detectors (motion, opening, smoke, battery) and cameras (images).
- Scene triggers (alarm triggered, mode changed, tamper detected, detector triggered), scene actions (set the alarm mode, refresh the status, take a camera snapshot) and the _Security status_ dashboard widget.
- Documentation and manifest texts in English, French, German and Spanish; cover image.

### Changed

- The SDK `@gladysassistant/integration-sdk` is at its latest version (0.16.1, no bump needed).

### Removed

- The demo devices, weather driver and demo scene/widget entries of the template.

[Unreleased]: https://github.com/gboulvin/gladys-abus-smartvest-cameras/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-abus-smartvest-cameras/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-abus-smartvest-cameras/releases/tag/v1.1.0
