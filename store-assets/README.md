# Play Store assets

Made from the real app (Chromium, 360×640 at 3×) and the NumanX design system.
Regenerate with `npm run build`, `npx vite preview --port 4173`, then `node scripts/capture-screens.mjs --only store`.

| File | Use in Play Console |
| --- | --- |
| `feature-graphic-1024x500.png` | Feature graphic (required, 1024×500) |
| `phone-1-menu.png` … `phone-6-night.png` | Phone screenshots (1080×1920, 9:16); 6 shows the free Night look |
| `../public/pwa-512x512.png` | App icon (512×512) |

Privacy policy: `public/privacy.html`. Play needs a public URL, so host it (for example on
numanxstudio.com or GitHub Pages) and paste that URL into the Play Console.

Suggested short description (80 characters max):
"Place pieces, clear rows and columns, beat your best. Offline, no account."
