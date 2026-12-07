import { createApp } from './app.js'
import { connectMongoStore } from './mongo-store.js'

const port = Number(process.env.PORT ?? 5000)
const store = await connectMongoStore(process.env.MONGO_URI)
const app = createApp({
  jwtSecret: process.env.JWT_SECRET,
  clientOrigin: process.env.CLIENT_ORIGIN,
  store,
  notificationMode: process.env.NOTIFICATION_MODE ?? 'async',
  notificationDelayMs: Number(process.env.NOTIFICATION_DELAY_MS ?? 250),
})

app.listen(port, '127.0.0.1', () => {
  console.log(`TaskTrack API listening at http://127.0.0.1:${port}/api/v1`)
})
