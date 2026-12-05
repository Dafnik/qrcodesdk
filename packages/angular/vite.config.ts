import templateLint from 'oxlint-plugin-angular-template/configs/recommended.json' with {type: 'json'};
import {defineConfig} from 'vite-plus';
import type {OxlintConfig} from 'vite-plus/lint';

import workspaceConfig from '../../vite.config.mts';

export default defineConfig({
  lint: {
    extends: [workspaceConfig.lint, templateLint as OxlintConfig],
    jsPlugins: [{name: 'angular', specifier: '@angular-eslint/eslint-plugin'}],
    rules: {
      'angular/component-selector': ['error', {type: 'element', prefix: '', style: 'kebab-case'}],
      'angular/contextual-lifecycle': 'error',
      'angular/no-empty-lifecycle-method': 'error',
      'angular/no-input-rename': 'error',
      'angular/no-inputs-metadata-property': 'error',
      'angular/no-output-native': 'error',
      'angular/no-output-on-prefix': 'error',
      'angular/no-output-rename': 'error',
      'angular/no-outputs-metadata-property': 'error',
      'angular/prefer-inject': 'error',
      'angular/prefer-on-push-component-change-detection': 'error',
      'angular/prefer-standalone': 'error',
      'angular/use-lifecycle-interface': 'warn',
      'angular/use-pipe-transform-interface': 'error',
      '@angular-eslint/template/click-events-have-key-events': 'error',
      '@angular-eslint/template/interactive-supports-focus': 'error',
      '@angular-eslint/template/label-has-associated-control': 'error',
      // The Angular CLI owns Vitest resolution for this package.
      'vite-plus/prefer-vite-plus-imports': 'off',
    },
  },
});
