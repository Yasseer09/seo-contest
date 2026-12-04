export const dynamic = "force-dynamic";

/** Load balancer health check: answers as soon as the server is up. */
export function GET(): Response {
  return Response.json({ ok: true });
}
