'use strict';

/* global describe, it */

const { expect } = require('chai');
const ioPackage = require('../io-package.json');
const {
	SCOPE,
	CATEGORIES,
	raiseSystemNotification,
	raiseSystemNotificationOnce,
	resetSystemNotification,
} = require('./systemNotification');
const { fakeAdapter } = require('../test/fakeAdapter');

/**
 * @param {object} [config] - instance config
 * @param {(scope: string, category: string, message: string) => unknown} [register] - fake registerNotification
 */
function createAdapter(config = {}, register) {
	const calls = [];
	const logs = [];
	return fakeAdapter({
		calls,
		logs,
		config,
		log: { debug: msg => logs.push(msg) },
		registerNotification:
			register ||
			((scope, category, message) => {
				calls.push({ scope, category, message });
				return Promise.resolve();
			}),
	});
}

describe('systemNotification', () => {
	it('declares the scope and every category in io-package.json', () => {
		const scope = ioPackage.notifications.find(n => n.scope === SCOPE);
		expect(scope, 'scope in io-package.json').to.be.an('object');
		expect(scope?.categories.map(c => c.category)).to.have.members(CATEGORIES);
	});

	it('registers a notification by default and not when disabled', () => {
		const adapter = createAdapter({});
		expect(raiseSystemNotification(adapter, 'influxConnection', 'down')).to.equal(true);
		expect(adapter.calls).to.deep.equal([{ scope: SCOPE, category: 'influxConnection', message: 'down' }]);

		const off = createAdapter({ systemNotifyEnabled: false });
		expect(raiseSystemNotification(off, 'influxConnection', 'down')).to.equal(false);
		expect(off.calls).to.have.length(0);
	});

	it('ignores unknown categories and empty messages', () => {
		const adapter = createAdapter({});
		expect(raiseSystemNotification(adapter, 'unknown', 'x')).to.equal(false);
		expect(raiseSystemNotification(adapter, 'sensorTimeout', '')).to.equal(false);
		expect(adapter.calls).to.have.length(0);
	});

	it('never throws when the js-controller rejects or throws', async () => {
		const rejecting = createAdapter({}, () => Promise.reject(new Error('no')));
		expect(raiseSystemNotification(rejecting, 'sensorTimeout', 'x')).to.equal(true);
		await new Promise(resolve => setImmediate(resolve));
		expect(rejecting.logs[0]).to.contain('no');

		const throwing = createAdapter({}, () => {
			throw new Error('sync');
		});
		expect(raiseSystemNotification(throwing, 'sensorTimeout', 'x')).to.equal(false);
		expect(throwing.logs[0]).to.contain('sync');
	});

	it('raises a lasting problem once until it is reset', () => {
		const adapter = createAdapter({});
		expect(raiseSystemNotificationOnce(adapter, 'timeout|a', 'sensorTimeout', 'a stale')).to.equal(true);
		expect(raiseSystemNotificationOnce(adapter, 'timeout|a', 'sensorTimeout', 'a stale')).to.equal(false);
		expect(raiseSystemNotificationOnce(adapter, 'timeout|b', 'sensorTimeout', 'b stale')).to.equal(true);
		resetSystemNotification(adapter, 'timeout|a');
		expect(raiseSystemNotificationOnce(adapter, 'timeout|a', 'sensorTimeout', 'a stale')).to.equal(true);
		expect(adapter.calls.map(c => c.message)).to.deep.equal(['a stale', 'b stale', 'a stale']);
	});

	it('does not remember a problem that was not raised (disabled)', () => {
		const adapter = createAdapter({ systemNotifyEnabled: false });
		expect(raiseSystemNotificationOnce(adapter, 'k', 'sensorTimeout', 'x')).to.equal(false);
		adapter.config.systemNotifyEnabled = true;
		expect(raiseSystemNotificationOnce(adapter, 'k', 'sensorTimeout', 'x')).to.equal(true);
	});
});
