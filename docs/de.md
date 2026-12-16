# ABUS Smartvest / caméras

Integration für ABUS-Smartvest-Alarmanlagen und ABUS-Kameras über die ABUS-Cloud.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **ABUS Smartvest / caméras** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und geben Sie E-Mail und Passwort Ihres Kontos der ABUS-Smartvest-App ein. Belassen Sie die **API-Adresse** beim Standardwert, sofern nichts anderes gesagt wird. Das **Aktualisierungsintervall** legt fest, wie oft die Cloud gelesen wird (mindestens 60 s). Speichern Sie und nutzen Sie **Verbindung testen**: Es zeigt, wie viele Melder und Kameras gefunden wurden. Die Zugangsdaten dienen nur der Kommunikation mit der ABUS-Cloud und werden nie in die Logs geschrieben.

## Verwendung

Öffnen Sie den Tab **Erkennung**, um die Geräte hinzuzufügen:

- die **Zentrale**: ein Schalter _Scharf_, ein Schalter _Heimmodus_ (beide aus = unscharf), eine schreibgeschützte Anzeige _Alarm_ und eine Anzeige _Sabotage_;
- jeder **Melder** (Bewegung, Öffnung, Rauch): Zustand, Sabotage und schwache Batterie;
- jede **Kamera**: ihr Bild, im Kamera-Widget des Dashboards und auf Anfrage im Chat.

## Szenen und Dashboards

**Auslöser**: _Alarm ausgelöst_, _Alarmmodus geändert_, _Sabotage erkannt_, _Melder ausgelöst_, jeweils mit Filtern und Variablen (Zone, Modus...). Sie lösen bei einer beim Lesen der Cloud festgestellten Änderung aus, nicht beim ersten Lesen nach einem Start.

**Aktionen**: _Alarmmodus setzen_ (scharf, Heimmodus, unscharf), _Alarmstatus aktualisieren_, _Kamerabild aufnehmen_. Ein von Gladys gesetzter Modus löst _Alarmmodus geändert_ nicht aus, sodass sich eine Szene nie selbst aufruft.

**Widget**: _Sicherheitsstatus_ zeigt Modus, Alarm und ausgelöste Melder mit den Schaltflächen Scharf / Heimmodus / Unscharf.

## Grenzen

ABUS dokumentiert seine Cloud-API nicht. Die Integration erwartet eine JSON-API mit Token (`POST /login`, `GET /installation`, `PUT /panel/mode`, `GET /cameras/<id>/snapshot`), gekapselt in `src/client.js`; sie wurde noch nicht mit einem echten Konto geprüft. Alles läuft über die Cloud: kein lokaler Modus und kein durchgehender Videostream (nur Bilder, höchstens 150 KB).

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-abus-smartvest-cameras/issues).
