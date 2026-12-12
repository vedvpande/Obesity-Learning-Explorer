// After paying, Stripe tells our server (webhook) a moment later. While we
// wait, the Premium page re-checks the sign-in state this often, this many
// times.
export const ACTIVATION_POLL_MS = 2000
export const ACTIVATION_POLL_TRIES = 10

// Navigates to Stripe's Checkout page. An object, so tests can replace it
// (jsdom cannot leave the page).
export const goTo = { url: (url: string) => window.location.assign(url) }
