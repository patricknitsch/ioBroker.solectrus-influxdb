# Older changes
## 2.3.1 (2026-11-19)
* (patricknitsch) Adjustable delay for the InfluxDB connection failure notification: short outages no longer send a failure and a restored message (refers to #259)
* (patricknitsch) Update Dependencies

## 2.3.0 (2026-10-21)
* **ADAPTER MEETS ioBroker SECRETS**
* (patricknitsch) ioBroker secrets (credentials of the Admin settings, Admin 8 and newer) can now be used for the InfluxDB connection: a credential "Login & password" provides URL (login) and token (password)
* (patricknitsch) The InfluxDB port now has its own field (default 8086); existing settings are taken over automatically

## 2.2.2 (2026-10-19)
* (patricknitsch) Backups can now also be stored on a WebDAV server (e.g. Nextcloud) and restored from there
* (patricknitsch) Update Dependencies

## 2.2.1 (2026-10-13)
* (patricknitsch) Release without function. Deploying for 2.2.0 failed.

## 2.2.0 (2026-10-13)
* (patricknitsch) Formula engine: values that are only used internally can get their own alive timeout; stale inputs are shown in the overview tab under Formula Engine. If an enabled sensor uses the value, the sensor takes precedence
* (patricknitsch) Formula engine: alive monitoring can be turned off per input, e.g. for values that are only written on change; the value is still used in the calculation
* (patricknitsch) Alive monitoring of sensors fed by the formula engine now also checks the input values of the formula; stale inputs are marked in the overview tab

## 2.1.0 (2026-10-12)
* (patricknitsch) Add new SOLECTRUS car sensors for multiple vehicles (`CAR_BATTERY_SOC`, `CAR_ODOMETER`, `CAR_RANGE`, `CAR_CONNECTED`, `CAR_LATITUDE`, `CAR_LONGITUDE`, suffix `_1`–`_5`) (#209 and #212)
* (patricknitsch) Default sensors are sorted into the folders of the HELIOS sensor overview
* (patricknitsch) New default sensors are added disabled to existing instances on start; deleted ones do not come back
* (patricknitsch) New sensor option "Write only on change": the value is written when the source changes, with the time of the change (#212)
* (patricknitsch) Fix DS warning "Tick time budget exceeded": the budget now covers only the evaluation, not the snapshot reads
* (patricknitsch) Add Node.js 26 in test-and-release.yml
* (patricknitsch) Add guide for contributors working with Claude Code (CLAUDE.md)
* (patricknitsch) Update Dependencies

## 2.0.1 (2026-08-04)
* (patricknitsch) **BREAKING CHANGE:** Requires ioBroker.admin 8 (currently Alpha) or newer. Admin 8 introduced a new "GUI API generation" for custom jsonConfig components (React 19 / MUI 9, `@iobroker/gui-components`) with no backward compatibility, so the Sensors, Data Values and Backup tabs no longer load on Admin 6/7. Do **not** update to this version unless ioBroker.admin has already been updated to version 8.
* (patricknitsch) Fix Sensor Overview Format
* (patricknitsch) Fix missing unit in Formula Engine
* (patricknitsch) Split internal and external Sensors in Overview
* (patricknitsch) Update Doc

## 2.0.0 (2026-08-03)
* (patricknitsch) **BREAKING CHANGE:** Requires ioBroker.admin 8 (currently Alpha) or newer. Admin 8 introduced a new "GUI API generation" for custom jsonConfig components (React 19 / MUI 9, `@iobroker/gui-components`) with no backward compatibility, so the Sensors, Data Values and Backup tabs no longer load on Admin 6/7. Do **not** update to this version unless ioBroker.admin has already been updated to version 8.
* (patricknitsch) Rebuild the admin UI (sensors editor, Data-SOLECTRUS items editor, backup panel) as a proper Vite + Module Federation build (`src-admin/`) targeting `@iobroker/gui-components`, replacing the hand-written vanilla-JS Module Federation containers
* (patricknitsch) Log a clear error and set `info.lastError` at startup if the installed ioBroker.admin is below version 8, so an incompatible setup is immediately visible instead of a silent/confusing failure in the config dialog
* (patricknitsch) Cleanup i18n
* (copilot) Fix timeout for Backup Manager

## 1.12.0 (2026-07-08)
* (patricknitsch) Final Release

## 1.12.0-beta.1 (2026-07-08)
* (patricknitsch) Fix `npm run check` (tsc type-checking of the JSDoc-typed JS codebase) so it passes cleanly again
* (patricknitsch) Improve JSDoc type coverage across `dsProxy.js`, `jsonpath.js`, `stateMachine.js` and `helpers.js`
* (patricknitsch) Resolve all remaining ESLint JSDoc warnings (`npm run lint` is now warning-free)

## 1.12.0-beta.0 (2026-07-05)
* (patricknitsch) Update Dependencies
* (patricknitsch) Add built-in **Backup** tab: create/upload/restore/download/delete local backups of the instance config, sensors and Data-SOLECTRUS items, with a configurable storage location (InfluxDB token is excluded and must be re-entered after a restore)
* (patricknitsch) Add **Enable iFrame dashboard** checkbox: gates both the iFrame config tab and the Dashboard tab in the sensor overview (tab.html); reuse **Enable notifications** as the single switch that both activates notifications and reveals the Notifications tab

## 1.11.0 (2026-06-23)
* (copilot) Remove legacy Forecast Lib
* (copilot) Migrate old config to new(now no Datapoints will be generated)
* (copilot) Fix some small possible issues
* (copilot) Update Docs

## 1.10.0 (2026-06-06)
* (copilot) Add internal sensors (mirrored/monitored, but not written to InfluxDB) so they can also be used for interval and value checks
* (copilot) Add sensor folder/group support and document sensor status/group behavior

## 1.9.1 (2026-06-06)
* (copilot) Update Readme and Timeout

## 1.9.0 (2026-06-05)
* (copilot) Fixes for Repo Checker
* (patricknitsch) Add new Sensor "heatpump_tank_temp_setpoint" in io-package.json

## 1.8.6 (2026-05-25)
* (copilot) Fixes for Repo Checker

## 1.8.5 (2026-05-23)
* (copilot) Add Icons in Notification

## 1.8.4 (2026-05-23)
* (patricknitsch) Fix missing unit in Formula-Engine

## 1.8.3 (2026-05-21)
* (copilot) Modify notification manager to work with instances
* (copilot) Update Dependencies

## 1.8.2 (2026-05-03)
* (copilot) Adapter requires node.js >= 22 now
* (copilot) Fix sensor duplicate: stale draft cache caused wrong sensor data to appear in the detail panel after duplicating or deleting a sensor
* (copilot) Update Dependencies

## 1.8.1 (2026-04-25)

* (copilot) Auto-detect sensor unit from ioBroker state `common.unit`; unit field configurable in Expert Mode; display defaults to `W` when no unit is set
* (copilot) Update Documentation

## 1.8.0 (2026-04-24)

* (copilot) Update Dependencies
* (copilot) Add Notification function, to send warnings and errors to selectable providers
* (copilot) Update Documentation

## 1.7.1 (2026-04-11)

* (patricknitsch) Default for max Values with 0W deactivated
* (patricknitsch) Fix non-expert information when monitoring is disabled

## 1.7.0 (2026-04-10)

* (patricknitsch) Increased max value from 10.000W to 15.000W
* (copilot) Zero-value alive monitoring: when a sensor timeout fires and the current value is 0, log info instead of warn and retry after 60 minutes
* (copilot) Sensor overview: numeric value row shows current value with unit (W) left-aligned and max value with unit (W) right-aligned
* (copilot) Sensor overview: timestamp row shows last timestamp left-aligned and auto-computed next expected update timestamp right-aligned (no manual input needed)
* (copilot) Sensor overview: change Format

## 1.6.0 (2026-04-06)

* (patricknitsch) Catch max. Values - settable in Config
* (patricknitsch) Increase Version from 20 to 24 becauso of deploy error
* (copilot) Add Alive monitoring: configurable timeout warns when sensor values are not updated

## 1.5.0 (2026-03-21)

* (patricknitsch) Fix Issues RepoChecker
* (copilot) Add Tab for SOLECTRUS iFrame

## 1.4.1 (2026-03-18)

* (copilot) Update Tab Format
* (copilot) Update Readme
* (patricknitsch) Update Packages

## 1.4.0 (2026-03-16)

* (copilot) Fix String Handling in Formula Engine
* (copilot) Fix Formula Engine when using state formulas
* (copilot) New Page for smart Sensor Overview
* (patricknitsch) Update Readme and Doc

## 1.3.1 (2026-03-06)

* (claude) Fix DS Tick time budget

## 1.3.0 (2026-03-04)

* (claude) Fix DS Tick time budget
* (patricknitsch) Update Admin Package
* (claude) Change Admin to easy and expert mode
* (claude) Add information in easy mode 
* (claude) Add type json for sending json, i.e. forecast
* (claude) Update Readme

## 1.2.2 (2026-02-24)

* (claude) Synchronize Formal Engine with Repo from Felliglanz
* (claude) Add Warning after first start, if value is negative
* (claude) Add Comment on first page, that SOLECTRUS doesn't accept negative values
* (claude) Update Readme and Translations

## 1.2.1 (2026-02-13)

* (patricknitsch) Fix wrong package

## 1.2.0 (2026-02-13)

* (claude) Concurrent collect and flush without delay of 5s

## 1.1.2 (2026-02-13)

* (patricknitsch) Fix Eslint-Warnings

## 1.1.1 (2026-02-12)

* (patricknitsch) Fix Eslint-Errors

## 1.1.0 (2026-02-12)

* (claude) Add Formula Engine to build own sensors

## 1.0.0 (2026-01-31)

* (patricknitsch) change Config for Encryption -> Credentials must be re-entered

## 0.3.5 (2026-01-30)

* (patricknitsch) Using node:package format
* (patricknitsch) encrypt sensitive information -> Token must be re-entered
* (patricknitsch) onStateChange ignores ack flag
* (patricknitsch) creation of intermediate objects missing
* (patricknitsch) using this.setTimeout
* (patricknitsch) check and limit configurable timeouts/intervals
* (patricknitsch) Extend Readme

## 0.3.4 (2026-01-19)

* (patricknitsch) Update Readme and split it in two own docs

## 0.3.3 (2026-01-19)

* (patricknitsch) Try fixing automatic npm release

## 0.3.2 (2026-01-19)

* (patricknitsch) change Repo from ssh to https

## 0.3.1 (2026-01-19)

* (Felliglanz) Fix some issues in UI

## 0.3.0 (2026-01-18)

* (patricknitsch) Better handling of Influx Connection, also if no sensor is active
* (Felliglanz) Rebuild of UI with actual status of each sensor

## 0.2.0 (2026-01-18)

* (patricknitsch) Refactoring code and improve readability
* (patricknitsch) Buffer values and send to Influx if Influx is online
* (patricknitsch) Save max. 100000 values and send all to Influx if Influx is online again
* (patricknitsch) Split Data Collecting and Influx writing
* (patricknitsch) Updated Translations

## 0.1.5 (2026-01-17)

* (Felliglanz) Improve sensor configuration UI (accordion)

## 0.1.4 (2026-01-15)

* (patricknitsch) Bugfix with Icon

## 0.1.3 (2026-01-15)

* (patricknitsch) Bugfix for License
* (patricknitsch) Bugfix for Interval
* (patricknitsch) Synchronize Names, Measurements and Fields to SOLECTRUS Documentation

## 0.1.2 (2026-01-14)
* (patricknitsch) change UI to look for Source in Tree

## 0.1.1 (2026-01-14)
* (patricknitsch) add more Debugging
* (patricknitsch) optimize translation

## 0.1.0 (2026-01-14)
* (patricknitsch) initial release

[Older changelogs can be found there](CHANGELOG_OLD.md)
