'use strict';

/*
 * Created with @iobroker/create-adapter v3.1.2
 */

const utils = require('@iobroker/adapter-core');

/* ---------- lib modules ---------- */
const { createDsProxy } = require('./lib/dsProxy');
const {
	checkAdminVersionCompatibility,
	retryOnConnectionError,
	getSensorStateId,
	getCollectIntervalMs,
	hasEnabledSensors,
} = require('./lib/helpers');
const { loadBuffer, prepareBufferFile, saveBuffer, updateBufferStates, clearBuffer } = require('./lib/bufferManager');
const Credentials = require('@iobroker/adapter-core/credentials');
const {
	validateInfluxConfig,
	verifyInfluxConnection,
	closeWriteApi,
	getCredentialInfluxValues,
	applyInfluxCredential,
} = require('./lib/influxManager');
const {
	ensureObjectTree,
	createInfoStates,
	ensureDefaultSensorsAndTitles,
	migrateLegacyForecastConfig,
	migrateInfluxPortConfig,
	migrateInfluxCredentialIdConfig,
} = require('./lib/objectManager');
const {
	prepareSensors,
	processJsonSensorData,
	extractJsonSensorValues,
	extractJsonSensorValuesAuto,
	disableSensorByFieldTypeConflict,
} = require('./lib/sensorManager');
const { collectPoints, writeSensorChange, scheduleNextFlush, notifyConnectionFailure } = require('./lib/collectFlush');
const backupManager = require('./lib/backupManager');
const webdavManager = require('./lib/webdavManager');
const dsStateRegistry = require('./lib/data-solectrus/services/stateRegistry');
const dsItemManager = require('./lib/data-solectrus/services/itemManager');
const dsTickRunner = require('./lib/data-solectrus/services/tickRunner');
const { getAdapterHelp } = require('./lib/help');
const stateUsages = require('./lib/stateUsages');
const health = require('./lib/health');

const BACKUP_COMMANDS = new Set([
	'bkpList',
	'bkpCreate',
	'bkpUpload',
	'bkpRestore',
	'bkpDelete',
	'bkpDownload',
	'bkpWebdavList',
	'bkpWebdavRestore',
	'bkpWebdavDelete',
	'bkpWebdavTest',
]);

class SolectrusInfluxdb extends utils.Adapter {
	constructor(options) {
		super({
			...options,
			name: 'solectrus-influxdb',
		});

		/* ---------- Influx ---------- */
		this.influx = null;
		this.writeApi = null;
		this.influxVerified = false;
		// Unsubscribes the central credential of the InfluxDB connection (set in onReady)
		this.unsubscribeInfluxCredential = null;

		/* ---------- Runtime ---------- */
		this.cache = {};
		this.buffer = [];
		this.sourceToSensorId = {};

		this.collectTimer = null;
		this.flushTimer = null;

		this.isUnloading = false;
		this.isFlushing = false;
		this.negativeValueWarned = new Set();
		this.lastValidValue = new Map();

		/* ---------- Alive monitoring ---------- */
		// Maps sensor state id → timestamp (ms) of last received value
		this.lastUpdateTs = new Map();
		// Timestamp of the last written point of each "write on change" sensor
		this.lastWrittenTs = new Map();
		// Last written value of info.staleInputs (JSON), written only on change
		this.staleInputsJson = null;
		// Last written value of info.staleFormulaInputs (JSON), written only on change
		this.staleItemInputsJson = null;
		// Maps sensor state id → timestamp (ms) when last alive warning was logged
		this.aliveWarnedAt = new Map();
		// Maps sensor state id → timestamp (ms) when last alive-timeout notification was sent
		this.aliveNotifyAt = new Map();
		// Maps sensor state id → timestamp (ms) when last max-value-exceeded notification was sent
		this.maxValueWarnedAt = new Map();
		// Keys of the problems already shown in the ioBroker notification system
		/** @type {Set<string> | undefined} */
		this.systemNotified = undefined;

		/* ---------- JSON sensors ---------- */
		// Maps sourceState → array of JSON sensor configs (type === 'json')
		this.jsonSourceMap = {};

		// Preset fields that were missing in the JSON data and already reported
		/** @type {Set<string> | undefined} */
		this.warnedMissingJsonFields = undefined;

		/* ---------- Data-SOLECTRUS proxy ---------- */
		this.dsProxy = null; // initialized in onReady if enabled

		/* ---------- Retry ---------- */
		this.flushFailures = 0;
		this.maxFlushInterval = 300_000; // 5 min
		this.influxWasDisconnected = false;
		// Timestamp (ms) of the last InfluxDB connection-failure notification sent
		this.lastConnectionFailNotifyTs = 0;
		// Pending (delayed) InfluxDB connection-failure notification
		this.connectionFailNotifyTimer = null;
		// System language read from system.config at startup (e.g. 'de', 'en')
		this.systemLanguage = 'en';

		/* ---------- Persistence ---------- */
		// set in onReady: buffer.json in the instance data directory
		this.bufferFile = '';
		// set in onReady: data directory of the instance (buffer, backups), kept on adapter updates
		this.instanceDataDir = '';
		this.maxBufferSize = 100_000;

		/* ---------- Health (answer to getHealth, lib/health.js) ---------- */
		// Problems of the start that stop the adapter from writing
		this.startProblems = { influxConfigIncomplete: false, noSensorEnabled: false };
		// HTTP status of the last failed write to InfluxDB, 0 after a successful one
		this.influxHttpStatus = 0;
		// Sensor state id -> { name, value, max } while its last value was above its maximum
		this.implausibleSensors = new Map();
		// Sensors and formula items without current values, from the last collect
		this.staleSensors = [];

		this.on('ready', this.onReady.bind(this));
		this.on('unload', this.onUnload.bind(this));
		this.on('stateChange', this.onStateChange.bind(this));
		this.on('message', this.onMessage.bind(this));
	}

