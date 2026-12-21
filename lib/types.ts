/** Shape of everything the board needs, in one payload. */

import type { PupilData } from "./privacy";
import type { Slot } from "./schedule";
import type { BrandStyle } from "./style";

export type Substitution = {
  /** Display label for the period, e.g. "3" or "1 & 2". */
  period: string;
  /** Sort key: the first period number in the block. */
  periodStart: number;
  /** Every period the block covers — `[1, 2]` for "1 & 2". */
  periods: number[];
  klas: string;
  absent: string;
  /** Empty string means "not filled in yet" — rendered as an "Info volgt" chip. */
  substitute: string;
  lokaal: string;
  /** Optional task the class works on, e.g. "Zelfstudie". Empty when unset. */
  content: string;
};

export type BoardMessage = {
  id: string;
  title: string;
  body: string;
  /** Optional banner image (Cloud Storage URL). */
  imageUrl?: string;
  /**
   * Photos from a Drive folder, cross-faded in place of `imageUrl` (which holds
   * the first of them). Only set with two or more photos.
   */
  slideshow?: string[];
  /**
   * Full-bleed artwork: the image fills the whole card and the text sits over
   * it on a scrim, instead of the image being a side thumbnail. For fundraiser
   * posters and the like.
   */
  cover?: boolean;
  /**
   * Take over the whole screen, replacing the dashboard. `"periodic"` shows it
   * full-screen in short bursts every few minutes (the board stays visible
   * between); `"permanent"` holds it full-screen for the message's whole window
   * — for welcome-back / holiday messages where nothing else matters. Distinct
   * from `cover`, which only restyles the in-rotation card.
   */
  bigSlide?: "periodic" | "permanent";
  /** Seconds this item stays on screen in the rotation. */
  durationSec?: number;
  /**
   * Keep this notice off deployments that run `reduced` — the "Enkel op bord"
   * tick. A notice is free text, so nothing here can tell whether it names a
   * pupil; this is how staff say so themselves.
   */
  boardOnly?: boolean;
};

export type Birthday = {
  /** Stable React key. Never built from the name — see lib/privacy.ts. */
  id: string;
  /** Empty on a `reduced` deployment, where the card counts classes instead. */
  name: string;
  klas: string;
};

export type KeyDuty = {
  id: string;
  klas: string;
  /** Empty on a `reduced` deployment; the class alone still finds the pupil. */
  student: string;
  /** Collecting the key for the weekend, or bringing it back. */
  action: "pickup" | "return";
  /** ISO date the duty falls on. */
  due: string;
  /** Date has passed and the front desk hasn't ticked it off. */
  overdue: boolean;
};

export type SpecialOccasionEntry = {
  /** Display string e.g. "09:30". */
  timeFrom: string;
  /** Display string e.g. "11:00". Absent for open-ended items. */
  timeTo?: string;
  /** Minutes since midnight — used by the current-time indicator. */
  timeFromMinutes: number;
  timeToMinutes?: number;
  activity: string;
  info?: string;
  location?: string;
};

export type SpecialOccasion = {
  /** ISO yyyy-mm-dd of the event itself. */
  eventDate: string;
  /** Human-readable date, pre-formatted server-side. */
  eventDateLabel: string;
  title: string;
  entries: SpecialOccasionEntry[];
  /** Kept off `reduced` deployments — the "Enkel op bord" tick. */
  boardOnly?: boolean;
};

export type EventItem = {
  id: string;
  /** The class performing, e.g. "Klas 100". */
  klas: string;
  title: string;
  synopsis: string;
  /** ISO date of the event itself. */
  date: string;
  /** Pre-formatted "Donderdag 17 september · 20u00", built server-side. */
  whenLabel: string;
  /** Direct image URL — Drive share links are rewritten by the reader. */
  posterUrl: string;
  /** Kept off `reduced` deployments — the "Enkel op bord" tick. */
  boardOnly?: boolean;
};

export type BoardTiming = {
  /** Seconds each message holds the rotation, unless the item overrides it. */
  messageCycleSec: number;
  /** Seconds between full-screen bursts (keys, event, Big Slide, occasion). */
  fullScreenIntervalSec: number;
  /** Seconds one full-screen burst stays up before the dashboard returns. */
  fullScreenSec: number;
  /** Seconds each photo holds a Big Slide slideshow. */
  slideshowSec: number;
};

