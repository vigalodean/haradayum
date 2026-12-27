# haradayum

Side questing before the new year: a web app that turns one goal for 2027 into a 9 × 9 Harada board with pictures, then into daily habits.

Built from `../side-quest-execution-plan.md` and `../side-quest-design-system.html` (direction A, Halftone, with B's fill-in-the-blanks rationale sentence).

## What is in it

| Page | What it does |
| --- | --- |
| `/` | Today's Met painting, tinted in your accent, swept into dots or letters; the dots lean away from the cursor. Falls back to `public/artwork.json` |
| `/login` | Google sign-in through Supabase |
| `/board` | 81 boxes (73 stored; themes mirror into their blocks). 9 × 9 or 3 × 3, box size slider. Side panel with **Card** (rationale sentence; for actions: habit toggle, why, starting point, action items with reminders, `.ics` download), **Picture** (Pixabay search from the box's words, then its theme; own photo; tint, dots or original; zoom and crop) and **Box** (size, fill, text position and size, move, apply look to block, reset). Drag an action onto another to swap; drop a photo onto any box. Life-area picker and PNG export in five sizes |
| `/habits` | Month strip, a dot per day for each habit, future days locked. Guides you through the board first if it is not ready. Calendar and journal for the chosen day: text, photos, voice notes, "Done today" and "Also moved forward?" goals that tick the tracker |
| `/settings` | Accent colour wheel; lightness is fixed so every hue stays readable |

## Run it

```bash
npm install
npm run dev
```

With no `.env.local` the app runs in **demo mode**: no sign-in, and everything is saved in the browser (localStorage and IndexedDB). Picture search needs `PIXABAY_API_KEY` even in demo mode.

## Connect Supabase

1. Create a Supabase project. In the SQL editor, run `supabase/migrations/0001_init.sql` (tables, access rules, functions and the private `media` bucket), then `0002_corners.sql`.
2. Authentication → Providers → Google: add the client id and secret from Google Cloud. Add Supabase's callback address to the Google OAuth client.
3. Authentication → URL configuration: add `http://localhost:3000/auth/callback` and your Vercel address `https://<app>.vercel.app/auth/callback`.
4. Copy `.env.example` to `.env.local` and fill in the three values. Add the same values in Vercel.
5. While Google's consent screen is in testing mode, only listed testers can sign in. Publish it before you share the link.

## Checks

```bash
npm run lint
npm run build
npx playwright install chromium && npm run test:e2e   # the main loop, in demo mode
```

## Notes

- Next.js 16.5 with Cache Components: the Pixabay and Met lookups are cached for a day with `"use cache"`; `proxy.ts` refreshes the Supabase session and sends signed-out visitors to `/login`.
- The Pixabay key is only read on the server. The browser sends a box id and a Pixabay id; the server looks the picture up again and saves its own copy.
- Not built: PDF export (stretch item).