	/* =====================================================
	 * READY
	 * ===================================================== */

	async onReady() {
		this.instanceDataDir = utils.getAbsoluteInstanceDataDir(this);
		await retryOnConnectionError(
			this,
			async () => {
				await ensureObjectTree(this);
				await createInfoStates(this);
			},
			'Create adapter objects',
		);

		this.setState('info.connection', false, true);
		this.setState('info.buffer.clear', false, true);
		this.setState('info.lastError', '', true);

		await checkAdminVersionCompatibility(this);

		prepareBufferFile(this, this.instanceDataDir);
		loadBuffer(this);
		updateBufferStates(this);

		/* --- Read system language for localized notifications --- */
		try {
			const sysConfig = await this.getForeignObjectAsync('system.config');
			this.systemLanguage = sysConfig?.common?.language || 'en';
		} catch {
			this.systemLanguage = 'en';
		}

		await migrateInfluxPortConfig(this);
		await migrateInfluxCredentialIdConfig(this);
		await this.applyAndWatchInfluxCredential();

		if (!validateInfluxConfig(this)) {
			this.startProblems.influxConfigIncomplete = true;
			this.log.error('InfluxDB configuration incomplete');
			this.setState('info.lastError', 'InfluxDB configuration incomplete (URL/Token/Org/Bucket missing)', true);
			return;
		}

		/* --- Always check Influx Connection once at startup --- */
		const influxOk = await verifyInfluxConnection(this);
		if (!influxOk) {
			const errMsg = 'InfluxDB connection failed – check URL, Token, Org and Bucket';
			this.setState('info.lastError', errMsg, true);
			notifyConnectionFailure(this);
			// Adapter continues running; flush loop will retry
		}

		if (this.isUnloading) {
			return;
		}

		if (!Array.isArray(this.config.sensors)) {
			this.config.sensors = [];
		}

		await migrateLegacyForecastConfig(this);

		await ensureDefaultSensorsAndTitles(this);

		if (!hasEnabledSensors(this)) {
			this.startProblems.noSensorEnabled = true;
			const msg = 'No sensor is enabled. Please activate at least one sensor in the adapter configuration.';
			this.log.warn(msg);
			this.setState('info.lastError', msg, true);
		}

		await retryOnConnectionError(this, () => prepareSensors(this), 'Prepare sensors');
		if (this.isUnloading) {
			return;
		}

		/* Collect loop */
		const collectMs = getCollectIntervalMs(this);
		this.log.info(`Collect interval: ${Math.round(collectMs / 1000)}s`);
		this.collectTimer = this.setInterval(() => collectPoints(this).catch(() => {}), collectMs);

		/* Flush loop – start immediately */
		scheduleNextFlush(this, 1000);

		/* ---------- Data-SOLECTRUS (optional) ---------- */
		if (this.config.enableDataSolectrus) {
			await this.initDataSolectrus();
		} else {
			this.log.info('Data-SOLECTRUS formula engine is disabled');
		}

		this.log.info('Adapter started successfully');
	}

