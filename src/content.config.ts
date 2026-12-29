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

// Kind of a medium. The gallery shows pictures and videos with different markup.
export enum MediumKind {
  Picture = 'picture',
  Video = 'video',
}

// A file with one of these extensions is a video. Any other file is a picture.
const videoExtension = /\.(mov|mp4|m4v|webm)$/i;

// Cloudflare answers this address with the width and height of the picture, in pixels,
// instead of the picture itself.
function dimensionsUrl(_url: string) {
  return `${mediaRoot}cdn-cgi/image/format=json/${_url}`;
}

const dimensions = z.object({ width: z.number(), height: z.number() });

async function fetchDimensions(_address: string) {
  const response = await fetch(_address, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
  return dimensions.parse(await response.json());
}

// One image or video of a project: its path in the bucket, and a sentence that describes it.
// A picture also gets its width and height, so that the page can reserve its size before it loads.
// Astro stores the result between builds, so the dimensions are fetched again only when the note
// changes. A failed lookup fails the build, because a picture stored without dimensions would
// stay without them until its note changes.
const medium = z
  .strictObject({
    url: z.string().min(1).transform(mediaUrl),
    description: z.string(),
  })
  .transform(async (_medium, _context) => {
    if (videoExtension.test(_medium.url)) return { kind: MediumKind.Video as const, ..._medium };
    const address = dimensionsUrl(_medium.url);
    try {
      return { kind: MediumKind.Picture as const, ..._medium, ...(await fetchDimensions(address)) };
    } catch (_error) {
      const cause = _error instanceof Error ? _error.message : String(_error);
      _context.addIssue({ code: 'custom', message: `Cannot read the dimensions at ${address}: ${cause}` });
      return z.NEVER;
    }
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
