'use strict';

/**
 * Answer to the message `getStateUsages` of admin >= 8.3.28 with js-controller 8 (objects tab, column and tab
 * "Used in"): every foreign state this instance reads, with the place it is configured at.
 *
 * - Sensors: source state of a sensor (tab Sensors) › group › sensor name
 * - Data-SOLECTRUS: source state, inputs, s()/v()/jp() of formulas and state-machine rules (tab Data Values)
 * - Notifications: the message state of the Synology Chat instance (tab Notifications)
 *
 * Declared in io-package.json → common.supportedMessages.stateUsages. While the instance is stopped,
 * lib/stateUsagesCollector.js gives the same answer (common.stateUsagesCollector).
 */

const { collectSourceStatesFromItem } = require('./data-solectrus/services/sourceDiscovery');

const COMMAND = 'getStateUsages';

const TEXTS = {
	en: {
		sensors: 'Sensors',
		formulas: 'Data-SOLECTRUS',
		source: 'Source',
		inputs: 'Inputs / formula',
		notifications: 'Notifications',
	},
	de: {
		sensors: 'Sensoren',
		formulas: 'Data-SOLECTRUS',
		source: 'Quelle',
		inputs: 'Eingänge / Formel',
		notifications: 'Benachrichtigungen',
	},
};

/**
 * @param {unknown} message the message of admin
 * @returns {{ ids?: string[], lang: string }} the request; an invalid message asks for everything
 */
function toRequest(message) {
	const msg = message && typeof message === 'object' ? /** @type {Record<string, unknown>} */ (message) : {};
	/** @type {{ ids?: string[], lang: string }} */
	const out = { lang: typeof msg.lang === 'string' && msg.lang ? msg.lang : 'en' };
	if (Array.isArray(msg.ids)) {
		out.ids = msg.ids.filter(id => typeof id === 'string' && id !== '');
	}
	return out;
}

/**
 * @param {string} namespace instance, e.g. solectrus-influxdb.0
 * @param {string} tab key of the tab in admin/jsonConfig.json
 * @returns {string} hash link that opens the instance settings on that tab
 */
function configLink(namespace, tab) {
	return `#tab-instances/config/system.adapter.${namespace}/${tab}`;
}

/**
 * Collects the state usages of the instance from its configuration.
 *
 * @param {{ config: Partial<ioBroker.AdapterConfig>, namespace: string }} adapter the adapter (config, namespace)
 * @param {unknown} message the request of admin ({ ids?, lang? })
 * @returns {{ version: 1, usages: { id: string, where: string[], access: string[], link: string, active?: false }[] }}
 *   the answer
 */
function collectStateUsages(adapter, message) {
	const request = toRequest(message);
	const t = TEXTS[/** @type {keyof typeof TEXTS} */ (request.lang)] || TEXTS.en;
	const config = adapter.config || {};
	const namespace = adapter.namespace;
	const wanted = request.ids ? new Set(request.ids) : null;
	/** @type {{ id: string, where: string[], access: string[], link: string, active?: false }[]} */
	const usages = [];

	const add = (id, where, access, link, active) => {
		id = String(id || '').trim();
		if (!id || (wanted && !wanted.has(id))) {
			return;
		}
		/** @type {{ id: string, where: string[], access: string[], link: string, active?: false }} */
		const usage = { id, where, access, link };
		if (!active) {
			usage.active = false;
		}
		usages.push(usage);
	};

	const sensors = Array.isArray(config.sensors) ? config.sensors : [];
	for (const sensor of sensors) {
		if (!sensor || !sensor.sourceState) {
			continue;
		}
		const where = [t.sensors];
		if (sensor.group) {
			where.push(String(sensor.group));
		}
		where.push(String(sensor.SensorName || sensor.field || '?'));
		add(sensor.sourceState, where, ['read', 'trigger'], configLink(namespace, 'sensor'), !!sensor.enabled);
	}

	// the discovery of the formula engine logs through these; parse errors are already logged by the engine
	const discovery = { MAX_DISCOVERED_STATE_IDS_PER_ITEM: 250, warnOnce: () => {}, debugOnce: () => {} };
	const items = config.enableDataSolectrus && Array.isArray(config.dsItems) ? config.dsItems : [];
	for (const item of items) {
		if (!item || typeof item !== 'object') {
			continue;
		}
		let ids;
		try {
			ids = collectSourceStatesFromItem(discovery, item);
		} catch {
			continue;
		}
		const name = String(item.name || item.targetId || '?');
		const where = [t.formulas];
		if (item.group) {
			where.push(String(item.group));
		}
		where.push(name, (item.mode || 'formula') === 'source' ? t.source : t.inputs);
		for (const id of new Set(ids)) {
			add(id, [...where], ['read'], configLink(namespace, 'dataValues'), !!item.enabled);
		}
	}

	// the Synology Chat adapter has one message state per channel; without a channel nothing is sent
	const synoInstance = String(config.notifyInstanceSynochat || '').trim();
	const synoChannel = String(config.notifyChannelSynochat || '').trim();
	if (config.notifyUseSynochat && synoInstance && synoChannel) {
		add(
			`${synoInstance}.${synoChannel}.message`,
			[t.notifications, 'Synology Chat'],
			['write'],
			configLink(namespace, 'notifications'),
			!!config.notifyEnabled,
		);
	}

	return { version: 1, usages };
}

module.exports = { COMMAND, collectStateUsages, toRequest };
