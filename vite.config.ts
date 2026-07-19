import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Relative base so the built app works from any path — a GitHub Pages
  // project page (username.github.io/repo/), a user/org page, or a custom
  // domain — without needing to know the repo name ahead of time.
  base: './',
  plugins: [react()],
})
