// Pure FLYTX domain diagnosis engine.
// Zero React or browser dependencies. Uses SI units (cm, kg, ms) internally.

export const RIM_HEIGHT_CM = 305;
export const DEFAULT_DUNK_CLEARANCE_CM = 15;
export const DEFAULT_DUNK_LINE_CM = 320;
export const MIN_DUNK_LINE_CM = 310;
export const MAX_DUNK_LINE_CM = 335;
export const FLIGHT_ALBISO_HEIGHT_CM = 165;

export const FLIGHT_THRESHOLDS = {
  squatRatioTarget: 1.5,
  squatRatioReserve: 2.0,
  rsiTarget: 2.0,
  maxFastGctMs: 250,
  eurLow: 1.0,
  eurGood: 1.1,
  approachGainLowCm: 2.6,
  approachGainGoodCm: 5.7,
  fatigueDropPct: 0.05,
} as const;

export type DunkAttemptOutcome = "dunked" | "rim_touch" | "short";

export interface DunkAttemptRecord {
  id: string;
  outcome: DunkAttemptOutcome;
  note?: string;
  createdAt: string;
  manilaDate?: string;
}

export type WeakLinkBlock = "force" | "reactive" | "transfer" | "baseline_needed";

export type SwcVerdictKind = "better" | "worse" | "trivial" | "insufficient";

export interface DunkGapInput {
  standingReachCm: number;
  bestJumpCm: number;
  dunkLineCm?: number;
}

export interface DunkGapResult {
  rimCm: number;
  dunkLineCm: number;
  peakReachCm: number;
  /** Signed cm gap to 305 cm rim: positive = short, <= 0 = cleared. */
  gapToRimCm: number;
  /** Signed cm gap to target dunk line: positive = short, <= 0 = cleared. */
  gapToDunkCm: number;
  dunkReady: boolean;
  progressPct: number;
  statusLabel: string;
}

export interface SwcVerdictResult {
  swc: number;
  delta: number;
  verdict: SwcVerdictKind;
  summary: string;
}

export interface FatigueReadinessResult {
  fatigued: boolean;
  /** Decimal ratio matching FLIGHT_THRESHOLDS.fatigueDropPct (0.05 = 5% drop). Positive = drop. */
  dropPct: number;
  baselineCm: number | null;
  latestCm: number | null;
  recommendation: string;
}

export type WeakLinkPillarStatus = "strong" | "below_target" | "needs_test";

export interface WeakLinkPillar {
  key: "force" | "reactive" | "transfer";
  label: string;
  status: WeakLinkPillarStatus;
  valueLabel: string;
  targetLabel: string;
  note: string;
}

export interface DiagnoseWeakLinkInput {
  bodyWeightKg?: number | null;
  estimatedSquat1RmKg?: number | null;
  bestCmjCm?: number | null;
  bestSquatJumpCm?: number | null;
  bestApproachCm?: number | null;
  bestRsi?: number | null;
  bestGctMs?: number | null;
  recentCmjCm?: number[];
}

export interface WeakLinkDiagnosisResult {
  block: WeakLinkBlock;
  title: string;
  headline: string;
  rationale: string;
  trainingFocus: string;
  secondaryCues: string[];
  pillars: {
    force: WeakLinkPillar;
    reactive: WeakLinkPillar;
    transfer: WeakLinkPillar;
  };
  readiness: FatigueReadinessResult;
}

export interface DunkAttemptSummary {
  total: number;
  dunked: number;
  rimTouch: number;
  short: number;
  lastAttempt: DunkAttemptRecord | null;
  dunkRatePct: number;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function positiveFinite(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

export function clampDunkLineCm(raw: number | null | undefined): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return DEFAULT_DUNK_LINE_CM;
  }
  return Math.min(MAX_DUNK_LINE_CM, Math.max(MIN_DUNK_LINE_CM, Math.round(raw)));
}

/**
 * Computes gap from peak reach (standingReachCm + bestJumpCm) to the 305 cm rim
 * and the athlete's configurable dunk line (default 320 cm = 305 cm rim + 15 cm clearance).
 */
