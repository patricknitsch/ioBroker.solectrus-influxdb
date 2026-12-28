# CLAUDE.md

Guide for Claude Code in this repository: ioBroker adapter `solectrus-influxdb`. It writes ioBroker states to InfluxDB 2.x for [SOLECTRUS](https://github.com/solectrus/solectrus) and has an optional formula engine (Data-SOLECTRUS).

The maintainer writes in German. Answer in German.

## General instructions

- Minimize all code changes. Do not beautify code and do not perform optimizations unless technically required or explicitly requested.
- Do not use any commit remark (like `closes`, `fixes`, `resolves`, …) that causes issues to be closed automatically. Simply use `refers to #<issue>`. This applies to commit messages and PR descriptions.
- Always add a changelog entry to `README.md` below the header `### **WORK IN PROGRESS**` (see [Changelog](#changelog-work-in-progress)). Add the header if it does not exist yet. The entry describes the change in a short, user-oriented form, without technical details.
- Always check whether a PR is already merged before adding changes to an existing PR. If it is merged, create a new PR (new branch from the current `main`).

## Changelog (Work in Progress)

In `README.md`, section `## Changelog`, the newest block is:

```markdown
### **WORK IN PROGRESS**
* (patricknitsch) Short user-oriented description (refers to #123)
```

- Format: `* (patricknitsch) <text>`. Add new lines at the top of the block.
- Keep the commented placeholder `<!-- ### **WORK IN PROGRESS** -->` above it; the release script needs it.
- Do not touch `io-package.json` → `common.news`; `npm run release` creates it from the changelog.

## Checks before every push

Run from the repository root:

| Command | What it checks |
|---|---|
| `npm run test:js` | unit tests (`lib/**/*.test.js`, `main.test.js`, mocha + chai) |
| `npm run test:package` | `package.json` / `io-package.json` and the i18n files are valid |
| `npm test` | both of the above |
| `npm run lint` | Oxlint + Oxfmt (tabs, see `oxfmt.config.mts`; `npm run format` for formatting) |
| `npm run check` | TypeScript check of the JS code and the tests (`checkJs`), must report no errors |
| `npm run test:integration` | starts the adapter in a test js-controller (slow, CI runs it) |

- Oxlint, Oxfmt and TypeScript 7 come with `@iobroker/ox-config` (configs: `oxlint.config.mts`, `oxfmt.config.mts`). Don't add `typescript`, ESLint or Prettier as own dependencies. `src-admin/` is a separate project with its own `typescript` dependency (keep it on the version of `@iobroker/ox-config`).
- TypeScript 7 reads JSDoc strictly: `{object}` has no properties. Use the types of `lib/types.d.ts` (`SolectrusAdapter`, `SensorConfig`, `ItemConfig`, …) and add new config options of sensors and items to `lib/adapter-config.d.ts`. A constant needs `typeof` (`keyof typeof TEXTS`).
- Unit tests type their fake adapter with `fakeAdapter({ … })` from `test/fakeAdapter.js`.

Admin UI (`src-admin/`, TypeScript + React): `cd src-admin && npx tsc --noEmit`. It has no linter; do not reformat its code in passing.

CI (`.github/workflows/test-and-release.yml`) runs check-and-lint and the adapter tests on Node 22/24/26 under Linux, macOS and Windows.

CI runs the unit tests through the script `test:unit` (the name the ioBroker test action looks for; it calls `test:js`). Don't remove it: the action skips missing scripts silently.

New behaviour needs a unit test next to the module (`lib/<module>.test.js`).

### Definition of done

- Run the checks above yourself. Do not report success without running them, and report failures honestly.
- For bigger changes, also run the ioBroker repository checker in the project folder (needs network access):

```bash
npx @iobroker/repochecker https://github.com/patricknitsch/ioBroker.solectrus-influxdb --local
```

## Admin UI build

The custom components of the Sensors, Data Values and Backup tabs are built from `src-admin/` into `admin/custom/` (committed). After a change in `src-admin/src/**`:

```bash
cd src-admin && npm ci && npx tsc && npx vite build && cd ..
rm -rf admin/custom && npx tsx tasks.ts --3-copy && rm -rf src-admin/build
```

- Use `npm ci`, not `npm install`: `npm install` rewrites `src-admin/package-lock.json` and changes the build.
- Commit the whole `admin/custom/` (file names contain hashes, old ones are deleted).
- Requires ioBroker.admin ≥ 8 (GUI API generation 2).
- Changes only in `admin/i18n/*.json` need no rebuild; Admin loads the translations at runtime.

## Translations

- Admin texts: `admin/i18n/<lang>.json` for all 11 languages: `en de ru pt nl fr it es pl uk zh-cn`. Add every new key to all 11 files.
- The key is the English text or a camelCase id (e.g. `writeOnChangeLabel`). Append new keys at the end of the file, 4-space indent.
- Check that a key does not already exist before adding it; never change the text of an existing key in passing.
- `npm run translate` (translate-adapter) can fill missing languages.
- Adapter log messages and notifications: `lib/notificationMessages.js`.

## Documentation

- User documentation: `docs/de/README.md` and `docs/en/README.md`. Always change both.
- `README.md` holds the overview and the changelog.

## Sensors

- Default sensors are listed in `io-package.json` → `native.sensors`, in the order and folders of the HELIOS sensor overview (`SensorRegistry::GROUPS` in [solectrus/helios](https://github.com/solectrus/helios)).
- The folder of a default sensor comes from `SENSOR_GROUPS` in `lib/objectManager.js` and, identically, in `src-admin/src/SolectrusSensorsEditor.tsx`. Change both.
- A new default sensor only needs its entry in `io-package.json` (with `enabled: false` and its `group`). `addMissingDefaultSensors` adds it, disabled, to existing instances on start. Do not change `BASELINE_DEFAULT_SENSOR_NAMES`.
- Sensor names and `measurement:field` follow the `INFLUX_SENSOR_*` variables of SOLECTRUS (`.env.example` in solectrus/solectrus). Cars: `CAR_<ROLE>_<n>`, n = 1–5; car 1 → measurement `car`, cars 2–5 → `car_2` … `car_5`.
- Option `writeOnChange`: the value is written when the source state changes, with its `lc` as timestamp, instead of in the collect interval.

## Code map

| Path | Purpose |
|---|---|
| `main.js` | adapter class, start, state changes |
| `lib/sensorManager.js` | sensor states, source subscriptions, JSON sensors |
| `lib/collectFlush.js` | collect loop, buffer, write to InfluxDB |
| `lib/objectManager.js` | object tree, default sensors, folders, migrations |
| `lib/bufferManager.js` | persistent write buffer |
| `lib/data-solectrus/` | formula engine (tick runner, evaluator, state machine) |
| `lib/backupManager.js` | backups of the instance config |
| `lib/help.js` | answer to the message `help` for agents (MCP) |
| `lib/health.js` | answer to `getHealth` (admin system health): conditions only the adapter knows, from `getHealthStatus()` in `main.js` |
| `lib/stateUsages.js`, `lib/stateUsagesCollector.js` | answer to `getStateUsages` (admin "Used in" column, js-controller 8) and the collector js-controller starts while the instance is stopped (`common.stateUsagesCollector`) |
| `lib/systemNotification.js` | notifications of the ioBroker notification system (scope in `io-package.json` → `notifications`) |
| `lib/types.d.ts`, `lib/adapter-config.d.ts` | types for the JSDoc comments: adapter, sensors, formula items, config |
| `src-admin/src/` | admin UI components (TSX) |
| `io-package.json` | adapter metadata, default config, default sensors |

## ioBroker rules

ioBroker changes faster than your training data: where this file contradicts what you remember, this file wins. When you are not sure, read the linked documentation (see [References](#references)) instead of guessing. Keep this file up to date when the project structure changes.

### Never without an explicit request of the user

- Create a release, change the version, edit `common.news`, create git tags or publish to npm. npm versions cannot be reused.
- Rename the adapter or change `common.name`. The name cannot be changed after the first release.
- Add the adapter to the ioBroker repositories (latest/stable), post in the forum, or open or comment on issues. Pull requests follow [Git and PRs](#git-and-prs).
- Weaken checks to make them pass: no new `eslint-disable`, `@ts-ignore` or `any` casts, no skipped tests, no changes of the CI workflow as a workaround. Fix the cause. Existing ones stay unless the task is about them.
- Commit secrets: no API keys, passwords, tokens or personal data in code, tests, fixtures, logs or commits.

### Names and language

- Code, identifiers, comments, log messages, README and commit messages are in English. Other languages only come from the translation files.
- Minimum Node.js version is 22 (`engines` in `package.json`). Do not use APIs that are newer.
- Object IDs: use stable IDs (serial numbers, device IDs), not display names that the user can change. A dot separates hierarchy levels and must not appear inside a part. Clean IDs built from external data with `name.replace(this.FORBIDDEN_CHARS, '_')` and prefer `A-Za-z0-9-_`.

### io-package.json and package.json

- Keep `common.dependencies` (`js-controller`) and `common.globalDependencies` (`admin`) as `>=` versions. Never add `iobroker.js-controller` or `@iobroker/plugin-sentry` as npm dependencies.
- Every config option needs a default value in `native`. Passwords, tokens and API keys go into **both** `encryptedNative` and `protectedNative`; js-controller decrypts them into `this.config` automatically.
- Keep `common.connectionType`, `common.dataSource` and `common.tier` correct when the adapter changes.
- Validate against the [io-package.json schema](https://raw.githubusercontent.com/ioBroker/ioBroker.js-controller/master/schemas/io-package.json).

### Objects and states

- Structure: `device` > `channel` > `state`, `folder` for other grouping. Create the parent objects before their children. A state is always a leaf, never a parent.
- In new code, create objects with `setObjectNotExistsAsync()` and change parts of them with `extendObjectAsync()`. Do not use `setObject()` on existing objects: it overwrites what the user configured (custom settings, history, names). `createState()`, `createChannel()` and `createDevice()` are deprecated.
- Every state needs `common.name`, `common.type`, `common.role`, `common.read` and `common.write`, plus `unit`, `min`, `max` and `states` where they apply.
- Use the most specific [state role](https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/stateroles.md), never the generic `state` when a specific role exists. `value.*`, `indicator.*` and `sensor.*` are read-only (`write: false`); `level.*` and `switch.*` are writable; `button` is write-only (`read: false`).
- `ack`: values from the device or service are written with `ack: true`. A change with `ack: false` is a command from the user or a script: react only to it, send the command, then write the confirmed value with `ack: true`. Never write commands with `ack: true`.
- Write a state only when its value changed, e.g. with `setStateChangedAsync()`.
- Keep `info.connection` (role `indicator.connected`, in `instanceObjects`) up to date.
- Delete the adapter's own objects that no longer exist on the device or service (`delObjectAsync(id, { recursive: true })`).
- See the [object schema](https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/objectsschema.md) for all object types and their properties.

### Adapter code

- Talk to ioBroker only through the adapter object of `@iobroker/adapter-core`: no direct access to the databases or to the files of the ioBroker installation.
- `onUnload(callback)` must stop all timers, close all connections, sockets and servers, and call `callback()` in every case (`try`/`finally`). It must finish quickly.
- Timers: use `this.setTimeout()`, `this.setInterval()`, `this.clearTimeout()` and `this.clearInterval()` instead of the global functions.
- Never call `process.exit()`, use `this.terminate()`.
- Use `async`/`await`. No synchronous file or network I/O while the adapter runs. Handle every rejected promise: unhandled rejections crash the adapter.
- Logging: `info` only for important events (start, connected, disconnected), details with `debug`. An error message says what failed and what the user can do. Never log passwords or tokens, not even with `debug`. Do not repeat the same error in every polling cycle.
- Polling: never more often than the data changes, the interval comes from the config with a sensible minimum. Schedule the next poll with `this.setTimeout()` after the current one has finished, so requests cannot pile up. Back off on errors and respect the rate limits of the API.
- HTTP requests: new code uses the built-in `fetch()`. Never use the deprecated `request` package.
- Files: store data in `utils.getAbsoluteInstanceDataDir(this)` or in the ioBroker file storage (`this.writeFileAsync()`). Never write into the adapter's own directory, it is replaced on every update.
- Messages (`common.messagebox`): answer with `this.sendTo(obj.from, obj.command, result, obj.callback)` and keep the [`help` message for AI agents](https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/adapterhelp.md) (`lib/help.js`) up to date.

### Dependencies

- Keep dependencies few and maintained, prefer Node.js built-ins. Runtime packages go into `dependencies`, everything else into `devDependencies`.
- Add packages with `npm install <package>` so `package-lock.json` stays in sync, and commit both files.
- Do not upgrade major versions of `@iobroker/*` packages, TypeScript or Oxlint / Oxfmt as a side effect of another task.

### README

- `README.md` is in English: what the adapter does, which devices or services it supports, the configuration and the most important states. Do not explain how to install from npm or GitHub; users install adapters through admin.
- Keep `## Changelog` and `## License` as the last sections.

### Typical mistakes of AI agents in ioBroker adapters

- Writing `io-package.json`, the CI workflow or the Oxlint configuration from memory instead of keeping the existing files.
- `role: 'state'` everywhere, states without `type`, `read` or `write`, states created below other states, missing parent objects.
- Ignoring `ack`, or writing commands with `ack: true`.
- `setObject()` on every start, which deletes the user's settings of the object.
- Global `setTimeout()`/`setInterval()` that keep running after the adapter stopped, `process.exit()`.
- Passwords in plain text in `native` or in the log.
- A settings page in HTML when jsonConfig is used, languages hard-coded in the UI.
- Logging every polling cycle with `info`.
- A missing or outdated `info.connection`.
- Unsanitized object IDs from external data.
- Inventing APIs of js-controller, admin or `@iobroker/*` packages instead of looking them up.

### References

- Adapter development: https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/adapterdev.md
- Best practices: https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/bestpractices.md
- State roles: https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/stateroles.md
- Object schema: https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/objectsschema.md
- jsonConfig: https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/adapterjsonconfig.md
- `help` message for AI agents: https://github.com/ioBroker/ioBroker.docs/blob/master/docs/en/dev/adapterhelp.md
- Review checklist for new adapters: https://github.com/ioBroker/ioBroker.repositories/blob/master/REVIEW_CHECKLIST.md
- Repository checker: https://github.com/ioBroker/ioBroker.repochecker
- Testing: https://github.com/ioBroker/testing
- Dev server: https://github.com/ioBroker/dev-server
- Release script: https://github.com/AlCalzone/release-script

## Git and PRs

- Branch from the current `main`. Never commit to `main` directly. Work on a feature branch (`feat/…`, `fix/…`, `chore/…`).
- When the work is done and all checks pass, push the branch and **open the PR automatically**, without asking first.
- PR title: short and fitting, **at most two words**, e.g. `Robust Login`, `Consumption Tracker`, `Blue Fix`.
- PR description: summary and test plan; use `Refers to #<issue>`, never a closing keyword.
- One topic per PR. Describe in the PR what changed, why, and how it was tested, including whether it was tested against the live API.
- Keep commit messages descriptive, in English, imperative mood.
- Push only after the checks above are green.
