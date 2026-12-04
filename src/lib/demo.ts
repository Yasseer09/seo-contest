/** Shared password of the seeded demo accounts. Only shown and only valid when DEMO_MODE is on. */
export const DEMO_PASSWORD = "sea-demo-2026";

export function isDemoMode(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.DEMO_MODE === "true";
}
