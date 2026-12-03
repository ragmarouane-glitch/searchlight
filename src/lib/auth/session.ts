import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { repo } from "@/lib/data";
import type { Viewer } from "./access";

/**
 * Session handling. Until Supabase Auth is connected, sign-in is a demo picker and the
 * session is a signed cookie holding the user id. With Supabase, getViewer() reads the
 * Supabase session instead; every access check stays the same.
 */
const COOKIE = "sl_session";
const MAX_AGE = 60 * 60 * 24 * 14;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production" && !demoAuthEnabled()) {
    throw new Error("SESSION_SECRET (32+ characters) is required in production.");
  }
  return "dev-only-session-secret-change-me-0000";
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export function encodeSession(userId: string): string {
  return `${userId}.${sign(userId)}`;
}

export function decodeSession(raw: string | undefined): string | null {
  if (!raw) return null;
  const i = raw.lastIndexOf(".");
  if (i <= 0) return null;
  const userId = raw.slice(0, i);
  const given = Buffer.from(raw.slice(i + 1));
  const expected = Buffer.from(sign(userId));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return userId;
}

/** Demo sign-in is on until a real auth provider is configured. */
export function demoAuthEnabled(): boolean {
  return !process.env.NEXT_PUBLIC_SUPABASE_URL;
}

export async function getViewer(): Promise<Viewer | null> {
  const jar = await cookies();
  const userId = decodeSession(jar.get(COOKIE)?.value);
  if (!userId) return null;
  const user = await repo().getUser(userId);
  if (!user) return null;
  const [memberships, clientAccess] = await Promise.all([
    repo().listMemberships(userId),
    repo().listClientAccessForUser(userId),
  ]);
  return { userId, memberships, clientAccess };
}

export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  return viewer;
}

/** Agency pages: staff only. Client users are sent to their own portal. */
export async function requireStaff(): Promise<Viewer & { workspaceId: string }> {
  const viewer = await requireViewer();
  const first = viewer.memberships[0];
  if (!first) redirect("/portal");
  // TODO(workspaces): let staff in several workspaces switch between them.
  return { ...viewer, workspaceId: first.workspaceId };
}

export async function setSession(userId: string): Promise<void> {
  const jar = await cookies();
  jar.set(COOKIE, encodeSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE);
}
