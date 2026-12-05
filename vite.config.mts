import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import {defineConfig} from 'vite-plus';

const reactRules = {
  ...Object.fromEntries(
    Object.entries({
      ...react.configs.flat.recommended.rules,
      ...reactHooks.configs.recommended.rules,
    }).map(([name, rule]) => [`eslint-${name}`, rule]),
  ),
  'eslint-react/react-in-jsx-scope': 'off',
} as const;

export default defineConfig({
  lint: {
    plugins: ['oxc', 'typescript', 'unicorn'],
    settings: {react: {version: '19.0'}},
    jsPlugins: [
      {name: 'eslint-react', specifier: 'eslint-plugin-react'},
      {name: 'eslint-react-hooks', specifier: 'eslint-plugin-react-hooks'},
      'eslint-plugin-turbo',
      {
        name: 'vite-plus',
        specifier: 'vite-plus/oxlint-plugin',
      },
    ],
    env: {
      builtin: true,
    },
    globals: {
      console: 'readonly',
      fetch: 'readonly',
    },
    ignorePatterns: [
      '**/dist/**',
      'apps/docs/src/libs/ui/**',
      'apps/docs/src/env.d.ts',
      'apps/docs/**/*.{astro,svelte,vue}',
      'packages/svelte/**/*.svelte',
    ],
    rules: {
      eqeqeq: 'warn',
      'no-case-declarations': 'error',
      'no-empty': 'error',
      'no-fallthrough': 'error',
      'no-prototype-builtins': 'error',
      'no-redeclare': 'error',
      'no-regex-spaces': 'error',
      'no-undef': 'error',
      'no-unexpected-multiline': 'error',
      'no-array-constructor': 'error',
      'turbo/no-undeclared-env-vars': 'warn',
      'typescript/ban-ts-comment': 'error',
      'typescript/no-empty-object-type': 'error',
      'typescript/no-explicit-any': 'error',
      'typescript/no-namespace': 'error',
      'typescript/no-require-imports': 'error',
      'typescript/no-unnecessary-type-constraint': 'error',
      'typescript/no-unsafe-function-type': 'error',
      'vite-plus/prefer-vite-plus-imports': 'error',
    },
    overrides: [
      {
        files: ['scripts/**'],
        rules: {
          // The Turbo plugin does not read the environment of root tasks.
          'turbo/no-undeclared-env-vars': ['warn', {allowList: ['^QRCODESDK_PACKAGES$']}],
        },
      },
      {
        files: ['apps/docs/**'],
        globals: {process: 'readonly', AbortSignal: 'readonly'},
      },
      {
        files: ['apps/native-example/**', 'packages/react/**', 'packages/react-native/**'],
        env: {browser: true, serviceworker: true},
        rules: reactRules,
      },
      {
        files: ['packages/react-native/runtime/consumer/**/*.cjs'],
        env: {node: true},
        rules: {'typescript/no-require-imports': 'off'},
      },
      {
        files: ['packages/react-native/runtime/consumer/stubs/**/*.js'],
        rules: {'eslint-react/prop-types': 'off'},
      },
      {
        // Isolated consumer fixtures resolve their own tooling.
        files: ['**/runtime/fixtures/**'],
        rules: {'vite-plus/prefer-vite-plus-imports': 'off'},
      },
      {
        files: ['**/*.ts', '**/*.tsx', '**/*.mts', '**/*.cts'],
        rules: {
          'no-redeclare': 'off',
          'no-undef': 'off',
          'no-var': 'error',
          'prefer-const': 'error',
          'prefer-rest-params': 'error',
          'prefer-spread': 'error',
        },
      },
    ],
  },
  fmt: {
    printWidth: 100,
    singleQuote: true,
    bracketSpacing: false,
    bracketSameLine: true,
    htmlWhitespaceSensitivity: 'ignore',
    sortPackageJson: false,
    sortImports: {
      customGroups: [
        {groupName: 'angular', elementNamePattern: ['@angular/**']},
        {groupName: 'rxjs', elementNamePattern: ['rxjs', 'rxjs/**']},
        {groupName: 'qrcodesdk', elementNamePattern: ['@qrcodesdk/**']},
      ],
      groups: [
        'angular',
        'rxjs',
        ['builtin', 'external', 'unknown'],
        'qrcodesdk',
        ['parent', 'sibling', 'index'],
      ],
    },
    sortTailwindcss: {},
    svelte: {},
    astro: {},
    ignorePatterns: [
      '.astro/',
      '.vite-cache/',
      '.astro-cache/',
      '.angular/',
      '.svelte-kit/',
      'pnpm-lock.yaml',
      '**/runtime/fixtures/**',
      'packages/core/src/kanji/table.ts',
      'PLAN.md',
      '/packages/perf/baseline/',
      '/packages/perf/.cache/',
      '/packages/perf/reports/',
      '/apps/native-example/.expo/',
      '/apps/native-example/.tools/',
      '/apps/native-example/artifacts/',
      '/apps/native-example/android/',
      '/apps/native-example/ios/',
    ],
  },
});
