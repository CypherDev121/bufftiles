#!/usr/bin/env node
// BuffTiles CLI: build, checks and GitHub workflow helpers (uses the GitHub CLI, `gh`).
// Usage: node tools/bt.mjs <command> [args]
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const isWin = process.platform === 'win32'

function fail(msg) {
  console.error('✖ ' + msg)
  process.exit(1)
}

function run(cmd, args, shell = false) {
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', shell })
  if (r.status !== 0) process.exit(r.status ?? 1)
}

function out(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8' })
  if (r.status !== 0) fail((r.stderr || r.stdout || (cmd + ' failed')).trim())
  return (r.stdout || '').trim()
}

function needGh() {
  const r = spawnSync('gh', ['auth', 'status'], { cwd: ROOT, encoding: 'utf8' })
  if (r.status !== 0) fail('GitHub CLI is not signed in. Run: gh auth login')
}

async function build() {
  const { build: esbuild } = await import('esbuild')
  await esbuild({ entryPoints: [join(ROOT, 'src/worker.js')], bundle: true, format: 'esm', outfile: join(ROOT, 'dist/worker.js'), minify: true, logLevel: 'info' })
}

function cleanMarkdown(s) {
  return String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim()
}

async function check() {
  await build()
  const html = readFileSync(join(ROOT, 'public/index.html'), 'utf8')
  const m = /<script>([\s\S]*?)<\/script>/.exec(html)
  if (!m) fail('public/index.html: inline script not found')
  const dir = mkdtempSync(join(tmpdir(), 'bt-check-'))
  const file = join(dir, 'game.js')
  try {
    writeFileSync(file, m[1])
    run(process.execPath, ['--check', file])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  console.log('✔ game script syntax OK (' + m[1].length + ' chars)')
  run(process.execPath, ['--test', 'tests/security.test.mjs', 'tests/save.test.mjs'])
  console.log('✔ all checks passed')
}

function newBranch(kind, rest) {
  needGh()
  const slug = (rest[0] || '').toLowerCase()
  const title = cleanMarkdown(rest.slice(1).join(' ') || slug)
  if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(slug)) fail('Usage: bt ' + kind + ' <slug> "<title>"  (slug: a-z, 0-9, dashes)')
  if (!title) fail('A title is required')
  const branch = kind + '/' + slug
  const prefix = kind === 'feat' ? 'feat' : 'fix'
  const body = 'Branch: `' + branch + '`\n\n## Goal\n\n' + title + '\n\n## Checklist\n\n- [ ] `npm run check` passes\n- [ ] Tested in the browser\n'
  run('git', ['checkout', '-b', branch])
  const url = out('gh', ['issue', 'create', '--title', prefix + ': ' + title, '--body', body])
  console.log('✔ branch ' + branch)
  console.log('✔ issue ' + url)
  console.log('Next: edit the files, run `npm run check`, commit, then `npm run pr -- "<title>"`.')
}

function pr(rest) {
  needGh()
  const branch = out('git', ['rev-parse', '--abbrev-ref', 'HEAD'])
  if (branch === 'main') fail('You are on main. Create a branch first: npm run feature -- <slug> "<title>"')
  const title = cleanMarkdown(rest.join(' ') || out('git', ['log', '-1', '--pretty=%s']))
  if (!title) fail('A title is required')
  const body = '## What changed\n\n' + title + '\n\n## How to test\n\n- [ ] `npm run check` passes\n- [ ] Tested in the browser\n\n## Safety\n\n- [ ] Untrusted text is never inserted with innerHTML\n- [ ] New inputs are validated on the worker and in the client\n'
  run('git', ['push', '-u', 'origin', 'HEAD'])
  const url = out('gh', ['pr', 'create', '--title', title, '--body', body])
  console.log('✔ pull request ' + url)
}

function release(rest) {
  needGh()
  const raw = (rest[0] || '').replace(/^v/, '')
  if (!/^\d+\.\d+\.\d+$/.test(raw)) fail('Usage: bt release <version>  (for example 1.2.0)')
  const tag = 'v' + raw
  if (out('git', ['status', '--porcelain'])) fail('Commit or stash your changes before a release')
  run('git', ['tag', '-a', tag, '-m', 'BuffTiles ' + tag])
  run('git', ['push', 'origin', tag])
  const url = out('gh', ['release', 'create', tag, '--title', 'BuffTiles ' + tag, '--generate-notes'])
  console.log('✔ release ' + url)
}

function status() {
  run('git', ['status', '-sb'])
  const r = spawnSync('gh', ['repo', 'view', '--json', 'nameWithOwner,url,visibility', '-q', '.nameWithOwner + " (" + .visibility + ") " + .url'], { cwd: ROOT, encoding: 'utf8' })
  if (r.status === 0) console.log('GitHub: ' + r.stdout.trim())
  else console.log('GitHub: no remote yet (run: gh repo create)')
}

function help() {
  console.log(`BuffTiles CLI

  node tools/bt.mjs build                 Build dist/worker.js
  node tools/bt.mjs check                 Build, syntax-check the game script, run tests
  node tools/bt.mjs test                  Run the tests only
  node tools/bt.mjs feature <slug> "Title"  New branch feat/<slug> + GitHub issue
  node tools/bt.mjs fix <slug> "Title"      New branch fix/<slug> + GitHub issue
  node tools/bt.mjs pr "Title"            Push the branch and open a pull request
  node tools/bt.mjs release <version>     Tag v<version> and create a GitHub release
  node tools/bt.mjs status                Git status and GitHub repository info
`)
}

const [cmd = 'help', ...rest] = process.argv.slice(2)
if (cmd === 'build') await build()
else if (cmd === 'test') run(process.execPath, ['--test', 'tests/security.test.mjs', 'tests/save.test.mjs'])
else if (cmd === 'check') await check()
else if (cmd === 'feature') newBranch('feat', rest)
else if (cmd === 'fix') newBranch('fix', rest)
else if (cmd === 'pr') pr(rest)
else if (cmd === 'release') release(rest)
else if (cmd === 'status') status()
else if (cmd === 'help' || cmd === '--help' || cmd === '-h') help()
else {
  help()
  fail('Unknown command: ' + cmd)
}
