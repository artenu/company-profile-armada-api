import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In development the admin runs on :5173 and forwards API calls and images to the NestJS app on
// :3000, so the browser sees one origin (the session cookie and the CSRF check need that).
// In production the NestJS app serves the built files itself.
const API = 'http://127.0.0.1:3000'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': API, '/uploads': API },
  },
})
