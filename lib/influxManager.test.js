'use strict';

/* global describe, it */

const { expect } = require('chai');
const { getCredentialInfluxValues, applyInfluxCredential } = require('./influxManager');
const { fakeAdapter } = require('../test/fakeAdapter');

function makeAdapter(config, credentialObj) {
	/** @type {{ info: string[], warn: string[] }} */
	const logs = { info: [], warn: [] };
	return fakeAdapter({
		config,
		log: { info: msg => logs.info.push(msg), warn: msg => logs.warn.push(msg), debug: () => {} },
		getForeignObjectAsync: async () => credentialObj,
		decrypt: value => `dec(${value})`,
		_logs: logs,
	});
}

describe('getCredentialInfluxValues', () => {
	it('ignores a key', () => {
		expect(getCredentialInfluxValues({ key: ' abc ' })).to.deep.equal({ url: '', token: '' });
	});

	it('uses login as URL and password as token', () => {
		expect(getCredentialInfluxValues({ login: 'http://influx', password: 'pw' })).to.deep.equal({
			url: 'http://influx',
			token: 'pw',
		});
	});
});

describe('applyInfluxCredential', () => {
	it('does nothing without a selected credential', async () => {
		const config = { influxCredentialId: '', influxUrl: 'http://manual', influxToken: 'manual' };
		expect(await applyInfluxCredential(makeAdapter(config))).to.equal(null);
		expect(config).to.include({ influxUrl: 'http://manual', influxToken: 'manual' });
	});

	it('rejects a key credential and keeps the instance settings', async () => {
		const config = {
			influxCredentialId: 'system.credentials.influx',
			influxUrl: 'http://manual',
			influxToken: 'manual',
		};
		const obj = {
			_id: 'system.credentials.influx',
			common: { name: 'Influx' },
			native: { type: 'custom', form: 'key', encryptedFields: ['key'], key: 'secret' },
		};
		const adapter = makeAdapter(config, obj);
		expect(await applyInfluxCredential(adapter)).to.equal(null);
		expect(config).to.include({ influxUrl: 'http://manual', influxToken: 'manual' });
		expect(adapter._logs.warn).to.have.lengthOf(1);
	});

	it('takes URL and token of a login credential', async () => {
		const config = { influxCredentialId: 'system.credentials.influx', influxUrl: 'http://manual', influxToken: '' };
		const obj = {
			_id: 'system.credentials.influx',
			common: { name: 'Influx' },
			native: { form: 'login', encryptedFields: ['password'], login: 'http://influx', password: 'pw' },
		};
		await applyInfluxCredential(makeAdapter(config, obj));
		expect(config).to.include({ influxUrl: 'http://influx', influxToken: 'dec(pw)' });
	});

	it('falls back to the instance settings if the credential is missing', async () => {
		const config = {
			influxCredentialId: 'system.credentials.gone',
			influxUrl: 'http://manual',
			influxToken: 'manual',
		};
		const adapter = makeAdapter(config, null);
		expect(await applyInfluxCredential(adapter)).to.equal(null);
		expect(config).to.include({ influxUrl: 'http://manual', influxToken: 'manual' });
		expect(adapter._logs.warn).to.have.lengthOf(1);
	});
});
