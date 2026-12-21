/**
 * The school's time zone and locale: one source for the server and the screens.
 *
 * Server code reads `TIMEZONE` / `LOCALE` at runtime. A browser has no runtime
 * environment, so the screens' clock, lesson marker and standby hours read the
 * copy next.config.mjs bakes into the bundle at build time instead. `||` rather
 * than `??`, so a `TIMEZONE=` left blank falls back instead of making Intl throw.
 *
 * shortcut: the screens' copy is fixed at build time, so a TIMEZONE set only on
 * the running service (Cloud Run's --set-env-vars) moves the server but not the
 * screens; set it at build time too once a school outside Europe/Brussels uses this.
 */
export const TIMEZONE =
  process.env.TIMEZONE || process.env.NEXT_PUBLIC_TIMEZONE || "Europe/Brussels";
export const LOCALE =
  process.env.LOCALE || process.env.NEXT_PUBLIC_LOCALE || "nl-BE";

/**
 * "Donderdag 17 september", optionally with the year, in the school's zone and
 * language. Falls back to the bare `iso` for a date Intl can't format — a
 * `?date=2026-13-45` or a sheet typo must not take a whole tab down with it.
 */
export function dayLabel(iso: string, withYear = false): string {
  try {
    const label = new Intl.DateTimeFormat(LOCALE, {
      timeZone: TIMEZONE,
      weekday: "long",
      day: "numeric",
      month: "long",
      ...(withYear ? { year: "numeric" } : {}),
      // Noon UTC is the same calendar day in every zone a school sits in.
    }).format(new Date(`${iso}T12:00:00Z`));
    return label.charAt(0).toUpperCase() + label.slice(1);
  } catch {
    return iso;
  }
}
