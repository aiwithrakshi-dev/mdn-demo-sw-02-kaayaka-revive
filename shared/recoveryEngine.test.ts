import { describe, expect, it } from "vitest";
import {
  appendOptOutLine,
  classifyReply,
  decideAttribution,
  evaluateSendingRules,
  exportCsv,
  findVisitSlots,
  selectRequestedVisitSlot,
  getNextAllowedSend,
  isOptOutMessage,
  scoreTemperature,
  validateCsvCell,
} from "./recoveryEngine";

const fixedNow = "2026-12-03T00:00:00.000Z";

function intent(message: string, expected: string, language: string) {
  const result = classifyReply(message, { referenceDate: fixedNow });
  expect(result.intent).toBe(expected);
  expect(result.language).toBe(language);
  if (expected !== "unknown") expect(result.confidence).toBeGreaterThan(0.8);
}

describe("deterministic multilingual reply classifier", () => {
  it("classifies every supported intent in English", () => {
    const cases: Array<[string, string]> = [
      ["yes interested", "interested"],
      ["come Saturday morning", "book_visit"],
      ["too costly, can you do ₹45,000?", "price_objection"],
      ["send quote for 2 ACs", "revised_quote"],
      ["after Diwali", "timing_later"],
      ["my husband will decide", "decision_maker"],
      ["got a cheaper quote elsewhere", "competitor"],
      ["what is the warranty?", "question"],
      ["wrong number", "wrong_number"],
      ["STOP", "opt_out"],
      ["call me and talk to the owner", "human"],
      ["I am thinking about the colour", "unknown"],
    ];
    for (const [message, expected] of cases) intent(message, expected, "en");
  });

  it("classifies Kannada script and common transliteration", () => {
    const cases: Array<[string, string]> = [
      ["ಹೌದು ಬೇಕು", "interested"],
      ["ಶನಿವಾರ ಬನ್ನಿ", "book_visit"],
      ["ಜಾಸ್ತಿ ಆಯ್ತು, ಕಡಿಮೆ ಮಾಡಿ", "price_objection"],
      ["ಹೊಸ ಕೋಟ್ ಕಳಿಸಿ", "revised_quote"],
      ["ಮುಂದಿನ ತಿಂಗಳು", "timing_later"],
      ["ನನ್ನ ಗಂಡ ನಿರ್ಧರಿಸುತ್ತಾರೆ", "decision_maker"],
      ["ಬೇರೆ ಕಡೆ ಮಾಡಿಸಿಕೊಂಡೆ", "competitor"],
      ["ಖಾತರಿ ಎಷ್ಟು?", "question"],
      ["ತಪ್ಪು ಸಂಖ್ಯೆ", "wrong_number"],
      ["ಬೇಡ", "opt_out"],
      ["ಮಾಲೀಕರ ಜೊತೆ ಮಾತನಾಡಿ", "human"],
      ["ನನಗೆ ಬಣ್ಣದ ಬಗ್ಗೆ ಮಾಹಿತಿ ಇದೆ", "unknown"],
    ];
    for (const [message, expected] of cases) intent(message, expected, "kn");
    intent("beku", "interested", "kn");
  });

  it("classifies Hindi script and extracts the expected language", () => {
    const cases: Array<[string, string]> = [
      ["हाँ करवाना है", "interested"],
      ["शनिवार को आ जाओ", "book_visit"],
      ["बहुत महंगा है, थोड़ा कम करो", "price_objection"],
      ["नया कोटेशन भेजो", "revised_quote"],
      ["अगले महीने", "timing_later"],
      ["मेरे पति तय करेंगे", "decision_maker"],
      ["दूसरे से सस्ता मिल गया", "competitor"],
      ["वारंटी क्या है?", "question"],
      ["गलत नंबर है", "wrong_number"],
      ["बंद करो", "opt_out"],
      ["मालिक से बात करें", "human"],
      ["मैं अभी सोच रहा हूं", "unknown"],
    ];
    for (const [message, expected] of cases) intent(message, expected, "hi");
  });

  it("extracts money, quantity, weekday, time window, and relative dates", () => {
    const result = classifyReply(
      "Come Saturday morning at 10:30 am for 2 ACs; ₹45,000",
      { referenceDate: fixedNow }
    );
    expect(result.intent).toBe("book_visit");
    expect(result.entities.amountInr).toBe(45_000);
    expect(result.entities.quantity).toBe(2);
    expect(result.entities.weekday).toBe(6);
    expect(result.entities.date).toBe("2026-12-05");
    expect(result.entities.time).toBe("10:30");
    expect(result.entities.preferredWindow).toEqual({
      start: "09:00",
      end: "12:00",
    });

    const later = classifyReply("ಮುಂದಿನ ತಿಂಗಳು", { referenceDate: fixedNow });
    expect(later.entities.relativeDate).toBe("next_month");
    expect(later.entities.date).toBe("2027-01-03");
    const configuredDiwali = classifyReply("दीवाली के बाद", {
      referenceDate: fixedNow,
      diwaliDateByYear: { 2026: "2026-10-20" },
    });
    expect(configuredDiwali.entities.date).toBe("2026-10-20");
  });
});

