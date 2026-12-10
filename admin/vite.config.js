import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In development the admin runs on :5173 and forwards API calls and images to the NestJS app on
// :3000, so the browser sees one origin (the session cookie and the CSRF check need that).
// In production the NestJS app serves the built files itself.
const API = 'http://127.0.0.1:3000'

export default defineConfig({
  plugins: [react()],
  // `@/…` is admin/src, as in the website repo.
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // React and the router get a chunk of their own: they rarely change, so browsers keep them
  // cached across CMS updates. Each page is a chunk too (lazy routes in src/app/router.jsx).
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor',
              test: /[\\/]node_modules[\\/](react|react-dom|react-router|scheduler|cookie|set-cookie-parser)[\\/]/,
            },
          ],
        },
      },
    },
  },
  server: {
    proxy: { '/api': API, '/uploads': API },
  },
})
