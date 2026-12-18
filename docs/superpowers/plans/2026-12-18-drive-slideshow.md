# Drive-folder Slideshow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Drive-folder link in Mededelingen → Afbeelding turns a big slide's image into a cross-fading slideshow of that folder's photos.

**Architecture:** The message reader recognises a folder link, lists the folder's images through the Drive API with the existing service account (cached 15 min), and puts `/api/photo/<id>` URLs on the message. That route fetches a ~1920 px rendition with the service account and serves it with long cache headers, so the folder stays private. `BigSlide` renders a `Slideshow` component wherever it rendered the single image.

**Tech Stack:** Next.js 16 app router, React 19, Tailwind 4, `google-auth-library`, Drive API v3.

**Spec:** `docs/superpowers/specs/2026-12-18-drive-slideshow-design.md`

## Global Constraints

- No new dependencies. The repo has no test runner; verification is `npm run typecheck`, `npm run build`, and the demo board in the browser.
- Default seconds per photo: 6. Max 100 photos per folder. Folder listing cached 15 minutes. Only images directly in the folder (`mimeType contains 'image/'`, not trashed).
- Any folder failure (not shared, empty, API off) yields no photos, and the slide falls back to the existing no-image treatment. Never throw out of `readMessages` for this.
- `imageUrl` is set to the first photo, so mobile, `bigSlideTone` and `cover` keep working unchanged.

## Review Focus

- Folder shared with the service account but Drive API not enabled → 403; logged once per listing, slide shows text on brand colour.
- A folder with one photo → no crossfade timer, just the photo.
- Periodic burst re-mounts `BigSlide` every few minutes → slideshow continues from where it stopped (module-level position keyed by message id).
- `/api/photo/<id>` with a non-image or unknown id → 404, never streams a non-image file.
- Phone photos of several MB → served as the 1920 px thumbnail rendition, not the original.

---

### Task 1: Drive folder reader

**Files:** Create `lib/drive.ts`; modify `lib/sheets.ts` (export `driveFolderId`), `lib/messages.ts`, `lib/types.ts`.

**Interfaces:**
- Produces: `driveFolderId(raw: string): string | null` (matches `/drive/folders/<id>` and `/drive/u/N/folders/<id>`), `listFolderPhotos(folderId: string, seed: string): Promise<string[]>` returning `/api/photo/<id>` URLs shuffled deterministically by `seed` (`today + folderId`), `fetchPhoto(id: string): Promise<Response | null>`.
- `BoardMessage.slideshow?: string[]` (two or more URLs; with one photo only `imageUrl` is set).

- [ ] Drive auth: its own `GoogleAuth` with scope `https://www.googleapis.com/auth/drive.readonly`. Listing: `files.list` with `q`, `fields=files(id,mimeType)`, `pageSize=100`, `orderBy=createdTime`, `supportsAllDrives=true`, `includeItemsFromAllDrives=true`.
- [ ] In `readMessages`, when Afbeelding is a folder link, resolve folders in parallel after the row loop; failures log `[drive]` and give `[]`.
- [ ] Typecheck passes. Commit.

### Task 2: Photo route

**Files:** Create `app/api/photo/[id]/route.ts`.

- [ ] Validate id against `/^[\w-]{20,}$/`, else 404.
- [ ] `fetchPhoto`: `files.get?fields=mimeType,thumbnailLink`; non-image → null. Fetch `thumbnailLink` with `=s\d+` replaced by `=s1920` and the bearer token; fall back to `?alt=media` if that fails.
- [ ] Respond with the image bytes, its content type, `Cache-Control: public, max-age=86400`. Commit.

### Task 3: Slideshow component and timing

**Files:** Create `components/Slideshow.tsx`; modify `components/BigSlide.tsx`, `components/BoardShell.tsx`, `lib/types.ts` (`BoardTiming.slideshowSec`), `lib/settings.ts` (column `Slideshow Time`, aliases `slideshowtime, slideshow, fototijd, diavoorstelling`; range to `A1:N30`), `lib/board.ts` (default 6), `lib/demo-data.ts`, `public/demo-photo-{1,2,3}.svg`, `app/globals.css` if needed.

**Interfaces:**
- `Slideshow({ id, urls, seconds, className }: { id: string; urls: string[]; seconds: number; className: string })` — two stacked `<img>` crossfading (1 s opacity transition); next image preloaded before switching; position remembered in a module-level `Map<string, number>` by `id`.
- `BigSlide({ message, slideshowSec })`.

- [ ] Cover and poster layouts use `Slideshow` when `message.slideshow` has 2+ URLs.
- [ ] Demo: `demoBigSlidePreview` gets three demo photos with `cover: true`, so `?takeover=1` shows it.
- [ ] Typecheck, build, check `?takeover=1` in the browser (crossfade happens, no console errors). Commit.

### Task 4: Docs

**Files:** `README.md`, `docs/sheet-template/Settings.csv`, `docs/deploy-cloud.md` if it lists APIs to enable.

- [ ] README: folder link in Afbeelding, share folder with the service account, enable the Drive API, `Slideshow Time`, privacy note about Enkel op bord. Commit.
