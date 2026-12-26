let last: Promise<unknown> = Promise.resolve();

/** Runs copying and restoring one after another, so a copy never catches the thread half replaced. */
export function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
  const run = last.then(work, work);
  last = run.catch(() => {});
  return run;
}
