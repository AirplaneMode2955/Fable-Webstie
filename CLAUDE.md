# Website V3 (motion rebuild)

The animation-heavy rebuild of jettiverson.com, and now the live site:
jettiverson.com is served by the `fable-website` Vercel project, which deploys
from this repo's `main` branch. `AirplaneMode2955/Website-V2` is the old site
and no longer serves the domain.

- Motion primitives: `src/components/motion/primitives.tsx` (SplitText,
  ScrollText, Parallax, ImageReveal, Magnetic, VelocityMarquee,
  HorizontalScroll, StickyStack, Counter, Stagger).
- Shell: `src/components/shell/` (Lenis smooth scroll, scroll progress,
  preloader), `Nav.tsx`, `Footer.tsx`, `PageTransition.tsx`.
- Mouse pointer: circle cursors set in CSS (`--cursor-ring`,
  `--cursor-ring-active` in `src/app/globals.css`). No JS follower.
- Home sections: `src/components/home/HomeSections.tsx`.
- Inner-page banner: `src/components/PageHero.tsx`.
- Every effect must keep a static fallback for `prefers-reduced-motion`.
- Verify with `npx tsc --noEmit`, `npm test`, `npm run build`.
- Icons: the font holds only the names in `src/lib/iconNames.json`. To use a new
  icon, add it there and run `npm run icons`. Never link the full Google font (4 MB).
- New article or case study: run `node scripts/generate-og-pages.mts <local url> <slug>`
  for its share image (a test checks), and use `pageMeta` from `src/lib/seo.ts` for metadata.
- Case studies can carry a `chart`, `flow`, `image` or `quote` (`src/lib/caseStudies.ts`). Real
  numbers and real quotes only, and no client names or policy data in screenshots.
- Clicks worth counting go through `src/lib/track.ts` (live domain only).
- Markup that differs under reduced motion uses `useReducedMarkup`, never `useReducedMotion`.
- Speed: never animate `filter: blur()` or put it on a moving element.
