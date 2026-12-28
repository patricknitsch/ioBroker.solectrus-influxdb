'use strict';

/**
 * State usages while the instance does not run (common.stateUsagesCollector, js-controller >= 8.0.1).
 *
 * js-controller starts this file as a process of its own on the host message `getStateUsages`. It has no
 * database connection and no credentials: it asks js-controller over the IPC channel and only reads. The
 * answer is the same as the running instance gives (lib/stateUsages.js).
 */

const { collectStateUsages } = require('./stateUsages');

/**
 * @param {(method: string, ...args: unknown[]) => Promise<unknown>} call calls a method of js-controller
 *   (`ioBroker.StateUsagesCollectorMethods`: getRequest, getObject, getObjectView, ...)
 * @returns {Promise<ReturnType<typeof collectStateUsages> & { error?: string }>} the answer for admin
 */
async function collect(call) {
	const request = Object(await call('getRequest'));
	const instance = String(request.instance || '');
	const obj = Object(await call('getObject', `system.adapter.${instance}`));
	return collectStateUsages({ namespace: instance, config: Object(obj.native) }, request);
}

/**
 * Talks to js-controller through `process.send` / `process.on('message')`.
 *
 * @param {{ on: (event: 'message', listener: (msg: unknown) => void) => unknown, send?: (msg: object) => unknown }} proc
 *   the process
 * @returns {(method: string, ...args: unknown[]) => Promise<unknown>} calls a method of js-controller
 */
function ipc(proc) {
	let lastId = 0;
	const waiting = new Map();
	proc.on('message', message => {
		const msg = Object(message);
		if (msg.type === 'reply' && waiting.has(msg.id)) {
			const { resolve, reject } = waiting.get(msg.id);
			waiting.delete(msg.id);
			if (msg.error) {
				reject(new Error(String(msg.error)));
			} else {
				resolve(msg.result);
			}
		}
	});
	return (method, ...args) =>
		new Promise((resolve, reject) => {
			const id = ++lastId;
			waiting.set(id, { resolve, reject });
			proc.send?.({ type: 'call', id, method, args });
		});
}

/**
 * Collects and sends the result; js-controller ends the process after it.
 *
 * @param {{ on: (event: 'message', listener: (msg: unknown) => void) => unknown, send?: (msg: object) => unknown }} proc
 *   the process
 * @returns {Promise<void>} done
 */
async function run(proc) {
	let result;
	try {
		result = await collect(ipc(proc));
	} catch (e) {
		result = { version: 1, usages: [], error: e instanceof Error ? e.message : String(e) };
	}
	proc.send?.({ type: 'result', result });
}

if (require.main === module && typeof process.send === 'function') {
	void run(process);
}

module.exports = { collect, run };
