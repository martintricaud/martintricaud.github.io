import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Calendar date written as YYYY-MM-DD, with or without quotes. Any other format fails the build.
// YAML turns an unquoted date into a Date object and leaves a quoted one as a string; both become a Date.
const date = z.union([z.date(), z.iso.date().pipe(z.coerce.date())]);

// Value of a project date field that the header leaves out.
const defaultDate = new Date('1992-09-30');

// Single entry: src/content/home.md. The body is the bio. The header has no field.
const home = defineCollection({
  loader: glob({ pattern: 'home.md', base: './src/content' }),
  schema: z.strictObject({}),
});

// One file per project. The body is the description shown when the entry is opened.
// Every field has a default value, used when the header leaves the field out:
// '' for text, [] for a list, 0 for a number, 30 September 1992 for a date, 'draft' for the status.
const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/projects' }),
  schema: z.strictObject({
    title: z.string().default(''),
    status: z.enum(['released', 'in progress', 'draft']).default('draft'),
    link: z.union([z.literal(''), z.url()]).default(''),
    'date-started': date.default(defaultDate),
    'end-date': date.default(defaultDate),
    'release-dates': z.array(date).default([]),
  }),
});

export const collections = { home, projects };
