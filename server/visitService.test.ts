import { describe, expect, it } from "vitest";
import {
  normalizeBusinessHours,
  resolveVisitType,
  serializeVisitSlots,
} from "./visitService";

describe("visit service pure helpers", () => {
  it("uses Mon-Sat 09:00-18:00 defaults and preserves actual JSON hours", () => {
    const defaults = normalizeBusinessHours(undefined);
    expect(defaults[0]).toBeUndefined();
    expect(defaults[1]).toEqual({ start: "09:00", end: "18:00" });
    expect(defaults[6]).toEqual({ start: "09:00", end: "18:00" });

    const actual = normalizeBusinessHours({
      monday: { start: "08:30", end: "17:30" },
      Friday: [
        { open: "10:00", close: "16:00" },
        { startsAt: "17:00", endsAt: "18:00" },
      ],
      sunday: { start: "10:00", end: "14:00" },
    });
    expect(actual[1]).toEqual({ start: "08:30", end: "17:30" });
    expect(actual[5]).toEqual([
      { start: "10:00", end: "16:00" },
      { start: "17:00", end: "18:00" },
    ]);
    expect(actual[0]).toEqual({ start: "10:00", end: "14:00" });
  });

  it("maps business TYPE_TERMS visit names to the crew skill, with job fallback for unknown types", () => {
    expect(resolveVisitType("hvac", "AC installation")).toEqual({
      skill: "inspection",
      name: "Inspection",
    });
    expect(resolveVisitType("solar", "5 kW rooftop")).toEqual({
      skill: "survey",
      name: "Site survey",
    });
    expect(resolveVisitType("interiors", "Modular kitchen")).toEqual({
      skill: "measurement",
      name: "Measurement visit",
    });
    expect(resolveVisitType("plumbing_electrical", "Bathroom fitting")).toEqual(
      { skill: "sitecheck", name: "Site check" }
    );
    expect(resolveVisitType("other", "Carpentry and cabinetry")).toEqual({
      skill: "carpentry",
      name: "Carpentry",
    });
    expect(resolveVisitType("other", "Any job", "Site check")).toEqual({
      skill: "sitecheck",
      name: "Sitecheck",
    });
  });

  it("serializes visit slots with ISO start/end values and crew identity", () => {
    const slots = serializeVisitSlots([
      {
        startsAt: new Date("2026-12-07T03:30:00.000Z"),
        endsAt: new Date("2026-12-07T04:30:00.000Z"),
        crewId: "crew-1",
        crewName: "Prakash",
      },
    ]);
    expect(slots).toEqual([
      {
        startsAt: "2026-12-07T03:30:00.000Z",
        endsAt: "2026-12-07T04:30:00.000Z",
        crewId: "crew-1",
        crewName: "Prakash",
      },
    ]);
  });
});
