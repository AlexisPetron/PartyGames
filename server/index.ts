import { createGameServer } from './network.ts'
try {
  process.loadEnvFile('.env')
} catch (e) {
  if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
}
const prod = process.argv.includes('--prod')
const origins = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
if (prod && !origins.length && process.env.RENDER) throw Error('Configurer CLIENT_ORIGIN sur Render')
const { server } = createGameServer(origins)
const port = prod ? Number(process.env.PORT || 3001) : 3001
server.listen(port, '0.0.0.0', () => console.log('Minuit Club · http://localhost:' + port))
if (!prod) {
  const { createServer } = await import('vite')
  const vite = await createServer()
  await vite.listen()
  vite.printUrls()
}
