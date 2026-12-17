'use strict';

/**
 * Answer to the message `getHealth` of admin (page "System health", common.supportedMessages.health):
 * what only this adapter knows is wrong, as a list of findings.
 *
 * A finding is a condition, not an event: it is in the answer as long as it is true. The answer is built
 * from what the adapter already knows; it sends no request to InfluxDB. A lost InfluxDB connection alone
 * (`info.connection` = false) is not reported here: admin sees it itself.
 *
 * See https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/adapterhealth.md
 */

const COMMAND = 'getHealth';

/** Share of the buffer limit from which a filling buffer is reported. */
const BUFFER_WARN_RATIO = 0.5;

/**
 * @param {unknown} name name of a sensor or formula item
 * @returns {string} the name, short enough for a message of at most 500 characters
 */
function short(name) {
	const text = String(name);
	return text.length > 80 ? `${text.slice(0, 79)}…` : text;
}

/**
 * The findings, in the shape of `ioBroker.HealthFinding` (types of js-controller newer than 8.0.2):
 * `check` (kind, never changed between versions), `severity`, `lens` (area of the score), `subject` (without: the
 * instance), `title` (heading of all findings of a kind) and `message`, both in English and German.
 * Findings about the whole instance come first: admin takes at most 20 findings of an instance.
 *
 * The status is what the adapter knows:
 * - `influxConfigIncomplete`: URL, token, organisation or bucket is missing, nothing is written
 * - `influxHttpStatus`: HTTP status of the last failed write to InfluxDB, 0 after a successful one
 * - `noSensorEnabled`: no sensor is enabled
 * - `buffer` / `bufferMax`: points waiting to be written and the limit, above which the oldest are dropped
 * - `stale`: sensors (and formula items) without an update within their alive timeout, with the formula inputs
 *   that are stale, as in `info.staleInputs` / `info.staleFormulaInputs`
 * - `implausible`: sensors whose last value was above their maximum
 * - `failingFormulas`: formula items whose last computation failed (name and output id)
 *
 * @param {{ influxConfigIncomplete?: boolean, influxHttpStatus?: number, noSensorEnabled?: boolean,
 *   buffer?: number, bufferMax?: number, stale?: { name: string, inputs: string[] }[],
 *   implausible?: { name: string, value: number, max: number }[], failingFormulas?: { name: string, id: string }[] }
 *   | undefined} status
 *   what the adapter knows
 * @returns {{ check: string, severity: string, lens: string, subject?: string,
 *   title: Record<string, string>, message: Record<string, string> }[]} the findings; empty when all is well
 */
