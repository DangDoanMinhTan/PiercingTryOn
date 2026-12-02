import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base: works on any GitHub Pages project path (https://<user>.github.io/<repo>/)
export default defineConfig({
  base: './',
  plugins: [react()],
})
