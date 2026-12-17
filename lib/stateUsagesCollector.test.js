'use strict';

/* global describe, it */

const { expect } = require('chai');
const { fork } = require('node:child_process');
const path = require('node:path');
const { collect } = require('./stateUsagesCollector');

const NATIVE = {
	sensors: [{ enabled: true, SensorName: 'INVERTER_POWER', sourceState: 'modbus.0.pv' }],
	notifyEnabled: true,
	notifyUseSynochat: true,
	notifyInstanceSynochat: 'synochat.0',
	notifyChannelSynochat: 'alerts',
};

/**
 * The methods js-controller offers the collector, on objects in memory.
 *
 * @param {Record<string, any>} objects objects by id
 * @param {object} request the request
 * @returns {(method: string, ...args: any[]) => Promise<any>} call
 */
function fakeController(objects, request) {
	return async (method, ...args) => {
		if (method === 'getRequest') {
			return request;
		}
		if (method === 'getObject') {
			return objects[args[0]] || null;
		}
		throw new Error(`unknown method ${method}`);
	};
}

describe('stateUsagesCollector', () => {
	it('reads the settings of the instance object', async () => {
		const call = fakeController(
			{ 'system.adapter.solectrus-influxdb.1': { native: NATIVE } },
			{
				instance: 'solectrus-influxdb.1',
				lang: 'en',
			},
		);
		const answer = await collect(call);
		expect(answer.version).to.equal(1);
		expect(answer.usages.map(u => u.id)).to.deep.equal(['modbus.0.pv', 'synochat.0.alerts.message']);
		expect(answer.usages[0].link).to.include('system.adapter.solectrus-influxdb.1');
	});

	it('answers without usages when the instance object is missing', async () => {
		const answer = await collect(fakeController({}, { instance: 'solectrus-influxdb.9' }));
		expect(answer).to.deep.equal({ version: 1, usages: [] });
	});

	it('talks to js-controller over the IPC channel', async function () {
		this.timeout(10000);
		const child = fork(path.join(__dirname, 'stateUsagesCollector.js'), [], { stdio: 'ignore' });
		try {
			const result = await new Promise((resolve, reject) => {
				child.on('error', reject);
				child.on('message', msg => {
					const m = /** @type {any} */ (msg);
					if (m.type === 'call') {
						const reply =
							m.method === 'getRequest'
								? { instance: 'solectrus-influxdb.0', ids: ['synochat.0.alerts.message'] }
								: { native: NATIVE };
						child.send({ type: 'reply', id: m.id, result: reply });
					} else if (m.type === 'result') {
						resolve(m.result);
					}
				});
			});
			expect(/** @type {any} */ (result).usages).to.have.length(1);
		} finally {
			child.kill();
		}
	});

	it('answers with an error when js-controller refuses a call', async function () {
		this.timeout(10000);
		const child = fork(path.join(__dirname, 'stateUsagesCollector.js'), [], { stdio: 'ignore' });
		try {
			const result = await new Promise(resolve => {
				child.on('message', msg => {
					const m = /** @type {any} */ (msg);
					if (m.type === 'call') {
						child.send({ type: 'reply', id: m.id, error: 'no access' });
					} else if (m.type === 'result') {
						resolve(m.result);
					}
				});
			});
			expect(result).to.deep.equal({ version: 1, usages: [], error: 'no access' });
		} finally {
			child.kill();
		}
	});
});
