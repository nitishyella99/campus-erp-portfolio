import {
  assignmentBrief,
  readRegister,
  submissionFile,
} from "@/services/register";
import { getSession } from "@/services/session.service";
import { visible } from "@/services/work";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session) return new Response(null, { status: 401 });
  const { id } = await params;
  const log = readRegister(session.activeTerm.id);
  const query = new URL(request.url).searchParams;
  const index = query.get("material");
  const kind = index === null ? "submission" : "assignment";
  const entry = log.find((e) => e.id === id && e.kind === kind);
  if (!entry || !visible(session, entry, log))
    return new Response(null, { status: 404 });
  const fileName =
    index === null
      ? entry.fields?.pdf
      : /^[0-4]$/.test(index) &&
        assignmentBrief(entry).materials[Number(index)]?.name;
  if (!fileName) return new Response(null, { status: 404 });
  const bytes = submissionFile(
    index === null ? id : entry.fields?.materialRoot + "/" + index,
  );
  if (!bytes) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": /\.pdf$/i.test(fileName)
        ? "application/pdf"
        : "application/octet-stream",
      "Content-Disposition":
        (query.has("download") || !/\.pdf$/i.test(fileName)
          ? "attachment"
          : "inline") +
        "; filename*=UTF-8''" +
        encodeURIComponent(fileName).replaceAll("'", "%27"),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "frame-ancestors 'self'",
    },
  });
}
