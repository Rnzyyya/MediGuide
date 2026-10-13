import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const SHA = /^[a-f0-9]{40}$/i
const ROOT = fileURLToPath(new URL('../', import.meta.url))

function validSha(sha) {
  return typeof sha === 'string' && sha.length === 40 && SHA.test(sha)
}

function localGit() {
  const options = { cwd: ROOT, encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] }
  return {
    sha: execFileSync('git', ['rev-parse', 'HEAD'], options).trim(),
    dirty: execFileSync('git', ['status', '--porcelain', '--untracked-files=normal'], options).trim() !== '',
  }
}

export function frontendRelease(env = process.env, readGit = localGit) {
  const result = { schema_version: 1, component: 'frontend', commit_sha: null, source: 'unknown', dirty: null }
  if (Object.hasOwn(env, 'VERCEL_GIT_COMMIT_SHA')) {
    const sha = env.VERCEL_GIT_COMMIT_SHA
    if (validSha(sha)) {
      return { ...result, commit_sha: sha.toLowerCase(), source: 'vercel' }
    }
    return result
  }
  try {
    const { sha, dirty } = readGit()
    if (validSha(sha) && typeof dirty === 'boolean') {
      return { ...result, commit_sha: sha.toLowerCase(), source: 'git', dirty }
    }
  } catch { /* Git metadata is optional, never a reason to break the application build. */ }
  return result
}

export function releaseManifestPlugin(options = {}) {
  return {
    name: 'orthoguide-release-manifest',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'release.json', source: `${JSON.stringify(frontendRelease(options.env, options.readGit))}\n` })
    },
  }
}
