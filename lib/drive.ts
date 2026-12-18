import { GoogleAuth } from "google-auth-library";

/**
 * Photo slideshows from a Google Drive folder.
 *
 * Staff paste a folder's Share link where a big slide's image would go; the
 * board lists the folder's images with the service account and serves them
 * itself (`/api/photo/<id>`), so the folder stays private — shared with the
 * service account like the sheet, never "anyone with the link".
 */

const DRIVE_API = "https://www.googleapis.com/drive/v3/files";

/** How long a folder's listing is reused before Drive is asked again. */
const LISTING_TTL_MS = 15 * 60_000;
/** A thumbnail link lasts hours; reuse it well within that. */
const THUMB_TTL_MS = 60 * 60_000;
/** Photos per folder — a slideshow, not an archive. */
const MAX_PHOTOS = 100;
/** Width of the rendition served to the screens. */
const PHOTO_SIZE = 1920;

const FOLDER_ID = /\/drive\/(?:u\/\d+\/)?folders\/([\w-]{10,})/;
const PHOTO_ID = /^[\w-]{20,}$/;

/** The folder id in a Drive folder link, or null for anything else. */
export function driveFolderId(raw: string): string | null {
  return raw.trim().match(FOLDER_ID)?.[1] ?? null;
}

export function isPhotoId(id: string): boolean {
  return PHOTO_ID.test(id);
}

// Its own client: the sheet's is scoped to spreadsheets only.
let auth: GoogleAuth | null = null;

async function authHeader(): Promise<{ Authorization: string }> {
  auth ??= new GoogleAuth({
    scopes: ["https://www.googleapis.com/auth/drive.readonly"],
  });
  const client = await auth.getClient();
  const token = await client.getAccessToken();
  return { Authorization: `Bearer ${token.token}` };
}

async function driveGet<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: await authHeader(), cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Drive API ${res.status}: ${await res.text()}`);
  }
  return (await res.json()) as T;
}

type DriveFile = { id: string; mimeType: string; thumbnailLink?: string };

const listings = new Map<string, { at: number; ids: string[] }>();
const thumbs = new Map<string, { at: number; link: string }>();

function rememberThumb(file: DriveFile, now: number) {
  if (file.thumbnailLink) thumbs.set(file.id, { at: now, link: file.thumbnailLink });
}

async function listFolder(folderId: string): Promise<string[]> {
  const now = Date.now();
  const cached = listings.get(folderId);
  if (cached && now - cached.at < LISTING_TTL_MS) return cached.ids;

  const params = new URLSearchParams({
    q: `'${folderId}' in parents and mimeType contains 'image/' and trashed = false`,
    fields: "files(id,mimeType,thumbnailLink)",
    pageSize: String(MAX_PHOTOS),
    orderBy: "createdTime",
    supportsAllDrives: "true",
    includeItemsFromAllDrives: "true",
  });
  const json = await driveGet<{ files?: DriveFile[] }>(`${DRIVE_API}?${params}`);
  const files = json.files ?? [];
  files.forEach((f) => rememberThumb(f, now));
  const ids = files.map((f) => f.id);
  listings.set(folderId, { at: now, ids });
  return ids;
}

/** A small seeded PRNG, so a day's order is the same on every screen. */
function seeded(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

export function shuffled<T>(items: T[], seed: string): T[] {
  const out = [...items];
  const random = seeded(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The folder's photos as board URLs, shuffled per `seed` (the day). Any
 * failure — folder not shared, Drive API off, no network — is logged and
 * gives an empty list, so the slide falls back to text on the brand colour.
 */
export async function listFolderPhotos(
  folderId: string,
  seed: string,
): Promise<string[]> {
  try {
    const ids = await listFolder(folderId);
    return shuffled(ids, `${seed}:${folderId}`).map((id) => `/api/photo/${id}`);
  } catch (error) {
    console.error(`[drive] folder ${folderId} could not be listed`, error);
    return [];
  }
}

async function thumbnailLink(id: string): Promise<string | null> {
  const now = Date.now();
  const cached = thumbs.get(id);
  if (cached && now - cached.at < THUMB_TTL_MS) return cached.link;

  const file = await driveGet<DriveFile>(
    `${DRIVE_API}/${id}?fields=id,mimeType,thumbnailLink&supportsAllDrives=true`,
  );
  // Only images leave through this route, whatever else is shared with us.
  if (!file.mimeType.startsWith("image/")) return null;
  rememberThumb(file, now);
  return file.thumbnailLink ?? `${DRIVE_API}/${id}?alt=media&supportsAllDrives=true`;
}

/**
 * Fetch one photo at screen size with the service account's access. Drive's
 * thumbnail rendition is resized on Google's side, so a 5 MB phone photo
 * reaches the Pi as a few hundred kB.
 */
export async function fetchPhoto(id: string): Promise<Response | null> {
  if (!isPhotoId(id)) return null;
  const link = await thumbnailLink(id);
  if (!link) return null;
  const sized = link.replace(/=s\d+(-[\w-]+)?$/, `=s${PHOTO_SIZE}`);
  const res = await fetch(sized, { headers: await authHeader(), cache: "no-store" });
  if (!res.ok) {
    // An expired link: forget it so the next request asks Drive afresh.
    thumbs.delete(id);
    return null;
  }
  const type = res.headers.get("content-type") ?? "";
  return type.startsWith("image/") ? res : null;
}
