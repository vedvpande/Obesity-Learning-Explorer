// @vitest-environment node
// Secrets are given only to the deploy steps that need them, never to the
// whole job, so `npm ci` and package install scripts cannot read them.
import { readFileSync } from 'node:fs'

const workflow = readFileSync('.github/workflows/ci-cd.yml', 'utf8')
const deployJob = workflow.slice(workflow.indexOf('\n  deploy:'))
const jobSettings = deployJob.slice(0, deployJob.indexOf('\n    steps:'))

function step(name: string) {
  const start = deployJob.indexOf(name)
  const next = deployJob.indexOf('\n      - ', start + 1)
  return deployJob.slice(start, next === -1 ? undefined : next)
}

test('the deploy job sets no secrets for every step', () => {
  expect(jobSettings).toContain('env:')
  expect(jobSettings).not.toContain('secrets.')
})

test('installing and building never receive a secret', () => {
  expect(step('run: npm ci')).not.toContain('secrets.')
  expect(step('name: Build frontend')).not.toContain('secrets.')
})

test('migrations get only the database address', () => {
  const migrate = step('name: Run database migrations')
  expect(migrate).toContain('DATABASE_URL: ${{ secrets.DATABASE_URL }}')
  expect(migrate.match(/secrets\./g)).toHaveLength(1)
})

test('the deploy step gets the Netlify token and the app secrets', () => {
  const deploy = step('name: Deploy to Netlify')
  for (const name of [
    'NETLIFY_AUTH_TOKEN',
    'NETLIFY_SITE_ID',
    'DATABASE_URL',
    'SESSION_SECRET',
    'TURNSTILE_SECRET_KEY',
  ]) {
    expect(deploy).toContain(`${name}: \${{ secrets.${name} }}`)
  }
})

test('third-party actions are pinned to a full commit SHA', () => {
  const uses = [...workflow.matchAll(/uses: (\S+)/g)].map((m) => m[1]!)
  expect(uses.length).toBeGreaterThan(0)
  for (const action of uses) expect(action).toMatch(/@[0-9a-f]{40}$/)
})
