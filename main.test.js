'use strict';

/**
 * This is a dummy TypeScript test file using chai and mocha
 *
 * It's automatically excluded from npm and its build output is excluded from both git and npm.
 * It is advised to test all your modules with accompanying *.test.js-files
 */

// tslint:disable:no-unused-expression

/* global describe, it, beforeEach */

const { expect } = require('chai');
// import { functionToTest } from "./moduleToTest";

describe('module to test => function to test', () => {
	// initializing logic
	const expected = 5;

	it(`should return ${expected}`, () => {
		const result = 5;
		// assign result a value from functionToTest
		expect(result).to.equal(expected);
		// or using the should() syntax
		result.should.equal(expected);
	});
	// ... more tests => it
});

// ... more test suites => describe

/**
 * Loads main.js with a minimal stand-in for @iobroker/adapter-core, so the messages can be tested
 * without a js-controller.
 */
function loadAdapter() {
	const corePath = require.resolve('@iobroker/adapter-core');
	const mainPath = require.resolve('./main');
	const saved = require.cache[corePath];
	class Adapter {
		constructor() {
			this.config = {};
			this.namespace = 'solectrus-influxdb.0';
			this.adapterDir = __dirname;
			this.log = { debug() {}, info() {}, warn() {}, error() {} };
		}
		on() {}
	}
	require.cache[corePath] = /** @type {any} */ ({
		id: corePath,
		filename: corePath,
		loaded: true,
		exports: { Adapter },
	});
	delete require.cache[mainPath];
	try {
		return require('./main');
	} finally {
		delete require.cache[mainPath];
		if (saved) {
			require.cache[corePath] = saved;
		} else {
			delete require.cache[corePath];
		}
	}
}

describe('main – messages', () => {
	let adapter;
	let answers;

	/**
	 * @param {string} command message command
	 * @param {unknown} [message] message payload
	 * @returns {any} the answer sent back
	 */
	function ask(command, message = {}) {
		adapter.onMessage({ command, message, from: 'system.adapter.admin.0', callback: { id: 1 } });
		return answers.pop();
	}

	beforeEach(() => {
		adapter = /** @type {any} */ (loadAdapter()({}));
		answers = [];
		adapter.sendTo = (_to, _command, answer) => answers.push(answer);
	});

	it('answers getHealth from what the adapter knows', () => {
		expect(ask('getHealth')).to.deep.equal([]);
		adapter.influxHttpStatus = 401;
		adapter.implausibleSensors.set('sensors.house_power', { name: 'HOUSE_POWER', value: 9, max: 1 });
		adapter.dsProxy = {
			consecutiveErrorCounts: new Map([
				['surplus', 2],
				['ok', 0],
			]),
			compiledItems: new Map([
				['surplus', { item: { name: 'Surplus' } }],
				['ok', { item: { name: 'Ok' } }],
			]),
		};
		expect(ask('getHealth').map(f => [f.check, f.subject])).to.deep.equal([
			['influxRejected', undefined],
			['implausibleValue', 'HOUSE_POWER'],
			['formulaFailing', 'Surplus'],
		]);
	});

	it('answers getStateUsages with version 1', () => {
		adapter.config = { sensors: [{ enabled: true, SensorName: 'PV', sourceState: 'modbus.0.pv' }] };
		const answer = ask('getStateUsages', { lang: 'en' });
		expect(answer.version).to.equal(1);
		expect(answer.usages.map(u => u.id)).to.deep.equal(['modbus.0.pv']);
	});

	it('answers unknown commands with an error', () => {
		expect(ask('noSuchCommand')).to.deep.equal({ error: 'Unknown command: noSuchCommand' });
	});
});
