'use strict';

const { InfluxDB, Point } = require('@influxdata/influxdb-client');
const Credentials = require('@iobroker/adapter-core/credentials');
const { getInfluxConfig, isInfluxReady } = require('./helpers');

/**
 * Reads URL and token from a central credential (Admin → System settings → Credentials) of the
 * form "login & password": the login is the URL, the password the token.
 *
 * @param {Record<string, unknown> | undefined} values - The decrypted values of the credential.
 * @returns {{url: string, token: string}} URL and token, '' if missing.
 */
function getCredentialInfluxValues(values) {
	const text = v => (typeof v === 'string' ? v.trim() : '');
	const v = values || {};
	return { url: text(v.login), token: text(v.password) };
}

/**
 * Takes URL and token from the central credential selected in `influxCredentialId`, in memory only
 * (the stored configuration stays untouched). Without a usable credential the manual fields stay in use.
 *
 * @param {import('./types').SolectrusAdapter} adapter - The ioBroker adapter instance.
 * @returns {Promise<{url: string, token: string} | null>} The values taken from the credential, or null.
 */
async function applyInfluxCredential(adapter) {
	const id = typeof adapter.config.influxCredentialId === 'string' ? adapter.config.influxCredentialId.trim() : '';
	if (!id) {
		return null;
	}
	try {
		const info = await Credentials.getCredentials(adapter, id);
		const values = getCredentialInfluxValues(info.values);
		if (!values.url || !values.token) {
			adapter.log.warn(
				`Credential "${info.name || id}" must be of the form "login & password" (login = URL, password = token) – using the instance settings`,
			);
			return null;
		}
		adapter.config.influxUrl = values.url;
		adapter.config.influxToken = values.token;
		adapter.log.info(`InfluxDB URL and token taken from credential "${info.name || id}"`);
		return values;
	} catch (e) {
		adapter.log.warn(`Cannot read credential "${id}": ${e.message} – using the instance settings`);
		return null;
	}
}

/**
 * Returns true when all required InfluxDB configuration fields are present.
 *
 * @param {import('./types').SolectrusAdapter} adapter - The ioBroker adapter instance.
 * @returns {boolean} True if URL, token, org and bucket are all non-empty.
 */
function validateInfluxConfig(adapter) {
	const cfg = getInfluxConfig(adapter);
	return !!(cfg.url && cfg.token && cfg.org && cfg.bucket);
}

/**
 * Creates the InfluxDB client and write API, then writes a test point to verify the connection.
 *
 * @param {import('./types').SolectrusAdapter} adapter - The ioBroker adapter instance.
 * @returns {Promise<boolean>} True on success, false on failure.
 */
async function verifyInfluxConnection(adapter) {
	try {
		const { url, token, org, bucket } = getInfluxConfig(adapter);

		adapter.influx = new InfluxDB({ url, token });
		adapter.writeApi = adapter.influx.getWriteApi(org, bucket, 'ms');

		const testPoint = new Point('adapter_connection_test').booleanField('ok', true).timestamp(new Date());
		adapter.writeApi.writePoint(testPoint);
		await adapter.writeApi.flush();

		adapter.influxVerified = true;
		adapter.influxHttpStatus = 0;
		adapter.setState('info.connection', true, true);
		adapter.log.info('InfluxDB connection verified');
		return true;
	} catch (err) {
		adapter.log.error(`Influx verification failed: ${err.message}`);
		adapter.influxVerified = false;
		// 401/403/404 tell a wrong token, organisation or bucket (getHealth)
		adapter.influxHttpStatus = Number(err && err.statusCode) || 0;
		await closeWriteApi(adapter);
		adapter.setState('info.connection', false, true);
		return false;
	}
}

/**
 * Closes the InfluxDB write API and nullifies the client references on the adapter.
 *
 * @param {import('./types').SolectrusAdapter} adapter - The ioBroker adapter instance.
 */
async function closeWriteApi(adapter) {
	if (!adapter.writeApi) {
		return;
	}

	try {
		await adapter.writeApi.close();
	} catch {
		// ignore
	} finally {
		adapter.writeApi = null;
		adapter.influx = null;
	}
}

/**
 * Ensures the InfluxDB connection is ready, re-verifying it if necessary.
 *
 * @param {import('./types').SolectrusAdapter} adapter - The ioBroker adapter instance.
 * @returns {Promise<boolean>} True when the connection is ready for writes.
 */
async function ensureInflux(adapter) {
	if (isInfluxReady(adapter)) {
		return true;
	}
	adapter.log.debug('Verify Influx Connection...');
	return await verifyInfluxConnection(adapter);
}

module.exports = {
	validateInfluxConfig,
	verifyInfluxConnection,
	closeWriteApi,
	ensureInflux,
	getCredentialInfluxValues,
	applyInfluxCredential,
};
