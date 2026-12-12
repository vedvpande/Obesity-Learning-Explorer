// @vitest-environment node
// Stripe is a sandbox for development and staging only. These checks read
// the deploy workflow so production can never be handed Stripe settings.
import { readFileSync } from 'node:fs'

const workflow = readFileSync('.github/workflows/ci-cd.yml', 'utf8')

test('the production job never receives a Stripe secret or price', () => {
  for (const name of ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET']) {
    expect(workflow).toContain(
      `${name}: \${{ github.ref_name != 'main' && secrets.${name} || '' }}`,
    )
  }
  expect(workflow).toContain(
    `STRIPE_PRICE_ID: \${{ github.ref_name != 'main' && vars.STRIPE_PRICE_ID || '' }}`,
  )
})

test('Stripe settings are only required outside production', () => {
  expect(workflow).toMatch(
    /if \[ "\$ENV_NAME" != "production" \]; then\s+required="\$required STRIPE_SECRET_KEY STRIPE_WEBHOOK_SECRET STRIPE_PRICE_ID"/,
  )
})

test('Stripe settings are only passed to Netlify for dev and test deploys', () => {
  const deploy = workflow.slice(workflow.indexOf('name: Deploy to Netlify'))
  const prodBranch = deploy.slice(
    deploy.indexOf('if [ "$GITHUB_REF_NAME" = "main" ]'),
    deploy.indexOf('else'),
  )
  expect(prodBranch).not.toContain('STRIPE')
  const command = deploy.slice(deploy.indexOf('npx netlify deploy'))
  expect(command).not.toMatch(/--(secret-)?env="STRIPE/)
  expect(command).toContain('"${STRIPE_ARGS[@]}"')
})

test('a live Stripe key still stops any deploy', () => {
  expect(workflow).toContain('[[ "$STRIPE_SECRET_KEY" != sk_test_* ]]')
})
