import {
  getSession,
  loginAsRole,
  loginWithCredentials,
  logout,
  switchTerm,
  switchWorkspace,
} from "@/services/session.service";
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (
    !origin ||
    !/^https?:\/\//.test(origin) ||
    !URL.canParse(origin) ||
    new URL(origin).host !== request.headers.get("host") ||
    request.headers.get("content-type") !== "application/json"
  )
    return new Response(null, { status: 403 });
  const data = await request.json().catch(() => null);
  const secure = origin.startsWith("https://");
  if (data?.action === "logout") {
    await logout();
    return Response.json(null);
  }
  if (["role", "credentials"].includes(data?.action) && (await getSession()))
    return new Response(null, { status: 409 });
  const session =
    data?.action === "credentials"
      ? await loginWithCredentials(data.identifier, data.password, secure)
      : data?.action === "role"
        ? await loginAsRole(data.role, secure, data.userId)
        : data?.action === "workspace"
          ? await switchWorkspace(data.view, secure)
          : data?.action === "term"
            ? await switchTerm(data.term, secure)
            : null;
  return Response.json(session, { status: session ? 200 : 401 });
}
