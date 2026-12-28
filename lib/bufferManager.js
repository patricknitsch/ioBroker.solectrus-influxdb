'use strict';

const fs = require('node:fs');
const path = require('node:path');

/** Name of the buffer file in the instance data directory. */
const BUFFER_FILE = 'buffer.json';

/**
 * Keeps the buffer in the instance data directory, which adapter updates keep (up to 2.4.0 it was in the
 * adapter directory, which every update replaces).
 *
 * @param {import('./types').SolectrusAdapter} adapter - The ioBroker adapter instance.
 * @param {string} dataDir - The instance data directory (utils.getAbsoluteInstanceDataDir).
 */
function prepareBufferFile(adapter, dataDir) {
	adapter.bufferFile = path.join(dataDir, BUFFER_FILE);
	try {
		fs.mkdirSync(dataDir, { recursive: true });
	} catch (err) {
		adapter.log.error(`Failed to create the instance data directory: ${err.message}`);
	}
}

/**
 * Clears the in-memory buffer and persists the empty buffer to disk.
 *
 * @param {import('./types').SolectrusAdapter} adapter - The ioBroker adapter instance.
 */
async function clearBuffer(adapter) {
	adapter.log.info('Clear Buffer...');
	adapter.buffer = [];
	try {
		saveBuffer(adapter);
		adapter.log.info('Buffer successfully cleared');
	} catch (err) {
		adapter.log.error(`Error at clearing Buffer: ${err.message}`);
	}
	updateBufferStates(adapter);
}

/**
 * Loads the persisted buffer from disk into the adapter's in-memory buffer.
 *
 * @param {import('./types').SolectrusAdapter} adapter - The ioBroker adapter instance.
 */
function loadBuffer(adapter) {
	try {
		if (fs.existsSync(adapter.bufferFile)) {
			adapter.buffer = JSON.parse(fs.readFileSync(adapter.bufferFile, 'utf8')) || [];
			adapter.log.info(`Loaded ${adapter.buffer.length} buffered points`);
		}
	} catch (err) {
		adapter.log.error(`Failed to load buffer: ${err.message}`);
		adapter.buffer = [];
	}
}

/**
 * Persists the current in-memory buffer to disk as JSON.
 *
 * @param {import('./types').SolectrusAdapter} adapter - The ioBroker adapter instance.
 */
function saveBuffer(adapter) {
	// before the start has loaded the buffer, saving it would overwrite the points kept on disk
	if (!adapter.bufferFile) {
		return;
	}
	try {
		fs.writeFileSync(adapter.bufferFile, JSON.stringify(adapter.buffer));
	} catch (err) {
		adapter.log.error(`Failed to save buffer: ${err.message}`);
	}
}

/**
 * Updates the ioBroker states that reflect the current buffer size and oldest entry timestamp.
 *
 * @param {import('./types').SolectrusAdapter} adapter - The ioBroker adapter instance.
 */
function updateBufferStates(adapter) {
	adapter.setState('info.buffer.size', adapter.buffer.length, true);
	if (adapter.buffer.length > 0) {
		adapter.setState('info.buffer.oldest', new Date(adapter.buffer[0].ts).toISOString(), true);
	} else {
		// optional: clear oldest when empty
		adapter.setState('info.buffer.oldest', '', true);
	}
}

module.exports = { BUFFER_FILE, clearBuffer, loadBuffer, prepareBufferFile, saveBuffer, updateBufferStates };
