# satsuma.studio

The website of Satsuma Studio. Next.js, hosted on Netlify: a push to `main` publishes.

```bash
npm install
npm run dev
```

| Where | What |
| --- | --- |
| `app/(landing)/`, `components/landing/`, `styles/landing.css` | The landing page: one screen, no scrolling |
| `lib/letter-physics.ts`, `lib/loose-letters.ts`, `lib/letters.ts` | The loose letters of the logo: how they move, the arrival, their outlines |
| `app/api/enquiry/` | Passes an enquiry on. Until its settings exist (`.env.example`), the form opens a prepared email instead |
| `app/privacy/` | Privacy |

Geist is used under the SIL Open Font License, in `public/assets/fonts`. All other content © Standard Practice Group Ltd.
