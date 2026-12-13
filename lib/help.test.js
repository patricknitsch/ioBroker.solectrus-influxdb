'use strict';

/* global describe, it */

const { expect } = require('chai');
const { getAdapterHelp } = require('./help');

describe('help: getAdapterHelp', () => {
	it('answers with a help text and only the help command without the formula engine', () => {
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
			{ command: 'getStateUsages', write: false },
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
			{ command: 'getStateUsages', write: false },
			{ command: 'evalFormulaPreview', write: false },
		]);
		expect(answer.help).to.include('solectrus-influxdb.1.ds.<item>');
		expect(answer.help).to.include('0 sensor(s) are enabled');
	});
});
