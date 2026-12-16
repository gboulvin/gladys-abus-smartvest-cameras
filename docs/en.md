# ABUS Smartvest / caméras

Integration for ABUS Smartvest alarm systems and ABUS cameras, through the ABUS cloud.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **ABUS Smartvest / caméras** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and enter the e-mail and password of your ABUS Smartvest app account. Leave **API address** at its default unless told otherwise. **Refresh interval** sets how often the cloud is read (60 s minimum). Save, then use **Test the connection**: it reports how many detectors and cameras were found. Credentials are only used to talk to the ABUS cloud and are never written to the logs.

## Usage

Open the **Discovery** tab to add the devices:

- the **panel**: an _Armed_ switch, a _Home mode_ switch (both off = disarmed), a read-only _Alarm_ indicator and a _Tamper_ indicator;
- each **detector** (motion, opening, smoke): its state, tamper and low battery;
- each **camera**: its image, shown in the dashboard camera widget and on demand in chat.

## Scenes and dashboards

**Triggers**: _Alarm triggered_, _Alarm mode changed_, _Tamper detected_, _Detector triggered_ — each with filters and variables (zone, mode...). They fire on a change seen when the cloud is read, not on the first read after a start.

**Actions**: _Set the alarm mode_ (armed, home, disarmed), _Refresh the alarm status_, _Take a camera snapshot_. A mode set from Gladys fires no _mode changed_ trigger, so a scene can never loop on itself.

**Widget**: _Security status_ shows the mode, the alarm and the triggered detectors, with Arm / Home mode / Disarm buttons.

## Limits

ABUS publishes no documentation of its cloud API. The integration expects a JSON API with a bearer token (`POST /login`, `GET /installation`, `PUT /panel/mode`, `GET /cameras/<id>/snapshot`), isolated in `src/client.js`; it has not been verified against a real account yet. Everything goes through the cloud: there is no local mode, and no continuous video stream (snapshots only, 150 KB at most).

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-abus-smartvest-cameras/issues).
