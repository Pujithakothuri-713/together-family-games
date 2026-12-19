/** Simulated network wait for mock create/join flows. Remove when AWS is wired. */
export function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}
