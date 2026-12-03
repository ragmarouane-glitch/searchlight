"use server";

import { redirect } from "next/navigation";
import { repo } from "@/lib/data";
import { clearSession, demoAuthEnabled, setSession } from "@/lib/auth/session";

/** Demo sign-in: pick a fictional user. Disabled once a real auth provider is configured. */
export async function demoSignIn(userId: string): Promise<void> {
  if (!demoAuthEnabled()) throw new Error("Demo sign-in is disabled.");
  const user = await repo().getUser(userId);
  if (!user) throw new Error("Unknown user.");
  await setSession(user.id);
  const isStaff = (await repo().listMemberships(user.id)).length > 0;
  redirect(isStaff ? "/dashboard" : "/portal");
}

export async function signOut(): Promise<void> {
  await clearSession();
  redirect("/login");
}
