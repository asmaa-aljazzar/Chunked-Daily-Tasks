import { spawn } from 'node:child_process'
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export function devPlan(root, { media = 'auto', exists = existsSync, mediaEnabled = false } = {}) {
  const client = path.join(root, 'client'), server = path.join(root, 'server')
  const local = path.join(root, '.local', 'study-media')
  const ready = mediaEnabled && [
    path.join(local, 'livekit-server.exe'), path.join(local, 'livekit.yaml'),
    path.join(client, 'public', 'vendor', 'study-media', 'index.js'),
    path.join(server, 'vendor', 'firebase', 'php-jwt', 'src', 'JWT.php'),
  ].every(exists)
  if (media === 'required' && !ready) throw new Error('Camera setup is incomplete. Run npm run setup:media once, then retry.')
  return [
    { name: 'Laravel API', command: 'php', args: ['artisan', 'serve', '--host=127.0.0.1', '--port=8000'], cwd: server, port: 8000 },
    { name: 'React / Vite', command: process.execPath, args: [path.join(client, 'node_modules', 'vite', 'bin', 'vite.js')], cwd: client, port: 5173 },
    { name: 'Laravel queue worker', command: 'php', args: ['artisan', 'queue:listen', '--tries=1', '--timeout=0'], cwd: server },
    ...(media !== 'off' && ready ? [
      { name: 'Local media server', command: path.join(local, 'livekit-server.exe'), args: ['--config', path.join(local, 'livekit.yaml')], cwd: local, port: 7880 },
      { name: 'Media policy worker', command: 'php', args: ['artisan', 'study:media-watch'], cwd: server },
    ] : []),
  ]
}

export function runTask(task, { spawnProcess = spawn } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawnProcess(task.command, task.args, { cwd: task.cwd, env: task.env || process.env, stdio: 'inherit', windowsHide: true })
    child.once('error', reject)
    child.once('exit', (code, signal) => code === 0 ? resolve() : reject(new Error(`${task.name} failed (${signal || code}).`)))
  })
}

async function assertFreePort(task) {
  if (!task.port) return
  await new Promise((resolve, reject) => {
    const probe = net.createServer()
    probe.once('error', () => reject(new Error(`${task.name}: port ${task.port} is already in use. Stop the existing service first${task.port === 7880 ? ' (npm run media:stop for the earlier media launcher)' : ''}.`)))
    probe.listen(task.port, '127.0.0.1', () => probe.close(resolve))
  })
}

function supervise(tasks) {
  const children = new Set()
  let stopping = false
  function stop(code) {
    if (stopping) return
    stopping = true; process.exitCode = code
    for (const child of children) {
      if (child.exitCode !== null || child.signalCode !== null) continue
      // These IDs belong only to processes spawned by this launcher.
      if (process.platform === 'win32') {
        const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' })
        killer.on('error', () => child.kill())
      } else {
        try { process.kill(-child.pid, 'SIGTERM') } catch { child.kill() }
      }
    }
  }
  process.once('SIGINT', () => stop(0))
  process.once('SIGTERM', () => stop(0))
  for (const task of tasks) {
    console.log(`Starting ${task.name}...`)
    const child = spawn(task.command, task.args, { cwd: task.cwd, env: task.env || process.env, stdio: 'inherit', windowsHide: true, detached: process.platform !== 'win32' })
    children.add(child)
    child.once('error', (error) => { children.delete(child); console.error(`${task.name}: ${error.message}`); stop(1) })
    child.once('exit', (code) => { children.delete(child); if (!stopping) { console.error(`${task.name} stopped (${code}). Stopping this launcher's other services.`); stop(code || 1) } })
  }
}

