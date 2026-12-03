import Link from "next/link";
import { connection } from "next/server";
import { repo } from "@/lib/data";
import { getViewer } from "@/lib/auth/session";
import { isAgencyStaff } from "@/lib/auth/access";
import { signOut } from "@/app/auth-actions";

/** Signed-in user and sign-out, or a sign-in link. Rendered inside <Suspense>. */
export async function UserMenu() {
  await connection();
  const viewer = await getViewer();
  if (!viewer) {
    return <Link href="/login" className="text-sm font-medium text-indigo-600 hover:underline">Sign in</Link>;
  }
  const user = await repo().getUser(viewer.userId);
  return (
    <div className="flex items-center gap-4 text-sm">
      <Link href={isAgencyStaff(viewer) ? "/dashboard" : "/portal"} className="text-slate-600 hover:text-slate-900">
        {isAgencyStaff(viewer) ? "Dashboard" : "My dashboard"}
      </Link>
      <span className="text-slate-500 hidden sm:inline">{user?.name}</span>
      <form action={signOut}>
        <button type="submit" className="text-slate-600 hover:text-slate-900 underline-offset-2 hover:underline">Sign out</button>
      </form>
    </div>
  );
}
