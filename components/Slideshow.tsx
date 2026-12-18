"use client";

import { useEffect, useState } from "react";

/**
 * Where each slideshow stopped, by message id. A periodic Big Slide is
 * unmounted between bursts; remembering the place lets the next burst carry on
 * with new photos instead of opening on the same one every time.
 */
const positions = new Map<string, number>();

/**
 * Photos cross-fading in place. Only the photo fading out and the one fading
 * in are in the page (the next is preloaded off-page), so a folder of 100
 * photos doesn't ask a Raspberry Pi to decode 100 images at once.
 */
export function Slideshow({
  id,
  urls,
  seconds,
  className,
}: {
  id: string;
  urls: string[];
  seconds: number;
  className: string;
}) {
  const [broken, setBroken] = useState<Set<string>>(() => new Set());
  const shown = urls.filter((url) => !broken.has(url));
  const count = shown.length;
  const [index, setIndex] = useState(() => positions.get(id) ?? 0);
  // Nothing to fade from until the first change: the slide opens on a photo.
  const [moved, setMoved] = useState(false);

  const at = (offset: number) =>
    count ? shown[(((index + offset) % count) + count) % count] : "";
  const next = at(1);

  useEffect(() => {
    positions.set(id, index);
  }, [id, index]);

  useEffect(() => {
    if (count < 2) return;
    const timer = setInterval(() => {
      setIndex((i) => i + 1);
      setMoved(true);
    }, Math.max(2, seconds) * 1000);
    return () => clearInterval(timer);
  }, [count, seconds]);

  // Load the next photo ahead of its turn, so it fades in rather than pops.
  useEffect(() => {
    if (!next) return;
    const img = new Image();
    img.src = next;
  }, [next]);

  if (count === 0) return null;
  const current = at(0);
  const markBroken = (url: string) => () =>
    setBroken((b) => new Set(b).add(url));

  return (
    <>
      {moved && count > 1 && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={`out-${index}`}
          src={at(-1)}
          alt=""
          className={className}
        />
      )}
      {/* Re-keyed per turn so the fade-in replays; the old photo stays fully
          opaque underneath — fading both would dip through the background. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={`in-${index}`}
        src={current}
        alt=""
        onError={markBroken(current)}
        className={`${className} ${moved ? "animate-photo-in" : ""}`}
      />
    </>
  );
}
