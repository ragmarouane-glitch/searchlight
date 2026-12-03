"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { repo } from "@/lib/data";
import { canManageProject } from "@/lib/auth/access";
import { requireStaff } from "@/lib/auth/session";
import { formValues, parseProjectForm, type FieldErrors, type ProjectFormValues } from "@/lib/data/validation";
import { getPlan } from "@/lib/plans";

// Every action re-checks access on the server: never trust that the page that
// rendered the form was itself protected.

export interface ProjectFormState {
  values: ProjectFormValues;
  errors: FieldErrors;
}

async function workspaceContext(excludeProjectId?: string) {
  const viewer = await requireStaff();
  const workspace = await repo().getWorkspace(viewer.workspaceId);
  if (!workspace) throw new Error("Workspace not found.");
  const projects = await repo().listProjects(viewer.workspaceId);
  const others = projects.filter((p) => p.id !== excludeProjectId);
  const usage = {
    keywords: others.reduce((n, p) => n + p.keywords.length, 0),
    prompts: others.reduce((n, p) => n + p.prompts.length, 0),
  };
  return { viewer, workspaceId: viewer.workspaceId, plan: getPlan(workspace.plan), projects, usage };
}

/** Load a project only if the signed-in staff member's agency owns it. */
async function managedProject(projectId: string) {
  const viewer = await requireStaff();
  const project = await repo().getProject(projectId);
  if (!project || !canManageProject(viewer, project)) throw new Error("Client not found.");
  return project;
}

export async function createProject(_prev: ProjectFormState, fd: FormData): Promise<ProjectFormState> {
  const values = formValues(fd);
  const { workspaceId, plan, projects, usage } = await workspaceContext();
  if (projects.length >= plan.clientSites) {
    return { values, errors: { form: `Your ${plan.name} plan includes ${plan.clientSites} client sites. Upgrade to add more.` } };
  }
  const parsed = parseProjectForm(values, plan, usage);
  if (!parsed.ok) return { values, errors: parsed.errors };

  const project = await repo().createProject(workspaceId, parsed.input);
  revalidatePath("/dashboard");
  redirect(`/dashboard/${project.id}`);
}

export async function updateProject(projectId: string, _prev: ProjectFormState, fd: FormData): Promise<ProjectFormState> {
  const values = formValues(fd);
  await managedProject(projectId);
  const { plan, usage } = await workspaceContext(projectId);
  const parsed = parseProjectForm(values, plan, usage);
  if (!parsed.ok) return { values, errors: parsed.errors };

  await repo().updateProject(projectId, parsed.input);
  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/${projectId}`);
  redirect(`/dashboard/${projectId}`);
}

export async function deleteProject(projectId: string): Promise<void> {
  await managedProject(projectId);
  await repo().deleteProject(projectId);
  revalidatePath("/dashboard");
  redirect("/dashboard");
}

export async function setShareLink(projectId: string, enabled: boolean): Promise<void> {
  const project = await managedProject(projectId);
  await repo().updateProject(projectId, { ...project, shareLinkEnabled: enabled });
  revalidatePath(`/dashboard/${projectId}/settings`);
}

export interface ClientAccessState {
  error?: string;
  message?: string;
}

/**
 * Give a client user read-only access to this one site. Creates the user if needed.
 * TODO(email): with Supabase Auth, send a magic-link invitation instead.
 */
export async function inviteClient(projectId: string, _prev: ClientAccessState, fd: FormData): Promise<ClientAccessState> {
  await managedProject(projectId);
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const name = String(fd.get("clientName") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return { error: "Enter a valid email address." };
  if (name.length > 80) return { error: "Name must be 80 characters or fewer." };

  let user = await repo().getUserByEmail(email);
  if (user && (await repo().listMemberships(user.id)).length > 0) {
    return { error: "That email belongs to agency staff. Use a client's own email." };
  }
  user ??= await repo().createUser({ email, name: name || email });
  await repo().grantClientAccess(projectId, user.id);
  revalidatePath(`/dashboard/${projectId}/settings`);
  return { message: `${email} can now sign in and see this client's dashboard only.` };
}

export async function revokeClient(projectId: string, userId: string): Promise<void> {
  await managedProject(projectId);
  await repo().revokeClientAccess(projectId, userId);
  revalidatePath(`/dashboard/${projectId}/settings`);
}

export interface BrandingState {
  error?: string;
  saved?: boolean;
}

export async function updateBranding(_prev: BrandingState, fd: FormData): Promise<BrandingState> {
  const viewer = await requireStaff();
  const reportBrandName = String(fd.get("reportBrandName") ?? "").trim();
  const reportColor = String(fd.get("reportColor") ?? "").trim();
  if (reportBrandName.length < 2 || reportBrandName.length > 60) return { error: "Agency name must be 2 to 60 characters." };
  if (!/^#[0-9a-f]{6}$/i.test(reportColor)) return { error: "Pick a colour." };
  await repo().updateWorkspace(viewer.workspaceId, { reportBrandName, reportColor });
  revalidatePath("/dashboard/settings");
  return { saved: true };
}
