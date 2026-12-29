import { describe, expect, it } from "vitest";
import { dayEnd, dayStart, endOfDay, startOfDay } from "@/lib/dates";
import { excelDate } from "@/lib/export";
import { periodStart } from "@/lib/periods";
import { bucketSeries, parseRange } from "@/lib/services/analytics";
import { requisitionYearOptions } from "@/lib/services/requisition";
import { taskWhen } from "@/lib/services/tasks";
import { formatDate, formatDateTime, toCsv } from "@/lib/utils";

/** The tests run in UTC, like the server (vitest.config.ts); people are in India. */
describe("Dates are shown and counted in India time", () => {
  it("runs in the server's time zone", () => expect(new Date(2026, 0, 1).toISOString()).toBe("2026-01-01T00:00:00.000Z"));

  it("shows a 10:00 am deadline as 10:00 am", () => {
    expect(formatDateTime("2026-12-30T04:30:00Z")).toBe("30 Dec 2026, 10:00 AM");
  });

  it("shows 1:00 am on 30 December on the 30th, not the 29th", () => {
    expect(formatDateTime("2026-12-29T19:30:00Z")).toBe("30 Dec 2026, 1:00 AM");
    expect(formatDate(new Date("2026-12-29T19:30:00Z"))).toBe("30 Dec 2026");
  });

  it("keeps a date saved without a time on its own day", () => {
    expect(formatDate("2026-12-29T00:00:00Z")).toBe("29 Dec 2026");
    // A plan's last day is saved as the end of that day in UTC.
    expect(formatDate("2026-12-31T23:59:59.999Z", undefined, "UTC")).toBe("31 Dec 2026");
    expect(formatDate(null)).toBe("—");
  });

  it("starts and ends the day at midnight in India", () => {
    const at = new Date("2026-12-29T19:30:00Z"); // 1:00 am on the 30th
    expect(startOfDay(at)).toEqual(new Date("2026-12-29T18:30:00Z"));
    expect(endOfDay(at)).toEqual(new Date("2026-12-30T18:29:59.999Z"));
    expect(dayStart("2026-12-30")).toEqual(startOfDay(at));
    expect(dayEnd("2026-12-30")).toEqual(endOfDay(at));
    for (const bad of ["", "x", "2026-02-31", "2026-13-01"]) expect(Number.isNaN(+dayStart(bad))).toBe(true);
  });

  it("calls a task due today only on that day in India", () => {
    const task = { status: "OPEN" as const, dueAt: new Date("2026-12-29T21:30:00Z") }; // 3:00 am on the 30th
    expect(taskWhen(task, new Date("2026-12-29T12:00:00Z"))).toBe("later"); // 5:30 pm on the 29th
    expect(taskWhen(task, new Date("2026-12-29T19:00:00Z"))).toBe("today"); // 12:30 am on the 30th
  });

  it("begins periods, filters and charts at midnight in India", () => {
    expect(periodStart("7d", new Date("2026-12-29T19:30:00Z"))).toEqual(new Date("2026-12-23T18:30:00Z"));
    expect(parseRange({ from: "2026-12-01", to: "2026-12-30" })).toEqual({ from: new Date("2026-11-30T18:30:00Z"), to: new Date("2026-12-30T18:29:59.999Z") });
    const { from, to } = parseRange({ from: "2026-12-29", to: "2026-12-30" });
    expect(bucketSeries({ count: [new Date("2026-12-29T19:30:00Z")] }, from, to)).toEqual([{ date: "29 Dec", count: 0 }, { date: "30 Dec", count: 1 }]);
    expect(requisitionYearOptions(new Date("2026-12-31T19:00:00Z"))[0]).toBe(2027);
  });

  it("exports the time in India", () => {
    const at = new Date("2026-12-30T04:30:00Z");
    expect(toCsv([{ at }])).toBe("at\n2026-12-30T10:00:00+05:30");
    expect(excelDate(at).toISOString()).toBe("2026-12-30T10:00:00.000Z"); // the cell reads 10:00
  });
});
