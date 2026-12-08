import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'

/**
 * DEV ONLY: lets the running page save a rendered frame of the 3D scene as a
 * poster image (public/posters/<name>.webp). Used to produce the reduced-motion
 * and loading posters from the real scene. Never part of the production build.
 */
function posterSaver(): Plugin {
  return {
    name: 'mantralam-poster-saver',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__save-poster', (req, res) => {
        if (req.method !== 'POST') return res.end('POST only')
        const name = new URL(req.url || '', 'http://x').searchParams.get('name') || ''
        if (!/^[a-z0-9-]{1,40}$/.test(name)) { res.statusCode = 400; return res.end('bad name') }
        const chunks: Buffer[] = []
        req.on('data', (c) => chunks.push(c))
        req.on('end', () => {
          const b64 = Buffer.concat(chunks).toString().replace(/^data:image\/\w+;base64,/, '')
          const dir = path.resolve(__dirname, 'public/posters')
          fs.mkdirSync(dir, { recursive: true })
          fs.writeFileSync(path.join(dir, `${name}.webp`), Buffer.from(b64, 'base64'))
          res.end('ok')
        })
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), posterSaver()],
  base: './', // Mandatory for Aeonzap static zip bundle (relative asset paths)
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    // three.js is only reached through a dynamic import, so it gets its own lazily loaded chunk
  },
})
