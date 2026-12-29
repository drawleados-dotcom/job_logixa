import { OfferStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { pageParam } from "@/components/app/page";
import { listParams, readParams, wholeNumber } from "@/lib/list-params";

describe("Filters in a list's address", () => {
  it("keep the values a filter has and drop the rest", async () => {
    expect(await listParams(Promise.resolve({ status: "SENT", q: "priya" }), { status: OfferStatus })).toEqual({ status: "SENT", q: "priya" });
    expect(readParams({ status: "XYZ", q: "XYZ" }, { status: OfferStatus })).toEqual({ q: "XYZ" });
    expect(readParams({ status: "sent" }, { status: ["SENT"] })).toEqual({});
  });
  it("don't take an object's own methods for values", () => {
    expect(readParams({ status: "toString", view: "constructor" }, { status: OfferStatus, view: {} })).toEqual({});
  });
  it("count one given twice once, and keep an empty one", () => {
    expect(readParams({ status: ["SENT", "DRAFT"], q: ["a", "b"], stage: "" }, { status: OfferStatus, stage: ["NEW"] })).toEqual({ status: "SENT", q: "a", stage: "" });
  });
  it("accept only whole numbers where the database expects one", () => {
    expect(["2026", "abc", "20.5", "-1", "1e9", "99999999999"].map(wholeNumber)).toEqual([true, false, false, false, false, false]);
  });
  it("give a page number the database can skip to", () => {
    expect(["3", "0", "-2", "abc", undefined, "1e30", "Infinity"].map((v) => pageParam(v))).toEqual([3, 1, 1, 1, 1, 100_000, 100_000]);
  });
});
