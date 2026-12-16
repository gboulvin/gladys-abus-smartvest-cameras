# ABUS Smartvest / caméras

ABUS Smartvest alarm and ABUS cameras in Gladys Assistant, through the ABUS cloud: arm / disarm, detectors, camera images, scene triggers and actions, dashboard widget.

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: first version. The ABUS cloud API is not documented by ABUS: the client (`src/client.js`) is isolated and still to be verified against a real account.

## Install

From Gladys: **Integrations** → external integrations store → **ABUS Smartvest / caméras** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/gboulvin/gladys-abus-smartvest-cameras · Open in a codespace: https://codespaces.new/gboulvin/gladys-abus-smartvest-cameras

The Docker image is published by the **Release** workflow as `ghcr.io/gboulvin/gladys-abus-smartvest-cameras:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
