'use strict';

/* global describe, it */

const { expect } = require('chai');
const fs = require('node:fs');
const path = require('node:path');
const { getAdapterHelp } = require('./help');

describe('help: getAdapterHelp', () => {
	it('answers with a help text and no evalFormulaPreview without the formula engine', () => {
		const answer = getAdapterHelp('solectrus-influxdb.0', {
			enableDataSolectrus: false,
			influxInterval: 5,
			sensors: [
				{ SensorName: 'INVERTER_POWER', enabled: true },
				{ SensorName: 'HOUSE_POWER', enabled: false },
			],
		});
		expect(answer.commands).to.deep.equal([
			{ command: 'help', write: false },
			{ command: 'getHealth', write: false },
			{ command: 'getStateUsages', write: false },
			{ command: 'bkpList', write: false },
			{ command: 'bkpDownload', write: false },
			{ command: 'bkpWebdavList', write: false },
			{ command: 'bkpWebdavTest', write: false },
			{ command: 'bkpCreate', write: true },
			{ command: 'bkpUpload', write: true },
			{ command: 'bkpDelete', write: true },
			{ command: 'bkpRestore', write: true },
			{ command: 'bkpWebdavRestore', write: true },
			{ command: 'bkpWebdavDelete', write: true },
		]);
		expect(answer.help).to.be.a('string');
		expect(answer.help).to.include('solectrus-influxdb.0.sensors.<name>');
		expect(answer.help).to.include('1 sensor(s) are enabled');
		expect(answer.help).to.include('every 5 s');
		expect(answer.help).to.include('info.buffer.clear');
		expect(answer.help).to.include('formula engine (Data-SOLECTRUS) is disabled');
	});

	it('lists evalFormulaPreview as read-only command with the formula engine', () => {
		const answer = getAdapterHelp('solectrus-influxdb.1', { enableDataSolectrus: true });
		expect(answer.commands).to.deep.equal([
			{ command: 'help', write: false },
			{ command: 'getHealth', write: false },
			{ command: 'getStateUsages', write: false },
			{ command: 'evalFormulaPreview', write: false },
			{ command: 'bkpList', write: false },
			{ command: 'bkpDownload', write: false },
			{ command: 'bkpWebdavList', write: false },
			{ command: 'bkpWebdavTest', write: false },
			{ command: 'bkpCreate', write: true },
			{ command: 'bkpUpload', write: true },
			{ command: 'bkpDelete', write: true },
			{ command: 'bkpRestore', write: true },
			{ command: 'bkpWebdavRestore', write: true },
			{ command: 'bkpWebdavDelete', write: true },
		]);
		expect(answer.help).to.include('solectrus-influxdb.1.ds.<item>');
		expect(answer.help).to.include('0 sensor(s) are enabled');
	});

	it('names every command once and keeps lines at most 120 characters', () => {
		const answer = getAdapterHelp('solectrus-influxdb.0', { enableDataSolectrus: true });
		const names = answer.commands.map(c => c.command);
		expect(new Set(names).size).to.equal(names.length);
		for (const name of names) {
			expect(answer.help, name).to.include(name);
		}
		for (const line of answer.help.split('\n')) {
			expect(line.length, line).to.be.at.most(120);
		}
	});

	it('lists every command main.js handles', () => {
		const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
		const handled = [...main.matchAll(/'(bkp\w+|evalFormulaPreview|help)'/g)].map(m => m[1]);
		const names = getAdapterHelp('solectrus-influxdb.0', { enableDataSolectrus: true }).commands.map(
			c => c.command,
		);
		for (const name of handled) {
			expect(names, name).to.include(name);
		}
	});
});
