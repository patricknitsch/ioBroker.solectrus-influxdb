'use strict';

/* global describe, it, beforeEach, afterEach */

const { expect } = require('chai');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { BUFFER_FILE, loadBuffer, prepareBufferFile, saveBuffer } = require('./bufferManager');

describe('bufferManager: buffer file', () => {
	let tmp;
	let adapterDir;
	let dataDir;
	let legacy;
	let adapter;

	beforeEach(() => {
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'solectrus-buffer-'));
		adapterDir = path.join(tmp, 'node_modules', 'iobroker.solectrus-influxdb');
		dataDir = path.join(tmp, 'iobroker-data', 'solectrus-influxdb.0');
		fs.mkdirSync(adapterDir, { recursive: true });
		legacy = path.join(adapterDir, BUFFER_FILE);
		const logs = { info: [], error: [] };
		adapter = {
			buffer: [],
			bufferFile: '',
			logs,
			log: { info: m => logs.info.push(m), error: m => logs.error.push(m), debug() {}, warn() {} },
		};
	});

	afterEach(() => {
		fs.rmSync(tmp, { recursive: true, force: true });
	});

	it('keeps the buffer in the instance data directory, which it creates', () => {
		prepareBufferFile(adapter, dataDir, legacy);
		expect(adapter.bufferFile).to.equal(path.join(dataDir, BUFFER_FILE));
		expect(fs.existsSync(dataDir)).to.equal(true);
		adapter.buffer = [{ id: 'PV', ts: 1 }];
		saveBuffer(adapter);
		expect(JSON.parse(fs.readFileSync(adapter.bufferFile, 'utf8'))).to.deep.equal([{ id: 'PV', ts: 1 }]);
	});

	it('moves the buffer of older versions from the adapter directory once', () => {
		fs.writeFileSync(
			legacy,
			JSON.stringify([
				{ id: 'PV', ts: 1 },
				{ id: 'HOUSE', ts: 2 },
			]),
		);
		prepareBufferFile(adapter, dataDir, legacy);
		expect(fs.existsSync(legacy)).to.equal(false);
		loadBuffer(adapter);
		expect(adapter.buffer.map(p => p.id)).to.deep.equal(['PV', 'HOUSE']);
		expect(adapter.logs.info[0]).to.include('Moved 2 buffered points');

		// a second start finds nothing to move
		prepareBufferFile(adapter, dataDir, legacy);
		expect(adapter.logs.info).to.have.length(2); // the move and the load
	});

	it('adds the old points to a buffer already in the data directory, oldest first', () => {
		fs.mkdirSync(dataDir, { recursive: true });
		fs.writeFileSync(path.join(dataDir, BUFFER_FILE), JSON.stringify([{ id: 'NEW', ts: 5 }]));
		fs.writeFileSync(legacy, JSON.stringify([{ id: 'OLD', ts: 3 }]));
		prepareBufferFile(adapter, dataDir, legacy);
		loadBuffer(adapter);
		expect(adapter.buffer.map(p => p.id)).to.deep.equal(['OLD', 'NEW']);
	});

	it('leaves an unreadable old buffer where it is', () => {
		fs.writeFileSync(legacy, '{ not json');
		prepareBufferFile(adapter, dataDir, legacy);
		expect(fs.existsSync(legacy)).to.equal(true);
		expect(adapter.logs.error[0]).to.include('Failed to move the buffer');
		expect(adapter.bufferFile).to.equal(path.join(dataDir, BUFFER_FILE));
	});

	it('does not save before the start has chosen the buffer file', () => {
		adapter.buffer = [{ id: 'PV', ts: 1 }];
		saveBuffer(adapter);
		expect(adapter.logs.error).to.deep.equal([]);
	});
});
