let last = 0;

/** Notes when a person last used the page. */
export function watchActivity(): () => void {
  const note = () => { last = Date.now(); };
  for (const event of ['pointerdown', 'keydown'] as const) window.addEventListener(event, note, { passive: true });
  return () => { for (const event of ['pointerdown', 'keydown'] as const) window.removeEventListener(event, note); };
}

/** Whether someone used the page in this many milliseconds. An unattended page must not keep its session open. */
export function activeWithin(period: number): boolean {
  return Date.now() - last < period;
}
