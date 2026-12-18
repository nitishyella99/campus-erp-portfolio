import { ScheduleError } from "@/services/schedule";
import { getSession } from "@/services/session.service";
import { previewSlot, submitWork } from "@/services/work";
import type { SubmissionFile } from "@/services/register";
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const contentType = request.headers.get("content-type");
  const multipart = contentType?.startsWith("multipart/form-data;");
  if (
    !origin ||
    !URL.canParse(origin) ||
    !/^https?:\/\//.test(origin) ||
    new URL(origin).host !== request.headers.get("host") ||
    (!multipart && contentType !== "application/json")
  )
    return new Response(null, { status: 403 });
  const session = await getSession();
  if (!session) return new Response(null, { status: 401 });
  let input;
  let files: SubmissionFile[] | undefined;
  if (multipart) {
    const limit = 10 * 1024 * 1024;
    const invalid = () =>
      Response.json(
        { error: "Check the attachment format and size (10 MB total)." },
        { status: 422 },
      );
    if (Number(request.headers.get("content-length")) > limit + 65536)
      return invalid();
    const data = await request.formData().catch(() => null);
    const uploads = data?.getAll("pdf") ?? [];
    if (!uploads.length || uploads.length > 5) return invalid();
    try {
      input = JSON.parse(String(data?.get("payload")));
    } catch {
      return invalid();
    }
    files = [];
    let total = 0;
    for (const pdf of uploads) {
      if (
        !(pdf instanceof File) ||
        (total += pdf.size) > limit ||
        !/^[^\\/\x00-\x1f]{1,200}\.(pdf|docx|zip|c)$/i.test(pdf.name)
      )
        return invalid();
      const bytes = Buffer.from(await pdf.arrayBuffer());
      if (!bytes.length) return invalid();
      if (/\.pdf$/i.test(pdf.name)) {
        if (
          bytes.subarray(0, 5).toString() !== "%PDF-" ||
          !bytes.subarray(-1024).includes("%%EOF")
        )
          return invalid();
      } else {
        if (
          input?.kind !== "submission" ||
          session.role !== "student" ||
          uploads.length !== 1
        )
          return invalid();
        if (/\.c$/i.test(pdf.name)) {
          if (bytes.includes(0)) return invalid();
          try {
            new TextDecoder("utf-8", { fatal: true }).decode(bytes);
          } catch {
            return invalid();
          }
        } else {
          // Store archives as opaque downloads. Never extract or render them on the server.
          if (
            bytes.length < 22 ||
            bytes.readUInt32LE(0) !== 0x04034b50 ||
            !bytes.subarray(-65557).includes(Buffer.from([80, 75, 5, 6]))
          )
            return invalid();
          if (/\.docx$/i.test(pdf.name) && !bytes.includes("word/document.xml"))
            return invalid();
        }
      }
      files.push({ name: pdf.name, bytes });
    }
  } else input = await request.json().catch(() => null);
  let id;
  try {
    if (input?.preview === true)
      return previewSlot(session, input)
        ? Response.json({ available: true })
        : new Response(null, { status: 403 });
    id = input && submitWork(session, input, files);
  } catch (error) {
    if (error instanceof ScheduleError)
      return Response.json({ error: error.message }, { status: 422 });
    throw error;
  }
  return id
    ? Response.json({ id }, { status: 200 })
    : new Response(null, { status: 403 });
}