export function computeDunkGap(input: DunkGapInput): DunkGapResult {
  const reach = Number.isFinite(input.standingReachCm) ? Math.max(0, input.standingReachCm) : 0;
  const jump = Number.isFinite(input.bestJumpCm) ? Math.max(0, input.bestJumpCm) : 0;
  const dunkLineCm = clampDunkLineCm(input.dunkLineCm ?? DEFAULT_DUNK_LINE_CM);

  const peakReachCm = round1(reach + jump);
  const gapToRimCm = round1(RIM_HEIGHT_CM - peakReachCm);
  const gapToDunkCm = round1(dunkLineCm - peakReachCm);
  const dunkReady = peakReachCm >= dunkLineCm;

  const span = Math.max(1, dunkLineCm - reach);
  const rawPct = ((peakReachCm - reach) / span) * 100;
  const progressPct = Math.max(0, Math.min(100, Math.round(rawPct)));

  const statusLabel = dunkReady
    ? "Dunk Line Cleared"
    : peakReachCm >= RIM_HEIGHT_CM
      ? "Above Rim, Building Clearance"
      : "Building Toward Rim";

  return {
    rimCm: RIM_HEIGHT_CM,
    dunkLineCm,
    peakReachCm,
    gapToRimCm,
    gapToDunkCm,
    dunkReady,
    progressPct,
    statusLabel,
  };
}

/**
 * Computes Smallest Worthwhile Change (SWC = 0.2 * sample SD) from prior tests.
 * Uses sample standard deviation (n - 1 Bessel correction) because baseline tests
 * represent a finite sample of the athlete's true performance variability.
 * Returns "insufficient" when fewer than 3 previous values are provided.
 */
export function computeSwcVerdict(
  previousValues: number[],
  currentValue: number
): SwcVerdictResult {
  const valid = previousValues.filter((v) => typeof v === "number" && Number.isFinite(v));
  if (valid.length < 3 || typeof currentValue !== "number" || !Number.isFinite(currentValue)) {
    return {
      swc: 0,
      delta: 0,
      verdict: "insufficient",
      summary: "Need at least 3 baseline tests to calculate real change (SWC).",
    };
  }

  const n = valid.length;
  const mean = valid.reduce((sum, v) => sum + v, 0) / n;
  const variance = valid.reduce((sum, v) => sum + (v - mean) * (v - mean), 0) / (n - 1);
  const sampleSd = Math.sqrt(variance);
  const swc = round2(0.2 * sampleSd);
  const deltaRaw = currentValue - mean;
  const delta = round2(deltaRaw);

  if (deltaRaw > 0.2 * sampleSd + 1e-9) {
    return {
      swc,
      delta,
      verdict: "better",
      summary: `True gain: +${delta.toFixed(2)} above baseline (exceeds SWC of ${swc.toFixed(2)}).`,
    };
  }

  if (deltaRaw < -(0.2 * sampleSd + 1e-9)) {
    return {
      swc,
      delta,
      verdict: "worse",
      summary: `Meaningful drop: ${delta.toFixed(2)} below baseline (exceeds SWC of ${swc.toFixed(2)}).`,
    };
  }

  return {
    swc,
    delta,
    verdict: "trivial",
    summary: `Within normal noise (change ${delta >= 0 ? "+" : ""}${delta.toFixed(2)} inside +/- ${swc.toFixed(2)} SWC).`,
  };
}

/**
 * Compares the latest CMJ against the mean of up to 5 prior CMJs.
 * Flags fatigued when the drop from baseline is >= 5% (FLIGHT_THRESHOLDS.fatigueDropPct).
 */
