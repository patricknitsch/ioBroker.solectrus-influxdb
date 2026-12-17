'use strict';

/* global describe, it */

const { expect } = require('chai');
const ioPackage = require('../io-package.json');
const { COMMAND, collectHealth } = require('./health');

describe('health', () => {
	it('is declared in io-package.json', () => {
		expect(COMMAND).to.equal('getHealth');
		expect(ioPackage.common.supportedMessages.health).to.equal(true);
	});

	it('answers with no findings when all is well', () => {
		expect(collectHealth(undefined)).to.deep.equal([]);
		expect(
			collectHealth({ influxHttpStatus: 0, buffer: 10, bufferMax: 100, stale: [], implausible: [] }),
		).to.deep.equal([]);
	});

	it('reports problems of the configuration first', () => {
		const findings = collectHealth({
			failingFormulas: [{ name: 'Surplus', id: 'surplus' }],
			influxConfigIncomplete: true,
			noSensorEnabled: true,
		});
		expect(findings.map(f => [f.check, f.severity, f.lens])).to.deep.equal([
			['influxConfigIncomplete', 'error', 'config'],
			['noSensorEnabled', 'warning', 'config'],
			['formulaFailing', 'warning', 'running'],
		]);
		expect(findings[2].subject).to.equal('Surplus');
		expect(findings[2].message.en).to.include('items.surplus.lastError');
	});

	it('tells a rejected token from a missing bucket', () => {
		expect(collectHealth({ influxHttpStatus: 401 })[0].check).to.equal('influxRejected');
		expect(collectHealth({ influxHttpStatus: 403 })[0].message.de).to.include('HTTP 403');
		expect(collectHealth({ influxHttpStatus: 404 })[0].check).to.equal('influxNotFound');
		expect(collectHealth({ influxHttpStatus: 500 })).to.deep.equal([]);
	});

	it('warns from half of the buffer and reports a full buffer as error', () => {
		expect(collectHealth({ buffer: 49, bufferMax: 100 })).to.deep.equal([]);
		expect(collectHealth({ buffer: 50, bufferMax: 100 })[0].severity).to.equal('warning');
		expect(collectHealth({ buffer: 100, bufferMax: 100 })[0].severity).to.equal('error');
	});

	it('reports implausible and stale sensors per sensor', () => {
		const findings = collectHealth({
			implausible: [{ name: 'HOUSE_POWER', value: 90000, max: 30000 }],
			stale: [
				{ name: 'INVERTER_POWER', inputs: [] },
				{ name: 'ds.surplus', inputs: ['modbus.0.pv', 'shelly.0.house'] },
			],
		});
		expect(findings.map(f => [f.check, f.subject])).to.deep.equal([
			['implausibleValue', 'HOUSE_POWER'],
			['sensorStale', 'INVERTER_POWER'],
			['sensorStale', 'ds.surplus'],
		]);
		expect(findings[0].message.en).to.include('90000');
		expect(findings[2].message.de).to.include('modbus.0.pv, shelly.0.house');
	});

	it('keeps to the limits of admin', () => {
		const long = 'x'.repeat(400);
		const findings = collectHealth({
			influxConfigIncomplete: true,
			influxHttpStatus: 401,
			noSensorEnabled: true,
			buffer: 100,
			bufferMax: 100,
			implausible: [{ name: long, value: 1, max: 0 }],
			stale: [{ name: long, inputs: [long, long] }],
			failingFormulas: [{ name: long, id: 'a' }],
		});
		for (const f of findings) {
			expect(f.check).to.match(/^[A-Za-z0-9_-]{1,64}$/);
			expect(['error', 'warning', 'info']).to.include(f.severity);
			expect(['running', 'config', 'devices', 'security', 'recovery', 'tidy']).to.include(f.lens);
			expect((f.subject || '').length).to.be.at.most(200);
			for (const lang of ['en', 'de']) {
				expect(f.title[lang].length, f.check).to.be.at.most(120);
				expect(f.message[lang].length, f.check).to.be.at.most(500);
			}
		}
	});
});
