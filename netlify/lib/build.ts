// Which deploy run built these functions. The deploy workflow replaces this
// line with the GitHub run id and attempt (e.g. "45465203220-6") just before
// deploying.
//
// Why: Netlify reuses an existing function when its code hasn't changed, and
// a reused function keeps the secrets it was first created with. Stamping
// every run makes the code differ, so each deploy (including a re-run after
// changing a secret) gets fresh functions with the current secrets.
export const BUILD_ID = 'local'
