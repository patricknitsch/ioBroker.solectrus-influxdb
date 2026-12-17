# SOLECTRUS InfluxDB Adapter -- Dokumentation

## Inhaltsverzeichnis

1. [InfluxDB-Konfiguration](#1-influxdb-konfiguration)
2. [Sensoren](#2-sensoren)
3. [Sensoren-Übersicht Tab](#3-sensoren-übersicht-tab)
4. [Prognosequellen](#4-prognosequellen)
5. [How-To: pvForecast mit pvnode](#5-how-to-pvforecast-mit-pvnode)
6. [Data-SOLECTRUS Formel-Engine](#6-data-solectrus-formel-engine)
7. [Item-Modi](#7-item-modi)
8. [Formel-Builder](#8-formel-builder)
9. [State Machine Modus](#9-state-machine-modus)
10. [Data Runtime Einstellungen](#10-data-runtime-einstellungen)
11. [Monitoring & Buffer](#11-monitoring--buffer)
12. [Berechnete Werte als Sensor-Quellen verwenden](#12-berechnete-werte-als-sensor-quellen-verwenden)
13. [Debugging](#13-debugging)
14. [Benachrichtigungen](#14-benachrichtigungen)
15. [Backup](#15-backup)
16. [MCP und Agenten-Hilfe](#16-mcp-und-agenten-hilfe)
17. [Systemzustand von Admin](#17-systemzustand-von-admin)

---

## 1. InfluxDB-Konfiguration

Adapter-Einstellungen öffnen und zum Tab **InfluxDB** wechseln.

URL und Token können auf zwei Wegen angegeben werden:

### Möglichkeit A (Standard): Eingabe in der Instanz

**Zugangsdaten** auf **Keine** lassen und URL, Port und Token direkt in die Felder eintragen.

### Möglichkeit B (ab Admin 8): ioBroker-Zugangsdaten „Login & Passwort“

URL und Token werden zentral in *System-Einstellungen → Zugangsdaten* gespeichert und im Feld **Zugangsdaten** ausgewählt (über ➕ auch direkt dort anlegbar):

- **Login** = URL, z.B. `http://192.168.1.10`
- **Passwort** = API-Token

Die Felder URL und Token sind dann gesperrt. Zugangsdaten der Form *Schlüssel* werden nicht unterstützt. Werden die Zugangsdaten im Admin geändert, startet der Adapter neu.

In der Instanz wird nur die Auswahl gespeichert (Verweis auf die Zugangsdaten), nicht URL oder Token selbst. Die Auswahl ist deshalb auch in Backups enthalten und bleibt bei einem Update aus Versionen bis 2.3.x erhalten.

### Felder

| Feld | Beschreibung |
|------|--------------|
| Zugangsdaten | **Keine** (Möglichkeit A) oder Zugangsdaten „Login & Passwort“ (Möglichkeit B) |
| URL | InfluxDB 2.x Server-Adresse ohne Port, z.B. `http://192.168.1.10` |
| Port | Standard `8086`. `0` = Standard-Port des Protokolls (z.B. 443 für HTTPS hinter einem Reverse Proxy). Ein Port in der URL hat Vorrang. |
| Organization | Deine InfluxDB-Organisation |
| Bucket | Ziel-Bucket für Zeitreihendaten |
| Token | API-Token mit **Schreibrechten** |
| Polling Interval (s) | Wie oft Sensorwerte gesammelt werden (5-30 Sekunden) |

Der Adapter prüft die Verbindung beim Start durch Schreiben eines Test-Punktes. Der Verbindungsstatus wird in `info.connection` angezeigt.

> **Update von älteren Versionen:** Ein Port in der URL (z.B. `http://192.168.1.10:8086`) wird beim ersten Start automatisch in das Feld **Port** übernommen. Eine URL ohne Port behält den Standard-Port ihres Protokolls (80 bzw. 443). Es ist nichts zu tun.

Am Ende dieses Tabs befinden sich:

- Eine Checkbox zum Aktivieren der **Data-SOLECTRUS** Formel-Engine (siehe Abschnitt 5)
- Eine Checkbox zum Aktivieren des **Expertenmodus** (siehe Abschnitt 2 -- Sensoren)

---

## 2. Sensoren

Zum Tab **Sensors** wechseln. Der Master/Detail-Editor zeigt alle konfigurierten Sensoren mit ihrem Live-Status und optionaler Gruppierung.

### Standardmodus vs. Expertenmodus

Standardmäßig läuft der Adapter im **Standardmodus**. Die Sensorliste zeigt alle vorkonfigurierten Sensoren (INVERTER_POWER, BATTERY_SOC, HOUSE_POWER, Prognosesensoren usw.). Im Standardmodus:

- Die Sensorliste kann nach **Ordnern/Gruppen** eingeklappt werden. Die vorkonfigurierten SOLECTRUS-Sensoren liegen in Ordnern wie in der Sensorübersicht von HELIOS: **Wechselrichter**, **Stromnetz**, **Batterie**, **Wallbox**, **E-Auto 1–5**, **Wärmepumpe**, **Prognose** und **Selbstdefinierte Verbraucher**. Sensoren aus dem früheren Ordner **Standard SOLECTRUS Sensoren** werden automatisch in diese Ordner einsortiert. Vorhandene Sensoren aus älteren Konfigurationen, die nicht zu den Standardsensoren passen, werden automatisch der Gruppe **Benutzerdefiniert** zugeordnet.
- **Editierbar**: Source State (ioBroker-Datenpunkt), Aktiviert-Checkbox
- **Nur lesen**: Sensorname, Datentyp, Measurement, Field, JSON-Vorlage
- **Ausgeblendet**: Hinzufügen-, Löschen-, Duplizieren-Buttons, Intern-Checkbox, Ordner/Gruppe, Einheit, Maximalwert, Alive-Timeout

So wird sichergestellt, dass Anfänger einfach Sensoren aktivieren und Quell-States zuweisen können, ohne versehentlich das InfluxDB-Mapping zu ändern. Im Standardmodus gelten folgende Standardwerte: **Werteüberwachung deaktiviert** (Maximalwert = 0) und **60 Minuten** Alive-Timeout. Die genaue Konfiguration ist im Expertenmodus möglich.

Für volle Kontrolle den **Expertenmodus** auf der InfluxDB-Einstellungsseite aktivieren. Im Expertenmodus:

- Alle Felder sind editierbar
- Sensoren können hinzugefügt, gelöscht, dupliziert und umsortiert werden
- Neu angelegte Sensoren starten in der Gruppe **Benutzerdefiniert** und können dort bei Bedarf umgruppiert oder ohne Gruppe gespeichert werden
- JSON-Vorlagen können auf Benutzerdefiniert umgestellt werden

### Sensor-Einstellungen

Die folgende Tabelle zeigt alle konfigurierbaren Felder pro Sensor. Im **Expertenmodus** sind alle Felder editierbar, und Sensoren können hinzugefügt, gelöscht und umsortiert werden.

Auf **Add** klicken (Expertenmodus) oder einen bestehenden Sensor auswählen und konfigurieren:

| Einstellung | Beschreibung | Modus |
|-------------|--------------|-------|
| Enabled | Sensor aktivieren/deaktivieren | Standard + Experte |
| Internal | Spiegelt den aktuellen Wert und hält das Monitoring aktiv, überspringt aber das Schreiben nach InfluxDB. Standard: `false`. | Experte |
| ioBroker Source State | Quell-Datenpunkt. Mit **Select** den Objektbaum durchsuchen. | Standard + Experte |
| Nur bei Änderung schreiben | Der Wert wird nicht im Abfrageintervall geschrieben, sondern jedes Mal, wenn sich der Quell-Datenpunkt ändert, und zwar mit dem Zeitpunkt der Änderung (**Zuletzt geändert**, `lc`). Liefert die Quelle denselben Wert erneut, entsteht kein neuer Punkt. Gedacht für selten wechselnde Werte wie die Fahrzeug-Sensoren. Nicht für JSON-Sensoren. Standard: aus, bei den Fahrzeug-Sensoren an. | Standard + Experte |
| Ordner/Gruppe | Optionaler Gruppenname für die linke Sensorliste. Leere Eingabe = **Ohne Gruppe**. Standard-Sensoren starten in ihrem HELIOS-Ordner (z. B. **Batterie**). Nicht passende Bestands- oder neue Expertenmodus-Sensoren starten in **Benutzerdefiniert**. | Experte |
| Sensor Name | Anzeigename (wird auch für die ioBroker State-ID unter `sensors.*` verwendet) | Experte |
| Einheit | Physikalische Einheit des Sensorwerts (z.B. `W`, `°C`, `%`, `A`). Wird automatisch aus `common.unit` des ioBroker-Objekts übernommen, wenn ein Quell-Datenpunkt ausgewählt wird. Standardmäßig `W`, falls keine Einheit konfiguriert ist. Im Expertenmodus manuell überschreibbar. | Experte |
| Maximalwert | Sensor-spezifischer Plausibilitätswert. Bei Überschreitung wird der letzte gültige Wert gesendet und eine Warnung ausgegeben. **0 = deaktiviert** (Standard). | Experte |
| Alive-Timeout (min, 0 = deaktiviert) | Wenn innerhalb dieser Zeitspanne kein neuer Wert empfangen wird: bei einem **Wert ungleich 0** wird eine Warnung ins Log geschrieben und der Zeitstempel im Übersicht-Tab **orange** markiert; bei einem **Wert von 0** wird stattdessen eine Info-Meldung ausgegeben und der nächste Prüfzyklus erst nach **60 Minuten** durchgeführt. **0 = deaktiviert**. Standard: `60`. Muss größer sein als das Aktualisierungsintervall des Quelladapters. | Experte |
| Datatype | `int`, `float`, `bool`, `string` oder `json` (JSON-Array) | Experte |
| Influx Measurement | InfluxDB Measurement-Name (z.B. `inverter`) | Experte |
| Influx Field | InfluxDB Feldname (z.B. `power`) | Experte |

Mindestens ein Sensor muss aktiviert sein, damit Daten geschrieben werden.

### Fahrzeug-Sensoren

SOLECTRUS unterstützt bis zu **5 Fahrzeuge**. Für jedes Fahrzeug `n` (1–5) gibt es einen eigenen Ordner **E-Auto n** mit diesen Sensoren:

| Sensor | Bedeutung | Typ |
|---|---|---|
| `CAR_BATTERY_SOC_n` | Ladestand (%) | float |
| `CAR_ODOMETER_n` | Kilometerstand (km) | float |
| `CAR_RANGE_n` | Restreichweite (km) | float |
| `CAR_CONNECTED_n` | Fahrzeug angesteckt | bool |
| `CAR_LATITUDE_n` / `CAR_LONGITUDE_n` | Standort (Grad) | float |

Fahrzeug 1 schreibt in das Measurement `car`, Fahrzeug 2–5 in `car_2` … `car_5`. Ein Auto meldet seine Werte nur, solange es online ist. Deshalb ist bei diesen Sensoren **Nur bei Änderung schreiben** aktiv und der Alive-Timeout aus (`0`). So landet jeder Messwert genau einmal mit dem Zeitpunkt seiner Änderung in InfluxDB, statt alle 5 Sekunden mit der aktuellen Zeit.

Beim **Start des Adapters** wird der aktuelle Wert jedes dieser Sensoren sofort einmal geschrieben, ebenfalls mit dem Zeitpunkt seiner letzten Änderung. Der Adapter wartet also nicht auf die nächste Änderung, und ein Wert, der sich während einer Adapter-Pause geändert hat, geht nicht verloren. Kennt InfluxDB den Punkt schon, wird er nur überschrieben, es entsteht kein Duplikat. Schreibt der Quelladapter seinen Wert nach einem Neustart neu und ändert sich dadurch **Zuletzt geändert**, erhält der Wert den neuen Zeitpunkt.

Der bisherige Sensor `CAR_BATTERY_SOC` (ohne Nummer) wird von SOLECTRUS weiterhin als `CAR_BATTERY_SOC_1` gelesen. Ein `CAR_MILEAGE_n` aus einer Entwicklerversion wird beim Start in `CAR_ODOMETER_n` umbenannt.

### Status-Symbole in der Sensorliste

- `⚪` = Sensor ist deaktiviert
- `🟡` = Sensor ist aktiv, aber **intern** (Monitoring ja, kein Influx-Write)
- `🟢` = Sensor ist aktiv und wird an InfluxDB gesendet

### JSON-Sensoren (Prognosedaten)

Für Prognose-/Wetterdaten den Datentyp auf **JSON-Array** setzen. Zwei Vorlage-Modi sind verfügbar:

| Modus | Beschreibung |
|-------|--------------|
| **Automatisch** | Erkennt bekannte Felder in den JSON-Daten (`y`, `clearsky`, `temp`) automatisch und schreibt jedes in das korrekte InfluxDB-Measurement/Field. Felder, die im JSON nicht vorhanden sind, werden stillschweigend übersprungen. |
| **Benutzerdefiniert** | Zeitstempel-Feld, Wert-Feld und InfluxDB-Typ manuell festlegen. Für nicht-standardmäßige JSON-Quellen verwenden. |

**Automatische Erkennung:**

| JSON-Feld | InfluxDB Measurement | InfluxDB Field | Typ |
|-----------|---------------------|----------------|-----|
| `y` | `inverter_forecast` | `power` | int |
| `clearsky` | `inverter_forecast_clearsky` | `power` | int |
| `temp` | `outdoor_forecast` | `temperature` | float |

Felder, die im JSON nicht vorhanden sind, werden automatisch übersprungen.

### Funktionsweise

1. Der Adapter abonniert den Quell-Datenpunkt jedes Sensors
2. Werte werden unter `solectrus-influxdb.X.sensors.*` gespiegelt
3. In jedem Polling-Intervall werden aktuelle Werte in den Schreibpuffer aufgenommen (**Collect**)
4. Direkt nach dem Collect wird der Puffer an InfluxDB gesendet (**Flush**)

Sensoren mit aktivierter Option **Internal** werden weiterhin unter `solectrus-influxdb.X.sensors.*` gespiegelt und im Alive-/Maximalwert-Monitoring berücksichtigt, aber nicht an InfluxDB geschrieben.

### Verwendung im Objekte-Tab

Ab **Admin 8.3.28 mit js-controller 8** zeigt der Objekte-Tab, wo ein Datenpunkt verwendet wird (Objekt bearbeiten → Reiter **Verwendung**, im Objektbaum die Spalte *Verwendung*). Der Adapter meldet jeden Datenpunkt, den er liest:

| Anzeige | Zugriff | Klick öffnet |
|---|---|---|
| `Sensoren › Gruppe › Sensorname` | liest, reagiert auf Änderungen | Tab **Sensoren** |
| `Data-SOLECTRUS › Gruppe › Datenpunkt › Quelle` bzw. `› Eingänge / Formel` (Eingänge, `s()`/`v()`/`jp()` in Formeln und Regeln der Zustandsmaschine) | liest | Tab **Data Values** |
| `Benachrichtigungen › Synology Chat` (der Datenpunkt `message` des gewählten Kanals) | schreibt | Tab **Benachrichtigungen** |

Deaktivierte Sensoren und Datenpunkte erscheinen ausgegraut, der Synology-Chat-Datenpunkt bei ausgeschalteten Benachrichtigungen. Formel-Datenpunkte erscheinen nur bei aktivierter Formel-Engine. Die Liste erscheint auch bei gestoppter Instanz: js-controller liest sie dann aus den Einstellungen (`lib/stateUsagesCollector.js`).

### Collect & Flush Architektur

Collect und Flush laufen nahezu gleichzeitig, ohne sich gegenseitig zu blockieren:

1. **Collect** sammelt alle Sensorwerte und schreibt sie in den Buffer
2. **Sofort-Flush** -- nach dem Collect wird der Flush im nächsten Event-Loop-Tick ausgelöst (kein zusätzliches Warte-Intervall)
3. **Snapshot-and-Swap** -- beim Start des Flush wird der aktuelle Buffer als Batch entnommen und durch ein leeres Array ersetzt. Während der Flush-Vorgang auf die InfluxDB-Antwort wartet, schreibt ein paralleler Collect bereits in den neuen (leeren) Buffer. Der Batch wird dabei nicht verändert.
4. **Fehlerfall** -- schlägt der Flush fehl, wird der Batch chronologisch korrekt wieder vor den aktuellen Buffer gestellt. Es gehen keine Werte verloren.
5. **Überlappungsschutz** -- ein `isFlushing`-Guard verhindert, dass mehrere Flush-Vorgänge gleichzeitig laufen

### NaN-Schutz

Ungültige Werte (`NaN` bei int/float, `null`/`undefined` bei Strings) werden automatisch übersprungen und im Log gewarnt.

### Negative Werte

SOLECTRUS akzeptiert keine negativen Werte. Liefert ein Sensor nach dem Adapterstart einen negativen Wert, wird **einmalig** eine Warnung im Log ausgegeben. Die Werte werden trotzdem an InfluxDB gesendet, können dort aber zu fehlerhaften Auswertungen führen. Abhilfe: Quell-Datenpunkte prüfen oder die Data-SOLECTRUS Formel-Engine mit der Option **Negative Werte auf 0 begrenzen** (Clamp negative to 0) verwenden.

### Einheit – automatische Erkennung

Wenn ein Quell-Datenpunkt ausgewählt wird (über den **Select**-Dialog oder per Texteingabe), liest die Admin-UI beim Auswählen bzw. Verlassen des Source-State-Felds das `common.unit`-Attribut des ioBroker-Objekts aus und trägt es in das Feld **Einheit** ein. Ist keine Einheit am Datenpunkt hinterlegt, bleibt das Feld leer und in der Übersicht wird `W` als Standard angezeigt. Die Einheit kann im **Expertenmodus** jederzeit manuell geändert werden.

### Maximalwert-Validierung

Jeder numerische Sensor (`int`, `float` oder Standardtyp) unterstützt ein **Maximalwert**-Feld (im Expertenmodus konfigurierbar). Wird dieser Wert überschritten:

1. Es wird eine Warnung ins Log geschrieben: `Sensor "..." delivers implausible value (X > max Y). Using last valid value (Z) instead.`
2. Stattdessen wird der **zuletzt gültige Wert** (der zuletzt gemessene Wert unterhalb des Limits) an InfluxDB gesendet.
3. Falls noch kein gültiger Wert vorliegt, wird der Datenpunkt vollständig übersprungen.

Dadurch werden kurzzeitige Sensor-Ausreißer (z.B. kurze Burst-Lesungen von 99999 W) verhindert, die die Zeitreihendaten verfälschen würden.

Der Standardwert ist **0 (deaktiviert)** – die Werteüberwachung ist für neue Sensoren standardmäßig ausgeschaltet. Im Expertenmodus kann für jeden Sensor ein individuelles Limit gesetzt werden (z.B. `15000` oder `5000` für einen Zweitwechselrichter). Ist der Maximalwert auf `0` gesetzt, wird die Werteüberwachung für diesen Sensor deaktiviert.

### Field-Type-Konflikte

Meldet InfluxDB einen Field-Type-Konflikt (z.B. Float in ein bestehendes Int-Feld schreiben), wird der betroffene Sensor automatisch deaktiviert und der Buffer geleert.

---

## 3. Sensoren-Übersicht Tab

Der Tab **SOLECTRUS Overview** (erreichbar über die Tab-Leiste im Adapter-Bereich) zeigt in Echtzeit alle konfigurierten und aktiven Sensoren und Datenpunkte auf einen Blick.

![Sensor-Übersicht Beispiel](../img/sensor-overview.svg)

### Funktionen

- **Farblegende** (Toolbar oben rechts neben dem Titel): zeigt die Bedeutung der Kartenfarben auf einen Blick – **grün** = aktiver Sensor, **gelb** = interner Sensor, **orange** = Alive-Timeout überschritten, **rot** = Maximalwert überschritten.
- Der zugehörige Tab in der Tab-Leiste heißt allgemein **Sensoren**; der Inhalt darunter ist in zwei Abschnitte mit eigener Überschrift unterteilt: **InfluxDB-Sensoren** (blaues Diamant-Icon, tatsächlich nach InfluxDB übertragene Sensoren) und **Interne Sensoren** (🔒, nur sichtbar, wenn mindestens einer existiert).
- **InfluxDB-Sensoren Raster**: Zeigt alle aktivierten Sensoren, die tatsächlich nach InfluxDB geschrieben werden, als kompakte Karten in einem responsiven Raster. Jede Karte zeigt:
  - **Sensorname** und **Datentyp-Badge** (`int`, `float`, `bool`, `string`, `json`)
  - **Wert-Zeile** (nur numerische Sensoren): linksbündig **aktueller Wert mit Einheit** (z.B. `2697 W`); rechtsbündig **Maximalwert mit Einheit** als Badge – wird nur angezeigt, wenn der Maximalwert > 0 (Werteüberwachung aktiv). Zeigt *k.A.* an, wenn noch kein Wert empfangen wurde. JSON-Werte werden kompakt in Monospace-Schrift dargestellt. Sobald der konfigurierte Alive-Timeout überschritten ist, wird der aktuelle Wert **orange** dargestellt; wird zusätzlich der Maximalwert überschritten, hat **rot** Vorrang vor orange.
  - **Measurement: Field** — das Ziel in InfluxDB (getrennt durch einen Doppelpunkt)
  - **Quell-State** — die gelesene ioBroker-State-ID (gekürzt, voller Pfad als Tooltip)
  - **Zeitstempel-Zeile** (wird nur angezeigt, wenn ein Alive-Timeout konfiguriert ist): linksbündig **Zeitstempel** (Datum und Uhrzeit der letzten Wertaktualisierung); rechtsbündig **nächste erwartete Aktualisierung** als Badge (nur Uhrzeit, ohne Beschriftung, automatisch berechnet als Zeitstempel + Timeout-Intervall – keine manuelle Eingabe nötig). Bei einem aktuellen Wert von 0 wird das 60-Minuten-Fallback-Intervall für die Berechnung verwendet. Die Zeile wird **orange** dargestellt, wenn der Alive-Timeout überschritten wurde.
- **Interne Sensoren Raster** (nur sichtbar, wenn mindestens ein Sensor mit aktivierter **Internal**-Option existiert): Eigener Abschnitt unterhalb des InfluxDB-Sensoren-Rasters, in gleicher Kartendarstellung, aber mit **gelbem linken Rahmen** und **gelbem aktuellem Wert**. Da diese Sensoren nicht nach InfluxDB geschrieben werden, sind sie hier klar von den regulären (grünen) Sensoren getrennt.
- **Formel-Engine Raster** (wird nur angezeigt, wenn Data-SOLECTRUS aktiviert ist): Zeigt alle aktiven berechneten Items in der gleichen Kartendarstellung mit Modus-Badge, aktuellem Wert, State-ID und Formel/Ausdruck. Schriftgrößen bleiben in allen Gerätedrehungen konstant. Numerische Werte zeigen eine **Einheit** an (z.B. `2697 W`) – die im Item konfigurierte Einheit, standardmäßig `W` falls keine gesetzt ist; boolesche und String-Ergebnisse werden ohne Einheit angezeigt. Da Data-SOLECTRUS-Items nie direkt nach InfluxDB geschrieben werden (nur Sensoren), werden die Karten hier immer wie **interne Sensoren** mit **gelbem Rahmen** und **gelbem Wert** dargestellt.
  - Hat ein Item einen eigenen **Alive-Timeout** (oder nutzt ein aktiver Sensor mit Alive-Timeout das Item), zeigt die Zeitstempel-Zeile rechts den Timeout als Badge (*Eingänge: 15 min*, bei einem Sensor mit dessen Namen). Veraltete Eingänge werden darunter **orange** mit ihrem letzten Zeitstempel aufgeführt (*Eingang ohne Aktualisierung*), Wert und Zeitstempel werden ebenfalls **orange** (siehe [Alive-Monitoring](#alive-monitoring)).
- **JSON-Array Vorschau**: Bei Sensoren mit Datentyp `json` zeigt der Wert den **ersten Array-Eintrag** gefolgt von der Anzahl weiterer Einträge (z.B. `{"t":1710000000000,"y":1250} (+543 weitere Einträge)`).
- **Automatische Aktualisierung**: Der Tab aktualisiert sich alle 5 Sekunden selbstständig.
- **Layout-Umschalter**: Die Schaltfläche **Ganze Breite** / **Flexibel** in der Toolbar wechselt beide Raster zwischen einem flexiblen Mehrspalten-Layout und einem einspaltigem Vollbreiten-Layout. Die Auswahl wird im Browser gespeichert und beim nächsten Besuch wiederhergestellt.

### Navigation

Auf **Konfiguration öffnen** (oben rechts) klicken, um direkt zur Instanzkonfiguration dieses Adapters zu gelangen.

---

## 4. Prognosequellen

Prognose- und Wetterdaten von pvforecast oder ähnlichen Adaptern können mit **JSON-Sensoren** im Tab Sensoren nach InfluxDB geschrieben werden. Einfach den Datentyp auf **JSON-Array** setzen und die Vorlage **Automatisch** verwenden.

### Funktionsweise

1. Der Adapter abonniert einen oder mehrere JSON-States (z.B. `pvforecast.0.summary.JSONData`)
2. Wenn sich der JSON-State ändert, parst der Adapter das JSON-Array
3. Im **Automatik**-Modus durchsucht der Adapter jeden Eintrag nach bekannten Wert-Feldern (`y`, `clearsky`, `temp`)
4. Für jedes erkannte Feld wird ein Datenpunkt mit dem korrekten Measurement, Field und Typ in InfluxDB geschrieben
5. Da InfluxDB Punkte mit gleichem Measurement, Tags und Zeitstempel überschreibt, werden **bestehende Prognosepunkte automatisch aktualisiert**, wenn sich die Quelldaten ändern

### JSON-Format

Der Quell-State muss ein JSON-Array von Objekten enthalten. Jedes Objekt muss ein Zeitstempel-Feld (`t`) und ein oder mehrere Wert-Felder haben:

```json
[
  { "t": 1709035200000, "y": 1500, "clearsky": 2000, "temp": 12.5 },
  { "t": 1709038800000, "y": 2200, "clearsky": 2800, "temp": 14.0 }
]
```

### Vorkonfigurierte Prognosesensoren

Der Adapter enthält fünf vorkonfigurierte Prognosesensoren:

| Sensor | Measurement | Field | Typ | JSON-Feld |
|--------|-------------|-------|-----|-----------|
| INVERTER_POWER_FORECAST | `inverter_forecast` | `power` | int | `y` |
| INVERTER_POWER_FORECAST_CLEARSKY | `inverter_forecast_clearsky` | `power` | int | `clearsky` |
| INVERTER_POWER_FORECAST_MIN | `inverter_forecast` | `power_min` | int | `y_min` |
| INVERTER_POWER_FORECAST_MAX | `inverter_forecast` | `power_max` | int | `y_max` |
| OUTDOOR_TEMP_FORECAST | `outdoor_forecast` | `temperature` | float | `temp` |

Im **Automatik**-Modus erkennt ein einzelner JSON-Sensor alle vorhandenen Felder und schreibt sie automatisch. Du musst nur einen Sensor aktivieren und auf den JSON-Quell-State zeigen.

### Zeitstempel-Behandlung

- **Millisekunden** (Zahl >= 10^12): Direkt verwendet
- **Sekunden** (Zahl < 10^12): Automatisch in Millisekunden umgerechnet
- **ISO-String**: Geparst über `Date`-Konstruktor

---

## 5. How-To: pvForecast mit pvnode

Dieser Abschnitt erklärt, wie der **pvforecast**-Adapter mit SOLECTRUS InfluxDB für Prognosedaten verbunden wird.

### Voraussetzungen

- ioBroker mit installiertem pvforecast-Adapter
- SOLECTRUS InfluxDB-Adapter installiert und mit InfluxDB verbunden

### Schritt 1: pvforecast-Backend wählen

Der pvforecast-Adapter unterstützt zwei Backends:

| Backend | Verfügbare Felder | Beschreibung |
|---------|-------------------|--------------|
| **Standard** | `y` (Prognoseleistung) | Nur einfache PV-Leistungsprognose |
| **pvnode: ab V6.0.0** | `y`, `clearsky`, `temp` | Vollständige Prognose mit Clearsky-Einstrahlung und Temperatur |

> **Wichtig:** Die Felder `clearsky` (watt_clearsky) und `temp` sind **nur mit pvnode** als Backend verfügbar. Das Standard-pvForecast-Backend liefert nur das Feld `y` (Prognoseleistung).

### Schritt 2: pvforecast konfigurieren

1. pvforecast-Adapter in ioBroker installieren
2. PV-Anlagenparameter konfigurieren (Standort, Module, Ausrichtung usw.)
3. Wenn Clearsky- und Temperatur-Daten gewünscht sind, **pvnode** als Backend konfigurieren
4. Prüfen, dass `pvforecast.0.summary.JSONData` ein JSON-Array mit Prognosedaten enthält

### Schritt 3: JSON-Sensor in SOLECTRUS InfluxDB aktivieren

1. SOLECTRUS InfluxDB Adapter-Einstellungen öffnen
2. Zum Tab **Sensoren** wechseln
3. Den Sensor **INVERTER_POWER_FORECAST** (oder einen anderen Prognosesensor) finden
4. Den **ioBroker Source State** auf `pvforecast.0.summary.JSONData` setzen
5. Den Sensor aktivieren (Checkbox)
6. Konfiguration speichern

Der Adapter erkennt automatisch alle verfügbaren Felder in den JSON-Daten und schreibt sie nach InfluxDB:

- `y` -> `inverter_forecast.power` (immer verfügbar)
- `clearsky` -> `inverter_forecast_clearsky.power` (nur pvnode)
- `y_min` / `y_max` -> `inverter_forecast.power_min` / `power_max` (Variabilitätsband, nur pvnode Plus)
- `temp` -> `outdoor_forecast.temperature` (nur pvnode)

### Schritt 4: In InfluxDB prüfen

Nach dem nächsten pvforecast-Update den InfluxDB-Bucket auf die Measurements `inverter_forecast`, `inverter_forecast_clearsky` (nur pvnode) und `outdoor_forecast` (nur pvnode) prüfen. Im ersten Measurement sollte das Field `power`, im letzten das Field `temperature` sichtbar sein.

### Fehlerbehebung

- **Keine Daten geschrieben**: Sicherstellen, dass der Sensor aktiviert ist und der Source-State ein gültiges JSON-Array enthält
- **Nur Measurement `inverter_forecast`**: Das pvforecast-Backend ist nicht pvnode. Auf pvnode wechseln für die zusätzlichen Felder `clearsky` und `temp`
- **Zeitstempel falsch**: Prüfen, dass die JSON-Daten Unix-Zeitstempel (Sekunden oder Millisekunden) oder ISO-Strings verwenden

---

## 6. Data-SOLECTRUS Formel-Engine

Die Formel-Engine ist ein optionales Feature zur Berechnung abgeleiteter Werte aus beliebigen ioBroker-States. Aktivierung über die Checkbox **Data-SOLECTRUS aktivieren (Formel-Engine)** im InfluxDB-Tab.

Bei Aktivierung erscheinen zwei zusätzliche Tabs:

- **Data Values** -- Berechnete Items konfigurieren
- **Data Runtime** -- Globale Polling- und Snapshot-Einstellungen

### Konzepte

- **Items** sind die Bausteine. Jedes Item liest einen oder mehrere ioBroker-States und erzeugt einen Ausgabe-State unter `solectrus-influxdb.X.ds.*`
- Items können in drei Modi betrieben werden: **Source**, **Formula** oder **State Machine**
- Items lassen sich in **Ordner/Gruppen** organisieren
- Berechnete Werte können als Sensor-Quellen für die InfluxDB-Speicherung verwendet werden
- Jedes Item hat ein optionales **Einheit**-Feld (Platzhalter `W`). Ist keine Einheit gesetzt, zeigt das Formel-Engine-Raster im **SOLECTRUS Overview**-Tab (siehe Abschnitt 3) für numerische Items standardmäßig `W` an — wie bei den InfluxDB-Sensoren. Boolesche und String-Items werden nie mit Einheit angezeigt.
- Jedes Item hat ein Feld **Alive-Timeout in min (0 = deaktiviert)** (Standard: `0`). Damit werden die Eingänge eines Items überwacht, das kein aktiver Sensor nutzt. Jeder Eingang hat neben **neg→0** eine Checkbox **Alive** (im Modus *Quelle*: **Quell-State überwachen (Alive)**), mit der die Überwachung für diesen Eingang abgeschaltet werden kann; der Wert wird weiterhin berechnet. Details siehe [Alive-Monitoring](#alive-monitoring).

---

## 7. Item-Modi

### Source-Modus

Spiegelt einen einzelnen ioBroker-State. Optional kann ein Wert aus einem JSON-Payload per JSONPath extrahiert werden.

| Einstellung | Beschreibung |
|-------------|--------------|
| ioBroker Source State | Der zu spiegelnde State |
| JSONPath (optional) | Verschachtelten Wert extrahieren, z.B. `$.apower` |
| Datatype | `number` (Standard), `boolean`, `string` oder `mixed` |
| Clamp negative to 0 | Negative Ausgabewerte durch 0 ersetzen |

### Formula-Modus

Berechnet einen Wert aus mehreren benannten Inputs mittels mathematischem Ausdruck.

| Einstellung | Beschreibung |
|-------------|--------------|
| Inputs | Benannte Variablen, jeweils mit einem ioBroker-Quell-State verknüpft |
| Formula expression | Mathematischer Ausdruck mit den Input-Variablennamen |
| Datatype | Ausgabetyp |
| Clamp / Min / Max | Optionale Ausgabebegrenzung |

**Input-Konfiguration:**

| Feld | Beschreibung |
|------|--------------|
| Key | Variablenname für die Formel (z.B. `pv1`) |
| ioBroker Source State | State, aus dem der Wert gelesen wird |
| JSONPath (optional) | Aus JSON-Payload extrahieren |
| Clamp input negative to 0 | Diesen Input vor der Formelauswertung auf 0 begrenzen |

**Beispielformel:** `pv1 + pv2 + pv3`

### Verfügbare Funktionen

| Funktion | Beschreibung | Beispiel |
|----------|--------------|----------|
| `min(a, b)` | Kleinerer von zwei Werten | `min(5, 10)` = 5 |
| `max(a, b)` | Größerer von zwei Werten | `max(0, wert)` |
| `clamp(v, min, max)` | Wert zwischen Grenzen begrenzen | `clamp(v, 0, 100)` |
| `IF(bed, dann, sonst)` | Bedingung | `IF(soc > 80, überschuss, 0)` |
| `abs(v)` | Absolutwert | `abs(-5)` = 5 |
| `round(v)` | Auf Ganzzahl runden | `round(3.7)` = 4 |
| `floor(v)` / `ceil(v)` | Abrunden / Aufrunden | `floor(3.7)` = 3 |
| `pow(basis, exp)` | Potenz | `pow(2, 3)` = 8 |

### State-Funktionen (erweitert)

Diese Funktionen lesen ioBroker-States direkt in einer Formel, ohne benannte Inputs zu definieren:

| Funktion | Beschreibung | Beispiel |
|----------|--------------|----------|
| `s("id")` | State als sicheren Zahlenwert lesen (0 falls nicht verfügbar) | `s("hm-rpc.0.power") + 100` |
| `v("id")` | State als Rohwert lesen (String/Zahl/Boolean) | `v("mqtt.0.status")` |
| `jp("id", "$.pfad")` | Wert aus JSON-State per JSONPath extrahieren | `jp("shelly.0.json", "$.apower")` |

### Unterstützte Operatoren

`+`, `-`, `*`, `/`, `%`, `()`, `&&`, `||`, `!`, `==`, `!=`, `>=`, `<=`, `>`, `<`, `? :`

---

## 8. Formel-Builder

Neben dem Formel-Eingabefeld auf **Builder...** klicken um den visuellen Formel-Builder zu öffnen.

Der Builder bietet:

- **Variablen (Inputs)** -- Klick fügt benannte Input-Variablen ein
- **Operatoren** -- Klick fügt Operatoren ein, mit Tooltips zur Erklärung
- **Funktionen** -- Funktions-Vorlagen einfügen (`min`, `max`, `clamp`, `IF`)
- **State-Funktionen** -- `s()`, `v()` oder `jp()` mit State-Auswahldialog einfügen
- **Beispiele** -- Häufige Formelmuster (PV-Summe, Überschuss, Prozent, Begrenzung, Bedingungen)
- **Live-Vorschau** -- Formelergebnis in Echtzeit sehen (Adapter muss laufen)

Die Formel ist jederzeit als Klartext editierbar. Der Builder fügt Bausteine nur an der Cursorposition ein.

---

## 9. State Machine Modus

Der State Machine Modus erzeugt String- oder Boolean-States basierend auf Regeln. Regeln werden von oben nach unten ausgewertet; die **erste passende Regel gewinnt**.

Einsatzgebiete:
- Numerische Statuscodes in lesbare Labels übersetzen
- Betriebsmodi anhand mehrerer Sensorwerte bestimmen
- Boolean-Flags aus komplexen Bedingungen erzeugen

### Konfiguration

| Einstellung | Beschreibung |
|-------------|--------------|
| Inputs | Benannte Variablen (wie im Formula-Modus) |
| Datatype | `string` oder `boolean` |
| Rules | Geordnete Liste von Bedingungs-/Ausgabe-Paaren |

### Regeln

Jede Regel hat:

| Feld | Beschreibung |
|------|--------------|
| Condition | Formelausdruck, der als wahr/falsch ausgewertet wird. Input-Variablennamen und Operatoren verwenden. |
| Output Value | Der String- oder Boolean-Wert, der bei passender Bedingung ausgegeben wird. |

**Spezielle Bedingungen:**
- `true` oder leer = Standard/Fallback-Regel (passt immer)
- Input-Variablen und Operatoren verwenden: `soc < 10`, `battery > 80 && surplus > 0`

### Beispiel

Für ein Item mit Inputs `soc` (Batterie-Ladezustand) und `surplus` (PV-Überschuss):

| Bedingung | Ausgabewert |
|-----------|-------------|
| `soc < 10` | `Akku-Leer` |
| `soc < 30` | `Akku-Niedrig` |
| `surplus > 1000 && soc > 80` | `Voll-Export` |
| `true` | `Normal` |

Ergebnis: Der Ausgabe-State enthält `Akku-Leer`, `Akku-Niedrig`, `Voll-Export` oder `Normal` je nach aktuellen Werten.

---

## 10. Data Runtime Einstellungen

Im Tab **Data Runtime**:

| Einstellung | Beschreibung | Standard |
|-------------|--------------|----------|
| Poll interval (seconds) | Wie oft berechnete Items neu ausgewertet werden | 5 |
| Read inputs on tick (snapshot) | Alle Input-States bei jedem Auswertungszyklus frisch lesen | aus |
| Snapshot delay (ms) | Wartezeit nach Snapshot-Lesen vor der Auswertung | 0 |

---

## 11. Monitoring & Buffer

### Alive-Monitoring

Der Adapter überwacht automatisch, ob Sensorwerte noch regelmäßig aktualisiert werden. Das Feld **Alive-Timeout (min, 0 = deaktiviert)** ist im **Expertenmodus** individuell für jeden Sensor konfigurierbar (Standard: 60 Minuten). Ist der Timeout auf `0` gesetzt, wird die Alive-Überwachung für diesen Sensor vollständig deaktiviert – die Zeitstempel-Zeile wird in der Sensorübersicht ausgeblendet.

Erhält ein Sensor länger als den konfigurierten Timeout keinen neuen Wert, gibt der Adapter eine Warnung aus:

```
Sensor "INVERTER_POWER": no update since 4/5/2026, 6:30:00 PM (longer than 60 minute(s))
```

Zusätzlich wird der letzte Zeitstempel des betroffenen Sensors im **Tab** in **orange** angezeigt, sodass du veraltete Sensoren auf einen Blick erkennst, ohne das Log zu öffnen.

Ist die Quelle eines Sensors ein Datenpunkt der Formel-Engine (`ds.*`), werden zusätzlich alle Eingänge dieses Datenpunkts mit demselben Timeout überwacht – auch die Eingänge von verschachtelten Formel-Datenpunkten. Der Formel-Datenpunkt selbst wird bei jedem Durchlauf neu berechnet und wäre sonst immer aktuell, auch wenn ein Eingangswert längst nicht mehr aktualisiert wird. Die Warnung nennt den Sensor und den betroffenen Eingang:

```
Sensor "HOUSE_POWER → modbus.0.inputRegisters.grid": no update since 4/5/2026, 6:30:00 PM (update expected by 4/5/2026, 7:30:00 PM)
```

Im **Tab** wird die Sensorkarte dann ebenfalls **orange** markiert und jeder betroffene Eingang mit seinem letzten Zeitstempel aufgeführt (*Eingang ohne Aktualisierung*). Die Liste der veralteten Eingänge steht außerdem als JSON im State `solectrus-influxdb.X.info.staleInputs`.

Ein veralteter Eingang wird trotzdem weiter in der Berechnung verwendet – die Formel-Engine rechnet mit dem zuletzt empfangenen Wert. Eingänge, die nur bei Änderung geschrieben werden (z. B. ein Zählerstand oder ein Status), würden sonst ständig gemeldet. Deshalb kann die Überwachung in der Formel-Engine **pro Eingang** über die Checkbox **Alive** abgeschaltet werden (bei Datenpunkten im Modus *Quelle* über **Quell-State überwachen (Alive)**). Standard: eingeschaltet. Ist ein ausgeschalteter Eingang selbst ein Formel-Datenpunkt, werden auch dessen Eingänge nicht überwacht. Werte, die nur über `s()`/`v()`/`jp()` in der Formel stehen und nicht als Eingang angelegt sind, werden immer überwacht.

**Interne Formel-Datenpunkte:** Wird ein Formel-Datenpunkt von keinem aktiven Sensor genutzt, kann er im Editor der Formel-Engine über **Alive-Timeout in min (0 = deaktiviert)** einen eigenen Timeout bekommen (Standard: `0`). Dann werden seine Eingänge genauso überwacht wie bei einem Sensor; die Checkbox **Alive** pro Eingang gilt auch hier. Die Warnung beginnt mit **Formula** und nennt den Datenpunkt mit `ds.`-Präfix, z. B. `Formula "ds.pv → inverter.0.power": no update since …`; die Benachrichtigung entsprechend mit *Formel*. Im **Tab** unter **Formel-Engine** zeigt die Karte dann den Timeout als Badge (*Eingänge: 15 min*); bei veralteten Eingängen werden Wert und Zeitstempel **orange** und die betroffenen Eingänge aufgelistet. Die Liste steht als JSON im State `solectrus-influxdb.X.info.staleFormulaInputs`. Der Sensor hat Vorrang: Nutzt ein aktiver Sensor den Datenpunkt, gilt nur dessen Timeout, und der Timeout des Datenpunkts wird ignoriert – so wird ein Datenpunkt nie doppelt gemeldet. Ein Datenpunkt, den kein aktiver Sensor nutzt (z. B. weil sein Sensor deaktiviert ist), prüft mit seinem eigenen Timeout, auch wenn ein anderer Sensor denselben Eingang über einen anderen Datenpunkt prüft. In der Übersicht zeigt die Formel-Karte trotzdem die veralteten Eingänge, die der Sensor gefunden hat, mit dessen Timeout und Namen im Badge (z. B. *Eingänge: 10 min (Small Devices)*).

Die Warnung wird pro Sensor höchstens einmal pro Timeout-Periode wiederholt, damit das Log nicht überflutet wird. Setze den Timeout auf `0`, um die Prüfung für einen einzelnen Sensor zu deaktivieren (nur im Expertenmodus). Neu angelegte Sensoren haben standardmäßig einen Timeout von `60` Minuten. Der Timeout muss größer sein als das Aktualisierungsintervall des jeweiligen Quelladapters.

### Werteüberwachung (Maximalwert)

Die Werteüberwachung ist standardmäßig **deaktiviert** (Maximalwert = 0). Im **Expertenmodus** kann für jeden numerischen Sensor ein individueller Maximalwert gesetzt werden. Die Einheit wird neben dem Maximalwert-Badge in der Sensorübersicht angezeigt (Standard: `W`, falls keine Einheit konfiguriert). Ist der Maximalwert > 0, wird er als Badge neben dem aktuellen Wert in der Sensorübersicht angezeigt. Bei deaktivierter Werteüberwachung (Maximalwert = 0) wird der Badge ausgeblendet.

### Adapter-States

| State | Beschreibung |
|-------|--------------|
| `info.connection` | `true` wenn InfluxDB erreichbar |
| `info.buffer.size` | Anzahl gepufferter Datenpunkte |
| `info.buffer.oldest` | Zeitstempel des ältesten gepufferten Punktes |
| `info.buffer.clear` | Button zum manuellen Leeren des Buffers |
| `info.lastError` | Letzte kritische Fehlermeldung |

### Data-SOLECTRUS States (wenn aktiviert)

Berechnete Werte erscheinen unter `solectrus-influxdb.X.ds.*` mit Diagnose-States pro Item.

### Buffer-Verhalten

- Werte werden persistent auf die Festplatte gepuffert (`buffer.json` im Datenverzeichnis der Instanz, z. B. `iobroker-data/solectrus-influxdb.0/`, damit er Adapter-Updates übersteht)
- Maximale Buffer-Größe: 100.000 Punkte
- Der Flush erfolgt **nur bei bestehender InfluxDB-Verbindung** (`ensureInflux()` prüft vor jedem Flush)
- Bei InfluxDB-Ausfall steigen die Wiederholungsintervalle exponentiell (bis 5 Minuten)
- Nach Wiederverbindung werden alle gepufferten Punkte übertragen
- Während eines Flush wird der Buffer nicht verändert (Snapshot-and-Swap Verfahren)
- Bei Flush-Fehler werden die Daten automatisch in den Buffer zurückgestellt

---

## 12. Berechnete Werte als Sensor-Quellen verwenden

Data-SOLECTRUS berechnete Werte können als Sensor-Input für die InfluxDB-Speicherung genutzt werden:

1. Berechnetes Item (Source, Formula oder State Machine) im Tab **Data Values** anlegen
2. Im Tab **Sensors** einen neuen Sensor hinzufügen
3. Als **ioBroker Source State** den berechneten Wert auswählen: `solectrus-influxdb.X.ds.<outputId>`
4. Measurement, Field und Datentyp wie gewohnt konfigurieren

Der Adapter regelt die Initialisierungsreihenfolge automatisch -- Sensor-Abonnements für `ds.*`-States funktionieren auch wenn die Formel-Engine nach dem Sensor-Setup startet.

---

## 13. Debugging

Loglevel des Adapters auf **Debug** setzen für detaillierte Ausgaben zu:

- Sensorwert-Erfassung
- InfluxDB-Schreiboperationen
- Formelauswertungs-Details
- State Machine Regelabgleich
- Buffer-Operationen

---

## 14. Benachrichtigungen

Der Adapter kann bei wichtigen Ereignissen Meldungen über konfigurierbare Benachrichtigungsanbieter senden.

### Aktivierung

Der Tab **Benachrichtigungen** ist ausgeblendet, bis Benachrichtigungen aktiviert werden. Aktivieren Sie die Checkbox **Benachrichtigungen aktivieren** im Tab **InfluxDB**, um den Tab einzublenden und die Funktion zu aktivieren. Danach:

1. Gewünschte Ereignisse auswählen
2. Mindestens einen Benachrichtigungsanbieter konfigurieren

Daneben blendet auch **In den ioBroker-Benachrichtigungen anzeigen** (standardmäßig an) den Tab ein.

### Auslöser

| Ereignis | Beschreibung |
|----------|--------------|
| **InfluxDB connection failure / restore** | **❗** Wird beim ersten Verbindungsfehlschlag gesendet sowie **✅** bei Wiederherstellung der Verbindung |
| **Sensor alive timeout** | **⚠️** Wird gesendet, wenn ein Sensor innerhalb des konfigurierten Timeouts keine Aktualisierung liefert (nur bei Nicht-Null-Werten) |
| **Formula alive timeout** | **⚠️** Wird gesendet, wenn ein Eingang eines Formel-Datenpunkts mit eigenem Alive-Timeout (kein aktiver Sensor nutzt ihn) innerhalb des Timeouts keine Aktualisierung liefert (nur bei Nicht-Null-Werten); gleiche Option und Drosselung wie beim Sensor |
| **Max value exceeded** (`notifyOnMaxValueExceeded`) | **⚠️** Wird gesendet, wenn ein Sensor den konfigurierten Maximalwert überschreitet; gedrosselt auf max. 1×/Stunde je Sensor |
| **JSON-Feld fehlt** (`notifyOnJsonFieldMissing`) | **⚠️** Wird einmalig pro Session gesendet, wenn ein bekanntes JSON-Feld (`y`, `clearsky`, `temp`) vollständig in den Quelldaten fehlt – weist darauf hin, dass das Backend dieses Feld nicht liefert (z.B. erfordern `clearsky`/`temp` pvnode). Die Benachrichtigung wird zurückgesetzt, wenn das Feld wieder erscheint. |

### ioBroker-Benachrichtigungen

Mit **In den ioBroker-Benachrichtigungen anzeigen** (Tab InfluxDB, standardmäßig an) erscheinen die gewählten Auslöser auch im ioBroker-Benachrichtigungssystem (Glocke im Admin) – ohne Anbieter; der Adapter notification-manager kann sie weiterleiten. Ein andauerndes Problem erscheint einmal, nicht bei jeder Wiederholung; nachdem es behoben war, erscheint es erneut.

| ioBroker-Kategorie | Schweregrad | Auslöser |
|---|---|---|
| InfluxDB-Verbindung | alert | Verbindungsfehler (einmal je Ausfall) und Wiederherstellung |
| Sensor ohne Aktualisierung | notify | Sensor- / Formel-Alive-Timeout |
| Unplausibler Wert | notify | Maximalwert überschritten |
| JSON-Feld fehlt | notify | JSON-Feld fehlt |

### Unterstützte Anbieter

| Anbieter | Voraussetzung |
|---------|---------------|
| **Telegram** | ioBroker Telegram-Adapter installiert und konfiguriert |
| **Pushover** | ioBroker Pushover-Adapter installiert und konfiguriert |
| **WhatsApp** | ioBroker whatsapp-cmb-Adapter installiert und konfiguriert |
| **Email** | ioBroker Email-Adapter installiert und konfiguriert |
| **Signal** | ioBroker signal-cmb-Adapter installiert und konfiguriert |
| **Matrix** | ioBroker matrix-org-Adapter installiert und konfiguriert |
| **Synology Chat** | ioBroker synochat-Adapter installiert und konfiguriert |

Mehrere Anbieter können gleichzeitig konfiguriert werden. Der Adapter prüft vor dem Senden, ob die jeweilige Adapterinstanz aktiv ist, und gibt bei inaktiver Instanz eine Warnung ins Log.

### Instanz-Auswahl

Für jeden Anbieter gibt es eine **Instanz**-Dropdown-Liste. Verfügbare Adapter-Instanzen werden automatisch ausgelesen und zur Auswahl angeboten. So kann bei mehreren Instanzen desselben Adapters gezielt die gewünschte Instanz ausgewählt werden.

### Hinweise

- Die Benachrichtigungen werden über `getNotificationMessage()` anhand der `systemLanguage` lokalisiert gesendet.
- Bei InfluxDB-Verbindungsfehlern wird eine Benachrichtigung gesendet; bei anhaltenden Problemen kann sie nach `notifyRepeatMinutes` erneut gesendet werden.
- Mit **Wartezeit vor Meldung Verbindungsausfall (s)** wird die Meldung erst gesendet, wenn die Verbindung so lange gestört ist. Ist sie vorher wieder da, wird weder eine Störungs- noch eine Wiederherstellungsmeldung gesendet (z. B. bei kurzen Aussetzern während eines NAS-Backups). 0 = sofort.
- Sensor-Timeout-Benachrichtigungen setzen das konfigurierte Alive-Timeout (Expertenmodus) voraus und sind zusätzlich über `notifyRepeatMinutes` gedrosselt. Dasselbe gilt für Formel-Timeout-Benachrichtigungen mit dem Alive-Timeout des Formel-Datenpunkts.

---

## 15. Backup

### Eingebauter Backup-Reiter

Über den Reiter **Backup** in der Adapterkonfiguration können Sie Backups dieser Instanz direkt erstellen, hochladen, wiederherstellen, herunterladen und löschen - es wird kein weiterer Adapter benötigt. Ein Backup enthält:

- Allgemeine Konfiguration (Verbindungseinstellungen)
- Sensorkonfiguration, intern/extern, aktiviert/deaktiviert
- Data-SOLECTRUS-Einträge (Berechnungen/Formeln) mit ihren Ordnern
- Alle von dieser Instanz angelegten Ordner/Kanäle/Datenpunkte

Backups werden lokal auf diesem ioBroker-Host gespeichert. Standardmäßig im Ordner `backups` des Datenverzeichnisses dieser Instanz (z. B. `iobroker-data/solectrus-influxdb.0/backups/`), den Adapter-Updates nicht anfassen; ein relativer Pfad bezieht sich auf das Datenverzeichnis. Über das Feld "Backup-Verzeichnis" kann aber auch ein individueller Speicherort (z. B. ein anderes Laufwerk oder ein eingebundenes Netzlaufwerk) gewählt werden. Über das Feld "Letzte N Backups behalten" wird gesteuert, wie viele der neuesten Backups automatisch behalten werden - ältere werden beim Erstellen eines neuen Backups gelöscht. Beim Wiederherstellen eines Backups startet die Instanz automatisch neu, damit die wiederhergestellte Konfiguration wirksam wird.

> **Hinweis:** Der InfluxDB-Token ist eine geschützte/verschlüsselte Einstellung und wird nie in diesen Backups gespeichert. Nach einer Wiederherstellung muss er im Reiter **InfluxDB** einmalig manuell neu eingegeben werden. Bei Möglichkeit B (ioBroker-Zugangsdaten) entfällt das: Die Auswahl der Zugangsdaten ist im Backup enthalten, URL und Token liegen zentral im Admin.

### WebDAV-Speicher

Wie bei ioBroker.backitup können Backups zusätzlich auf einem WebDAV-Server (z. B. Nextcloud, ownCloud, NAS) gespeichert werden. Aktivieren Sie **Backups zusätzlich auf einem WebDAV-Server speichern** und tragen Sie ein:

- **WebDAV-URL** - z. B. `https://<example.com>/remote.php/dav/files/<benutzername>/` für Nextcloud
- **Benutzername** und **Passwort** (das Passwort wird verschlüsselt gespeichert und nie in Backups übernommen)
- **WebDAV-Verzeichnis** - Zielverzeichnis auf dem Server (Standard `/solectrus-influxdb`, wird automatisch angelegt)
- **Nur signierte Zertifikate erlauben** - für Server mit selbstsigniertem Zertifikat deaktivieren
- **Alte WebDAV-Backups löschen** - behält auf dem Server nur die letzten N Backups (gleiche Anzahl wie "Letzte N Backups behalten")

Mit **Verbindung testen** lassen sich die Einstellungen prüfen. Jedes mit **Backup jetzt erstellen** erzeugte Backup wird danach zusätzlich auf den WebDAV-Server hochgeladen. Die dort gespeicherten Backups werden unterhalb der lokalen Backups im Bereich **WebDAV-Backups** angezeigt und können dort wiederhergestellt oder gelöscht werden. Beim Wiederherstellen wird das Backup zunächst in das lokale Backup-Verzeichnis kopiert und dann wie ein lokales Backup wiederhergestellt.

> **Hinweis:** Der Admin-Konfigurationsdialog übernimmt die wiederhergestellten Einstellungen nicht automatisch, solange er geöffnet bleibt (er zeigt nur den Stand, der beim Öffnen geladen wurde). Schließen Sie nach einer Wiederherstellung den Konfigurationsdialog der Instanz und öffnen Sie ihn erneut, um die wiederhergestellten Werte zu sehen.

---

## 16. MCP und Agenten-Hilfe

Der Adapter beantwortet die Nachricht `help` (`common.supportedMessages.help`). Agenten wie
[pi-agent](https://github.com/sadam6752-tech/ioBroker.pi-agent#commands-to-other-adapters) lesen sie mit ihrem Tool
`adapter_help` und erfahren, wo die Sensorwerte liegen (`sensors.*`, `ds.*`), was die Info- und Buffer-States bedeuten
und welche Befehle sie nutzen dürfen. Der Befehl liest nur.

```javascript
sendTo('solectrus-influxdb.0', 'help', {}, response => log(response.help));
```

Die Antwort enthält den Text `help` und die Liste `commands`: `{ command: 'help', write: false }`,
`{ command: 'getStateUsages', write: false }` (die Datenpunkte, die der Adapter liest, siehe [Verwendung im Objekte-Tab](#verwendung-im-objekte-tab)) und, bei
aktivierter Formel-Engine, `{ command: 'evalFormulaPreview', write: false }`. Dieser Befehl berechnet eine Formel
einmal mit übergebenen Werten (`{ expr, vars }`) und ändert nichts. `{ command: 'getHealth', write: false }` liefert
die Befunde für den [Systemzustand](#17-systemzustand-von-admin). Die Backup-Befehle des Backup-Tabs (`bkp*`) stehen
mit `write: true` in der Liste, wenn sie Backups oder die Konfiguration ändern. Unbekannte Befehle werden mit
`{ error }` beantwortet.

---

## 17. Systemzustand von Admin

Admin zeigt auf der Seite **Systemzustand**, was in der Installation nicht stimmt. Neben den eigenen Prüfungen
(Instanz läuft, `info.connection`, …) fragt er den Adapter (Nachricht `getHealth`,
`common.supportedMessages.health`) nach Zuständen, die nur der Adapter kennt. Ein Befund erscheint, solange der
Zustand besteht:

| Befund | Schwere | Wann |
|---|---|---|
| InfluxDB-Einstellungen unvollständig | Fehler | URL, Token, Organisation oder Bucket fehlt, es wird nichts geschrieben |
| InfluxDB lehnt den Token ab | Fehler | InfluxDB antwortet mit HTTP 401/403 (falscher Token oder keine Schreibrechte auf den Bucket) |
| InfluxDB-Bucket nicht gefunden | Fehler | InfluxDB antwortet mit HTTP 404 (Organisation oder Bucket gibt es nicht) |
| Kein Sensor aktiviert | Warnung | kein Sensor ist aktiviert |
| Werte warten auf InfluxDB | Warnung / Fehler | der Puffer ist halb voll (100 000 Punkte) / voll und verwirft die ältesten Werte |
| Sensoren mit unplausiblen Werten | Warnung | der letzte Wert eines Sensors lag über seinem Maximum (je Sensor) |
| Sensoren ohne aktuelle Werte | Warnung | Quelle oder Formel-Eingänge eines Sensors wurden nicht innerhalb seines Alive-Timeouts aktualisiert (je Sensor) |
| Formeln, die sich nicht berechnen lassen | Warnung | die letzte Berechnung eines Formel-Datenpunkts ist fehlgeschlagen (je Datenpunkt) |

Eine verlorene Verbindung zu InfluxDB allein wird hier nicht gemeldet: Admin sieht sie an `info.connection`. Die
Texte gibt es auf Englisch und Deutsch.
