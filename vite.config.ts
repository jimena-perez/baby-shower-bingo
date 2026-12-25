import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv, type Plugin } from 'vite'

// En desarrollo local, sirve /api/admin con el mismo código que usa Vercel.
function localApi(): Plugin {
  return {
    name: 'local-vercel-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      for (const [k, v] of Object.entries(env)) {
        if (process.env[k] === undefined) process.env[k] = v
      }
      server.middlewares.use('/api/admin', async (req, res) => {
        const chunks: Buffer[] = []
        for await (const c of req) chunks.push(c as Buffer)
        const raw = Buffer.concat(chunks).toString('utf8')
        let body: unknown = undefined
        try { body = raw ? JSON.parse(raw) : undefined } catch { body = raw }
        const mod = await server.ssrLoadModule('/api/admin.ts')
        const vreq = Object.assign(req, { body, query: {}, cookies: {} })
        const vres = Object.assign(res, {
          status(code: number) { res.statusCode = code; return vres },
          json(data: unknown) {
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify(data))
            return vres
          },
        })
        await mod.default(vreq, vres)
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localApi()],
  // NEXT_PUBLIC_ son las variables públicas que crea la integración Supabase de Vercel.
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
})
