import { describe, it, expect } from "vitest";
import { deriveMarketControl, MarketControlLevel } from "../src/lib/market/marketControl";

const level = (state: string, strengthLabel: MarketControlLevel["strengthLabel"] = "MODERATE"): MarketControlLevel => ({
  state,
  strengthLabel,
  scoreTrend: "STABLE",
  scoreChange: 0,
});

describe("relative S/R market control", () => {
  it("does not force a direction when both support and resistance weaken", () => {
    const result = deriveMarketControl(level("SUPPORT_WEAKENING"), level("RESISTANCE_WEAKENING"));
    expect(result.state).toBe("TWO_SIDED_DETERIORATION");
  });

  it("favours bullish pressure only when support strengthens and resistance weakens", () => {
    const result = deriveMarketControl(level("SUPPORT_STRENGTHENING"), level("RESISTANCE_WEAKENING"));
    expect(result.state).toBe("BULLISH_PRESSURE");
  });

  it("favours bearish pressure only when resistance strengthens and support weakens", () => {
    const result = deriveMarketControl(level("SUPPORT_WEAKENING"), level("RESISTANCE_STRENGTHENING"));
    expect(result.state).toBe("BEARISH_PRESSURE");
  });

  it("labels two strong boundaries as balanced range context", () => {
    const result = deriveMarketControl(level("STRONG_SUPPORT", "STRONG"), level("STRONG_RESISTANCE", "STRONG"));
    expect(result.state).toBe("BALANCED_RANGE");
  });

  it("does not call a score drop weakening when coverage changed", () => {
    const support = { ...level("WEAK_SUPPORT"), scoreTrend: "COVERAGE_CHANGED" as const, scoreChange: -18 };
    const result = deriveMarketControl(support, level("WEAK_RESISTANCE"));
    expect(result.support).toBe("WEAK");
    expect(result.state).toBe("INDECISIVE");
  });
});
