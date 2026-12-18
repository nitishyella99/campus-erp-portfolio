"use client";
import { useState } from "react";
import {
  Eye,
  EyeOff,
  GraduationCap,
  BookOpen,
  Network,
  ClipboardCheck,
  Wallet,
  Shield,
  ArrowRight,
  ChevronRight,
  CircleAlert,
} from "lucide-react";
import type { UserRole } from "@/types/roles";
import { useSession, ThemeToggle } from "@/context/SessionContext";
import { Brand } from "@/components/core/Brand";
const icons = {
  office: BookOpen,
  student: GraduationCap,
  faculty: BookOpen,
  hod: Network,
  exam_controller: ClipboardCheck,
  accounts_officer: Wallet,
  system_admin: Shield,
};
export function LoginCard({
  options,
  institution,
}: {
  institution?: string;
  options: { role: UserRole; userId: string; label: string }[];
}) {
  const { loginAsRole, loginWithCredentials, busy, error } = useSession();
  const [show, toggle] = useState(false),
    [validation, set] = useState("");
  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-4 py-14 bg-sys-canvas">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <section className="w-full max-w-[380px] p-6 rounded-xl border border-sys-hairline bg-sys-panel shadow-sm shadow-sys-primary/5">
        {institution ? (
          <span
            className="inline-block rounded-lg px-3 py-1 font-semibold text-white"
            style={{ backgroundColor: "navy" }}
          >
            {institution}
          </span>
        ) : (
          <Brand />
        )}
        <h1 className="mt-5 text-[20px] tracking-tight">Sign in</h1>
        <p className="mt-1 text-xs text-sys-muted">
          {institution
            ? "XYZ University · Hyderabad"
            : "University SSO · Demo credentials only"}
        </p>
        <form
          className="mt-5 space-y-3.5"
          method="post"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const id = String(form.get("identifier") ?? "").trim(),
              password = String(form.get("password") ?? "");
            if (!id || !password) {
              set("Enter your ID and password.");
              return;
            }
            set("");
            void loginWithCredentials(id, password);
          }}
        >
          <label>
            {institution ? "Student or employee ID" : "Email or roll ID"}
            <input
              name="identifier"
              required
              autoComplete="username"
              placeholder={
                institution ? "Enter your ID" : "student@campus.example"
              }
              className="field h-9 tabular-nums"
            />
          </label>
          <div>
            <label
              className="block mb-1.5 font-medium text-sys-secondary"
              htmlFor="password"
            >
              Password
            </label>
            <div className="relative">
              <input
                className="field h-9 pr-10"
                id="password"
                name="password"
                required
                type={show ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter password"
              />
              <button
                className="btn absolute right-1 top-1 text-sys-muted"
                type="button"
                aria-label={show ? "Hide password" : "Show password"}
                onClick={() => toggle(!show)}
              >
                {show ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>
          {(validation || error) && (
            <div
              role="alert"
              className="rounded-md p-2.5 flex items-center gap-2 bg-tone-danger-tint text-tone-danger text-xs"
            >
              <CircleAlert size={15} />
              {validation || error}
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="btn primary w-full h-9 bg-sys-accent active:scale-[0.98]"
          >
            Continue <ArrowRight size={15} />
          </button>
        </form>
        {!institution && (
          <>
            <p className="text-xs text-sys-muted mt-2.5 text-center tabular-nums">
              Demo ID <span className="text-sys-secondary">22CS104</span> ·
              Password <span className="text-sys-secondary">CampusDemo</span>
            </p>
            <h2 className="flex items-center gap-3 my-4 text-xs font-medium tracking-normal text-sys-muted before:flex-1 before:border-t after:flex-1 after:border-t">
              Sign in as Demo Persona
            </h2>
            <div className="space-y-px">
              {["Students", "Staff"].map((group) => (
                <div key={group}>
                  <h3 className="text-xs text-sys-secondary px-2 pt-2">
                    {group}
                  </h3>
                  {options
                    .filter(
                      (o) => (o.role === "student") === (group === "Students"),
                    )
                    .map(({ role, userId, label }) => {
                      const Icon = icons[role];
                      return (
                        <button
                          key={userId}
                          disabled={busy}
                          onClick={() => loginAsRole(role, userId)}
                          className="group flex w-full h-9 rounded-md px-2.5 gap-3 hover:bg-sys-hover focus-visible:bg-sys-hover tabular-nums"
                        >
                          <Icon
                            size={16}
                            className="text-sys-muted group-hover:text-sys-primary"
                          />
                          {label}
                          <ChevronRight
                            className="ml-auto text-sys-muted group-hover:text-sys-primary"
                            size={14}
                          />
                        </button>
                      );
                    })}
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
