'use strict';

/* global describe, it */

const { expect } = require('chai');

const {
	ensureDefaultSensorsAndTitles,
	addMissingDefaultSensors,
	migrateCarMileageToOdometer,
	getDefaultSensorGroup,
	migrateInfluxPort,
	migrateInfluxCredentialId,
	migrateInfluxCredentialIdConfig,
} = require('./objectManager');
const { fakeAdapter } = require('../test/fakeAdapter');
const ioPack = require('../io-package.json');

const ALL_DEFAULT_NAMES = ioPack.native.sensors.map(s => s.SensorName);

describe('ensureDefaultSensorsAndTitles', () => {
	it('migrates legacy sensor groups and status titles', async () => {
		const obj = {
			native: {
				_knownDefaultSensors: ALL_DEFAULT_NAMES,
				sensors: [
					{ enabled: true, internal: true, SensorName: 'BATTERY_SOC' },
					{ enabled: true, SensorName: 'MY_CUSTOM_SENSOR' },
					{ enabled: false, SensorName: 'LEGACY_UNGROUPED_SENSOR', group: '' },
					{ enabled: true, SensorName: 'HOUSE_POWER', group: 'Standard Solectrus Sensoren' },
					{ enabled: true, SensorName: 'ANOTHER_CUSTOM_SENSOR', group: 'Benutzerdefiniert' },
					{ enabled: true, SensorName: 'CAR_MILEAGE_2' },
					{ enabled: true, SensorName: 'CAR_RANGE_6' },
				],
			},
		};
		let written = null;
		const adapter = fakeAdapter({
			namespace: 'solectrus-influxdb.0',
			config: {},
			log: { warn: () => {}, info: () => {} },
			getForeignObjectAsync: async () => obj,
			setForeignObject: async (_id, nextObj) => {
				written = nextObj;
			},
		});

		await ensureDefaultSensorsAndTitles(adapter);

		expect(written).to.not.equal(null);
		if (!written) {
			throw new Error('setForeignObject was not called');
		}
		const result = /** @type {{ native: { sensors: unknown[] } }} */ (written);
		expect(result.native.sensors).to.deep.equal([
			{
				enabled: true,
				internal: true,
				SensorName: 'BATTERY_SOC',
				group: 'Battery',
				_title: '🟡 BATTERY_SOC',
			},
			{
				enabled: true,
				SensorName: 'MY_CUSTOM_SENSOR',
				internal: false,
				group: 'Custom sensors',
				_title: '🟢 MY_CUSTOM_SENSOR',
			},
			{
				enabled: false,
				SensorName: 'LEGACY_UNGROUPED_SENSOR',
				group: '',
				internal: false,
				_title: '⚪ LEGACY_UNGROUPED_SENSOR',
			},
			{
				enabled: true,
				SensorName: 'HOUSE_POWER',
				group: 'Grid',
				internal: false,
				_title: '🟢 HOUSE_POWER',
			},
			{
				enabled: true,
				SensorName: 'ANOTHER_CUSTOM_SENSOR',
				group: 'Custom sensors',
				internal: false,
				_title: '🟢 ANOTHER_CUSTOM_SENSOR',
			},
			{
				enabled: true,
				SensorName: 'CAR_ODOMETER_2',
				internal: false,
				group: 'Electric Car 2',
				_title: '🟢 CAR_ODOMETER_2',
			},
			{
				enabled: true,
				SensorName: 'CAR_RANGE_6',
				internal: false,
				group: 'Custom sensors',
				_title: '🟢 CAR_RANGE_6',
			},
		]);
		expect(adapter.config.sensors).to.equal(result.native.sensors);
	});
});

