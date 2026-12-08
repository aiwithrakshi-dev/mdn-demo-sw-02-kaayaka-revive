import { describe, expect, it } from "vitest";
import {
  normalizeCsvRows,
  normalizeHeader,
  normalizeImportMapping,
  normalizePhone,
  parseAmountInr,
  parseImportDate,
} from "./importService";

describe("CSV import normalization", () => {
  it("normalizes headers and preserves canonical-field -> source-header mapping", () => {
    expect(normalizeHeader(" Customer Name ")).toBe("customer_name");
    expect(
      normalizeImportMapping({
        customerName: "Customer Name",
        phone: "Mobile No",
      })
    ).toEqual({
      name: "Customer Name",
      phone: "Mobile No",
    });

    const parsed = normalizeCsvRows(
      'Customer Name,Mobile No,Estimate Title,Total,Area\nNandini Rao,90000 10001,Split AC installation,"₹78,000",Indiranagar',
      {
        customerName: "Customer Name",
        phone: "Mobile No",
        title: "Estimate Title",
        amount: "Total",
        area: "Area",
      }
    );
    expect(parsed.mapped[0]).toMatchObject({
      name: "Nandini Rao",
      phone: "90000 10001",
      title: "Split AC installation",
      amount: "₹78,000",
      site: "Indiranagar",
    });
  });

  it("normalizes Indian phone numbers and rupee values", () => {
    expect(normalizePhone("90000 10001")).toBe("+919000010001");
    expect(normalizePhone("0091-90000-10001")).toBe("+919000010001");
    expect(parseAmountInr("₹1,25,000")).toBe(125000);
    expect(parseAmountInr("INR 45 000")).toBe(45000);
    expect(parseAmountInr("not money")).toBeUndefined();
  });

  it("parses common Indian dates and rejects impossible dates", () => {
    expect(parseImportDate("31/12/2026")).toBe("2026-12-31 00:00:00");
    expect(parseImportDate("2026-02-28")).toBe("2026-02-28 00:00:00");
    expect(parseImportDate("31/02/2026")).toBeUndefined();
  });

  it("keeps good rows available when another row is incomplete", () => {
    const parsed = normalizeCsvRows(
      'name,phone,title,amount,date\nGood Customer,+91 90000 10001,AMC plan,"₹45,000",31/12/2026\n,90000 10002,Missing name,20000,2026-12-31',
      {
        name: "name",
        phone: "phone",
        title: "title",
        amount: "amount",
        date: "date",
      }
    );
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.mapped[0]).toMatchObject({
      name: "Good Customer",
      phone: "+91 90000 10001",
    });
    expect(parsed.mapped[1]).toMatchObject({ name: "", phone: "90000 10002" });
  });
});
