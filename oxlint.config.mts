// ioBroker oxlint configuration, see https://github.com/ioBroker/ox-config
import config from '@iobroker/ox-config';

export default {
	...config,
	// files to exclude from linting
	ignorePatterns: [
		...(config.ignorePatterns ?? []),
		'.dev-server/',
		'.vscode/',
		'**/*.test.js',
		'test/',
		'*.config.mts',
		'admin/',
		// separate Vite/React project with its own toolchain
		'src-admin/',
		'**/adapter-config.d.ts',
	],
};
