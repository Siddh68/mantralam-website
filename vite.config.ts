import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './', // Mandatory for Aeonzap static zip bundle
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false
  }
})
