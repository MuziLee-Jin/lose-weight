import { createApp, ensureSchemaReady } from './app.js'

const port = Number(process.env.PORT || 8080)
const app = createApp()

await ensureSchemaReady()
app.listen(port, () => {
  console.log(`Server started on port ${port}`)
})
