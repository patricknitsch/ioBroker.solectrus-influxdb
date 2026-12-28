// ioBroker oxfmt configuration, see https://github.com/ioBroker/ox-config
import config from '@iobroker/ox-config/oxfmt.config.mjs';

export default {
	...config,
	useTabs: true,
	ignorePatterns: [
		...config.ignorePatterns,
		'**/*.test.js',
		'test/',
		'admin/',
		// separate Vite/React project with its own toolchain
		'src-admin/',
		'**/adapter-config.d.ts',
	],
};
