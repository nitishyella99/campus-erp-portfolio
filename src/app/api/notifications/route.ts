import { studentRecords } from "@/services/student-records";
import { getSession } from "@/services/session.service";
import { workspace } from "@/services/work";
import { markRead } from "@/services/register";
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    !/^https?:\/\//.test(origin) ||
    new URL(origin).host !== request.headers.get("host") ||
    request.headers.get("content-type") !== "application/json"
  )
    return new Response(null, { status: 403 });
  const s = await getSession();
  if (!s) return new Response(null, { status: 401 });
  const data = await request.json().catch(() => null);
  if (
    data?.actor !== s.userId ||
    data.term !== s.activeTerm.id ||
    (!(
      s.role === "student" && studentRecords(s).noticeKeys.includes(data.id)
    ) &&
      !workspace(s, "/notifications").rows.some(
        (r) => r.id + "/" + r.revision === data.id,
      ))
  )
    return new Response(null, { status: 403 });
  markRead(s.userId, s.activeTerm.id, data.id);
  return new Response(null, { status: 204 });
}
