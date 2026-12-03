import Link from "next/link";
import { ProjectForm } from "@/components/ProjectForm";
import { createProject } from "../actions";

export const metadata = { title: "Add a client · Searchlight" };

const EMPTY = { name: "", brandName: "", domain: "", aliases: "", competitors: "", country: "US", language: "en", keywords: "", prompts: "" };

export default function NewProjectPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-8">
      <Link href="/dashboard" className="text-sm text-slate-500 hover:text-slate-800">← All clients</Link>
      <h1 className="text-2xl font-semibold mt-1 mb-6">Add a client site</h1>
      <ProjectForm action={createProject} initial={EMPTY} submitLabel="Add client" />
    </div>
  );
}
