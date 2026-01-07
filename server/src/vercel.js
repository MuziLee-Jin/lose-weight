import { createApp, ensureSchemaReady } from './app.js'

export function createApiHandler() {
  const app = createApp()
  return async function handler(req, res) {
    await ensureSchemaReady()
    return app(req, res)
  }
}

