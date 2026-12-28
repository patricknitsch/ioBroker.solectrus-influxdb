'use strict';

/* global describe, it, beforeEach, afterEach */

const { expect } = require('chai');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { BUFFER_FILE, prepareBufferFile, saveBuffer } = require('./bufferManager');
const { fakeAdapter } = require('../test/fakeAdapter');

describe('bufferManager: buffer file', () => {
	let tmp;
	let dataDir;
	let adapter;

	beforeEach(() => {
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'solectrus-buffer-'));
		dataDir = path.join(tmp, 'iobroker-data', 'solectrus-influxdb.0');
		/** @type {{ info: string[], error: string[] }} */
		const logs = { info: [], error: [] };
		adapter = fakeAdapter({
			buffer: [],
			bufferFile: '',
			logs,
			log: { info: m => logs.info.push(m), error: m => logs.error.push(m), debug() {}, warn() {} },
		});
	});

	afterEach(() => {
		fs.rmSync(tmp, { recursive: true, force: true });
	});

	it('keeps the buffer in the instance data directory, which it creates', () => {
		prepareBufferFile(adapter, dataDir);
		expect(adapter.bufferFile).to.equal(path.join(dataDir, BUFFER_FILE));
		expect(fs.existsSync(dataDir)).to.equal(true);
		adapter.buffer = [{ id: 'PV', ts: 1 }];
		saveBuffer(adapter);
		expect(JSON.parse(fs.readFileSync(adapter.bufferFile, 'utf8'))).to.deep.equal([{ id: 'PV', ts: 1 }]);
	});

	it('does not save before the start has chosen the buffer file', () => {
		adapter.buffer = [{ id: 'PV', ts: 1 }];
		saveBuffer(adapter);
		expect(adapter.logs.error).to.deep.equal([]);
	});
});
