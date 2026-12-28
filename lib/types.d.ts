// Types shared by the JSDoc comments of the adapter code

/** The adapter instance with its own properties (class in main.js) */
export type SolectrusAdapter = ReturnType<typeof import('../main')>;

/** Entry of `native.sensors` */
export type SensorConfig = ioBroker.AdapterConfig['sensors'][number];

/** Entry of `native.dsItems` */
export type ItemConfig = ioBroker.AdapterConfig['dsItems'][number];

/** The adapter as the formula engine sees it (lib/dsProxy.js) */
export type DsProxy = ReturnType<typeof import('./dsProxy').createDsProxy>;

/** WebDAV settings of the backups */
export type WebdavConfig = Partial<ReturnType<typeof import('./webdavManager').getWebdavConfig>>;
