import { connection } from "next/server";
import { Suspense } from "react";
import { repo } from "@/lib/data";
import { demoAuthEnabled } from "@/lib/auth/session";
import { demoSignIn } from "@/app/auth-actions";

export const metadata = { title: "Sign in · Searchlight" };

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md px-6 py-14">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <Suspense fallback={<p className="mt-4 text-sm text-slate-500">Loading…</p>}>
        <Options />
      </Suspense>
    </div>
  );
}

async function Options() {
  await connection();
  if (!demoAuthEnabled()) {
    return <p className="mt-4 text-sm text-slate-600">Email sign-in is coming with the account system.</p>;
  }
  const users = await repo().listUsers();
  return (
    <>
      <p className="mt-2 text-sm text-slate-600">
        Demo sign-in: pick a sample user to see what each role can access. Real email sign-in replaces this when accounts are connected.
      </p>
      <ul className="mt-6 space-y-2">
        {users.map((u) => (
          <li key={u.id}>
            <form action={demoSignIn.bind(null, u.id)}>
              <button type="submit" className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-left hover:border-indigo-500">
                <div className="font-medium">{u.name}</div>
                <div className="text-xs text-slate-500">{u.email}</div>
              </button>
            </form>
          </li>
        ))}
      </ul>
    </>
  );
}
