import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  resolve: {
    alias: {
      '#route-pages': fileURLToPath(new URL(
        mode === 'eager' ? './src/routes/eager.jsx' : './src/routes/lazy.jsx',
        import.meta.url,
      )),
    },
  },
}))