export function checkFatigueReadiness(recentCmjCm: number[]): FatigueReadinessResult {
  const valid = recentCmjCm.filter((v) => typeof v === "number" && Number.isFinite(v) && v > 0);
  if (valid.length < 2) {
    return {
      fatigued: false,
      dropPct: 0,
      baselineCm: valid.length === 1 ? round1(valid[0]!) : null,
      latestCm: valid.length === 1 ? round1(valid[0]!) : null,
      recommendation: "Log at least 2 CMJ tests to activate the 5% fatigue readiness guard.",
    };
  }

  const latestRaw = valid[valid.length - 1]!;
  const prior = valid.slice(0, -1).slice(-5);
  const baselineRaw = prior.reduce((sum, v) => sum + v, 0) / prior.length;
  const rawDropPct = (baselineRaw - latestRaw) / baselineRaw;
  const fatigued = rawDropPct >= FLIGHT_THRESHOLDS.fatigueDropPct - 1e-9;
  const dropPct = round4(rawDropPct);

  return {
    fatigued,
    dropPct,
    baselineCm: round1(baselineRaw),
    latestCm: round1(latestRaw),
    recommendation: fatigued
      ? `CMJ is ${(rawDropPct * 100).toFixed(1)}% below recent baseline. Trim max plyometric volume today and focus on tendon isometrics and recovery.`
      : "Readiness is clear for scheduled power and jump work.",
  };
}

/**
 * Classifies the athlete's active limiting block from Force, Reactive, and Transfer pillars.
 * Priority order:
 * 1) baseline_needed (neither squat ratio nor RSI/GCT exists)
 * 2) force (squatRatio < 1.5x BW)
 * 3) reactive (RSI < 2.0 or GCT > 250 ms)
 * 4) transfer (both available thresholds cleared or force cleared with approach/EUR refinement)
 */
