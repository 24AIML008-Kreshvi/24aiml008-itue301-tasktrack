import { createApp } from './app.js'

const port = Number(process.env.PORT ?? 5000)
const app = createApp({
  jwtSecret: process.env.JWT_SECRET,
  clientOrigin: process.env.CLIENT_ORIGIN,
})

app.listen(port, '127.0.0.1', () => {
  console.log(`TaskTrack API listening at http://127.0.0.1:${port}/api/v1`)
})