function collectHealth(status) {
	const findings = [];
	if (!status) {
		return findings;
	}
	if (status.influxConfigIncomplete) {
		findings.push({
			check: 'influxConfigIncomplete',
			severity: 'error',
			lens: 'config',
			title: { en: 'InfluxDB settings incomplete', de: 'InfluxDB-Einstellungen unvollständig' },
			message: {
				en: 'URL, token, organisation or bucket of InfluxDB is missing, so nothing is written. Complete the tab "InfluxDB" of the settings.',
				de: 'URL, Token, Organisation oder Bucket von InfluxDB fehlt, deshalb wird nichts geschrieben. Bitte den Reiter „InfluxDB“ der Einstellungen vervollständigen.',
			},
		});
	}
	const http = Number(status.influxHttpStatus) || 0;
	if (http === 401 || http === 403) {
		findings.push({
			check: 'influxRejected',
			severity: 'error',
			lens: 'config',
			title: { en: 'InfluxDB rejects the token', de: 'InfluxDB lehnt den Token ab' },
			message: {
				en: `InfluxDB answers the writes with HTTP ${http}: the token is wrong or may not write to the bucket. The values wait in the buffer. Check the token in the settings.`,
				de: `InfluxDB beantwortet das Schreiben mit HTTP ${http}: Der Token ist falsch oder darf nicht in den Bucket schreiben. Die Werte warten im Puffer. Bitte den Token in den Einstellungen prüfen.`,
			},
		});
	} else if (http === 404) {
		findings.push({
			check: 'influxNotFound',
			severity: 'error',
			lens: 'config',
			title: { en: 'InfluxDB bucket not found', de: 'InfluxDB-Bucket nicht gefunden' },
			message: {
				en: 'InfluxDB answers the writes with HTTP 404: the organisation or the bucket does not exist. The values wait in the buffer. Check organisation and bucket in the settings.',
				de: 'InfluxDB beantwortet das Schreiben mit HTTP 404: Organisation oder Bucket gibt es nicht. Die Werte warten im Puffer. Bitte Organisation und Bucket in den Einstellungen prüfen.',
			},
		});
	}
	if (status.noSensorEnabled) {
		findings.push({
			check: 'noSensorEnabled',
			severity: 'warning',
			lens: 'config',
			title: { en: 'No sensor enabled', de: 'Kein Sensor aktiviert' },
			message: {
				en: 'No sensor is enabled, so nothing is written to InfluxDB. Enable the sensors on the tab "Sensors".',
				de: 'Es ist kein Sensor aktiviert, deshalb wird nichts in InfluxDB geschrieben. Bitte die Sensoren im Reiter „Sensoren“ aktivieren.',
			},
		});
	}
	const buffer = Number(status.buffer) || 0;
	const max = Number(status.bufferMax) || 0;
	if (max > 0 && buffer >= max * BUFFER_WARN_RATIO) {
		const full = buffer >= max;
		findings.push({
			check: 'bufferFilling',
			severity: full ? 'error' : 'warning',
			lens: 'running',
			title: { en: 'Values waiting for InfluxDB', de: 'Werte warten auf InfluxDB' },
			message: full
				? {
						en: `The buffer is full (${buffer} points): the oldest values are dropped and never reach SOLECTRUS. Make InfluxDB reachable again.`,
						de: `Der Puffer ist voll (${buffer} Punkte): Die ältesten Werte werden verworfen und kommen nie in SOLECTRUS an. Bitte InfluxDB wieder erreichbar machen.`,
					}
				: {
						en: `${buffer} of at most ${max} points wait to be written. When the buffer is full, the oldest values are dropped.`,
						de: `${buffer} von höchstens ${max} Punkten warten aufs Schreiben. Ist der Puffer voll, werden die ältesten Werte verworfen.`,
					},
		});
	}
	for (const { name: full, value, max: limit } of status.implausible || []) {
		const name = short(full);
		findings.push({
			check: 'implausibleValue',
			severity: 'warning',
			lens: 'devices',
			subject: String(full).slice(0, 200),
			title: { en: 'Sensors with implausible values', de: 'Sensoren mit unplausiblen Werten' },
			message: {
				en: `"${name}" delivers ${value}, above its maximum of ${limit}; the last valid value is written instead. Check the source state or the maximum.`,
				de: `„${name}“ liefert ${value}, mehr als sein Maximum von ${limit}; geschrieben wird der letzte gültige Wert. Bitte den Quell-Datenpunkt oder das Maximum prüfen.`,
			},
		});
	}
	for (const { name: full, inputs } of status.stale || []) {
		const name = short(full);
		const list = (inputs || []).join(', ').slice(0, 300);
		findings.push({
			check: 'sensorStale',
			severity: 'warning',
			lens: 'devices',
			subject: String(full).slice(0, 200),
			title: { en: 'Sensors without current values', de: 'Sensoren ohne aktuelle Werte' },
			message: list
				? {
						en: `Inputs of the formula of "${name}" were not updated within its alive timeout: ${list}.`,
						de: `Eingänge der Formel von „${name}“ wurden nicht innerhalb ihres Alive-Timeouts aktualisiert: ${list}.`,
					}
				: {
						en: `The source state of "${name}" was not updated within its alive timeout. Check the device or adapter that writes it.`,
						de: `Der Quell-Datenpunkt von „${name}“ wurde nicht innerhalb seines Alive-Timeouts aktualisiert. Bitte das Gerät oder den Adapter prüfen, der ihn schreibt.`,
					},
		});
	}
	for (const { name: full, id } of status.failingFormulas || []) {
		const name = short(full);
		findings.push({
			check: 'formulaFailing',
			severity: 'warning',
			lens: 'running',
			subject: String(full).slice(0, 200),
			title: { en: 'Formulas that cannot be computed', de: 'Formeln, die sich nicht berechnen lassen' },
			message: {
				en: `The formula item "${name}" cannot be computed; the last value is kept for a while, then 0 is written. The error is in the state items.${short(id)}.lastError and in the log.`,
				de: `Das Formel-Element „${name}“ lässt sich nicht berechnen; der letzte Wert bleibt eine Weile, danach wird 0 geschrieben. Der Fehler steht im Datenpunkt items.${short(id)}.lastError und im Log.`,
			},
		});
	}
	return findings;
}

module.exports = { COMMAND, BUFFER_WARN_RATIO, collectHealth };
