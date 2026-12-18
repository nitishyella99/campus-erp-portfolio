import { redirect } from "next/navigation";
import { getSession } from "@/services/session.service";
import { accounts } from "@/services/accounts";
import { LoginCard } from "./LoginCard";
import { Suspense } from "react";

const options = accounts.map(({ role, userId, label, branch }) => ({
  role,
  userId,
  label: role === "student" ? label + " · " + branch : label,
}));

export default function Login() {
  return (
    <Suspense fallback={<p className="p-6">Loading sign in…</p>}>
      <LoginContent />
    </Suspense>
  );
}

async function LoginContent() {
  if (await getSession()) redirect("/");
  return <LoginCard options={options} />;
}
