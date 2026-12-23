import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { localApi } from './scripts/local-api.mjs'
export default defineConfig({
  plugins: [react(), localApi()],
  server: { watch: { ignored: ['**/.data/**'] } },
})
