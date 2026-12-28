/** Moves what a visitor made before signing up into their account. */
import { browserProjects, forgetBrowserProject, type KeyValue } from "@/lib/browser/projects";
import type { ProjectRows } from "./projects";

export async function adopt(storage: KeyValue, rows: ProjectRows): Promise<void> {
  for (const project of browserProjects(storage)) {
    // Forgotten only once the account has it.
    await rows.adopt(project);
    forgetBrowserProject(storage, project.id);
  }
}
