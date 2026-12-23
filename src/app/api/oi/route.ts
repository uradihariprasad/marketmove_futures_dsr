/**
 * OI Strike Intelligence.
 *
 * Serves the engine's timestamped OI observation windows, strike ladder,
 * positioning postures, momentum state and OI-derived candidate zones.
 * Reads already-polled shared state — no extra provider requests are made
 * here, so this tab stays consistent with the chain, Delta/CVD and S/R views.
 */
import { NextResponse } from "next/server";
import { ensureBoot } from "@/lib/market/engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const key = searchParams.get("instrumentKey") ?? "";
  if (!key) {
    return NextResponse.json({ ok: false, state: "FAILED", error: "instrumentKey required" }, { status: 400 });
  }

  const e = await ensureBoot();
  // prioritise this underlying on the next chain scheduler pass
  e.setFocus(key);

  const result = e.getOiIntelligence(key);
  if ("error" in result) {
    return NextResponse.json({
      ok: false,
      state: result.state,
      error: result.error,
      tokenStatus: e.getStatus().tokenStatus,
      asOf: Date.now(),
    });
  }

  // Reuse the existing Futures intelligence already assembled by unified S/R.
  // Futures is a cross-check: it may confirm or conflict with option-chain
  // momentum, but it must never invent an option-chain direction on its own.
  const unified = e.getUnifiedSR(key);
  const futuresIntelligence = unified?.futuresIntelligence ?? null;
  if (futuresIntelligence && (futuresIntelligence.status === "LIVE" || futuresIntelligence.status === "PARTIAL")) {
    const futuresDirection = futuresIntelligence.interpretation === "LONG_BUILDUP" || futuresIntelligence.interpretation === "SHORT_COVERING" ? "BULLISH"
      : futuresIntelligence.interpretation === "SHORT_BUILDUP" || futuresIntelligence.interpretation === "LONG_UNWINDING" ? "BEARISH" : "NEUTRAL";
    if (futuresDirection !== "NEUTRAL") {
      if (result.momentum.direction !== "NEUTRAL" && result.momentum.direction !== futuresDirection) {
        result.momentum.state = "CONFLICTING_OI_SIGNALS";
        result.momentum.stage = "MOMENTUM_TRANSITION";
        result.momentum.confirmation = "CONFLICTING";
        result.momentum.reasons.push(`live Futures positioning (${futuresIntelligence.interpretation}) opposes option-chain direction`);
        result.momentum.exhaustionEvidence.push("Futures and option-chain positioning are not aligned");
      } else if (result.momentum.direction === futuresDirection) {
        result.momentum.reasons.push(`Futures positioning (${futuresIntelligence.interpretation}) supports the option-chain direction`);
      } else {
        result.momentum.reasons.push(`Futures shows ${futuresDirection.toLowerCase()} positioning, but option-chain evidence is not directional; no market direction inferred`);
      }
    }
  }

  return NextResponse.json({
    ok: true,
    state: "LOADED",
    oi: result,
    futuresIntelligence,
    tokenStatus: e.getStatus().tokenStatus,
    marketPhase: e.getStatus().marketPhase,
    asOf: Date.now(),
  });
}
