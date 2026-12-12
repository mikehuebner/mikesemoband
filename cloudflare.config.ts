import { bindings, defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'mikesemoband',
    compatibilityDate: '2026-12-12',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: '@tanstack/react-start/server-entry',
    observability: { enabled: true },
    env: {
      BANDSINTOWN_APP_ID: bindings.secret(),
    },
  },
})
