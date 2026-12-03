import { z } from "zod";
import type { Brand } from "@/lib/domain/types";
import { hostOf } from "@/lib/domain/visibility";
import type { Plan } from "@/lib/plans";
import type { ProjectInput } from "./repository";

export const COUNTRIES = [
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" },
  { code: "AU", name: "Australia" },
  { code: "FR", name: "France" },
  { code: "DE", name: "Germany" },
  { code: "ES", name: "Spain" },
  { code: "MA", name: "Morocco" },
  { code: "AE", name: "United Arab Emirates" },
] as const;

export const LANGUAGES = [
  { code: "en", name: "English" },
  { code: "fr", name: "French" },
  { code: "es", name: "Spanish" },
  { code: "de", name: "German" },
  { code: "ar", name: "Arabic" },
] as const;

export type FieldErrors = Partial<Record<keyof ProjectFormValues | "form", string>>;

/** Raw text values as the form sends them; also used to refill the form. */
export interface ProjectFormValues {
  name: string;
  brandName: string;
  domain: string;
  aliases: string;
  competitors: string;
  country: string;
  language: string;
  keywords: string;
  prompts: string;
}

export function formValues(fd: FormData): ProjectFormValues {
  const get = (k: string) => String(fd.get(k) ?? "");
  return {
    name: get("name"),
    brandName: get("brandName"),
    domain: get("domain"),
    aliases: get("aliases"),
    competitors: get("competitors"),
    country: get("country"),
    language: get("language"),
    keywords: get("keywords"),
    prompts: get("prompts"),
  };
}

export function projectToFormValues(p: ProjectInput): ProjectFormValues {
  return {
    name: p.name,
    brandName: p.brand.name,
    domain: p.brand.domain,
    aliases: (p.brand.aliases ?? []).join(", "),
    competitors: p.competitors.map((c) => `${c.name}, ${c.domain}`).join("\n"),
    country: p.country,
    language: p.language,
    keywords: p.keywords.join("\n"),
    prompts: p.prompts.join("\n"),
  };
}

const lines = (s: string) => [...new Set(s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))];

const domainSchema = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const h = hostOf(v);
    if (!h || !h.includes(".")) {
      ctx.addIssue({ code: "custom", message: "Enter a domain like example.com." });
      return z.NEVER;
    }
    return h;
  });

const schema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(80),
  brandName: z.string().trim().min(2, "Brand name is required.").max(80),
  domain: domainSchema,
  aliases: z.string().max(400),
  competitors: z.string().max(4000),
  country: z.enum(COUNTRIES.map((c) => c.code) as [string, ...string[]], { message: "Pick a country." }),
  language: z.enum(LANGUAGES.map((l) => l.code) as [string, ...string[]], { message: "Pick a language." }),
  keywords: z.string().max(60000),
  prompts: z.string().max(30000),
});

export interface ParsedProject {
  ok: true;
  input: ProjectInput;
}
export interface InvalidProject {
  ok: false;
  errors: FieldErrors;
}

/**
 * Validate the add/edit client form. `usage` is what the workspace already uses
 * outside this project, so plan limits apply across all its projects.
 */
export function parseProjectForm(
  values: ProjectFormValues,
  plan: Plan,
  usage: { keywords: number; prompts: number },
): ParsedProject | InvalidProject {
  const res = schema.safeParse(values);
  const errors: FieldErrors = {};
  if (!res.success) {
    for (const issue of res.error.issues) {
      const key = issue.path[0] as keyof ProjectFormValues;
      errors[key] ??= issue.message;
    }
    return { ok: false, errors };
  }
  const v = res.data;

  const competitors: Brand[] = [];
  for (const [i, line] of lines(v.competitors).entries()) {
    const [name, domain] = line.split(",").map((s) => s.trim());
    const host = domain ? hostOf(domain) : null;
    if (!name || !host || !host.includes(".")) {
      errors.competitors = `Line ${i + 1}: write "Name, domain.com".`;
      break;
    }
    competitors.push({ name, domain: host });
  }
  if (competitors.length > 10) errors.competitors = "Up to 10 competitors per client.";

  const keywords = lines(v.keywords);
  const prompts = lines(v.prompts);
  if (keywords.some((k) => k.length > 120)) errors.keywords = "Keep each keyword under 120 characters.";
  if (prompts.some((p) => p.length > 300)) errors.prompts = "Keep each prompt under 300 characters.";
  if (usage.keywords + keywords.length > plan.trackedKeywords) {
    errors.keywords = `Your ${plan.name} plan tracks up to ${plan.trackedKeywords} keywords in total (${usage.keywords} used by other clients).`;
  }
  if (usage.prompts + prompts.length > plan.aiPrompts) {
    errors.prompts = `Your ${plan.name} plan tracks up to ${plan.aiPrompts} AI prompts in total (${usage.prompts} used by other clients).`;
  }
  if (prompts.length === 0 && keywords.length === 0) errors.keywords = "Add at least one keyword or prompt.";
  if (Object.keys(errors).length) return { ok: false, errors };

  const aliases = v.aliases.split(",").map((a) => a.trim()).filter(Boolean);
  return {
    ok: true,
    input: {
      name: v.name,
      brand: { name: v.brandName, domain: v.domain, ...(aliases.length ? { aliases } : {}) },
      competitors,
      country: v.country,
      language: v.language,
      keywords,
      prompts,
    },
  };
}
