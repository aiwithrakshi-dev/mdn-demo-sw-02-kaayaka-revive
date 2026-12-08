import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ execute: vi.fn(), sql: vi.fn() }));

vi.mock("./db", () => ({
  sql: mocks.sql,
  transaction: async (
    callback: (connection: { execute: typeof mocks.execute }) => unknown
  ) => callback({ execute: mocks.execute }),
}));
vi.mock("./publicLinks", () => ({ mintPublicLink: vi.fn() }));

import { dispatchAutomated, markEstimateWon } from "./recoveryService";

describe("recovery persistence safety", () => {
  beforeEach(() => {
    mocks.execute.mockReset();
    mocks.sql.mockReset();
  });

  it("persists the deciding touch and returns the existing decision without a second won event", async () => {
    let status = "open";
    let eventUpdates = 0;
    mocks.execute.mockImplementation(async (query: string) => {
      if (query.includes("SELECT * FROM kr_estimates"))
        return [
          [
            {
              id: "est-1",
              org_id: "org-1",
              number: "Q-1",
              status,
              amount: 100000,
              events: "[]",
              created_at: new Date("2026-12-01T00:00:00Z"),
            },
          ],
        ];
      if (query.includes("SELECT * FROM kr_attributions"))
        return status === "won"
          ? [
              [
                {
                  attributed: 1,
                  reason: "attributed",
                  touch_id: "touch-1",
                  amount: 100000,
                },
              ],
            ]
          : [[]];
      if (query.includes("SELECT id,sent_at,kind,step_id"))
        return [
          [
            {
              id: "touch-1",
              sent_at: new Date("2026-12-02T00:00:00Z"),
              kind: "automated",
              step_id: "step-1",
            },
          ],
        ];
      if (query.includes("SELECT type,occurred_at"))
        return [
          [{ type: "viewed", occurred_at: new Date("2026-12-02T01:00:00Z") }],
        ];
      if (query.includes("SELECT value FROM kr_settings"))
        return [
          [
            {
              value: JSON.stringify({
                windowDays: 30,
                requireReplyOrView: true,
              }),
            },
          ],
        ];
      if (query.includes("UPDATE kr_estimates SET status='won'")) {
        status = "won";
        return [{ affectedRows: 1 }];
      }
      if (query.includes("SELECT events,created_at,amount"))
        return [
          [
            {
              events: "[]",
              created_at: new Date("2026-12-01T00:00:00Z"),
              amount: 100000,
            },
          ],
        ];
      if (query.includes("UPDATE kr_estimates SET events=")) {
        eventUpdates += 1;
        return [{ affectedRows: 1 }];
      }
      return [{ affectedRows: 1 }];
    });

    const first = await markEstimateWon("org-1", "est-1", "Asha");
    expect(first).toMatchObject({
      alreadyWon: false,
      attributed: true,
      touchId: "touch-1",
      amount: 100000,
    });
    expect(
      mocks.execute.mock.calls.some(
        ([query, params]) =>
          String(query).includes("INSERT INTO kr_attributions") &&
          params[3] === "touch-1"
      )
    ).toBe(true);
    expect(
      mocks.execute.mock.calls.some(([query]) =>
        String(query).includes("status='cancelled'")
      )
    ).toBe(true);

    const eventCountAfterFirstWin = eventUpdates;
    const second = await markEstimateWon("org-1", "est-1", "Asha", 999999);
    expect(second).toMatchObject({
      alreadyWon: true,
      attributed: true,
      touchId: "touch-1",
      amount: 100000,
    });
    expect(eventUpdates).toBe(eventCountAfterFirstWin);
  });

  it("records staff sends as manual touches even when a kind is supplied", async () => {
    mocks.execute.mockImplementation(async (query: string) => {
      if (query.includes("JOIN kr_customers"))
        return [
          [
            {
              id: "est-1",
              customer_id: "cus-1",
              status: "open",
              opted_out: 0,
              language: "en",
            },
          ],
        ];
      if (query.includes("SELECT sent_at,kind")) return [[]];
      if (query.includes("SELECT value FROM kr_settings"))
        return [
          [
            {
              value: JSON.stringify({
                windowStart: "00:00",
                windowEnd: "23:59",
                sundayAllowed: true,
              }),
            },
          ],
        ];
      return [{ affectedRows: 1 }];
    });

    await dispatchAutomated({
      orgId: "org-1",
      estimateId: "est-1",
      body: "Staff reply",
      kind: "ai_reply",
      automated: false,
    });
    expect(
      mocks.execute.mock.calls.some(
        ([query, params]) =>
          String(query).includes("INSERT IGNORE INTO kr_touches") &&
          params[5] === "manual"
      )
    ).toBe(true);
  });
});
