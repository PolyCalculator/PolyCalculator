const js = require('@eslint/js')
const globals = require('globals')
const prettier = require('eslint-config-prettier')

module.exports = [
    {
        ignores: ['.claude/**'],
    },
    js.configs.recommended,
    prettier,
    {
        languageOptions: {
            ecmaVersion: 2020,
            sourceType: 'commonjs',
            globals: {
                ...globals.node,
                ...globals.jest,
            },
        },
        rules: {
            'max-nested-callbacks': ['error', { max: 4 }],
            'no-console': ['error', { allow: ['warn', 'error'] }],
            'no-shadow': ['error', { allow: ['err', 'resolve', 'reject'] }],
            'no-useless-catch': 'off',
            'no-var': 'error',
            'prefer-const': 'error',
            yoda: 'error',
        },
    },
]
