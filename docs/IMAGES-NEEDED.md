# Images the portfolio needs

Real screenshots replace the generated placeholder covers. Everything is a
**screenshot of the running project** — not a mockup.

## Spec (all of them)
- **Format:** JPG (or WebP), under ~150 KB each.
- **Size:** 1440×900 (16:10). Anything between 1.4:1 and 1.7:1 works; the card crops to fit.
- **Content:** the app at its best moment, real data, browser chrome cropped out,
  no personal info (emails, tokens, phone numbers). Desktop apps/terminals: the
  window only. Android apps: one phone screenshot centred on a plain paper
  (`#F2F0E9`) background, or a side-by-side of two screens.
- **Save as:** `public/images/projects/<slug>.jpg`

## Already done
`equialert`, `retroos` (reused from the case studies).

## Priority 1 — the wheel's first stops
| File | What to capture |
| --- | --- |
| `projectnova.jpg` | The 3D shader hero of projectnova.s.gy/nova |
| `stocks-api.jpg` | The FastAPI `/docs` (Swagger) page with an indicators endpoint expanded |
| `awssahe.jpg` | The home page of awssahe.in |
| `multi-file-conversion.jpg` | The converter with a few files queued and format suggestions showing |

## Priority 2
| File | What to capture |
| --- | --- |
| `friday.jpg` | The assistant window / terminal mid-conversation |
| `floatchat-sahe.jpg` | A chat answer with an ARGO float plot |
| `ai-study-assistant.jpg` | A summary + generated quiz |
| `expense-tracker.jpg` | The charts screen (phone) |
| `event-management-hub.jpg` | The events list (phone) |

## Priority 3
`qr-display-hologram.jpg`, `uppalapati-farms-ghee.jpg`, `lgc-official-website.jpg`
(only if you have an old screenshot; the site is offline).

## Case-study extras (only for the projects getting a write-up)
1600×1000 JPG at `public/images/case-studies/<slug>.jpg` — one for each of
`stocks-api`, `projectnova`, `retroos` (second view).

## Optional
- A custom **1200×630** social preview at `public/images/og-image.jpg`
  (name + role on the blueprint paper). A crop of the campus photo is used now.

When a file is in place, add its slug to `REAL_COVERS` in `src/data/projects.ts`
(or tell me and I'll do it).
