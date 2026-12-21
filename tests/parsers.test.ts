/**
 * The parsers that turn a staff-typed sheet into the board, and the filter that
 * keeps pupil data off a reduced deployment. Each one fails quietly when it
 * breaks — a row goes missing, a name travels — so these tests are the alarm.
 *
 *   npm test
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { blackoutAt } from "../lib/blackout";
import { redact } from "../lib/privacy";
import { themeAt } from "../lib/settings";
import {
  findHeader,
  isTicked,
  normalizeDate,
  parseBigSlide,
  parseClock,
  withinWindow,
} from "../lib/sheets";
import { parsePeriod } from "../lib/substitutions";
import { dayLabel } from "../lib/timezone";
import type { BoardData } from "../lib/types";

const hm = (h: number, m: number) => h * 60 + m;

describe("normalizeDate", () => {
  it("reads the European forms Sheets hands back", () => {
    assert.equal(normalizeDate("17/09/2026"), "2026-09-17");
    assert.equal(normalizeDate("1-9-26"), "2026-09-01");
    assert.equal(normalizeDate(" 1.9.2026 "), "2026-09-01");
    assert.equal(normalizeDate("2026-9-1"), "2026-09-01");
  });

  it("gives null for blanks and anything else", () => {
    assert.equal(normalizeDate(""), null);
    assert.equal(normalizeDate("1 september"), null);
  });
});

describe("parseClock", () => {
  it("reads HH:MM and H:MM", () => {
    assert.equal(parseClock("8:30"), hm(8, 30));
    assert.equal(parseClock(" 23:59 "), hm(23, 59));
    assert.equal(parseClock("0:00"), 0);
  });

  it("rejects times that don't exist", () => {
    assert.equal(parseClock("24:00"), null);
    assert.equal(parseClock("8:60"), null);
    assert.equal(parseClock("830"), null);
    assert.equal(parseClock(""), null);
  });
});

describe("withinWindow", () => {
  const none = { date: null, minutes: null };
  const today = "2026-09-17";

  it("is open with no bounds, and closed outside the dates", () => {
    assert.equal(withinWindow(today, hm(9, 0), none, none), true);
    assert.equal(withinWindow(today, hm(9, 0), { date: "2026-09-18", minutes: null }, none), false);
    assert.equal(withinWindow(today, hm(9, 0), none, { date: "2026-09-16", minutes: null }), false);
  });

  it("opens at the start time on its own day only", () => {
    const from = { date: today, minutes: hm(10, 0) };
    assert.equal(withinWindow(today, hm(9, 59), from, none), false);
    assert.equal(withinWindow(today, hm(10, 0), from, none), true);
    assert.equal(withinWindow("2026-09-18", hm(9, 0), from, none), true);
  });

  it("closes at the end time, not a minute later", () => {
    const until = { date: today, minutes: hm(11, 30) };
    assert.equal(withinWindow(today, hm(11, 29), none, until), true);
    assert.equal(withinWindow(today, hm(11, 30), none, until), false);
  });

  it("applies a time with no date every day", () => {
    assert.equal(withinWindow(today, hm(9, 59), { date: null, minutes: hm(10, 0) }, none), false);
  });

  it("treats a previewed day (no clock) as open all day", () => {
    const until = { date: today, minutes: hm(11, 30) };
    assert.equal(withinWindow(today, null, none, until), true);
  });
});

describe("isTicked", () => {
  it("counts anything but blank or an explicit no", () => {
    for (const yes of ["x", "TRUE", "ja", "✓"]) assert.equal(isTicked(yes), true, yes);
    for (const no of ["", "  ", "nee", " Nee ", "no", "false", "n"]) {
      assert.equal(isTicked(no), false, JSON.stringify(no));
    }
  });
});

describe("parseBigSlide", () => {
  it("reads the takeover mode loosely", () => {
    assert.equal(parseBigSlide("Ja"), "periodic");
    assert.equal(parseBigSlide("Periodiek"), "periodic");
    assert.equal(parseBigSlide("Vast"), "permanent");
    assert.equal(parseBigSlide("Permanent"), "permanent");
  });

  it("leaves anything else as no takeover", () => {
    assert.equal(parseBigSlide(""), undefined);
    assert.equal(parseBigSlide("Nee"), undefined);
  });
});

describe("findHeader", () => {
  const aliases = { datum: ["datum"], period: ["lesuur", "uur"] };

  it("finds the header below a title line and a blank row", () => {
    const rows = [["Vervangingen"], [], ["Datum", "Lesuur"], ["17/09/2026", "3"]];
    assert.deepEqual(findHeader(rows, aliases, "period"), {
      columns: { datum: 0, period: 1 },
      firstDataRow: 3,
    });
  });

  it("matches a renamed header through its aliases and accents", () => {
    const rows = [["Uur", "Dátum"]];
    assert.deepEqual(findHeader(rows, aliases, "period")?.columns, { datum: 1, period: 0 });
  });

  it("gives null when the required column is missing", () => {
    assert.equal(findHeader([["Klas", "Lokaal"]], aliases, "period"), null);
  });
});

describe("parsePeriod", () => {
  it("expands a range into every period it covers", () => {
    assert.deepEqual(parsePeriod("1-2"), { label: "1 & 2", start: 1, all: [1, 2] });
    assert.deepEqual(parsePeriod("5–7"), { label: "5 & 6 & 7", start: 5, all: [5, 6, 7] });
  });

  it("reads a range typed the wrong way round", () => {
    assert.deepEqual(parsePeriod("2-1"), { label: "1 & 2", start: 1, all: [1, 2] });
  });

  it("keeps a list of periods as listed", () => {
    assert.deepEqual(parsePeriod("1 & 2"), { label: "1 & 2", start: 1, all: [1, 2] });
    assert.deepEqual(parsePeriod("1 en 3"), { label: "1 & 3", start: 1, all: [1, 3] });
    assert.deepEqual(parsePeriod("3"), { label: "3", start: 3, all: [3] });
  });

  it("gives null for a cell with no period", () => {
    assert.equal(parsePeriod(""), null);
    assert.equal(parsePeriod("pauze"), null);
  });
});

describe("blackoutAt", () => {
  it("handles an overnight window, start inclusive and end exclusive", () => {
    const [off, on] = [hm(18, 0), hm(8, 30)];
    assert.equal(blackoutAt(hm(17, 59), off, on), false);
    assert.equal(blackoutAt(hm(18, 0), off, on), true);
    assert.equal(blackoutAt(hm(3, 0), off, on), true);
    assert.equal(blackoutAt(hm(8, 29), off, on), true);
    assert.equal(blackoutAt(hm(8, 30), off, on), false);
  });

  it("handles a daytime window", () => {
    assert.equal(blackoutAt(hm(12, 0), hm(12, 0), hm(13, 0)), true);
    assert.equal(blackoutAt(hm(13, 0), hm(12, 0), hm(13, 0)), false);
  });

  it("never blacks out when both times are equal", () => {
    assert.equal(blackoutAt(hm(8, 0), hm(8, 0), hm(8, 0)), false);
  });
});

describe("themeAt", () => {
  it("is light between the light and dark starts", () => {
    const [light, dark] = [hm(8, 0), hm(18, 0)];
    assert.equal(themeAt(hm(7, 59), light, dark), "dark");
    assert.equal(themeAt(hm(8, 0), light, dark), "light");
    assert.equal(themeAt(hm(17, 59), light, dark), "light");
    assert.equal(themeAt(hm(18, 0), light, dark), "dark");
  });

  it("handles a dark window during the day", () => {
    const [light, dark] = [hm(14, 0), hm(12, 0)];
    assert.equal(themeAt(hm(11, 59), light, dark), "light");
    assert.equal(themeAt(hm(12, 0), light, dark), "dark");
    assert.equal(themeAt(hm(14, 0), light, dark), "light");
  });
});

describe("redact", () => {
  const message = (id: string, boardOnly = false) => ({
    id, title: id, body: "", ...(boardOnly ? { boardOnly } : {}),
  });
  const event = (id: string, boardOnly = false) => ({
    id, klas: "", title: id, synopsis: "", date: "2026-09-17", whenLabel: "", posterUrl: "",
    ...(boardOnly ? { boardOnly } : {}),
  });
  const occasion = (title: string, boardOnly = false) => ({
    eventDate: "2026-09-17", eventDateLabel: "", title, entries: [],
    ...(boardOnly ? { boardOnly } : {}),
  });
  const board = (pupilData: "full" | "reduced") =>
    ({
      pupilData,
      birthdays: [{ id: "b1", name: "Lina Peeters", klas: "3A" }],
      keys: [{ id: "k1", klas: "7B", student: "Mats", action: "pickup", due: "2026-09-17", overdue: false }],
      messages: [message("open"), message("pickup", true)],
      permanentSlides: [message("welcome"), message("names", true)],
      periodicSlides: [message("names-too", true)],
      events: [event("play"), event("medal", true)],
      specialOccasions: [occasion("sports"), occasion("prizes", true)],
      periodicSpecialOccasions: [occasion("names", true)],
      permanentSpecialOccasions: [occasion("open-day")],
    }) as unknown as BoardData;

  it("leaves a full deployment untouched", () => {
    const data = board("full");
    assert.equal(redact(data), data);
  });

  it("empties pupil names but keeps their classes", () => {
    const out = redact(board("reduced"));
    assert.deepEqual(out.birthdays, [{ id: "b1", name: "", klas: "3A" }]);
    assert.equal(out.keys[0].student, "");
    assert.equal(out.keys[0].klas, "7B");
  });

  it("drops everything ticked Enkel op bord", () => {
    const out = redact(board("reduced"));
    const ids = (items: { id?: string; title: string }[]) => items.map((i) => i.title);
    assert.deepEqual(ids(out.messages), ["open"]);
    assert.deepEqual(ids(out.permanentSlides), ["welcome"]);
    assert.deepEqual(ids(out.periodicSlides), []);
    assert.deepEqual(ids(out.events), ["play"]);
    assert.deepEqual(ids(out.specialOccasions), ["sports"]);
    assert.deepEqual(ids(out.periodicSpecialOccasions), []);
    assert.deepEqual(ids(out.permanentSpecialOccasions), ["open-day"]);
  });
});

describe("dayLabel", () => {
  it("writes the day the way the board shows it", () => {
    assert.equal(dayLabel("2026-09-17"), "Donderdag 17 september");
    assert.equal(dayLabel("2026-09-17", true), "Donderdag 17 september 2026");
  });

  it("falls back to the raw date instead of throwing", () => {
    assert.equal(dayLabel("2026-13-45"), "2026-13-45");
  });
});
