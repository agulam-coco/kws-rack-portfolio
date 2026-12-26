# kws-rack-portfolio

My portfolio site. My name fills the page, and my server rack pushes through the middle of it. Scroll to go down the rack. Each drive is a project.

**Live:** [jasonchigabatia.com](https://jasonchigabatia.com)

![The rack](web/public/og.jpg)

## Stack

React 19, TypeScript, Vite, GSAP, Lenis, three.js, MDX. Hosted on Vercel.

## How it works

- The letters are cut from Archivo at its narrowest and widest, and blended in between, so they squeeze without being squashed (`src/lib/nameShape.ts`, `npm run glyphs`).
- On wide screens, scrolling moves the rack (`src/hooks/useScene.ts`). On phones it's a normal page.
- The rack is drawn in 3D over the plain one, with matte surfaces copied from my real rack (`src/lib/rack3d`). Links, labels and lights stay in the page, and without WebGL the flat rack shows.
- After the boot screen, everything you can open on the rack hops at uneven times (`src/lib/hops.ts`).
- The switch ports work as nav, and a packet runs down the cable to the shelf you picked.
- The Watch My Tokens screen asks before it changes the lights. Press approve and it does, then opens the write-up.
- The mixer's faders change the light, the way [decibulb](https://github.com/agulam-coco/decibulb) does in my room (`src/lib/lights.ts`).
- Each project has a spinning 3D token, colored by the light that is on and shaded with printed dots (`src/lib/tokens`).
- Each project has a write-up in `web/src/content/projects/*.mdx`.

## Run it

```bash
cd web
npm install
npm run dev
```

## Credits

The rack is based on my real one, a 3D-printed [KWS Rack v2](https://makerworld.com/en/models/2139130) designed by Ilan Kushnir.