async function main() {
  const [command, ...flags] = process.argv.slice(2)
  const client = path.join(projectRoot, 'client'), server = path.join(projectRoot, 'server')
  if (command === 'doctor' || command === 'test-server') {
    const env = await localPhpEnvironment(projectRoot)
    await runTask({ name: command === 'doctor' ? 'Local media health check' : 'Laravel tests', command: 'php', args: ['artisan', ...(command === 'doctor' ? ['study:doctor'] : ['test', '--compact'])], cwd: server, env })
    return
  }
  if (command === 'build-media') {
    if (!existsSync(path.join(client, 'media', 'node_modules', 'livekit-client', 'package.json'))) {
      console.log('Optional camera bundle skipped: media dependencies are not installed. Run npm run setup:media when needed.')
      return
    }
    await runTask({ name: 'Media bundle', command: process.execPath, args: [path.join(client, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--config', 'vite.config.js'], cwd: path.join(client, 'media') })
    return
  }
  if (command !== 'dev' || flags.some((flag) => !['--media', '--no-media', '--dry-run'].includes(flag)) || (flags.includes('--media') && flags.includes('--no-media'))) {
    throw new Error('Use npm run dev, npm run dev:basic, npm run dev:media, or npm run build from the project root.')
  }
  const environmentPath = path.join(server, '.env')
  const environment = existsSync(environmentPath) ? readFileSync(environmentPath, 'utf8') : ''
  const tasks = devPlan(projectRoot, { media: flags.includes('--media') ? 'required' : flags.includes('--no-media') ? 'off' : 'auto',
    mediaEnabled: /^FOCUS_MEDIA_ENABLED\s*=\s*["']?(true|1)["']?\s*$/m.test(environment) })
  if (flags.includes('--dry-run')) {
    console.log(tasks.map((task) => `${task.name}${task.port ? `: 127.0.0.1:${task.port}` : ''}`).join('\n'))
    console.log('Plan only: no processes started, no dependencies installed, no database changes.')
    return
  }
  if (!/^APP_ENV\s*=\s*["']?local["']?\s*$/m.test(environment)) throw new Error('Development startup requires server/.env APP_ENV=local.')
  for (const file of [path.join(server, 'vendor', 'autoload.php'), path.join(client, 'node_modules', 'vite', 'bin', 'vite.js')]) {
    if (!existsSync(file)) throw new Error('Install the existing Laravel and client dependencies first (composer install in server; npm install in client).')
  }
  for (const task of tasks) await assertFreePort(task)
  const phpEnvironment = await localPhpEnvironment(projectRoot)
  for (const task of tasks) if (task.command === 'php') task.env = phpEnvironment
  await runTask({ name: 'Refresh Laravel development configuration', command: 'php', args: ['artisan', 'config:clear'], cwd: server, env: phpEnvironment })
  if (!tasks.some((task) => task.name === 'Local media server') && !flags.includes('--no-media')) console.log('Camera services are not prepared yet. Frontend/backend will run normally; npm run setup:media installs optional media once.')
  console.log('Ctrl+C stops all services started by this command. Existing unrelated processes are never stopped.')
  supervise(tasks)
}

export async function localPhpEnvironment(root) {
  const info = await new Promise((resolve, reject) => {
    const child = spawn('php', ['-r', 'echo json_encode(["gd"=>extension_loaded("gd"),"extension_dir"=>ini_get("extension_dir")]);'], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let output = ''
    child.stdout.on('data', (data) => { output += data })
    child.once('error', reject)
    child.once('exit', (code) => { try { if (code !== 0) throw new Error('Could not inspect local PHP extensions.'); resolve(JSON.parse(output)) } catch (error) { reject(error) } })
  })
  if (info.gd) return process.env
  const library = path.join(info.extension_dir, process.platform === 'win32' ? 'php_gd.dll' : 'gd.so')
  if (!existsSync(library)) { console.log('PHP GD is not installed; custom image uploads remain unavailable.'); return process.env }
  const directory = path.join(root, '.local', 'php')
  mkdirSync(directory, { recursive: true })
  writeFileSync(path.join(directory, 'chunked-gd.ini'), 'extension=gd\nupload_max_filesize=100M\npost_max_size=105M\n')
  // A blank scan-dir component preserves PHP's compiled-in default scan path.
  return { ...process.env, PHP_INI_SCAN_DIR: `${process.env.PHP_INI_SCAN_DIR || ''}${path.delimiter}${directory}` }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1 })
}