describe('addMissingDefaultSensors', () => {
	const defaults = [
		{ enabled: false, SensorName: 'HOUSE_POWER', measurement: 'house', field: 'power' },
		{ enabled: false, SensorName: 'CAR_BATTERY_SOC_1', measurement: 'car', field: 'battery_soc' },
		{ enabled: false, SensorName: 'CAR_MILEAGE_1', measurement: 'car', field: 'mileage' },
	];

	it('adds new defaults disabled to an instance from before the tracking', () => {
		const native = {
			sensors: [{ enabled: true, SensorName: 'CAR_BATTERY_SOC', measurement: 'car', field: 'battery_soc' }],
		};

		const added = addMissingDefaultSensors(native, defaults);

		// HOUSE_POWER is in the baseline (the user deleted it), CAR_BATTERY_SOC_1 writes the
		// same field as CAR_BATTERY_SOC, so only CAR_MILEAGE_1 is new.
		expect(added).to.deep.equal(['CAR_MILEAGE_1']);
		expect(native.sensors[1]).to.deep.equal({
			enabled: false,
			SensorName: 'CAR_MILEAGE_1',
			measurement: 'car',
			field: 'mileage',
		});
		expect(native._knownDefaultSensors).to.include.members(['HOUSE_POWER', 'CAR_BATTERY_SOC_1', 'CAR_MILEAGE_1']);
	});

	it('does not add a known default again after the user deleted it', () => {
		const native = { sensors: [] };
		addMissingDefaultSensors(native, defaults);
		native.sensors = [];

		expect(addMissingDefaultSensors(native, defaults)).to.deep.equal([]);
		expect(native.sensors).to.deep.equal([]);
	});

	it('adds nothing on a fresh install, which got all defaults', () => {
		const native = { sensors: JSON.parse(JSON.stringify(ioPack.native.sensors)) };

		expect(addMissingDefaultSensors(native)).to.deep.equal([]);
		expect(native.sensors).to.have.length(ioPack.native.sensors.length);
		expect(native._knownDefaultSensors).to.include.members(ALL_DEFAULT_NAMES);
	});

	it('adds the sensors of five cars to an instance of release 2.0.1', () => {
		const native = {
			sensors: [{ enabled: false, SensorName: 'CAR_BATTERY_SOC', measurement: 'car', field: 'battery_soc' }],
		};

		const added = addMissingDefaultSensors(native);

		// CAR_BATTERY_SOC already writes car:battery_soc, the sensor of car 1
		// 29 car sensors + INVERTER_POWER_FORECAST_MIN / _MAX
		expect(added).to.have.length(31);
		expect(added).to.include.members(['INVERTER_POWER_FORECAST_MIN', 'INVERTER_POWER_FORECAST_MAX']);
		expect(added).to.not.include('CAR_BATTERY_SOC_1');
		expect(added).to.include.members(['CAR_ODOMETER_1', 'CAR_BATTERY_SOC_2', 'CAR_LONGITUDE_5']);
		const car3 = native.sensors.find(s => s.SensorName === 'CAR_ODOMETER_3');
		expect(car3).to.include({
			enabled: false,
			group: 'Electric Car 3',
			measurement: 'car_3',
			field: 'odometer',
			writeOnChange: true,
			aliveTimeoutMinutes: 0,
		});
	});
});

describe('migrateCarMileageToOdometer', () => {
	it('renames the car sensor and its default field', () => {
		const native = {
			sensors: [
				{ SensorName: 'CAR_MILEAGE_1', measurement: 'car', field: 'mileage' },
				{ SensorName: 'CAR_MILEAGE_2', measurement: 'ev', field: 'km' },
				{ SensorName: 'CAR_RANGE_1', measurement: 'car', field: 'range' },
			],
		};

		expect(migrateCarMileageToOdometer(native)).to.deep.equal(['CAR_ODOMETER_1', 'CAR_ODOMETER_2']);
		expect(native.sensors[0]).to.deep.equal({
			SensorName: 'CAR_ODOMETER_1',
			measurement: 'car',
			field: 'odometer',
		});
		expect(native.sensors[1]).to.deep.equal({ SensorName: 'CAR_ODOMETER_2', measurement: 'ev', field: 'km' });
	});

	it('keeps the renamed sensor from being added again as a new default', () => {
		const native = {
			_knownDefaultSensors: ['CAR_MILEAGE_1'],
			sensors: [{ SensorName: 'CAR_MILEAGE_1', measurement: 'car', field: 'mileage' }],
		};

		migrateCarMileageToOdometer(native);
		const added = addMissingDefaultSensors(native);

		expect(added).to.not.include('CAR_ODOMETER_1');
		expect(native.sensors.filter(s => s.SensorName === 'CAR_ODOMETER_1')).to.have.length(1);
	});
});

