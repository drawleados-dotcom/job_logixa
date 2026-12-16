import { describe, expect, it } from "vitest";
import { pay } from "@/components/site/job-card";

const job = { employmentType: "FULL_TIME", stipend: null, salaryMin: null, salaryMax: null, currency: "INR", salaryPeriod: "YEAR" };

describe("job pay label", () => {
  it("says Salary not disclosed when the salary is blank or 0", () => {
    for (const salaryMin of [null, 0]) for (const salaryMax of [null, 0]) expect(pay({ ...job, salaryMin, salaryMax })).toBe("Salary not disclosed");
  });

  it("shows the pay and its period when there is one", () => {
    expect(pay({ ...job, salaryMin: 600000, salaryMax: 1200000 })).toBe("₹6,00,000 – ₹12,00,000 / year");
    expect(pay({ ...job, salaryMin: 40000, salaryPeriod: "MONTH" })).toBe("₹40,000 / month");
    expect(pay({ ...job, employmentType: "INTERNSHIP", stipend: 25000 })).toBe("₹25,000 / month");
  });
});