describe("opt-out and safe sending rules", () => {
  it("recognizes multilingual opt-outs and always appends a localized line", () => {
    expect(isOptOutMessage("Please no more messages")).toBe(true);
    expect(isOptOutMessage("ಬೇಡ, ನಿಲ್ಲಿಸಿ")).toBe(true);
    expect(isOptOutMessage("मत भेजो")).toBe(true);
    expect(isOptOutMessage("stopwatch repair please")).toBe(false);
    expect(appendOptOutLine("Thanks", "kn")).toContain("STOP");
  });

  it("shifts outside the Asia/Kolkata window and skips Sunday", () => {
    const beforeWindow = getNextAllowedSend("2026-12-03T03:00:00.000Z"); // 08:30 IST
    expect(beforeWindow.toISOString()).toBe("2026-12-03T03:30:00.000Z");
    const afterWindow = getNextAllowedSend("2026-12-03T15:00:00.000Z"); // 20:30 IST
    expect(afterWindow.toISOString()).toBe("2026-12-04T03:30:00.000Z");
    const sunday = getNextAllowedSend("2026-12-06T05:00:00.000Z");
    expect(sunday.toISOString()).toBe("2026-12-07T03:30:00.000Z");
  });

  it("blocks opt-outs and closed estimates, and applies 20-hour/three-touch caps", () => {
    expect(
      evaluateSendingRules({ at: fixedNow, customerOptedOut: true }).reason
    ).toBe("opted_out");
    expect(
      evaluateSendingRules({ at: fixedNow, estimateStatus: "won" }).reason
    ).toBe("closed_estimate");
    const decision = evaluateSendingRules({
      at: "2026-12-04T03:30:00.000Z",
      touches: [
        { sentAt: "2026-12-03T03:30:00.000Z" },
        { sentAt: "2026-12-01T03:30:00.000Z" },
        { sentAt: "2026-11-29T03:30:00.000Z" },
      ],
    });
    expect(decision.allowed).toBe(true);
    expect(decision.reason).toBe("frequency_cap");
    expect(decision.sendAt!.getTime()).toBeGreaterThan(
      new Date("2026-12-06T03:30:00.000Z").getTime()
    );
    const staff = evaluateSendingRules({
      at: fixedNow,
      automated: false,
      customerOptedOut: false,
    });
    expect(staff.allowed).toBe(true);
  });
});

describe("attribution and temperature", () => {
  it("attributes only an engaged win within 30 days of the last automated touch", () => {
    const base = {
      status: "won",
      wonAt: "2026-12-10T04:00:00.000Z",
      amountInr: 120_000,
      touches: [
        {
          id: "touch-2",
          sentAt: "2026-12-03T04:00:00.000Z",
          sequenceStep: "step 2",
        },
      ],
      engagement: [{ type: "viewed", at: "2026-12-04T04:00:00.000Z" }],
    } as const;
    const attributed = decideAttribution(base);
    expect(attributed.attributed).toBe(true);
    expect(attributed.touchId).toBe("touch-2");
    expect(attributed.reason).toContain("won 7 days later");

    expect(decideAttribution({ ...base, engagement: [] }).attributed).toBe(
      false
    );
    expect(
      decideAttribution({ ...base, wonAt: "2027-01-10T04:00:00.000Z" })
        .attributed
    ).toBe(false);
    expect(decideAttribution({ ...base, touches: [] }).attributed).toBe(false);
  });

  it("uses the documented temperature weights and labels", () => {
    const result = scoreTemperature({
      now: "2026-12-20T00:00:00.000Z",
      createdAt: "2026-12-01T00:00:00.000Z",
      events: [
        { type: "viewed", at: "2026-12-02T00:00:00.000Z" },
        { type: "replied", at: "2026-12-03T00:00:00.000Z" },
        { type: "question", at: "2026-12-03T00:00:00.000Z" },
        { type: "visit_requested", at: "2026-12-03T00:00:00.000Z" },
      ],
      validUntil: "2026-12-10T00:00:00.000Z",
      highValue: true,
    });
    expect(result.breakdown).toEqual({
      viewed: 30,
      replied: 40,
      question: 20,
      visit: 50,
      inactive: -20,
      expired: -40,
      highValue: 10,
    });
    expect(result.score).toBe(90);
    expect(result.temperature).toBe("hot");
  });
});

