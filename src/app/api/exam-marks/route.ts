import { getSession } from "@/services/session.service";
import { publishExam } from "@/services/exam-archive";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const session = await getSession();
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== request.headers.get("host") ||
    request.headers.get("content-type") !== "application/json" ||
    session?.role !== "faculty"
  )
    return new Response(null, { status: 403 });
  const sheet = await request.json().catch(() => null);
  if (
    sheet?.actor !== session.userId ||
    sheet?.term !== session.activeTerm.id ||
    !publishExam(session, sheet)
  )
    return new Response(null, { status: 409 });
  return new Response(null, { status: 204 });
}
