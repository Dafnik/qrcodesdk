// A relative import keeps @repo/eslint-config out of the root dependencies, whose sources Turbo
// adds to the global hash of every task.
import {config} from './packages/eslint-config/base.js';

// Lints the workspace scripts. Packages and apps have their own configurations.
export default [
  ...config,
  {
    languageOptions: {
      globals: {
        console: 'readonly',
        fetch: 'readonly',
      },
    },
    rules: {
      // The plugin does not read the env of root tasks, such as //#pack:runtime.
      'turbo/no-undeclared-env-vars': ['warn', {allowList: ['^QRCODESDK_PACKAGES$']}],
    },
  },
];
