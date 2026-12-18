import { accountEnabled, accessVersion } from "./register";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import type { Term } from "@/types/academics";
import { permission, routeTitles, type Route } from "@/config/navigation";
import { academicTerms, sessionKey, type Session } from "@/config/personas";
import { accounts, directory } from "@/services/accounts";
import { AcademicsService } from "./academics.service";
import { FinanceService } from "./finance.service";
import { ExamsService } from "./exams.service";
import { EngagementService } from "./engagement.service";

import { isDemo } from "./mode";
export type { Session };
export function demoEnabled() {
  return isDemo;
}
function terms() {
  return academicTerms;
}
const lifetime = 8 * 60 * 60;
// Standalone demos can use an ephemeral key. Share an environment key between server instances.
function signature(data: string) {
  const runtime = process as NodeJS.Process & { campusDemoKey?: string };
  const key = (runtime.campusDemoKey ??= randomBytes(32).toString("hex"));
  return createHmac("sha256", key)
    .update(data + "." + accessVersion(data.split(".")[0]))
    .digest("base64url");
}
function accountFor(id: unknown) {
  return directory().find((a) => a.userId === id);
}
type Account = (typeof accounts)[number];
export function persona(account: Account, activeTerm: Term): Session {
  const { userId, role, displayName, branch, department } = account;
  const semester =
    account.semesters[academicTerms.findIndex((t) => t.id === activeTerm.id)];
  return {
    userId,
    role,
    displayName,
    branch,
    department,
    semester,
    activeTerm,
    demo: isDemo,
    terms: terms(),
  };
}
// A department head can use the faculty workspace under the same identity.
export function teachingSession(session: Session): Session {
  return session.role === "hod"
    ? { ...session, role: "faculty", teachingAsHod: true }
    : session;
}
export async function getSession(): Promise<Session | null> {
  await io();
  const raw = (await cookies()).get(sessionKey)?.value;
  if (!raw) return null;
  const parts = raw.split(".");
  const teaching = parts.length === 5 && parts[3] === "teaching";
  if (!teaching && parts.length !== 4) return null;
  const [userId, id, expires] = parts;
  const mac = parts.at(-1)!;
  const account = accountFor(userId);
  const term =
    !isDemo && id === "setup" ? terms()[0] : terms().find((t) => t.id === id);
  if (
    !account ||
    (teaching && account.role !== "hod") ||
    !term ||
    !Number.isSafeInteger(Number(expires)) ||
    Number(expires) <= Date.now()
  )
    return null;
  const expected = Buffer.from(signature(parts.slice(0, -1).join(".")));
  const received = Buffer.from(mac);
  if (
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  )
    return null;
  if (!accountEnabled(account.userId)) return null;
  const session = persona(account, term);
  return teaching ? teachingSession(session) : session;
}
async function issue(
  account: Account,
  term: Term,
  secure: boolean,
  teaching = false,
) {
  if (teaching && account.role !== "hod") return null;
  if (!accountEnabled(account.userId)) return null;
  const data = [
    account.userId,
    term.id,
    Date.now() + 1000 * lifetime,
    ...(teaching ? ["teaching"] : []),
  ].join(".");
  (await cookies()).set(sessionKey, data + "." + signature(data), {
    path: "/",
    maxAge: lifetime,
    httpOnly: true,
    sameSite: "lax",
    secure,
  });
  const session = persona(account, term);
  return teaching ? teachingSession(session) : session;
}
export async function loginAsRole(
  role: unknown,
  secure: boolean,
  userId?: unknown,
) {
  if (!demoEnabled()) return null;
  const account = directory().find(
    (a) => a.role === role && (userId === undefined || a.userId === userId),
  );
  return account ? issue(account, academicTerms[0], secure) : null;
}
export async function loginWithCredentials(
  identifier: unknown,
  password: unknown,
  secure: boolean,
) {
  if (
    !demoEnabled() ||
    typeof identifier !== "string" ||
    password !== "CampusDemo"
  )
    return null;
  const id = identifier.trim().toLowerCase();
  const account = directory().find(
    (a) => a.userId.toLowerCase() === id || a.email === id,
  );
  return account ? issue(account, academicTerms[0], secure) : null;
}
export async function switchWorkspace(view: unknown, secure: boolean) {
  if (view !== "teaching" && view !== "department") return null;
  const session = await getSession();
  if (!session) return null;
  const account = accountFor(session.userId);
  if (account?.role !== "hod") return null;
  return issue(account, session.activeTerm, secure, view === "teaching");
}
export async function switchTerm(id: unknown, secure: boolean) {
  const current = await getSession();
  const account = accountFor(current?.userId);
  const term = terms().find((t) => t.id === id);
  return account && term
    ? issue(account, term, secure, current?.teachingAsHod)
    : null;
}
export async function logout() {
  const jar = await cookies();
  jar.delete(sessionKey);
  jar.delete("campus-demo-role");
}
export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}
export async function routeContext(route: Route) {
  const session = await requireSession();
  const { role } = session;
  const access = permission(role, route);
  if (!access.allowed)
    redirect(
      process.env.CAMPUS_XYZ_PASSWORDS === "true" ? "/?restricted=1" : "/",
    );
  return { session, role, title: routeTitles[route], view: access.views[0] };
}
// Explicit instance lifetime keeps synthetic data out of process-wide mutable state.
export function createDemoServices(session: Session, percent: number) {
  if (session.role !== "student") throw Error("Student scope required");
  const scope = {
    studentId: session.userId,
    branch: session.branch,
    semester: session.semester,
    termId: session.activeTerm.id,
  };
  const finance = new FinanceService(scope);
  const academics = new AcademicsService(finance, percent);
  return {
    finance,
    academics,
    exams: new ExamsService(academics),
    engagement: new EngagementService(scope),
  };
}
