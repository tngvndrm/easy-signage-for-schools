import { fetchPhoto } from "@/lib/drive";

/**
 * One photo from a slideshow folder, fetched with the service account so the
 * folder never has to be public. Screens cache it for a day: a photo's id
 * never points at different content.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const photo = await fetchPhoto(id);
    if (!photo?.body) return new Response("Not found", { status: 404 });
    return new Response(photo.body, {
      headers: {
        "Content-Type": photo.headers.get("content-type") ?? "image/jpeg",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch (error) {
    console.error(`[drive] photo ${id} could not be fetched`, error);
    return new Response("Unavailable", { status: 502 });
  }
}
