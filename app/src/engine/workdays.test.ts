import { describe, expect, it } from "vitest";
import { addWorkdays, isWorkday, nextWorkday, todayIn, workdaysBetween } from "./workdays";

describe("working days", () => {
  it("knows weekends", () => {
    expect(isWorkday("2026-12-04")).toBe(true); // Friday
    expect(isWorkday("2026-12-05")).toBe(false); // Saturday
    expect(isWorkday("2026-12-06")).toBe(false); // Sunday
  });
  it("moves a weekend date to Monday", () => expect(nextWorkday("2026-12-05")).toBe("2026-12-07"));
  it("adds working days across a weekend", () => {
    expect(addWorkdays("2026-12-04", 1)).toBe("2026-12-07");
    expect(addWorkdays("2026-12-07", 5)).toBe("2026-12-14");
    expect(addWorkdays("2026-12-07", 0)).toBe("2026-12-07");
  });
  it("starts counting from the next working day when the start is a weekend", () => {
    expect(addWorkdays("2026-12-05", 1)).toBe("2026-12-08");
  });
  it("adds across month and year ends", () => {
    expect(addWorkdays("2026-12-30", 3)).toBe("2027-01-04");
    expect(addWorkdays("2027-02-26", 1)).toBe("2027-03-01");
  });
  it("subtracts working days", () => expect(addWorkdays("2026-12-07", -1)).toBe("2026-12-04"));
  it("counts working days between dates, signed", () => {
    expect(workdaysBetween("2027-02-01", "2027-02-10")).toBe(7);
    expect(workdaysBetween("2027-02-10", "2027-02-01")).toBe(-7);
    expect(workdaysBetween("2026-12-07", "2026-12-07")).toBe(0);
  });
  it("is the inverse of addWorkdays", () => {
    for (const n of [1, 4, 5, 9, 23]) expect(workdaysBetween("2026-12-07", addWorkdays("2026-12-07", n))).toBe(n);
  });
  it("does not change across a DST change", () => {
    expect(addWorkdays("2027-03-26", 1)).toBe("2027-03-29"); // UK clocks change 28 March 2027
    expect(workdaysBetween("2027-03-25", "2027-03-30")).toBe(3);
  });
  it("rejects bad dates with a message that says what to do", () => expect(() => addWorkdays("12/05/2026", 1)).toThrow(/YYYY-MM-DD/));
  it("gives today in the requested time zone", () => {
    const t = new Date("2026-12-05T23:30:00Z");
    expect(todayIn("Europe/London", t)).toBe("2026-12-05");
    expect(todayIn("Pacific/Auckland", t)).toBe("2026-12-06");
  });
});