describe('default sensor groups', () => {
	it('puts every default sensor of io-package.json into its HELIOS folder', () => {
		for (const sensor of ioPack.native.sensors) {
			expect(getDefaultSensorGroup(sensor.SensorName), sensor.SensorName).to.equal(sensor.group);
		}
	});

	it('keeps the legacy car sensor in the folder of car 1', () => {
		expect(getDefaultSensorGroup('CAR_BATTERY_SOC')).to.equal('Electric Car 1');
		expect(getDefaultSensorGroup('CAR_RANGE_6')).to.equal('');
	});
});

describe('migrateInfluxPort', () => {
	it('moves an explicit port from the URL to influxPort', () => {
		const native = { influxUrl: 'http://192.168.1.10:8087/', influxPort: 8086, _defaultSensorsCreated: true };
		expect(migrateInfluxPort(native)).to.equal(true);
		expect(native).to.include({ influxUrl: 'http://192.168.1.10/', influxPort: 8087, _influxPortMigrated: true });
	});

	it('keeps the protocol default port for an existing instance without port in the URL', () => {
		const https = { influxUrl: 'https://influx.example.com', influxPort: 8086, _defaultSensorsCreated: true };
		const http = { influxUrl: 'http://influx', influxPort: 8086, _defaultSensorsCreated: true };
		migrateInfluxPort(https);
		migrateInfluxPort(http);
		expect(https).to.include({ influxUrl: 'https://influx.example.com', influxPort: 443 });
		expect(http).to.include({ influxUrl: 'http://influx', influxPort: 80 });
	});

	it('keeps the default port 8086 for a new instance', () => {
		const native = { influxUrl: 'http://localhost', influxPort: 8086 };
		expect(migrateInfluxPort(native)).to.equal(true);
		expect(native).to.include({ influxUrl: 'http://localhost', influxPort: 8086, _influxPortMigrated: true });
	});

	it('runs only once', () => {
		const native = { influxUrl: 'http://localhost:8087', influxPort: 8086, _influxPortMigrated: true };
		expect(migrateInfluxPort(native)).to.equal(false);
		expect(native.influxUrl).to.equal('http://localhost:8087');
	});
});

describe('migrateInfluxCredentialId', () => {
	it('moves the old field to the new one and removes it', () => {
		const native = { influxCredential: ' system.credentials.influx ', influxCredentialId: '' };
		expect(migrateInfluxCredentialId(native)).to.equal(true);
		expect(native.influxCredentialId).to.equal('system.credentials.influx');
		expect(native).to.not.have.property('influxCredential');
	});

	it('keeps a value already in the new field', () => {
		const native = { influxCredential: 'system.credentials.old', influxCredentialId: 'system.credentials.new' };
		expect(migrateInfluxCredentialId(native)).to.equal(true);
		expect(native.influxCredentialId).to.equal('system.credentials.new');
		expect(native).to.not.have.property('influxCredential');
	});

	it('does nothing without the old field', () => {
		const native = { influxCredentialId: 'system.credentials.influx' };
		expect(migrateInfluxCredentialId(native)).to.equal(false);
		expect(native.influxCredentialId).to.equal('system.credentials.influx');
	});

	it('updates the stored instance object and adapter.config', async () => {
		const obj = { native: { influxCredential: 'system.credentials.influx' } };
		/** @type {any} */
		let written = null;
		const adapter = fakeAdapter({
			namespace: 'solectrus-influxdb.0',
			config: { influxCredential: 'system.credentials.influx' },
			log: { warn: () => {} },
			getForeignObjectAsync: async () => obj,
			setForeignObject: async (id, o) => {
				written = { id, o };
			},
		});
		await migrateInfluxCredentialIdConfig(adapter);
		expect(adapter.config.influxCredentialId).to.equal('system.credentials.influx');
		expect(adapter.config).to.not.have.property('influxCredential');
		expect(written.id).to.equal('system.adapter.solectrus-influxdb.0');
		expect(written.o.native).to.deep.equal({ influxCredentialId: 'system.credentials.influx' });
	});
});