export function diagnoseWeakLink(input: DiagnoseWeakLinkInput): WeakLinkDiagnosisResult {
  const bwKg = positiveFinite(input.bodyWeightKg);
  const squat1RmKg = positiveFinite(input.estimatedSquat1RmKg);
  const cmjCm = positiveFinite(input.bestCmjCm);
  const sjCm = positiveFinite(input.bestSquatJumpCm);
  const approachCm = positiveFinite(input.bestApproachCm);
  const rsi = positiveFinite(input.bestRsi);
  const gctMs = positiveFinite(input.bestGctMs);

  const squatRatio = bwKg !== null && squat1RmKg !== null ? round2(squat1RmKg / bwKg) : null;
  const eur = cmjCm !== null && sjCm !== null ? round2(cmjCm / sjCm) : null;
  const approachGainCm = approachCm !== null && cmjCm !== null ? round1(approachCm - cmjCm) : null;
  const readiness = checkFatigueReadiness(input.recentCmjCm ?? []);

  const secondaryCues: string[] = [];

  if (approachGainCm !== null && approachGainCm < FLIGHT_THRESHOLDS.approachGainLowCm) {
    secondaryCues.push(
      `Approach gain is only +${approachGainCm.toFixed(1)} cm (low threshold < +${FLIGHT_THRESHOLDS.approachGainLowCm} cm). Drill penultimate stride speed and hard block-step conversion.`
    );
  } else if (approachGainCm !== null && approachGainCm < FLIGHT_THRESHOLDS.approachGainGoodCm) {
    secondaryCues.push(
      `Approach gain is +${approachGainCm.toFixed(1)} cm (good target +${FLIGHT_THRESHOLDS.approachGainGoodCm} cm). Sharpen last-two-step rhythm to reduce braking loss.`
    );
  }

  if (eur !== null && eur < FLIGHT_THRESHOLDS.eurLow) {
    secondaryCues.push(
      `EUR is ${eur.toFixed(2)} (below ${FLIGHT_THRESHOLDS.eurLow.toFixed(2)}). Check countermovement rhythm or residual fatigue because CMJ sits below Squat Jump.`
    );
  } else if (eur !== null && eur < FLIGHT_THRESHOLDS.eurGood) {
    secondaryCues.push(
      `EUR is ${eur.toFixed(2)} (target >= ${FLIGHT_THRESHOLDS.eurGood.toFixed(2)}). Blend crisp elastic hops with force work to improve stretch-shortening reuse.`
    );
  }

  if (readiness.fatigued) {
    secondaryCues.push(
      `Fatigue alert: latest CMJ dropped ${(readiness.dropPct * 100).toFixed(1)}% below recent baseline. Cut high-impact plyometrics until CMJ rebounds.`
    );
  }

  const hasForceMetric = squatRatio !== null;
  const hasReactiveMetric = rsi !== null || gctMs !== null;

  const forcePillar: WeakLinkPillar = {
    key: "force",
    label: "Force (Squat 1RM/BW)",
    status:
      squatRatio === null
        ? "needs_test"
        : squatRatio < FLIGHT_THRESHOLDS.squatRatioTarget
          ? "below_target"
          : "strong",
    valueLabel: squatRatio !== null ? `${squatRatio.toFixed(2)}x BW` : "No squat 1RM",
    targetLabel: `>= ${FLIGHT_THRESHOLDS.squatRatioTarget.toFixed(1)}x BW (reserve ${FLIGHT_THRESHOLDS.squatRatioReserve.toFixed(1)}x)`,
    note:
      squatRatio === null
        ? "Enter your Squat 1RM or run Lift VBT to unlock your force ratio."
        : squatRatio >= FLIGHT_THRESHOLDS.squatRatioReserve
          ? "Deep force reserve reached. Shift primary emphasis to speed and reactive transfer."
          : squatRatio >= FLIGHT_THRESHOLDS.squatRatioTarget
            ? "Minimum force floor cleared. Maintain strength while pushing reactive speed."
            : "Raw force production is below the 1.5x BW target for high-output jumping.",
  };

  const reactiveBelow =
    (rsi !== null && rsi < FLIGHT_THRESHOLDS.rsiTarget) ||
    (gctMs !== null && gctMs > FLIGHT_THRESHOLDS.maxFastGctMs);

  const reactiveParts: string[] = [];
  if (rsi !== null) reactiveParts.push(`RSI ${rsi.toFixed(2)}`);
  if (gctMs !== null) reactiveParts.push(`GCT ${Math.round(gctMs)} ms`);

  const reactivePillar: WeakLinkPillar = {
    key: "reactive",
    label: "Reactive (RSI & GCT)",
    status: !hasReactiveMetric ? "needs_test" : reactiveBelow ? "below_target" : "strong",
    valueLabel: reactiveParts.length > 0 ? reactiveParts.join(" · ") : "No drop jump test",
    targetLabel: `RSI >= ${FLIGHT_THRESHOLDS.rsiTarget.toFixed(1)}, GCT <= ${FLIGHT_THRESHOLDS.maxFastGctMs} ms`,
    note: !hasReactiveMetric
      ? "Run a Drop Jump RSI test in Lab to measure tendon spring and ground contact time."
      : reactiveBelow
        ? "Ground contact is too slow or rebound height is limited. Prioritize stiff ankle pogos and low-box rebounds."
        : "Fast elastic rebound cleared. Tendons handle reactive load efficiently.",
  };

  const hasTransferMetric = approachGainCm !== null || eur !== null;
  const transferBelow =
    (approachGainCm !== null && approachGainCm < FLIGHT_THRESHOLDS.approachGainLowCm) ||
    (eur !== null && eur < FLIGHT_THRESHOLDS.eurLow);

  const transferParts: string[] = [];
  if (approachGainCm !== null) transferParts.push(`+${approachGainCm.toFixed(1)} cm approach`);
  if (eur !== null) transferParts.push(`EUR ${eur.toFixed(2)}`);

  const transferPillar: WeakLinkPillar = {
    key: "transfer",
    label: "Transfer (Approach & EUR)",
    status: !hasTransferMetric ? "needs_test" : transferBelow ? "below_target" : "strong",
    valueLabel: transferParts.length > 0 ? transferParts.join(" · ") : "Needs CMJ + Approach/SJ",
    targetLabel: `Approach >= +${FLIGHT_THRESHOLDS.approachGainGoodCm} cm, EUR >= ${FLIGHT_THRESHOLDS.eurGood.toFixed(1)}`,
    note: !hasTransferMetric
      ? "Log an approach jump and Squat Jump alongside CMJ to check speed conversion."
      : transferBelow
        ? "Horizontal speed or eccentric timing is leaking vertical height at takeoff."
        : "Stretch-shortening reuse and approach conversion are tracking well.",
  };

  let block: WeakLinkBlock;
  let title: string;
  let headline: string;
  let rationale: string;
  let trainingFocus: string;

  if (!hasForceMetric && !hasReactiveMetric) {
    block = "baseline_needed";
    title = "Baseline Needed";
    headline = "Log Squat 1RM or Drop Jump RSI";
    rationale =
      "We need at least a Squat 1RM relative to bodyweight or a Drop Jump RSI/GCT test before naming your limiting block.";
    trainingFocus = "Complete a Lab jump test and enter your Squat 1RM in Progress or Lab.";
  } else if (squatRatio !== null && squatRatio < FLIGHT_THRESHOLDS.squatRatioTarget) {
    block = "force";
    title = "Force Block";
    headline = `Build Squat Strength (${squatRatio.toFixed(2)}x -> ${FLIGHT_THRESHOLDS.squatRatioTarget.toFixed(1)}x BW)`;
    rationale = `Your squat 1RM is ${squatRatio.toFixed(2)}x bodyweight, below the ${FLIGHT_THRESHOLDS.squatRatioTarget.toFixed(1)}x BW force threshold. Stronger legs raise the force ceiling every jump depends on.`;
    trainingFocus = "Prioritize pause squats, split squats, RDL force work, and low-volume crisp jumps.";
  } else if (reactiveBelow) {
    block = "reactive";
    title = "Reactive Block";
    headline =
      rsi !== null && rsi < FLIGHT_THRESHOLDS.rsiTarget
        ? `Sharpen Drop RSI (${rsi.toFixed(2)} -> ${FLIGHT_THRESHOLDS.rsiTarget.toFixed(1)})`
        : `Cut Ground Contact (${gctMs !== null ? Math.round(gctMs) : 0} ms -> <= ${FLIGHT_THRESHOLDS.maxFastGctMs} ms)`;
    rationale =
      "Your reactive elasticity is lagging behind your strength base. Improving tendon stiffness and short ground contact turns force into instant bounce.";
    trainingFocus = "Prioritize stiff-ankle pogos, low-box depth rebounds, hurdle hops, and isometric calf armor.";
  } else {
    block = "transfer";
    title = "Transfer Block";
    headline = "Convert Strength Into Max Rim Approach";
    rationale =
      squatRatio !== null && hasReactiveMetric
        ? "Your measured force and reactive thresholds are cleared. Peak gains now come from penultimate mechanics, approach velocity, and contrast potentiation."
        : "Your available baseline cleared the primary threshold. Focus on max-intent approach jumps while completing any missing Force or Reactive test.";
    trainingFocus = "Prioritize 2-foot and 1-foot max approaches, penultimate footwork, and contrast triplets.";
  }

  return {
    block,
    title,
    headline,
    rationale,
    trainingFocus,
    secondaryCues,
    pillars: {
      force: forcePillar,
      reactive: reactivePillar,
      transfer: transferPillar,
    },
    readiness,
  };
}

/**
 * Summarizes logged court dunk attempts into quick tallies and conversion rate.
 */
export function summarizeDunkAttempts(attempts: DunkAttemptRecord[]): DunkAttemptSummary {
  const valid = Array.isArray(attempts) ? attempts : [];
  let dunked = 0;
  let rimTouch = 0;
  let short = 0;
  let lastAttempt: DunkAttemptRecord | null = null;
  let lastTs = -Infinity;

  for (const item of valid) {
    if (item.outcome === "dunked") dunked += 1;
    else if (item.outcome === "rim_touch") rimTouch += 1;
    else if (item.outcome === "short") short += 1;

    const ts = Date.parse(item.createdAt);
    const comparable = Number.isFinite(ts) ? ts : -1;
    if (lastAttempt === null || comparable >= lastTs) {
      lastAttempt = item;
      lastTs = comparable;
    }
  }

  const total = dunked + rimTouch + short;
  const dunkRatePct = total === 0 ? 0 : Math.round((dunked / total) * 100);

  return {
    total,
    dunked,
    rimTouch,
    short,
    lastAttempt,
    dunkRatePct,
  };
}
