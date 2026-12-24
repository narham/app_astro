import { describe, expect, it } from "vitest";
import { isValidTrainingTimeRange } from "@/lib/training-utils";

describe("training time range", () => {
  it("accepts a valid range", () => {
    expect(isValidTrainingTimeRange("16:00", "17:30")).toBe(true);
  });

  it("rejects equal and reversed times", () => {
    expect(isValidTrainingTimeRange("16:00", "16:00")).toBe(false);
    expect(isValidTrainingTimeRange("17:30", "16:00")).toBe(false);
  });

  it("rejects malformed or out-of-range values", () => {
    expect(isValidTrainingTimeRange("9:00", "17:30")).toBe(false);
    expect(isValidTrainingTimeRange("16:00", "24:00")).toBe(false);
  });
});
