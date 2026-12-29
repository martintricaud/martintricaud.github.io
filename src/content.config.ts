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

// Root address of the media files: a Cloudflare R2 bucket. It must end with a slash.
export const mediaRoot = 'https://media.martintricaud.com/';

// 'pocket-call/cover.jpg' becomes 'https://media.martintricaud.com/pocket-call/cover.jpg'.
// A full address is returned unchanged. The gallery shows a file from another site only if the
// Cloudflare image settings of martintricaud.com allow that site as a source.
function mediaUrl(_path: string) {
  return new URL(_path, mediaRoot).href;
}

// One image or video of a project: its path in the bucket, and a sentence that describes it.
const medium = z.strictObject({
  url: z.string().min(1).transform(mediaUrl),
  description: z.string(),
});

// One address of a project, shown as a badge. `label` is the text of the badge.
// When `label` is left out, the page shows the address without its scheme.
const link = z.strictObject({
  url: z.url(),
  label: z.string().default(''),
});

// Folder of the project notes: the "projets" folder of the Obsidian vault. Its path is set in
// .env as PROJECTS_DIR=/path/to/projets. Git ignores .env, so the path stays out of the public repo.
const projectsDir = import.meta.env.PROJECTS_DIR;
if (!projectsDir) {
  throw new Error('PROJECTS_DIR is not set. Add the line PROJECTS_DIR=/path/to/projets to .env.');
}

// YAML reads a field written without a value (`title:`) as null. This function removes such fields,
// so that each one counts as left out and gets its default value.
function withoutEmptyFields(_header: unknown) {
  if (typeof _header !== 'object' || _header === null) return _header;
  return Object.fromEntries(Object.entries(_header).filter(([, _value]) => _value !== null));
}

// One file per project. The body is the description shown when the entry is opened.
// Every field has a default value, used when the header leaves the field out or leaves it empty:
// '' for text, [] for a list, 0 for a number, 30 September 1992 for a date, 'draft' for the status.
const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: projectsDir }),
  schema: z.preprocess(withoutEmptyFields, z.strictObject({
    title: z.string().default(''),
    status: z.enum(['released', 'in progress', 'draft']).default('draft'),
    links: z.array(link).default([]),
    'date-started': date.default(defaultDate),
    'end-date': date.default(defaultDate),
    'release-dates': z.array(date).default([]),
    media: z.array(medium).default([]),
  })),
});

export const collections = { home, projects };
