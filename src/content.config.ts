import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Closed list: a tag absent from this list fails the build.
const tag = z.enum(['article', 'demo', 'texte', 'musique', 'Photographie', 'software']);

// Single entry: src/content/home.md. The header holds page-level text, the body is the bio.
const home = defineCollection({
  loader: glob({ pattern: 'home.md', base: './src/content' }),
  schema: z.strictObject({
    menu: z.array(z.strictObject({ label: z.string().min(1), href: z.string().min(1) })),
    projectsTitle: z.string().min(1),
  }),
});

// One file per titled section. The file name is the section's HTML id.
const sections = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/sections' }),
  schema: z.strictObject({
    title: z.string().min(1),
    order: z.number().int(),
  }),
});

// One file per project. The body is the description shown when the entry is opened.
const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/projects' }),
  schema: z.strictObject({
    title: z.string().min(1),
    year: z.number().int().optional(),
    tags: z.array(tag),
    order: z.number().int(),
  }),
});

export const collections = { home, sections, projects };
