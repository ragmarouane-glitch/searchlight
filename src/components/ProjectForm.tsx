"use client";

import { useActionState } from "react";
import type { ProjectFormState } from "@/app/(site)/dashboard/actions";
import { COUNTRIES, LANGUAGES, type ProjectFormValues } from "@/lib/data/validation";

type Action = (prev: ProjectFormState, fd: FormData) => Promise<ProjectFormState>;

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-indigo-500";

function Field({
  label, hint, error, children,
}: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      {hint && <span className="block text-xs text-slate-500 mb-1">{hint}</span>}
      <div className="mt-1">{children}</div>
      {error && <span role="alert" className="block text-sm text-rose-600 mt-1">{error}</span>}
    </label>
  );
}

export function ProjectForm({ action, initial, submitLabel }: { action: Action; initial: ProjectFormValues; submitLabel: string }) {
  const [state, formAction, pending] = useActionState(action, { values: initial, errors: {} });
  const v = state.values;
  const e = state.errors;

  return (
    <form action={formAction} className="space-y-5">
      {e.form && <p role="alert" className="rounded-lg bg-rose-50 text-rose-700 px-4 py-3 text-sm">{e.form}</p>}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Client name" hint="Shown in your dashboard and reports." error={e.name}>
          <input name="name" defaultValue={v.name} required className={input} />
        </Field>
        <Field label="Brand name" hint="The name AI engines would use." error={e.brandName}>
          <input name="brandName" defaultValue={v.brandName} required className={input} />
        </Field>
        <Field label="Website domain" error={e.domain}>
          <input name="domain" defaultValue={v.domain} required placeholder="example.com" className={input} />
        </Field>
        <Field label="Other names (optional)" hint="Comma-separated spellings or product names." error={e.aliases}>
          <input name="aliases" defaultValue={v.aliases} className={input} />
        </Field>
        <Field label="Country" error={e.country}>
          <select name="country" defaultValue={v.country || "US"} className={input}>
            {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Language" error={e.language}>
          <select name="language" defaultValue={v.language || "en"} className={input}>
            {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </Field>
      </div>

      <Field label="Competitors" hint='One per line: "Name, domain.com". Up to 10.' error={e.competitors}>
        <textarea name="competitors" defaultValue={v.competitors} rows={4} className={input} placeholder={"Helpwave, helpwave.com\nTicketNest, ticketnest.com"} />
      </Field>
      <Field label="Google keywords to track" hint="One per line." error={e.keywords}>
        <textarea name="keywords" defaultValue={v.keywords} rows={6} className={input} placeholder={"help desk software\nbest help desk for small business"} />
      </Field>
      <Field label="AI prompts to track" hint="Questions a customer would ask ChatGPT. One per line." error={e.prompts}>
        <textarea name="prompts" defaultValue={v.prompts} rows={4} className={input} placeholder="What is the best help desk software for a small business?" />
      </Field>

      <button type="submit" disabled={pending} className="rounded-lg bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
        {pending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
