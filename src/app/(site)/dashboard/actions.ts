"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentWorkspaceId, repo } from "@/lib/data";
import { formValues, parseProjectForm, type FieldErrors, type ProjectFormValues } from "@/lib/data/validation";
import { getPlan } from "@/lib/plans";

export interface ProjectFormState {
  values: ProjectFormValues;
  errors: FieldErrors;
}

async function workspaceContext(excludeProjectId?: string) {
  const workspaceId = await currentWorkspaceId();
  const workspace = await repo().getWorkspace(workspaceId);
  if (!workspace) throw new Error("Workspace not found.");
  const projects = await repo().listProjects(workspaceId);
  const others = projects.filter((p) => p.id !== excludeProjectId);
  const usage = {
    keywords: others.reduce((n, p) => n + p.keywords.length, 0),
    prompts: others.reduce((n, p) => n + p.prompts.length, 0),
  };
  return { workspaceId, plan: getPlan(workspace.plan), projects, usage };
}

/** Load a project only if it belongs to the caller's workspace. */
async function ownedProject(projectId: string) {
  const workspaceId = await currentWorkspaceId();
  const project = await repo().getProject(projectId);
  if (!project || project.workspaceId !== workspaceId) throw new Error("Client not found.");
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
  await ownedProject(projectId);
  const { plan, usage } = await workspaceContext(projectId);
  const parsed = parseProjectForm(values, plan, usage);
  if (!parsed.ok) return { values, errors: parsed.errors };

  await repo().updateProject(projectId, parsed.input);
  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/${projectId}`);
  redirect(`/dashboard/${projectId}`);
}

export async function deleteProject(projectId: string): Promise<void> {
  await ownedProject(projectId);
  await repo().deleteProject(projectId);
  revalidatePath("/dashboard");
  redirect("/dashboard");
}

export interface BrandingState {
  error?: string;
  saved?: boolean;
}

export async function updateBranding(_prev: BrandingState, fd: FormData): Promise<BrandingState> {
  const workspaceId = await currentWorkspaceId();
  const reportBrandName = String(fd.get("reportBrandName") ?? "").trim();
  const reportColor = String(fd.get("reportColor") ?? "").trim();
  if (reportBrandName.length < 2 || reportBrandName.length > 60) return { error: "Agency name must be 2 to 60 characters." };
  if (!/^#[0-9a-f]{6}$/i.test(reportColor)) return { error: "Pick a colour." };
  await repo().updateWorkspace(workspaceId, { reportBrandName, reportColor });
  revalidatePath("/dashboard/settings");
  return { saved: true };
}
