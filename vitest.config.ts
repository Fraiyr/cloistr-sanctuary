import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.tsx', 'scripts/**/*.test.mjs'],
    // Loaded through vite so src/openPage.test.tsx can have two copies.
    server: { deps: { inline: [/@cloistr\//] } },
  },
})
