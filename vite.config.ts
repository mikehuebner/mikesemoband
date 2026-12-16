import { cloudflare } from '@cloudflare/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { devtools } from '@tanstack/devtools-vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { defineConfig, lazyPlugins } from 'vite-plus';

const config = defineConfig({
  fmt: {
    printWidth: 120,
    singleQuote: true,
    semi: true,
    trailingComma: 'all',
    sortImports: {
      internalPattern: ['@/'],
      newlinesBetween: true,
    },
    sortTailwindcss: {
      stylesheet: './src/styles.css',
    },
    sortPackageJson: false,
    ignorePatterns: ['dist/**', '.cloudflare/**', '.tanstack/**', 'src/routeTree.gen.ts', 'pnpm-lock.yaml'],
  },
  lint: {
    plugins: ['react', 'typescript', 'import'],
    categories: {
      correctness: 'off',
    },
    env: {
      browser: true,
      node: true,
      es2024: true,
    },
    ignorePatterns: ['dist/**', '.cloudflare/**', '.tanstack/**', 'src/routeTree.gen.ts'],
    rules: {
      eqeqeq: ['warn', 'smart'],
      'no-dupe-keys': 'error',
      'no-duplicate-case': 'error',
      'no-empty-character-class': 'warn',
      'no-empty-pattern': 'warn',
      'no-extend-native': 'warn',
      'no-extra-bind': 'warn',
      'no-unreachable': 'warn',
      'no-unsafe-negation': 'warn',
      'no-unused-expressions': [
        'warn',
        {
          allowShortCircuit: true,
          enforceForJSX: true,
        },
      ],
      'no-unused-labels': 'warn',
      'no-with': 'warn',
      'unicode-bom': ['warn', 'never'],
      'use-isnan': 'error',
      'valid-typeof': 'error',
      'no-var': 'error',
      'no-dupe-class-members': 'error',
      'no-redeclare': 'warn',
      'no-unused-vars': [
        'warn',
        {
          vars: 'all',
          args: 'none',
          ignoreRestSiblings: true,
          caughtErrors: 'all',
        },
      ],
      'no-useless-constructor': 'warn',
      'import/namespace': 'error',
      'import/export': 'error',
      'import/no-named-as-default': 'warn',
      'import/no-named-as-default-member': 'warn',
      'import/no-duplicates': 'warn',
      'import/first': 'warn',
      'typescript/array-type': [
        'warn',
        {
          default: 'array',
        },
      ],
      'typescript/no-empty-object-type': 'warn',
      'typescript/no-wrapper-object-types': 'warn',
      'typescript/consistent-type-assertions': [
        'warn',
        {
          assertionStyle: 'as',
          objectLiteralTypeAssertions: 'allow',
        },
      ],
      'typescript/no-extra-non-null-assertion': 'warn',
      'react/display-name': 'error',
      'react/jsx-key': 'error',
      'react/jsx-no-comment-textnodes': 'error',
      'react/jsx-no-duplicate-props': 'error',
      'react/jsx-no-undef': 'error',
      'react/no-children-prop': 'error',
      'react/no-danger-with-children': 'error',
      'react/no-direct-mutation-state': 'error',
      'react/no-find-dom-node': 'error',
      'react/no-is-mounted': 'error',
      'react/no-render-return-value': 'error',
      'react/no-string-refs': 'error',
      'react/no-unescaped-entities': 'error',
      'react/no-unknown-property': 'warn',
      'react/require-render-return': 'error',
      'react/no-this-in-sfc': 'warn',
      'react/rules-of-hooks': 'error',
      'react/exhaustive-deps': 'warn',
      'react/static-components': 'error',
      'react/use-memo': 'error',
      'react/preserve-manual-memoization': 'error',
      'react/incompatible-library': 'warn',
      'react/immutability': 'error',
      'react/globals': 'error',
      'react/refs': 'error',
      'react/set-state-in-effect': 'error',
      'react/error-boundaries': 'error',
      'react/purity': 'error',
      'react/set-state-in-render': 'error',
      'react/unsupported-syntax': 'warn',
      'vite-plus/prefer-vite-plus-imports': 'error',
    },
    overrides: [
      {
        files: ['**/*.ts', '**/*.tsx'],
        rules: {
          'typescript/no-require-imports': [
            'warn',
            {
              allow: [
                '\\.(aac|aiff|avif|bmp|caf|db|gif|heic|html|jpeg|jpg|json|m4a|m4v|mov|mp3|mp4|mpeg|mpg|otf|pdf|png|psd|svg|ttf|wav|webm|webp|xml|yaml|yml|zip)$',
              ],
            },
          ],
        },
      },
    ],
    options: {
      typeAware: true,
      typeCheck: true,
    },
    jsPlugins: [
      {
        name: 'vite-plus',
        specifier: 'vite-plus/oxlint-plugin',
      },
    ],
  },
  resolve: { tsconfigPaths: true },
  test: { include: ['src/**/*.test.ts'] },
  // The tests cover plain functions in src/lib; the Cloudflare plugin would boot a Worker
  // (and demand its secrets) for every test run.
  plugins: lazyPlugins(() =>
    process.env.VITEST
      ? []
      : [devtools(), cloudflare({ viteEnvironment: { name: 'ssr' } }), tailwindcss(), tanstackStart(), viteReact()],
  ),
});

export default config;
