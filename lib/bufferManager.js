'use strict';

const fs = require('node:fs');
const path = require('node:path');

/** Name of the buffer file in the instance data directory. */
const BUFFER_FILE = 'buffer.json';

/**
 * @param {string} file buffer file
 * @returns {object[]} its points
 */
function readPoints(file) {
	const points = JSON.parse(fs.readFileSync(file, 'utf8'));
	return Array.isArray(points) ? points : [];
}

/**
 * Keeps the buffer in the instance data directory and moves the buffer of older versions there once.
 *
 * Up to 2.4.0 the buffer was kept in the adapter directory, which every update replaces (and which all
 * instances shared). Its points are added to the buffer of this instance, oldest first, and the old file
 * is deleted. If it cannot be read, it stays where it is and the error is logged.
 *
 * @param {object} adapter - The ioBroker adapter instance.
 * @param {string} dataDir - The instance data directory (utils.getAbsoluteInstanceDataDir).
 * @param {string} [legacyFile] - The buffer file of older versions.
 */
function prepareBufferFile(adapter, dataDir, legacyFile) {
	adapter.bufferFile = path.join(dataDir, BUFFER_FILE);
	try {
		fs.mkdirSync(dataDir, { recursive: true });
		if (!legacyFile || !fs.existsSync(legacyFile)) {
			return;
		}
		const legacy = readPoints(legacyFile);
		const current = fs.existsSync(adapter.bufferFile) ? readPoints(adapter.bufferFile) : [];
		const merged = [...current, ...legacy].sort((a, b) => (Number(a && a.ts) || 0) - (Number(b && b.ts) || 0));
		fs.writeFileSync(adapter.bufferFile, JSON.stringify(merged));
		fs.unlinkSync(legacyFile);
		adapter.log.info(`Moved ${legacy.length} buffered points to the instance data directory`);
	} catch (err) {
		adapter.log.error(`Failed to move the buffer to the instance data directory: ${err.message}`);
	}
}

/**
 * Clears the in-memory buffer and persists the empty buffer to disk.
 *
 * @param {object} adapter - The ioBroker adapter instance.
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
 * @param {object} adapter - The ioBroker adapter instance.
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
 * @param {object} adapter - The ioBroker adapter instance.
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
 * @param {object} adapter - The ioBroker adapter instance.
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
