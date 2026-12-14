// "/" sends a signed-in person to /app. the glyfa logo passes this state so it opens the
// landing page for everyone, while typing the address still goes straight to the app
export const LANDING_STATE = { landing: true } as const;

export function wantsLanding(state: unknown): boolean {
  return typeof state === 'object' && state !== null && (state as { landing?: unknown }).landing === true;
}
