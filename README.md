# kws-rack-portfolio

This is my portfolio site. My name fills the page, and my server rack comes up through the middle of it. Scroll to go down the rack. Each drive is a project.

**Live:** [jasonchigabatia.com](https://jasonchigabatia.com)

![The rack](web/public/og.jpg)

## Stack

The site uses React 19, TypeScript, Vite, GSAP, Lenis, three.js and MDX. Vercel hosts it.

## How it works

- **The name.** The letters are a blend of the narrowest and the widest cut of the Archivo font. Thus the strokes stay correct when the letters become narrow (`src/lib/nameShape.ts`).
- **The scroll.** On wide screens, the scroll position moves the rack (`src/hooks/useScene.ts`). On phones, the site is a usual page.
- **The 3D rack.** three.js draws the rack behind the flat rack, with surfaces from my real rack (`src/lib/rack3d`). The links, the text and the lights stay in the page. Without WebGL, the flat rack shows.
- **The boot screen.** Eight cables go into a switch while the site loads (`src/components/Loader.tsx`, `src/lib/patchbay.ts`).
- **The hops.** After the boot screen, the parts that open a project hop at irregular times (`src/lib/hops.ts`).
- **The switch.** The switch ports are the menu. A packet goes down the cable to the shelf that you selected (`src/components/Cables.tsx`).
- **The lights.** The faders of the mixer change the colors of the page, as [decibulb](https://github.com/agulam-coco/decibulb) does in my room (`src/lib/lights.ts`).
- **The tokens.** Each project has a 3D token that turns. The selected light gives its colors, and dots make its shadows (`src/lib/tokens`).
- **The approval.** The Watch My Tokens screen asks before it changes the lights. Push "approve" to change the lights and open the write-up.
- **The write-ups.** Each project has a write-up in `src/content/projects`.

All the paths in this file start in the `web` folder.

## Folders

| Folder | Contents |
| --- | --- |
| `src/pages` | One component for each page |
| `src/components` | The rack, its units, the boot screen and the text beside the rack |
| `src/hooks` | The scroll, the 3D rack and the focus |
| `src/lib` | The lights, the cables, the 3D code and other shared code |
| `src/data` | The projects, the links, the jobs and the letter shapes |
| `src/content/projects` | The write-ups |
| `src/styles` | The CSS files |
| `public` | The images, the videos, the resume and the icons |
| `scripts` | The tools that make files for the site |
| `tests` | The Playwright tests |

## Run it

```bash
cd web
npm install
npm run dev
```

## Commands

Run these commands in the `web` folder.

| Command | Function |
| --- | --- |
| `npm run dev` | Starts the development server |
| `npm run build` | Checks the types and makes the production build |
| `npm run lint` | Checks the code with Oxlint |
| `npm run test:site` | Tests the site on a desktop and on a phone |
| `npm run test:external` | Tests the links to other sites |
| `npm run glyphs` | Makes the letter shapes of the name again (it needs Python) |
| `npm run build:artifact` | Makes a private copy of the site for a claude.ai artifact |
| `node scripts/boot-picture.mjs` | Makes the still picture of the boot screen again (the file gives the steps) |

## Add a project

1. Add the project to `src/data/projects.ts`.
2. Write the story in `src/content/projects/<id>.mdx`.
3. Add a port to `src/data/site.ts`.
4. Add the cable to `TOP_ENTRY` and `STAGE_CABLES` in `src/components/Cables.tsx`.
5. Add a token to `makers` in `src/lib/tokens/models.ts`.
6. If the project is on the Builds shelf, add its device to `src/components/units/BuildsShelf.tsx`.
7. Add the page to `public/sitemap.xml`.
8. Add the project to `tests/expected.ts`.
9. Run the tests.

## Credits

The rack on this site is a copy of my real rack. That rack is a 3D-printed [KWS Rack v2](https://makerworld.com/en/models/2139130), and Ilan Kushnir designed it.
