import { describe, expect, it } from "vitest";
// @ts-expect-error plain ES module shared with the browser
import { ageOn, checkReadiness, nextQualifyingDate } from "../public/js/checker.js";

const TODAY = new Date(Date.UTC(2026, 11, 18));
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));

describe("readiness checker", () => {
  it("computes age across birthdays", () => {
    expect(ageOn(utc(2008, 12, 18), TODAY)).toBe(18);
    expect(ageOn(utc(2008, 12, 19), TODAY)).toBe(17);
  });

  it("finds the next qualifying date, including year rollover", () => {
    expect(nextQualifyingDate(utc(2027, 4, 1))).toEqual(utc(2027, 4, 1));
    expect(nextQualifyingDate(utc(2027, 4, 2))).toEqual(utc(2027, 7, 1));
    expect(nextQualifyingDate(utc(2027, 10, 2))).toEqual(utc(2028, 1, 1));
  });

  it("sends an eligible new voter to Form 6 and an NRI to Form 6A", () => {
    expect(checkReadiness({ dob: "2000-05-01", citizen: true, situation: "new" }, TODAY)).toMatchObject({ status: "apply", form: "Form 6" });
    expect(checkReadiness({ dob: "2000-05-01", citizen: true, situation: "nri" }, TODAY)).toMatchObject({ status: "apply", form: "Form 6A" });
    expect(checkReadiness({ dob: "2000-05-01", citizen: true, situation: "moved" }, TODAY)).toMatchObject({ form: "Form 8" });
  });

  it("tells a registered adult to verify the roll", () => {
    expect(checkReadiness({ dob: "2000-05-01", citizen: true, situation: "registered" }, TODAY)).toMatchObject({ status: "ready", form: null });
  });

  it("lets a 17-year-old apply in advance with the right roll date", () => {
    const r = checkReadiness({ dob: "2009-02-10", citizen: true, situation: "new" }, TODAY);
    expect(r.status).toBe("advance");
    expect(r.actions[0]).toContain("1 April 2027");
  });

  it("tells under-17s when they can apply", () => {
    const r = checkReadiness({ dob: "2012-06-15", citizen: true, situation: "new" }, TODAY);
    expect(r.status).toBe("too-young");
    expect(r.headline).toContain("15 June 2029");
  });

  it("rejects non-citizens and invalid dates", () => {
    expect(checkReadiness({ dob: "2000-01-01", citizen: false, situation: "new" }, TODAY).status).toBe("not-eligible");
    expect(() => checkReadiness({ dob: "", citizen: true, situation: "new" }, TODAY)).toThrow(RangeError);
    expect(() => checkReadiness({ dob: "2030-01-01", citizen: true, situation: "new" }, TODAY)).toThrow(RangeError);
  });
});
