import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'

function normalizeBasePath(rawBase: string | undefined): string {
  if (!rawBase || rawBase.trim().length === 0) return './'
  const trimmed = rawBase.trim()
  if (trimmed === './' || trimmed === '.') return './'
  const collapsed = trimmed.replace(/\/+$/, '')
  if (collapsed === '' || collapsed === '/') return '/'
  return `${collapsed.startsWith('/') ? collapsed : `/${collapsed}`}/`
}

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

function relaxCspInDevPlugin(): Plugin {
  return {
    name: 'ideal-relax-csp-in-dev',
    apply: 'serve',
    transformIndexHtml(html) {
      return html.replace(/<meta\s+http-equiv="Content-Security-Policy"[^>]*>/i, '')
    }
  }
}

function injectThemeInitPlugin(basePath: string): Plugin {
  return {
    name: 'ideal-inject-theme-init',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const tag = `<script src="${basePath}theme-init.js"></script>`
        if (html.includes('<script type="module"')) {
          return html.replace('<script type="module"', `${tag}\n    <script type="module"`)
        }
        return html.replace('</head>', `    ${tag}\n  </head>`)
      }
    }
  }
}

const resolvedBasePath = normalizeBasePath(process.env.VITE_BASE_PATH)

export default defineConfig({
  base: resolvedBasePath,
  plugins: [
    sanitizeSchedulerWarningPlugin(),
    relaxCspInDevPlugin(),
    injectThemeInitPlugin(resolvedBasePath),
    react()
  ],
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
