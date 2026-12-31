/** Keep model construction and shader compilation out of a menu change.
 * A second click extends the quiet period, even for jobs already queued. */
let resume = 0;
export function changingPage() { resume = performance.now() + 350; }

export async function menuIdle() {
  do {
    const delay = resume - performance.now();
    if (delay > 0) await new Promise((done) => setTimeout(done, delay));
    await new Promise<void>((done) => {
      if (typeof requestIdleCallback === 'function') requestIdleCallback(() => done(), { timeout: 160 });
      else setTimeout(done, 16);
    });
  } while (performance.now() < resume);
}