describe("VisitSlotFinder", () => {
  it("uses 30-minute slots, business/crew hours, skills, holidays, horizon, and travel buffers", () => {
    const result = findVisitSlots({
      org: {
        timezone: "Asia/Kolkata",
        businessHours: {
          4: { start: "09:00", end: "18:00" },
          5: { start: "09:00", end: "18:00" },
        },
        holidays: ["2026-12-04"],
      },
      visitType: "survey",
      crew: [
        {
          id: "crew-1",
          name: "Asha",
          skills: ["survey"],
          hours: {
            4: { start: "09:00", end: "17:00" },
            5: { start: "09:00", end: "17:00" },
          },
        },
      ],
      visits: [],
      from: "2026-12-03T00:00:00.000Z",
      to: "2026-12-05T12:00:00.000Z",
      now: "2026-12-03T00:00:00.000Z",
      limit: 3,
    });
    expect(result.slots.length).toBeGreaterThan(0);
    expect(result.slots.every(slot => slot.crewId === "crew-1")).toBe(true);
    expect(
      result.slots.every(
        slot =>
          slot.startsAt.toISOString().slice(14, 16) === "00" ||
          slot.startsAt.toISOString().slice(14, 16) === "30"
      )
    ).toBe(true);
    expect(
      result.slots.every(
        slot => slot.startsAt.toISOString().slice(0, 10) !== "2026-12-04"
      )
    ).toBe(true);

    const blocked = findVisitSlots({
      org: {
        timezone: "Asia/Kolkata",
        businessHours: { 4: { start: "09:00", end: "12:00" } },
      },
      visitType: "survey",
      crew: [{ id: "crew-1", skills: ["survey"] }],
      visits: [
        {
          crewId: "crew-1",
          startsAt: "2026-12-03T04:00:00.000Z",
          endsAt: "2026-12-03T05:00:00.000Z",
        },
      ],
      from: "2026-12-03T03:30:00.000Z",
      to: "2026-12-03T06:30:00.000Z",
      now: "2026-12-03T00:00:00.000Z",
      preferredWindow: { start: "09:00", end: "10:00" },
      limit: 3,
    });
    expect(blocked.slots).toEqual([]);
  });
});

describe("CSV validation and formula-safe export", () => {
  it("flags formula-like cells and prefixes them in UTF-8 CSV", () => {
    expect(validateCsvCell("=HYPERLINK('https://evil.invalid')")).toMatchObject(
      {
        valid: false,
        error: "formula",
        value: "'=HYPERLINK('https://evil.invalid')",
      }
    );
    expect(validateCsvCell("ಕನ್ನಡ नाम")).toEqual({
      valid: true,
      value: "ಕನ್ನಡ नाम",
    });
    const csv = exportCsv(
      [
        { name: "ಕನ್ನಡ नाम", note: "=SUM(A1:A2)", amount: -10 },
        { name: "Ravi", note: "safe, quoted", amount: 45_000 },
      ],
      ["name", "note", "amount"]
    );
    expect(csv).not.toContain("' =");
    expect(csv).toContain("'=SUM(A1:A2)");
    expect(csv).toContain("'-10");
    expect(csv).toContain('"safe, quoted"');
    expect(csv.endsWith("\r\n")).toBe(true);
  });
});

describe("requested visit preferences", () => {
  it("keeps an available Saturday morning ahead of a later day's exact 09:00 slot", () => {
    const result = findVisitSlots({
      org: {
        timezone: "Asia/Kolkata",
        businessHours: {
          6: { start: "09:00", end: "18:00" },
          2: { start: "09:00", end: "18:00" },
        },
      },
      visitType: "inspection",
      crew: [{ id: "crew", skills: ["inspection"] }],
      visits: [
        {
          crewId: "crew",
          startsAt: "2026-12-05T03:30:00Z",
          endsAt: "2026-12-05T04:30:00Z",
        },
      ],
      from: "2026-12-04T18:30:00Z",
      to: "2026-12-09T00:00:00Z",
      now: fixedNow,
      preferredWindow: { start: "09:00", end: "12:00" },
      limit: 3,
    });
    expect(result.slots.length).toBeGreaterThan(0);
    expect(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(result.slots[0].startsAt)
    ).toBe("2026-12-05");
    expect(
      selectRequestedVisitSlot(result.slots, {
        date: "2026-12-05",
        preferredWindow: { start: "09:00", end: "12:00" },
      })
    ).toBeDefined();
  });
  it("does not silently select a later-day alternative", () => {
    expect(
      selectRequestedVisitSlot(
        [{ startsAt: "2026-12-08T03:30:00Z", endsAt: "2026-12-08T04:30:00Z" }],
        { date: "2026-12-05" }
      )
    ).toBeUndefined();
  });
  it("does not silently select an afternoon or cross-midnight alternative for morning", () => {
    expect(
      selectRequestedVisitSlot(
        [
          { startsAt: "2026-12-05T08:30:00Z", endsAt: "2026-12-05T09:30:00Z" },
          { startsAt: "2026-12-05T17:30:00Z", endsAt: "2026-12-05T19:30:00Z" },
        ],
        {
          date: "2026-12-05",
          preferredWindow: { start: "09:00", end: "12:00" },
        }
      )
    ).toBeUndefined();
  });
});
