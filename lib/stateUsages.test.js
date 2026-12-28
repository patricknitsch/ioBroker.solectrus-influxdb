'use strict';

/* global describe, it */

const { expect } = require('chai');
const ioPackage = require('../io-package.json');
const { COMMAND, collectStateUsages, toRequest } = require('./stateUsages');

const NS = 'solectrus-influxdb.0';

/**
 * @param {object} config instance config
 */
function adapter(config) {
	return { namespace: NS, config };
}

const config = {
	sensors: [
		{ enabled: true, group: 'Inverter', SensorName: 'INVERTER_POWER', sourceState: 'modbus.0.pv' },
		{ enabled: false, group: 'House', SensorName: 'HOUSE_POWER', sourceState: 'shelly.0.house' },
		{ enabled: true, SensorName: 'EMPTY', sourceState: '' },
	],
	enableDataSolectrus: true,
	dsItems: [
		{
			enabled: true,
			name: 'Surplus',
			group: 'pv',
			mode: 'formula',
			inputs: [{ key: 'pv', sourceState: 'modbus.0.pv' }],
			formula: 'pv - s("shelly.0.house") + jp("mqtt.0.json", "$.a")',
		},
		{ enabled: false, name: 'Copy', mode: 'source', sourceState: 'alias.0.copy' },
	],
};

describe('stateUsages', () => {
	it('is declared in io-package.json', () => {
		expect(ioPackage.common.supportedMessages.stateUsages).to.equal(true);
		expect(COMMAND).to.equal('getStateUsages');
	});

	it('lists sensor sources and formula inputs with place, access and link', () => {
		const { usages } = collectStateUsages(adapter(config), { lang: 'en' });
		expect(usages).to.deep.include({
			id: 'modbus.0.pv',
			where: ['Sensors', 'Inverter', 'INVERTER_POWER'],
			access: ['read', 'trigger'],
			link: `#tab-instances/config/system.adapter.${NS}/sensor`,
		});
		expect(usages).to.deep.include({
			id: 'shelly.0.house',
			where: ['Sensors', 'House', 'HOUSE_POWER'],
			access: ['read', 'trigger'],
			link: `#tab-instances/config/system.adapter.${NS}/sensor`,
			active: false,
		});
		const formula = usages.filter(u => u.where[2] === 'Surplus').map(u => u.id);
		expect(formula).to.have.members(['modbus.0.pv', 'shelly.0.house', 'mqtt.0.json']);
		const copy = usages.find(u => u.id === 'alias.0.copy');
		expect(copy?.where).to.deep.equal(['Data-SOLECTRUS', 'Copy', 'Source']);
		expect(copy?.active).to.equal(false);
		expect(usages.some(u => u.where.includes('EMPTY'))).to.equal(false);
	});

	it('answers only the requested ids, in German when asked', () => {
		const { usages } = collectStateUsages(adapter(config), { ids: ['shelly.0.house'], lang: 'de' });
		expect(usages.map(u => u.id)).to.deep.equal(['shelly.0.house', 'shelly.0.house']);
		expect(usages[0].where[0]).to.equal('Sensoren');
		expect(usages[1].where[3]).to.equal('Eingänge / Formel');
	});

	it('leaves out the formula engine when it is disabled', () => {
		const { usages } = collectStateUsages(adapter({ ...config, enableDataSolectrus: false }), {});
		expect(usages.every(u => u.where[0] === 'Sensors')).to.equal(true);
	});

	it('treats an invalid message as a request for everything', () => {
		expect(toRequest(null)).to.deep.equal({ lang: 'en' });
		expect(toRequest({ ids: ['a', 3, ''], lang: 'de' })).to.deep.equal({ ids: ['a'], lang: 'de' });
	});

	it('answers with version 1', () => {
		expect(collectStateUsages(adapter({}), {})).to.deep.equal({ version: 1, usages: [] });
	});

	it('lists the message state of Synology Chat, inactive while notifications are off', () => {
		const syno = {
			notifyUseSynochat: true,
			notifyInstanceSynochat: 'synochat.0',
			notifyChannelSynochat: 'pv',
		};
		const { usages } = collectStateUsages(adapter({ ...syno, notifyEnabled: true }), { lang: 'de' });
		expect(usages).to.deep.equal([
			{
				id: 'synochat.0.pv.message',
				where: ['Benachrichtigungen', 'Synology Chat'],
				access: ['write'],
				link: `#tab-instances/config/system.adapter.${NS}/notifications`,
			},
		]);
		expect(collectStateUsages(adapter(syno), {}).usages[0].active).to.equal(false);
		expect(collectStateUsages(adapter({ ...syno, notifyChannelSynochat: '' }), {}).usages).to.deep.equal([]);
		expect(collectStateUsages(adapter({ ...syno, notifyUseSynochat: false }), {}).usages).to.deep.equal([]);
	});
});
