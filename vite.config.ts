import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'

function sanitizeSchedulerWarningPlugin(): Plugin {
  return {
    name: 'ideal-sanitize-scheduler-warning',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('scheduler')) return null
      if (!code.includes('forceFrameRate')) return null
      return {
        code: code.replace(
          'forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported',
          'forceFrameRate argument is out of supported range'
        ),
        map: null
      }
    }
  }
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH || './',
  plugins: [sanitizeSchedulerWarningPlugin(), react()],
  build: {
    target: 'es2022',
    sourcemap: false,
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/lucide-react')) return 'icons'
          if (
            id.includes('node_modules/react') ||
            id.includes('node_modules/react-dom') ||
            id.includes('node_modules/scheduler')
          ) {
            return 'vendor'
          }
          return undefined
        }
      }
    }
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx']
  }
})
