// Read-only UI preview with fake staff and patient data; never uses Supabase.
import { spawn } from 'node:child_process'

const children = []
let stopping = false
function stop() {
  if (stopping) return
  stopping = true
  for (const child of children) child.kill()
}
for (const [index, mode] of ['staff', 'full', 'available'].entries()) {
  const env = { ...process.env, VITE_API_URL: `http://127.0.0.1:${5026 + index}`,
    VITE_SUPABASE_URL: `http://127.0.0.1:${5026 + index}`,
    VITE_SUPABASE_PUBLISHABLE_KEY: 'synthetic-local-only', VITE_SUPABASE_ANON_KEY: '' }
  for (const args of [
    ['scripts/doctor-capacity-ui-fixture.mjs', mode],
    ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(5190 + index), '--strictPort'],
  ]) {
    const child = spawn(process.execPath, args, { env, stdio: 'inherit', windowsHide: true })
    children.push(child)
    child.on('error', (error) => { console.error(error.message); stop(); process.exitCode = 1 })
    child.on('exit', (code) => { if (!stopping) { stop(); process.exitCode = code || 1 } })
  }
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