/**
 * The hours this screen goes dark — a stand-in for really cutting the TV's
 * power, which we can't do while the Pi draws its own power from the TV's USB
 * port. Null when the Settings tab leaves the hours blank.
 *
 * The window travels to the client rather than just the verdict, because the
 * screen has to keep the hall dark through a night when the host or the network
 * is down. `active` is only the server's opinion at render time — the seed for
 * the first paint, after which the screen judges it against its own clock.
 */
export type BlackoutWindow = {
  /** Minutes-of-day the board goes dark. */
  startMin: number;
  /** Minutes-of-day it comes back. */
  endMin: number;
  /** Whether the window covered the moment this payload was built. */
  active: boolean;
};

export type BoardData = {
  /** ISO date (Europe/Brussels) the substitution rows belong to. */
  date: string;
  /** Human date line, pre-formatted server-side so all screens agree. */
  dateLabel: string;
  /** Resolved theme + accent for this screen (query > sheet > env). */
  appearance: { theme: "light" | "dark"; accent: "coral" | "gold" | "blue" };
  /** Friendly screen name from the Settings tab, or null to show "Scherm N". */
  screenName: string | null;
  /** The hours this screen holds a black standby screen; null when unscheduled. */
  blackout: BlackoutWindow | null;
  /** How fast this screen paces itself, in seconds (Settings tab, with defaults). */
  timing: BoardTiming;
  /** Global branding (logo, colours, font) from the Style tab. */
  style: BrandStyle;
  substitutions: Substitution[];
  /** The day's timetable — drives the "now" marker and the pauze dividers. */
  schedule: Slot[];
  /**
   * The standby roster, for the screens whose Settings row asks for it; null
   * everywhere else. Per screen rather than global: it is the staff room's
   * reference, and a corridor full of students has no use for it.
   */
  piket: PiketRoster | null;
  messages: BoardMessage[];
  birthdays: Birthday[];
  /** Outstanding classroom-key duties, late ones first. */
  keys: KeyDuty[];
  /** Events currently within their announcement window, soonest first. */
  events: EventItem[];
  /** In-window "Permanent" Big Slides — held full-screen over the dashboard. */
  permanentSlides: BoardMessage[];
  /** In-window "Yes" Big Slides — shown full-screen in periodic bursts. */
  periodicSlides: BoardMessage[];
  /** Special occasion boards active today — no BigSlide, replace SubstitutionBoard. */
  specialOccasions: SpecialOccasion[];
  /** Permanent special occasions — always in the main area for their window. */
  permanentSpecialOccasions: SpecialOccasion[];
  /** Periodic special occasions — appear in the main area in interrupt bursts. */
  periodicSpecialOccasions: SpecialOccasion[];
  /** Server timestamp (ms) of this payload; used for the staleness indicator. */
  fetchedAt: number;
  /**
   * The build the *server* is running. A screen compares it against the build
   * its own bundle came from, and reloads when the host has moved on.
   */
  build: string;
  /**
   * Whether the corner build stamp should be showing. Travels with the payload
   * so flipping it on the host reaches the screens on their next poll, instead
   * of waiting for whatever reloads them next.
   */
  buildStampVisible: boolean;
  /** True when the payload came from mock data, not a real Sheet. */
  demo: boolean;
  /**
   * How much pupil data this deployment shows. Travels with the payload so the
   * zones can pick their reduced rendering, and so it's visible to anyone
   * inspecting what the server actually sent. See lib/privacy.ts.
   */
  pupilData: PupilData;
  /**
   * The substitution sheet couldn't be read. Distinct from "no substitutions
   * today" — an empty board must never be able to mean a broken one.
   */
  substitutionsUnavailable: boolean;
};

/** One lesson block of the standby roster, e.g. "PERIODE" or "3e LESUUR". */
export type PiketBlock = {
  /** The label as the sheet writes it — the staff room's own vocabulary. */
  label: string;
  /** Every lesson period the block covers; empty when the label names none. */
  periods: number[];
  /** Names to call, in order, per weekday — Monday first, five entries. */
  days: string[][];
};

/**
 * The standby roster: one standing week, not a day's data. It changes only
 * when a new version is drawn up, which is why the sheet's own title and
 * version line travel with it to the wall.
 */
export type PiketRoster = {
  title: string | null;
  version: string | null;
  /** Weekday headings as the sheet writes them, Monday first. */
  dayLabels: string[];
  blocks: PiketBlock[];
};
