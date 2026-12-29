import type { ComponentType } from "react";
import type { Project } from "../data/projects";

// Every write-up in content/projects, loaded only when you open it.
// (Kept out of data/projects.ts because import.meta.glob only works in Vite,
// and scripts/previews.ts imports that file from plain Node.)
type Loader = () => Promise<{ default: ComponentType }>;
const files: Record<string, Loader | undefined> = import.meta.glob<{ default: ComponentType }>("../content/projects/*.mdx");

export const loadWriteup = (id: string) => files[`../content/projects/${id}.mdx`];
export const hasWriteup = (p: Project) => !!loadWriteup(p.id);
