/**
 * Relative Support/Resistance strength interpretation.
 *
 * This layer does not modify either level score. It compares the independently
 * calculated level states and deliberately permits an INDECISIVE / TWO-SIDED
 * result instead of forcing bullish and bearish labels to be opposites.
 */
export interface MarketControlLevel {
  state: string;
  scoreTrend: "RISING" | "FALLING" | "STABLE" | "NEW" | "COVERAGE_CHANGED";
  scoreChange: number | null;
  strengthLabel: "STRONG" | "MODERATE" | "WEAK" | "VERY_WEAK" | "LOW_COVERAGE" | "UNCONFIRMED";
}

export type RelativeLevelCondition = "STRENGTHENING" | "WEAKENING" | "STRONG" | "WEAK" | "UNKNOWN";
export type MarketControlState = "BULLISH_PRESSURE" | "BEARISH_PRESSURE" | "BULLISH_PRESSURE_BUILDING" | "BEARISH_PRESSURE_BUILDING" | "BULLISH_CONTROL" | "BEARISH_CONTROL" | "BALANCED_RANGE" | "TWO_SIDED_DETERIORATION" | "INDECISIVE";

export interface MarketControlResult {
  state: MarketControlState;
  label: string;
  detail: string;
  support: RelativeLevelCondition;
  resistance: RelativeLevelCondition;
}

function condition(level: MarketControlLevel | null | undefined): RelativeLevelCondition {
  if (!level) return "UNKNOWN";
  if (level.state.includes("WEAKENING") || level.state.includes("BREAKDOWN_RISK") || level.state.includes("BREAKOUT_RISK") || level.state === "BROKEN") return "WEAKENING";
  if (level.state.includes("STRENGTHENING")) return "STRENGTHENING";
  // Only stable-coverage score changes can imply strengthening/weakening.
  if (level.scoreTrend === "RISING" && (level.scoreChange ?? 0) >= 4) return "STRENGTHENING";
  if (level.scoreTrend === "FALLING" && (level.scoreChange ?? 0) <= -4) return "WEAKENING";
  if (level.strengthLabel === "STRONG") return "STRONG";
  if (level.strengthLabel === "WEAK" || level.strengthLabel === "VERY_WEAK") return "WEAK";
  return "UNKNOWN";
}

export function deriveMarketControl(
  support: MarketControlLevel | null | undefined,
  resistance: MarketControlLevel | null | undefined,
): MarketControlResult {
  const sup = condition(support);
  const res = condition(resistance);
  if (sup === "WEAKENING" && res === "WEAKENING") {
    return { state: "TWO_SIDED_DETERIORATION", label: "TWO-SIDED DETERIORATION", detail: "Both level scores/evidence are deteriorating. This is a transition or evidence-quality warning, not a bullish or bearish signal by itself.", support: sup, resistance: res };
  }
  if ((sup === "STRENGTHENING" || sup === "STRONG") && res === "WEAKENING") {
    return { state: "BULLISH_PRESSURE", label: "BULLISH PRESSURE", detail: "Support is holding or gaining evidence while resistance is losing evidence. Upside pressure is favoured, not guaranteed.", support: sup, resistance: res };
  }
  if ((res === "STRENGTHENING" || res === "STRONG") && sup === "WEAKENING") {
    return { state: "BEARISH_PRESSURE", label: "BEARISH PRESSURE", detail: "Resistance is holding or gaining evidence while support is losing evidence. Downside pressure is favoured, not guaranteed.", support: sup, resistance: res };
  }
  if ((sup === "STRONG" || sup === "STRENGTHENING") && (res === "STRONG" || res === "STRENGTHENING")) {
    return { state: "BALANCED_RANGE", label: "BALANCED / RANGE CONTEXT", detail: "Both boundaries have meaningful or improving evidence. Neither side has established control.", support: sup, resistance: res };
  }
  if ((sup === "STRENGTHENING" || sup === "STRONG") && res === "WEAK") {
    const strong = sup === "STRONG";
    return { state: strong ? "BULLISH_CONTROL" : "BULLISH_PRESSURE_BUILDING", label: strong ? "BULLISH CONTROL" : "BULLISH PRESSURE BUILDING", detail: "Support evidence is stronger while resistance evidence is weak. Upside context is favoured, but breakout acceptance still needs confirmation.", support: sup, resistance: res };
  }
  if ((res === "STRENGTHENING" || res === "STRONG") && sup === "WEAK") {
    const strong = res === "STRONG";
    return { state: strong ? "BEARISH_CONTROL" : "BEARISH_PRESSURE_BUILDING", label: strong ? "BEARISH CONTROL" : "BEARISH PRESSURE BUILDING", detail: "Resistance evidence is stronger while support evidence is weak. Downside context is favoured, but breakdown acceptance still needs confirmation.", support: sup, resistance: res };
  }
  return { state: "INDECISIVE", label: "INDECISIVE / NO CLEAR CONTROL", detail: "Available level evidence does not establish a reliable directional advantage.", support: sup, resistance: res };
}
