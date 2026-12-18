import { getSession } from "@/services/session.service";
import { overview } from "@/services/overview";
export async function GET() {
  const s = await getSession();
  if (!s) return new Response(null, { status: 401 });
  const items = overview(s).search;
  return Response.json(
    { actor: s.userId, term: s.activeTerm.id, items },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
