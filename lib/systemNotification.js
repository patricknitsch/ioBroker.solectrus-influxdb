'use strict';

/**
 * Notifications of the ioBroker notification system (bell in the admin, forwarded by the
 * notification-manager adapter). Independent of the messaging providers of
 * `notificationManager.js`.
 *
 * The scope and its categories are declared in `io-package.json` → `notifications`.
 */

/** Scope of the notifications, equal to `notifications[0].scope` in io-package.json. */
const SCOPE = 'solectrus-influxdb';

/**
 * Categories of the scope.
 * - influxConnection: InfluxDB cannot be written to, or the connection is restored
 * - sensorTimeout: a sensor or formula input has not been updated within the alive timeout
 * - implausibleValue: a sensor delivers a value above its maximum
 * - jsonFieldMissing: an expected field is missing in the data of a JSON sensor
 */
const CATEGORIES = ['influxConnection', 'sensorTimeout', 'implausibleValue', 'jsonFieldMissing'];

/**
 * Raise a notification in the ioBroker notification system, if enabled in the settings
 * (`systemNotifyEnabled`, default on). Never throws: errors are logged at debug level.
 *
 * @param {import('./types').SolectrusAdapter} adapter - The ioBroker adapter instance (config, log, registerNotification).
 * @param {string} category - One of {@link CATEGORIES}.
 * @param {string} message - The message text.
 * @returns {boolean} True when the notification was handed to the js-controller.
 */
function raiseSystemNotification(adapter, category, message) {
	if (!adapter?.config || adapter.config.systemNotifyEnabled === false) {
		return false;
	}
	if (!CATEGORIES.includes(category) || !message || typeof adapter.registerNotification !== 'function') {
		return false;
	}
	const logError = e => adapter.log.debug(`Could not register notification "${category}": ${e?.message || e}`);
	try {
		Promise.resolve(adapter.registerNotification(SCOPE, category, String(message))).catch(logError);
	} catch (e) {
		logError(e);
		return false;
	}
	return true;
}

/**
 * Like {@link raiseSystemNotification}, but only once until {@link resetSystemNotification} is called with the
 * same key: a problem that lasts is shown once, not with every repeat of the messaging providers.
 *
 * @param {import('./types').SolectrusAdapter} adapter - The ioBroker adapter instance.
 * @param {string} key - Key of the problem (e.g. category and sensor).
 * @param {string} category - One of {@link CATEGORIES}.
 * @param {string} message - The message text.
 * @returns {boolean} True when the notification was handed to the js-controller.
 */
function raiseSystemNotificationOnce(adapter, key, category, message) {
	if (!adapter) {
		return false;
	}
	if (!adapter.systemNotified) {
		adapter.systemNotified = new Set();
	}
	if (adapter.systemNotified.has(key)) {
		return false;
	}
	const raised = raiseSystemNotification(adapter, category, message);
	if (raised) {
		adapter.systemNotified.add(key);
	}
	return raised;
}

/**
 * The problem of the key is over: the next {@link raiseSystemNotificationOnce} with it raises again.
 *
 * @param {import('./types').SolectrusAdapter} adapter - The ioBroker adapter instance.
 * @param {string} key - Key of the problem.
 */
function resetSystemNotification(adapter, key) {
	if (adapter && adapter.systemNotified) {
		adapter.systemNotified.delete(key);
	}
}

module.exports = {
	SCOPE,
	CATEGORIES,
	raiseSystemNotification,
	raiseSystemNotificationOnce,
	resetSystemNotification,
};