	/* =====================================================
	 * DATA-SOLECTRUS INTEGRATION
	 * ===================================================== */

	async initDataSolectrus() {
		if (this.isUnloading) {
			return;
		}

		this.log.info('Initializing Data-SOLECTRUS formula engine…');

		const ds = createDsProxy(this);
		this.dsProxy = ds;

		await retryOnConnectionError(
			this,
			async () => {
				// Ensure ds channel hierarchy
				await this.setObjectNotExistsAsync('ds', {
					type: 'channel',
					common: { name: 'Data-SOLECTRUS' },
					native: {},
				});
				await this.setObjectNotExistsAsync('ds.info', {
					type: 'channel',
					common: { name: 'DS Info' },
					native: {},
				});

				await dsStateRegistry.createInfoStates(ds);

				await dsItemManager.ensureItemTitlesInInstanceConfig(ds);
				await dsItemManager.prepareItems(ds);

				this.log.info('Data-SOLECTRUS formula engine started');
				dsTickRunner.scheduleNextTick(ds);
			},
			'Data-SOLECTRUS initialization',
		);
	}

	/* =====================================================
	 * DELEGATED METHODS (called by lib modules via adapter.xxx)
	 * ===================================================== */

	scheduleNextFlush(delayMs) {
		scheduleNextFlush(this, delayMs);
	}

	disableSensorByFieldTypeConflict(err) {
		return disableSensorByFieldTypeConflict(this, err);
	}

	/* =====================================================
	 * STATE CHANGE
	 * ===================================================== */

	onStateChange(id, state) {
		if (!state || this.isUnloading) {
			return;
		}

		const isOwn = id.startsWith(`${this.namespace}.`);

		// Own states with ack: still forward if this state is a sensor source
		// (e.g. ds.* states produced by Data-SOLECTRUS used as sensor input)
		if (isOwn && state.ack) {
			const sensorId = this.sourceToSensorId[id];
			if (sensorId) {
				this.cache[sensorId] = state.val;
				this.setState(sensorId, state.val, true);
				// Keep alive timestamp up-to-date for ds.* sensor sources
				this.lastUpdateTs.set(sensorId, typeof state.ts === 'number' ? state.ts : Date.now());
				writeSensorChange(this, sensorId, state);
			}
			return;
		}

		// Foreign states: normally only process ack=true
		if (!isOwn && !state.ack) {
			return;
		}

		// Button handling (do NOT rely on state.val)
		if (id === `${this.namespace}.info.buffer.clear`) {
			this.log.info('Manual buffer clear triggered');
			clearBuffer(this).catch(() => {});
			// Optional reset for UI convenience (even though read:false)
			this.setState('info.buffer.clear', false, true);
			return;
		}

		// Pre-parse JSON once for JSON sensor sources to avoid duplicate parsing
		const isJsonSource = !!this.jsonSourceMap[id];
		let parsedVal = state.val;
		if (isJsonSource && typeof state.val === 'string') {
			try {
				parsedVal = JSON.parse(state.val);
			} catch {
				// leave as string; callers handle parse errors gracefully
			}
		}

		// Foreign sensor updates
		const sensorId = this.sourceToSensorId[id];
		if (sensorId) {
			if (isJsonSource) {
				// JSON sensors: extract only the relevant fields for each mapping
				const mappings = this.jsonSourceMap[id];
				for (const mapping of mappings) {
					const mId = getSensorStateId({ SensorName: mapping.sensorName });
					let filtered;
					if (mapping.autoDetect) {
						filtered = extractJsonSensorValuesAuto(this, parsedVal, mapping.tsField);
					} else {
						filtered = extractJsonSensorValues(this, parsedVal, mapping.tsField, mapping.valField);
					}
					if (filtered) {
						this.setState(mId, filtered, true);
					}
				}
			} else {
				this.cache[sensorId] = state.val;
				this.setState(sensorId, state.val, true);
				// Update alive timestamp for non-JSON sensors
				this.lastUpdateTs.set(sensorId, typeof state.ts === 'number' ? state.ts : Date.now());
				writeSensorChange(this, sensorId, state);
			}
		}

		// JSON sensor source updates
		if (isJsonSource) {
			processJsonSensorData(this, id, parsedVal);
			// Refresh alive timestamp for each JSON sensor backed by this source
			const tsNow = typeof state.ts === 'number' ? state.ts : Date.now();
			for (const mapping of this.jsonSourceMap[id]) {
				const mId = getSensorStateId({ SensorName: mapping.sensorName });
				this.lastUpdateTs.set(mId, tsNow);
			}
		}

		// Forward to Data-SOLECTRUS cache (if enabled)
		if (this.dsProxy && !isOwn) {
			this.dsProxy.cache.set(id, state.val);
			this.dsProxy.cacheTs.set(id, typeof state.ts === 'number' ? state.ts : Date.now());
		}
	}

