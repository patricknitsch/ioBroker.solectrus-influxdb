'use strict';

/**
 * Answer to the message "help" (common.supportedMessages.help): what agents such as pi-agent (tool adapter_help)
 * need to know to read this instance and use its commands. It only reads.
 *
 * @param {string} namespace instance, e.g. solectrus-influxdb.0
 * @param {{ enableDataSolectrus?: boolean, influxInterval?: number|string, sensors?: unknown }} [config] instance settings
 * @returns {{ help: string, commands: { command: string, write: boolean }[] }} answer of the message
 */
function getAdapterHelp(namespace, config = {}) {
	const ds = config.enableDataSolectrus === true;
	const sensors = Array.isArray(config.sensors) ? config.sensors : [];
	const enabled = sensors.filter(s => s && s.enabled).length;
	const interval = Number(config.influxInterval) > 0 ? Number(config.influxInterval) : 5;
	const commands = [
		{ command: 'help', write: false },
		{ command: 'getStateUsages', write: false },
	];
	if (ds) {
		commands.push({ command: 'evalFormulaPreview', write: false });
	}
	const dsHelp = ds
		? `The formula engine (Data-SOLECTRUS) is enabled. Its computed values are under ${namespace}.ds.<item>
  (common.name is the item name); they can be sources of sensors. ${namespace}.ds.info.status, ds.info.itemsActive,
  ds.info.lastRun and ds.info.lastError show its state, ${namespace}.info.staleFormulaInputs lists inputs of
  formula items without recent updates (JSON).
- evalFormulaPreview: send { expr: "<formula>", vars: { <name>: <value>, ... } } to ${namespace} with a callback.
  It evaluates the formula once with these values and answers { ok: true, value } or { ok: false, error }. It
  changes nothing. Formulas use + - * / %, comparisons, && || !, ? :, min, max, clamp, IF, abs, round, floor, ceil,
  pow, and s("id"), v("id"), jp("id", "$.path") to read ioBroker states.`
		: 'The formula engine (Data-SOLECTRUS) is disabled, so there are no ds.* states and no evalFormulaPreview.';

	return {
		commands,
		help: `ioBroker.solectrus-influxdb writes ioBroker states as sensors into InfluxDB 2.x for SOLECTRUS (PV dashboard).
It does not control devices. ${enabled} sensor(s) are enabled; their values are written every ${interval} s, or on
change for sensors with "Write only on change".

Commands
- Send help to ${namespace} with {} and a callback. It returns { help, commands }, where help is this text and
  commands lists { command, write } entries.
- getStateUsages: send { ids?: ["<state id>", ...], lang?: "en" } to ${namespace} with a callback. It answers
  { usages: [{ id, where, access, link, active? }] }: the foreign states used as sources of sensors and of the
  formula engine (admin >= 8.3.28 shows them in the objects tab, "Used in"). It changes nothing.
- ${dsHelp}
- The backup messages (bkp*) are used by the Backup tab of ioBroker Admin. Do not send them: bkpRestore replaces
  the instance configuration and restarts the instance.

Read-only states
- ${namespace}.sensors.<name> mirrors the current value of each enabled sensor. <name> is the sensor name in lower
  case with other characters as _, e.g. INVERTER_POWER -> sensors.inverter_power; common.name is the sensor name
  and native.sourceState the ioBroker state it reads. Sensor names follow SOLECTRUS (INFLUX_SENSOR_*), e.g.
  INVERTER_POWER, HOUSE_POWER, GRID_IMPORT_POWER, GRID_EXPORT_POWER, BATTERY_SOC, WALLBOX_POWER, CAR_BATTERY_SOC_1.
  Power values are usually in W.
- ${namespace}.info.connection is true while InfluxDB is reachable. info.buffer.size counts the points waiting to
  be written (kept on disk while InfluxDB is unreachable), info.buffer.oldest is the time of the oldest one.
  info.lastError is the last critical error. info.staleInputs lists inputs of formula sensors without recent
  updates (JSON).

Writable states
- info.buffer.clear (button, write true with ack false) deletes all buffered points: they never reach InfluxDB.
  Only on explicit request of the user.
- Sensors, InfluxDB and formulas are configured in the instance settings, not through states.

How to act
- To read a value of the PV system, find the sensor under ${namespace}.sensors by common.name; to see where it
  comes from, read native.sourceState and read that state.
- If values are missing in SOLECTRUS, check info.connection, info.buffer.size and info.lastError first.
`,
	};
}

module.exports = { getAdapterHelp };
