import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/  +  https://vitest.dev/config/
// Vitest config is merged into the Vite config so there is a single source of truth.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./test/setup-tests.ts'],
    include: ['test/**/*.test.{ts,tsx}'],
  },
})