	/**
	 * What the answer to getHealth reports: problems of the start, the last write to InfluxDB, the buffer, the
	 * sensors and the formula items.
	 *
	 * @returns {Parameters<typeof health.collectHealth>[0]} status
	 */
	getHealthStatus() {
		const failingFormulas = [];
		const ds = this.dsProxy;
		if (ds) {
			for (const [id, count] of ds.consecutiveErrorCounts) {
				const compiled = ds.compiledItems.get(id);
				if (count > 0 && compiled) {
					failingFormulas.push({ name: String((compiled.item && compiled.item.name) || id), id });
				}
			}
		}
		return {
			...this.startProblems,
			influxHttpStatus: this.influxHttpStatus,
			buffer: this.buffer.length,
			bufferMax: this.maxBufferSize,
			stale: this.staleSensors,
			implausible: [...this.implausibleSensors.values()],
			failingFormulas,
		};
	}

	/* =====================================================
	 * MESSAGE (formula preview for Data-SOLECTRUS, backup tab)
	 * ===================================================== */

	onMessage(obj) {
		try {
			if (!obj || !obj.command) {
				return;
			}

			if (obj.command === 'help') {
				// description of the instance for agents (common.supportedMessages.help, e.g. pi-agent adapter_help)
				if (obj.callback) {
					this.sendTo(obj.from, obj.command, getAdapterHelp(this.namespace, this.config), obj.callback);
				}
				return;
			}

			if (obj.command === health.COMMAND) {
				// system health of admin (common.supportedMessages.health): conditions only the adapter knows
				if (obj.callback) {
					this.sendTo(obj.from, obj.command, health.collectHealth(this.getHealthStatus()), obj.callback);
				}
				return;
			}

			if (obj.command === stateUsages.COMMAND) {
				// admin >= 8.3.28 / js-controller 8: objects tab "Used in" (common.supportedMessages.stateUsages)
				if (obj.callback) {
					this.sendTo(obj.from, obj.command, stateUsages.collectStateUsages(this, obj.message), obj.callback);
				}
				return;
			}

			if (BACKUP_COMMANDS.has(obj.command)) {
				this.handleBackupMessage(obj).catch(() => {});
				return;
			}

			if (obj.command !== 'evalFormulaPreview') {
				if (obj.callback) {
					this.sendTo(obj.from, obj.command, { error: `Unknown command: ${obj.command}` }, obj.callback);
				}
				return;
			}
			if (!this.dsProxy) {
				if (obj.callback) {
					this.sendTo(
						obj.from,
						obj.command,
						{ ok: false, error: 'Data-SOLECTRUS is not enabled' },
						obj.callback,
					);
				}
				return;
			}

			const msg = obj.message && typeof obj.message === 'object' ? obj.message : {};
			const expr = msg.expr !== undefined ? String(msg.expr) : '';
			const varsIn = msg.vars && typeof msg.vars === 'object' ? msg.vars : {};

			const safeVars = Object.create(null);
			const keys = Object.keys(varsIn).slice(0, 200);
			for (const kRaw of keys) {
				const k = String(kRaw);
				if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(k)) {
					continue;
				}
				if (k === '__proto__' || k === 'prototype' || k === 'constructor') {
					continue;
				}
				const v = varsIn[kRaw];
				if (typeof v === 'string') {
					safeVars[k] = v.length > 2000 ? v.slice(0, 2000) : v;
				} else if (typeof v === 'number' || typeof v === 'boolean' || v === null || v === undefined) {
					safeVars[k] = v;
				} else {
					try {
						const json = JSON.stringify(v);
						if (json && json.length <= 5000) {
							safeVars[k] = v;
						}
					} catch {
						/* ignore */
					}
				}
			}

			let result;
			try {
				result = this.dsProxy.evalFormula(expr, safeVars);
			} catch (e) {
				if (obj.callback) {
					this.sendTo(obj.from, obj.command, { ok: false, error: e.message || String(e) }, obj.callback);
				}
				return;
			}
			if (obj.callback) {
				this.sendTo(obj.from, obj.command, { ok: true, value: result }, obj.callback);
			}
		} catch (e) {
			try {
				if (obj && obj.callback) {
					this.sendTo(obj.from, obj.command, { ok: false, error: e.message || String(e) }, obj.callback);
				}
			} catch {
				/* ignore */
			}
		}
	}

	/* =====================================================
	 * BACKUP TAB (create/list/upload/restore/delete/download)
	 * ===================================================== */

	async handleBackupMessage(obj) {
		const respond = result => {
			if (obj.callback) {
				this.sendTo(obj.from, obj.command, result, obj.callback);
			}
		};

		// The Admin dialog only persists edits to this running instance's config once saved
		// (which restarts it), so `this.config.backupDir` here may lag behind whatever the
		// still-open dialog currently shows. The frontend sends that current value along on
		// every request so Backup tab actions honor unsaved edits instead of a stale path.
		const msg = (obj.message && typeof obj.message === 'object' && obj.message) || {};
		const dirOverride = msg.backupDir;
		const webdavCfg = webdavManager.getWebdavConfig(this, msg.webdav);

		const restoreLocal = async fileName => {
			const { restoredCount, instanceNative } = await backupManager.restoreBackup(this, fileName, dirOverride);
			respond({ ok: true, restoredCount, willRestart: !!instanceNative });

			// Applied last and not awaited by the response above: extending the instance
			// object triggers an automatic restart via js-controller.
			if (instanceNative) {
				this.log.info('Restored instance configuration - the instance restarts automatically.');
				this.extendForeignObjectAsync(`system.adapter.${this.namespace}`, {
					native: instanceNative,
				}).catch(err => this.log.warn(`Could not apply restored instance configuration: ${err}`));
			}
		};

		try {
			switch (obj.command) {
				case 'bkpList': {
					respond({ ok: true, backups: await backupManager.listBackups(this, dirOverride) });
					break;
				}
				case 'bkpCreate': {
					const fileName = await backupManager.createBackup(this, dirOverride);
					let webdavError;
					if (webdavManager.isActive(webdavCfg)) {
						try {
							const base64 = await backupManager.readBackupBase64(this, fileName, dirOverride);
							await webdavManager.uploadBackup(this, webdavCfg, fileName, Buffer.from(base64, 'base64'));
						} catch (e) {
							webdavError = e.message || String(e);
							this.log.warn(`WebDAV upload of backup "${fileName}" failed: ${webdavError}`);
						}
					}
					respond({
						ok: true,
						fileName,
						webdavError,
						backups: await backupManager.listBackups(this, dirOverride),
					});
					break;
				}
				case 'bkpUpload': {
					const fileName = await backupManager.saveUploadedBackup(
						this,
						msg.fileName,
						msg.base64,
						dirOverride,
					);
					respond({ ok: true, fileName, backups: await backupManager.listBackups(this, dirOverride) });
					break;
				}
				case 'bkpDelete': {
					await backupManager.deleteBackup(this, msg.fileName, dirOverride);
					respond({ ok: true, backups: await backupManager.listBackups(this, dirOverride) });
					break;
				}
				case 'bkpDownload': {
					const base64 = await backupManager.readBackupBase64(this, msg.fileName, dirOverride);
					respond({ ok: true, fileName: msg.fileName, base64 });
					break;
				}
				case 'bkpRestore': {
					await restoreLocal(msg.fileName);
					break;
				}
				case 'bkpWebdavList': {
					respond({ ok: true, backups: await webdavManager.listRemoteBackups(this, webdavCfg) });
					break;
				}
				case 'bkpWebdavRestore': {
					// Stored locally first, then restored like a local backup (as in backitup)
					const buf = await webdavManager.downloadBackup(this, webdavCfg, msg.fileName);
					const fileName = await backupManager.saveUploadedBackup(
						this,
						msg.fileName,
						buf.toString('base64'),
						dirOverride,
					);
					await restoreLocal(fileName);
					break;
				}
				case 'bkpWebdavDelete': {
					await webdavManager.deleteBackup(this, webdavCfg, msg.fileName);
					respond({ ok: true, backups: await webdavManager.listRemoteBackups(this, webdavCfg) });
					break;
				}
				case 'bkpWebdavTest': {
					await webdavManager.testConnection(this, webdavCfg);
					respond({ ok: true, result: 'WebDAV connection successful.' });
					break;
				}
				default:
					break;
			}
		} catch (e) {
			this.log.warn(`Backup command "${obj.command}" failed: ${e.message || e}`);
			respond({ ok: false, error: e.message || String(e) });
		}
	}

	/**
	 * Takes URL and token from the selected central credential and restarts the adapter when
	 * the credential is changed or deleted in the admin.
	 */
	async applyAndWatchInfluxCredential() {
		const applied = await applyInfluxCredential(this);
		if (!applied) {
			return;
		}
		try {
			this.unsubscribeInfluxCredential = await Credentials.subscribeCredentials(
				this,
				this.config.influxCredentialId.trim(),
				(id, info) => {
					const values = info ? getCredentialInfluxValues(info.values) : null;
					if (values && values.url === applied.url && values.token === applied.token) {
						return;
					}
					this.log.info(`Credential "${id}" changed – restarting adapter`);
					this.restart();
				},
			);
		} catch (e) {
			this.log.warn(`Cannot watch credential: ${e.message}`);
		}
	}

	/* =====================================================
	 * UNLOAD
	 * ===================================================== */

	async onUnload(callback) {
		try {
			this.isUnloading = true;

			// Clean up Data-SOLECTRUS
			if (this.dsProxy) {
				this.dsProxy.isUnloading = true;
				if (this.dsProxy.tickTimer) {
					clearTimeout(this.dsProxy.tickTimer);
					this.dsProxy.tickTimer = null;
				}
			}

			if (this.collectTimer) {
				this.clearInterval(this.collectTimer);
			}
			if (this.flushTimer) {
				this.clearTimeout(this.flushTimer);
			}

			// Wait for an in-progress flush to finish before closing the writeApi
			const maxWait = 5000;
			const waitStart = Date.now();
			while (this.isFlushing && Date.now() - waitStart < maxWait) {
				await new Promise(resolve => this.setTimeout(() => resolve(undefined), 50));
			}

			saveBuffer(this);
			await closeWriteApi(this);

			if (this.unsubscribeInfluxCredential) {
				await this.unsubscribeInfluxCredential().catch(() => {});
				this.unsubscribeInfluxCredential = null;
			}

			this.setState('info.connection', false, true);
			callback();
		} catch {
			callback();
		}
	}
}

/* =====================================================
 * START (Compact Mode)
 * ===================================================== */

if (require.main !== module) {
	module.exports = options => new SolectrusInfluxdb(options);
} else {
	(() => new SolectrusInfluxdb())();
}
