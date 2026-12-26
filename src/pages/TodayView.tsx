import { useMemo, useState } from "react";
import {
  VALID_ATHLETE_TIERS,
  VALID_EQUIPMENT_TRACKS,
  type AthleteTier,
  type EquipmentTrack,
} from "../../shared/catalog";
import { Icon } from "../components/Icons";
import JointReadinessPicker from "../components/JointReadinessPicker";
import { STACK_CATEGORY_META } from "../components/TrainingStackCalendar";
import { getExerciseSafe } from "../data/exercises";
import {
  clampDunkLineCm,
  computeDunkGap,
  diagnoseWeakLink,
  FLIGHT_THRESHOLDS,
  MAX_DUNK_LINE_CM,
  MIN_DUNK_LINE_CM,
  RIM_HEIGHT_CM,
  summarizeDunkAttempts,
  type DunkAttemptOutcome,
} from "../data/flightDiagnosis";
import { getProgramByTierModel, peso } from "../data";
import { cmToInches, formatHeightUnit } from "../data/jumpPhysics";
import { EQUIPMENT_TRACK_LABELS, TIER_OVERVIEWS, type ResolvedDayPlan } from "../data/programSystem";
import type { ReadinessResult } from "../data/recoveryEngine";
import {
  getManilaDateKey,
  type AthleteProfileLocal,
  type JointZoneId,
  type JumpMeasurementRecord,
  type LengthUnit,
  type LiftVbtSessionRecord,
  type StackPlanEntryRecord,
  type WeightUnit,
} from "../db/fazoneDb";

const OUTCOME_LABELS: Record<DunkAttemptOutcome, string> = {
  dunked: "Dunked",
  rim_touch: "Rim Touch",
  short: "Short",
};

function formatGapDistance(cm: number, unit: LengthUnit): string {
  const absCm = Math.abs(cm);
  if (unit === "in") {
    return `${cmToInches(absCm).toFixed(1)} in (${absCm.toFixed(1)} cm)`;
  }
  return `${absCm.toFixed(1)} cm (${cmToInches(absCm).toFixed(1)} in)`;
}

export default function TodayView({
  profile,
  plan,
  readiness,
  sorenessMap,
  weightUnit,
  lengthUnit,
  gameDayActive,
  isOnline,
  pendingSyncCount,
  canInstallApp,
  isIos,
  isStandalone,
  stackPlans = [],
  measurements = [],
  liftSessions = [],
  unlockedTiers = VALID_ATHLETE_TIERS,
  onChangeTier,
  onUpgradeTier,
  onChangeTrack,
  onToggleGameDay,
  onToggleWeightUnit,
  onToggleLengthUnit,
  onUpdateSoreness,
  onSwapExercise,
  onResetSwaps,
  onStartWorkout,
  onOpenAnalyzer,
  onOpenLabSuite,
  onOpenPlanner,
  onOpenRecovery,
  onLogDunkAttempt,
  onUpdateFlightTargets,
  onToggleStackEntry,
  onInstallApp,
}: {
  profile: AthleteProfileLocal;
  plan: ResolvedDayPlan;
  readiness: ReadinessResult;
  sorenessMap: Record<JointZoneId, number>;
  weightUnit: WeightUnit;
  lengthUnit: LengthUnit;
  gameDayActive: boolean;
  isOnline: boolean;
  pendingSyncCount: number;
  canInstallApp: boolean;
  isIos: boolean;
  isStandalone: boolean;
  stackPlans?: StackPlanEntryRecord[];
  measurements?: JumpMeasurementRecord[];
  liftSessions?: LiftVbtSessionRecord[];
  unlockedTiers?: readonly AthleteTier[];
  onChangeTier: (tier: AthleteTier) => void;
  onUpgradeTier?: (tier: AthleteTier) => void;
  onChangeTrack: (track: EquipmentTrack) => void;
  onToggleGameDay: () => void;
  onToggleWeightUnit: () => void;
  onToggleLengthUnit: () => void;
  onUpdateSoreness: (next: Record<JointZoneId, number>) => void;
  onSwapExercise: (originalId: string, swapToId: string) => void;
  onResetSwaps: () => void;
  onStartWorkout: () => void;
  onOpenAnalyzer: () => void;
  onOpenLabSuite?: (suite: "jump" | "lift" | "sprint") => void;
  onOpenPlanner?: () => void;
  onOpenRecovery?: () => void;
  onLogDunkAttempt?: (outcome: DunkAttemptOutcome) => Promise<void> | void;
  onUpdateFlightTargets?: (targets: { dunkLineCm?: number; squat1RmKg?: number | null }) => Promise<void> | void;
  onToggleStackEntry?: (entry: StackPlanEntryRecord) => Promise<void> | void;
  onInstallApp: () => void;
}) {
  const [showJointPicker, setShowJointPicker] = useState(false);
  const [editingDunkLine, setEditingDunkLine] = useState(false);
  const [loggingAttempt, setLoggingAttempt] = useState(false);
  const [lastLoggedLabel, setLastLoggedLabel] = useState<string | null>(null);

  const todayKey = useMemo(() => getManilaDateKey(), []);
  const todayStackItems = useMemo(
    () => stackPlans.filter((item) => item.manilaDate === todayKey),
    [stackPlans, todayKey]
  );

  const flightMetrics = useMemo(() => {
    const chrono = [...measurements].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    const cmjRows = chrono.filter(
      (j) =>
        j.protocol === "cmj" &&
        (!j.subProtocol || j.subProtocol === "cmj") &&
        j.side !== "left" &&
        j.side !== "right"
    );
    const sjRows = chrono.filter((j) => j.subProtocol === "squat_jump");
    const approachRows = chrono.filter(
      (j) => j.protocol === "approach_2ft" || j.protocol === "approach_1ft"
    );
    const dropRows = chrono.filter(
      (j) => j.protocol === "drop_rsi" || j.subProtocol === "drop_rsi" || j.subProtocol === "repeat_rsi_10_5"
    );

    const bestCmjCm = cmjRows.length > 0 ? Math.max(...cmjRows.map((j) => j.heightCm)) : null;
    const bestSquatJumpCm = sjRows.length > 0 ? Math.max(...sjRows.map((j) => j.heightCm)) : null;
    const bestApproachCm = approachRows.length > 0 ? Math.max(...approachRows.map((j) => j.heightCm)) : null;
    const bestOverallJumpCm = chrono.length > 0 ? Math.max(...chrono.map((j) => j.heightCm)) : 0;
    const bestJumpForDunkCm = bestApproachCm ?? bestCmjCm ?? bestOverallJumpCm;

    const rsiVals = chrono.map((j) => j.rsi).filter((v): v is number => typeof v === "number" && v > 0);
    const gctMsVals = dropRows
      .map((j) => (typeof j.gctSec === "number" && j.gctSec > 0 ? j.gctSec * 1000 : null))
      .filter((v): v is number => v !== null);
    const bestRsi = rsiVals.length > 0 ? Math.max(...rsiVals) : null;
    const bestGctMs = gctMsVals.length > 0 ? Math.min(...gctMsVals) : null;

    const squatLifts = liftSessions.filter(
      (s) => s.exercise.toLowerCase().includes("squat") && typeof s.estimated1RmKg === "number" && s.estimated1RmKg > 0
    );
    const derivedSquat1RmKg =
      squatLifts.length > 0 ? Math.max(...squatLifts.map((s) => s.estimated1RmKg ?? 0)) : null;
    const effectiveSquat1RmKg =
      typeof profile.squat1RmKg === "number" && profile.squat1RmKg > 0
        ? profile.squat1RmKg
        : derivedSquat1RmKg;

    const dunkLineCm = clampDunkLineCm(profile.dunkLineCm);
    const dunkGap = computeDunkGap({
      standingReachCm: profile.standingReachCm,
      bestJumpCm: bestJumpForDunkCm,
      dunkLineCm,
    });

    const diagnosis = diagnoseWeakLink({
      bodyWeightKg: profile.weightKg,
      estimatedSquat1RmKg: effectiveSquat1RmKg,
      bestCmjCm,
      bestSquatJumpCm,
      bestApproachCm,
      bestRsi,
      bestGctMs,
      recentCmjCm: cmjRows.map((j) => j.heightCm),
    });

    const attemptSummary = summarizeDunkAttempts(profile.dunkAttempts ?? []);

    const squatRatio =
      effectiveSquat1RmKg !== null && profile.weightKg > 0
        ? Math.round((effectiveSquat1RmKg / profile.weightKg) * 100) / 100
        : null;

    const totalBarSpan = Math.max(1, dunkGap.dunkLineCm - profile.standingReachCm);
    const rimMarkerPct = Math.max(
      0,
      Math.min(100, Math.round(((RIM_HEIGHT_CM - profile.standingReachCm) / totalBarSpan) * 100))
    );

    return {
      dunkGap,
      diagnosis,
      attemptSummary,
      squatRatio,
      bestRsi,
      bestGctMs,
      bestJumpForDunkCm,
      rimMarkerPct,
      hasJumpData: chrono.length > 0,
    };
  }, [measurements, liftSessions, profile.dunkAttempts, profile.dunkLineCm, profile.squat1RmKg, profile.standingReachCm, profile.weightKg]);

  const launchSuite = (suite: "jump" | "lift" | "sprint") => {
    if (onOpenLabSuite) {
      onOpenLabSuite(suite);
    } else {
      onOpenAnalyzer();
    }
  };

  const handleLogAttempt = async (outcome: DunkAttemptOutcome) => {
    if (!onLogDunkAttempt || loggingAttempt) return;
    setLoggingAttempt(true);
    try {
      await onLogDunkAttempt(outcome);
      setLastLoggedLabel(`Logged: ${OUTCOME_LABELS[outcome]}`);
    } finally {
      setLoggingAttempt(false);
    }
  };

  const handleStepDunkLine = (deltaCm: number) => {
    if (!onUpdateFlightTargets) return;
    const next = clampDunkLineCm(flightMetrics.dunkGap.dunkLineCm + deltaCm);
    void onUpdateFlightTargets({ dunkLineCm: next });
  };

  const cycleNextSwap = (originalExerciseId: string, activeId: string, swapPool: string[]) => {
    const options = [originalExerciseId, ...swapPool].filter((v, idx, arr) => arr.indexOf(v) === idx);
    if (options.length <= 1) return;
    const currentIndex = options.indexOf(activeId);
    const nextId = options[(currentIndex + 1) % options.length] ?? originalExerciseId;
    onSwapExercise(originalExerciseId, nextId);
  };

  const completedThisWeek = profile.completedDayKeys.filter((k) =>
    k.startsWith(`${profile.tier}-w${profile.currentWeek}-`)
  ).length;

  const readinessColor =
    readiness.tendonStatus === "red"
      ? "#ff5470"
      : readiness.tendonStatus === "amber"
        ? "#f5a623"
        : "#38d0f2";

  const { dunkGap, diagnosis, attemptSummary } = flightMetrics;
  const blockTone =
    diagnosis.block === "force" || diagnosis.block === "reactive"
      ? "#f5a623"
      : diagnosis.block === "transfer"
        ? "#38d0f2"
        : "#f5c451";

  return (
    <div className="app-section">
      {/* Connectivity + Quick Prefs Bar */}
      <div className="app-utility-bar">
        <div className={`sync-pill ${isOnline ? "is-online" : "is-offline"}`}>
          <Icon name={isOnline ? "wifi" : "wifiOff"} size={14} />
          <span>
            {isOnline
              ? pendingSyncCount > 0
                ? `Online · Syncing (${pendingSyncCount})`
                : "Online · Synced"
              : "Offline Mode · Saved Locally"}
          </span>
        </div>

        <div style={{ display: "flex", gap: "0.4rem", alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" className="mini-pill" onClick={onToggleWeightUnit} title="Switch kg / lb">
            {weightUnit.toUpperCase()}
          </button>
          <button type="button" className="mini-pill" onClick={onToggleLengthUnit} title="Switch cm / in">
            {lengthUnit.toUpperCase()}
          </button>
          {!isStandalone && (canInstallApp || isIos) && (
            <button type="button" className="mini-pill is-active" onClick={onInstallApp}>
              <Icon name="download" size={14} />
              Install App
            </button>
          )}
        </div>
      </div>

      {/* Install Notice for iOS Safari when PWA prompt isn't programmatic */}
      {!isStandalone && !canInstallApp && isIos && (
        <div className="install-hint-banner">
          <Icon name="download" size={16} />
          <span>On iPhone Safari, tap Share then "Add to Home Screen" for full-screen offline court access.</span>
        </div>
      )}

      {/* FLYTX Dunk Line & Weak-Link Command Card (Above the Fold) */}
      <section
        aria-label="FLYTX Dunk Line and Weak-Link Command Card"
        style={{
          background: "var(--fa-surface)",
          border: "1px solid var(--fa-border-control)",
          borderRadius: "var(--fa-radius-card)",
          padding: "1.1rem",
          display: "grid",
          gap: "1rem",
        }}
      >
        {/* Question 1: Gap to Dunk Line */}
        <div style={{ display: "grid", gap: "0.65rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem", flexWrap: "wrap" }}>
            <div style={{ display: "grid", gap: "0.18rem" }}>
              <span
                style={{
                  fontFamily: "var(--fa-mono)",
                  fontSize: "0.7rem",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: "var(--fa-text-muted)",
                  fontWeight: 700,
                }}
              >
                FLYTX Dunk Line Command
              </span>
              <h2
                className="tabular-nums"
                style={{
                  margin: 0,
                  fontSize: "clamp(1.35rem, 4vw, 1.85rem)",
                  lineHeight: 1.1,
                  fontWeight: 800,
                  color: dunkGap.dunkReady ? "#38d0f2" : "var(--fa-white)",
                }}
              >
                {dunkGap.dunkReady
                  ? "DUNK LINE CLEARED"
                  : `${formatGapDistance(dunkGap.gapToDunkCm, lengthUnit)} to Dunk Line`}
              </h2>
              <span className="muted tabular-nums" style={{ fontSize: "0.8rem" }}>
                Peak Reach {dunkGap.peakReachCm.toFixed(1)} cm (Reach {profile.standingReachCm.toFixed(0)} + Jump{" "}
                {flightMetrics.hasJumpData ? formatHeightUnit(flightMetrics.bestJumpForDunkCm, lengthUnit) : "0 cm"})
                {" · "}
                Rim {RIM_HEIGHT_CM} cm
              </span>
            </div>

            {onUpdateFlightTargets && (
              <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="mini-pill"
                  onClick={() => setEditingDunkLine((v) => !v)}
                  aria-expanded={editingDunkLine}
                >
                  <Icon name="target" size={14} />
                  Target {dunkGap.dunkLineCm} cm
                </button>
                {editingDunkLine && (
                  <div style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                    <button
                      type="button"
                      className="mini-pill"
                      aria-label="Lower dunk line target by 5 cm"
                      disabled={dunkGap.dunkLineCm <= MIN_DUNK_LINE_CM}
                      onClick={() => handleStepDunkLine(-5)}
                    >
                      -5
                    </button>
                    <button
                      type="button"
                      className="mini-pill"
                      aria-label="Raise dunk line target by 5 cm"
                      disabled={dunkGap.dunkLineCm >= MAX_DUNK_LINE_CM}
                      onClick={() => handleStepDunkLine(5)}
                    >
                      +5
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Progress Bar: Standing Reach -> Peak Reach -> 305 cm Rim -> dunkLineCm */}
          <div style={{ display: "grid", gap: "0.35rem" }}>
            <div
              role="progressbar"
              aria-label="Progress toward Dunk Line"
              aria-valuenow={dunkGap.progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              style={{
                position: "relative",
                height: "0.85rem",
                borderRadius: "var(--fa-radius-pill)",
                background: "var(--fa-surface-raised)",
                border: "1px solid var(--fa-border)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  insetBlock: 0,
                  left: 0,
                  width: `${dunkGap.progressPct}%`,
                  background: dunkGap.dunkReady ? "#38d0f2" : "var(--fa-green)",
                  transition: "width 240ms ease",
                }}
              />
              <div
                aria-hidden="true"
                title={`Rim ${RIM_HEIGHT_CM} cm`}
                style={{
                  position: "absolute",
                  insetBlock: 0,
                  left: `${flightMetrics.rimMarkerPct}%`,
                  width: "2px",
                  background: "#f5a623",
                }}
              />
            </div>
            <div
              className="tabular-nums"
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "0.5rem",
                fontSize: "0.72rem",
                fontFamily: "var(--fa-mono)",
                color: "var(--fa-text-muted)",
                flexWrap: "wrap",
              }}
            >
              <span>Reach {profile.standingReachCm.toFixed(0)} cm</span>
              <span style={{ color: "#f5c451" }}>Rim {RIM_HEIGHT_CM} cm</span>
              <span style={{ color: "#38d0f2" }}>Dunk Line {dunkGap.dunkLineCm} cm ({dunkGap.progressPct}%)</span>
            </div>
          </div>

          {/* 1-Tap Court Dunk Attempt Logger */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "0.65rem",
              flexWrap: "wrap",
              paddingTop: "0.55rem",
              borderTop: "1px solid var(--fa-border)",
            }}
          >
            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", alignItems: "center" }}>
              <button
                type="button"
                className="mini-pill is-active"
                disabled={!onLogDunkAttempt || loggingAttempt}
                onClick={() => void handleLogAttempt("dunked")}
              >
                <Icon name="check" size={13} /> Dunked
              </button>
              <button
                type="button"
                className="mini-pill"
                disabled={!onLogDunkAttempt || loggingAttempt}
                onClick={() => void handleLogAttempt("rim_touch")}
              >
                Rim Touch
              </button>
              <button
                type="button"
                className="mini-pill"
                disabled={!onLogDunkAttempt || loggingAttempt}
                onClick={() => void handleLogAttempt("short")}
              >
                Short
              </button>
            </div>
            <div
              className="tabular-nums"
              role="status"
              style={{ fontSize: "0.76rem", fontFamily: "var(--fa-mono)", color: "var(--fa-text-secondary)" }}
            >
              {lastLoggedLabel ? `${lastLoggedLabel} · ` : ""}
              Tally: {attemptSummary.dunked}D / {attemptSummary.rimTouch}R / {attemptSummary.short}S
            </div>
          </div>
        </div>

        {/* Question 2: Active Weak Link + Threshold Badges + CMJ Fatigue Guard */}
        <div
          style={{
            display: "grid",
            gap: "0.6rem",
            paddingTop: "0.85rem",
            borderTop: "1px solid var(--fa-border)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
              <span
                style={{
                  fontFamily: "var(--fa-mono)",
                  fontSize: "0.72rem",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: blockTone,
                  border: `1px solid ${blockTone}`,
                  borderRadius: "var(--fa-radius-pill)",
                  padding: "0.18rem 0.6rem",
                }}
              >
                {diagnosis.title}
              </span>
              <strong style={{ fontSize: "0.95rem" }}>{diagnosis.headline}</strong>
            </div>
          </div>

          <p className="muted" style={{ margin: 0, fontSize: "0.82rem", lineHeight: 1.45 }}>
            {diagnosis.trainingFocus}
          </p>

          <div className="myplan-meta-pills tabular-nums">
            <span className="meta-pill">
              Squat 1RM/BW:{" "}
              <strong style={{ color: flightMetrics.squatRatio !== null && flightMetrics.squatRatio >= FLIGHT_THRESHOLDS.squatRatioTarget ? "#38d0f2" : "var(--fa-white)" }}>
                {flightMetrics.squatRatio !== null ? `${flightMetrics.squatRatio.toFixed(2)}x` : "Log"}
              </strong>
            </span>
            <span className="meta-pill">
              Drop RSI:{" "}
              <strong style={{ color: flightMetrics.bestRsi !== null && flightMetrics.bestRsi >= FLIGHT_THRESHOLDS.rsiTarget ? "#38d0f2" : "var(--fa-white)" }}>
                {flightMetrics.bestRsi !== null ? flightMetrics.bestRsi.toFixed(2) : "Test"}
              </strong>
            </span>
            <span className="meta-pill">
              GCT:{" "}
              <strong style={{ color: flightMetrics.bestGctMs !== null && flightMetrics.bestGctMs <= FLIGHT_THRESHOLDS.maxFastGctMs ? "#38d0f2" : "var(--fa-white)" }}>
                {flightMetrics.bestGctMs !== null ? `${Math.round(flightMetrics.bestGctMs)} ms` : "Test"}
              </strong>
            </span>
          </div>

          {diagnosis.readiness.fatigued && (
            <div
              role="alert"
              style={{
                border: "1px solid #f5a623",
                background: "rgba(245, 166, 35, 0.1)",
                color: "#f5c451",
                borderRadius: "var(--fa-radius-sm)",
                padding: "0.65rem 0.8rem",
                fontSize: "0.8rem",
                lineHeight: 1.45,
              }}
            >
              <strong>CMJ Fatigue Alert (-{(diagnosis.readiness.dropPct * 100).toFixed(1)}% vs baseline): </strong>
              {diagnosis.readiness.recommendation}
            </div>
          )}
        </div>

        {/* Question 3: Direct Actions */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(10.5rem, 1fr))",
            gap: "0.55rem",
            paddingTop: "0.75rem",
            borderTop: "1px solid var(--fa-border)",
          }}
        >
          <button type="button" className="fa-btn fa-btn--primary" onClick={onStartWorkout}>
            <Icon name="play" size={16} />
            Start Today&apos;s Workout
          </button>
          <button type="button" className="fa-btn fa-btn--ghost" onClick={() => launchSuite("jump")}>
            <Icon name="jump" size={16} />
            Run Lab Test
          </button>
          {onOpenRecovery && (
            <button type="button" className="fa-btn fa-btn--ghost" onClick={onOpenRecovery}>
              <Icon name="moon" size={16} />
              Recovery &amp; Fueling
            </button>
          )}
        </div>
      </section>

      {/* Tier + Equipment Track Switcher Card */}
      <section className="myplan-hero">
        <div className="myplan-hero__top">
          <div>
            <h2 className="myplan-title">{plan.dayTitle}</h2>
            <p className="muted" style={{ margin: 0, fontSize: "0.86rem" }}>
              {TIER_OVERVIEWS[profile.tier].badge} · {plan.phaseLabel} · Day {profile.currentDay}/5 ({completedThisWeek}/5 this week)
            </p>
          </div>

          <div className="myplan-controls">
            <label className="compact-select">
              <span>Level</span>
              <select
                aria-label="Program difficulty tier"
                value={profile.tier}
                onChange={(e) => {
                  const chosen = e.target.value as AthleteTier;
                  if (!unlockedTiers.includes(chosen)) {
                    onUpgradeTier?.(chosen);
                    return;
                  }
                  onChangeTier(chosen);
                }}
              >
                {VALID_ATHLETE_TIERS.map((t) => {
                  const locked = !unlockedTiers.includes(t);
                  const prog = getProgramByTierModel(t);
                  return (
                    <option key={t} value={t}>
                      {TIER_OVERVIEWS[t].badge}: {t.charAt(0).toUpperCase() + t.slice(1)}
                      {locked ? ` (Locked · Upgrade ${peso(prog.price)})` : ""}
                    </option>
                  );
                })}
              </select>
            </label>

            <label className="compact-select">
              <span>Gear</span>
              <select
                aria-label="Available equipment track"
                value={profile.equipmentTrack}
                onChange={(e) => onChangeTrack(e.target.value as EquipmentTrack)}
              >
                {VALID_EQUIPMENT_TRACKS.map((eq) => (
                  <option key={eq} value={eq}>
                    {EQUIPMENT_TRACK_LABELS[eq].shortLabel}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Metrics & Session Pills */}
        <div className="myplan-meta-pills">
          <span className="meta-pill">
            <Icon name="dumbbell" size={14} /> {plan.items.length} Exercises
          </span>
          <span className="meta-pill">
            <Icon name="clock" size={14} /> ~{plan.estimatedMinutes} Min
          </span>
          <span className="meta-pill">
            <Icon name="zap" size={14} /> {plan.totalContacts} Plyo Contacts
          </span>
          <button
            type="button"
            className={`meta-pill meta-pill--toggle ${gameDayActive ? "is-warn" : ""}`}
            onClick={onToggleGameDay}
          >
            <Icon name="activity" size={14} />
            {gameDayActive ? "Game Day On (-40% Plyos)" : "Game / Practice Today"}
          </button>
        </div>

        {/* Readiness Compact Strip */}
        <div className="readiness-strip">
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <div className="readiness-badge" style={{ borderColor: readinessColor, color: readinessColor }}>
              {readiness.score}%
            </div>
            <div>
              <strong style={{ display: "block", fontSize: "0.9rem" }}>{readiness.headline}</strong>
              <span className="muted" style={{ fontSize: "0.78rem" }}>
                {plan.painAutoSwapsCount > 0
                  ? `${plan.painAutoSwapsCount} tendon-safe isometric swap active · ${readiness.maxZoneLabel}`
                  : readiness.maxZoneLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="fa-btn fa-btn--ghost fa-btn--small"
            onClick={() => setShowJointPicker((s) => !s)}
          >
            <Icon name="sliders" size={15} />
            {showJointPicker ? "Hide Joint Check" : "Check Joints"}
          </button>
        </div>

        {showJointPicker && (
          <div style={{ marginTop: "0.85rem", paddingTop: "0.85rem", borderTop: "1px solid var(--fa-border)" }}>
            <JointReadinessPicker sorenessMap={sorenessMap} onChange={onUpdateSoreness} compact />
          </div>
        )}
      </section>

      {/* Today's Training Stack Strip + Quick-Launch Pills */}
      <section className="stk-today-strip" aria-label="Today's training stack">
        <div className="stk-today-strip__head">
          <div>
            <strong style={{ fontSize: "0.95rem" }}>Today&apos;s Training Stack</strong>
            <span className="muted" style={{ display: "block", fontSize: "0.76rem" }}>
              {todayStackItems.length > 0
                ? `${todayStackItems.filter((i) => i.completed).length}/${todayStackItems.length} scheduled items completed`
                : `No extra blocks scheduled for ${todayKey}`}
            </span>
          </div>
          {onOpenPlanner && (
            <button type="button" className="link-btn" onClick={onOpenPlanner}>
              Open Plan →
            </button>
          )}
        </div>

        {todayStackItems.length > 0 && (
          <div className="stk-today-list">
            {todayStackItems.map((entry) => {
              const meta = STACK_CATEGORY_META[entry.category];
              return (
                <div
                  key={entry.id}
                  className={`stk-today-item ${entry.completed ? "is-done" : ""}`}
                  style={{ borderColor: meta.border }}
                >
                  <div className="stk-today-item__info">
                    <span className="stk-today-item__cat" style={{ color: meta.color }}>
                      {meta.label}
                    </span>
                    <strong className="stk-today-item__title">{entry.title}</strong>
                    {(entry.targetZone || entry.targetRpe !== null) && (
                      <span className="stk-today-item__meta">
                        {entry.targetZone ?? ""}
                        {entry.targetZone && entry.targetRpe !== null ? " · " : ""}
                        {entry.targetRpe !== null ? `RPE ${entry.targetRpe}` : ""}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className={`stk-done-btn ${entry.completed ? "is-checked" : ""}`}
                    onClick={() => {
                      if (onToggleStackEntry) void onToggleStackEntry(entry);
                    }}
                    aria-label={entry.completed ? `Mark ${entry.title} pending` : `Mark ${entry.title} done`}
                  >
                    <Icon name="check" size={12} />
                    {entry.completed ? "Done" : "Mark"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <div className="stk-quick-pills">
          <button type="button" className="stk-quick-pill is-jump" onClick={() => launchSuite("jump")}>
            <Icon name="jump" size={15} /> Jump Lab
          </button>
          <button type="button" className="stk-quick-pill is-lift" onClick={() => launchSuite("lift")}>
            <Icon name="dumbbell" size={15} /> Lift VBT
          </button>
          <button type="button" className="stk-quick-pill is-sprint" onClick={() => launchSuite("sprint")}>
            <Icon name="activity" size={15} /> Sprint
          </button>
          <button
            type="button"
            className="stk-quick-pill is-plan"
            onClick={() => {
              if (onOpenPlanner) onOpenPlanner();
            }}
          >
            <Icon name="calendar" size={15} /> Plan
          </button>
        </div>
      </section>

      {/* My Plan Exercise Stack */}
      <section aria-label="Today's exercises" style={{ display: "grid", gap: "0.7rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
          <strong style={{ fontSize: "0.92rem", letterSpacing: "-0.01em" }}>
            Day {profile.currentDay} Lineup ({EQUIPMENT_TRACK_LABELS[profile.equipmentTrack].label})
          </strong>
          {Object.keys(profile.customSwaps).length > 0 && (
            <button type="button" className="link-btn" onClick={onResetSwaps}>
              Reset swaps
            </button>
          )}
        </div>

        {plan.items.map((item, idx) => {
          const baseTemplateId = item.swappedFromId ?? item.exercise.id;
          const baseSpec = getExerciseSafe(baseTemplateId);
          const canSwap = !item.painSwapped && baseSpec.swapPool.length > 0;
          return (
            <article key={`${item.slotIndex}-${item.exercise.id}`} className="plan-ex-card">
              <div className="plan-ex-card__idx" aria-hidden="true">
                {String(idx + 1).padStart(2, "0")}
              </div>

              <div className="plan-ex-card__body">
                <strong className="plan-ex-card__title">{item.variantTitle}</strong>
                <div className="plan-ex-card__meta">
                  <span>{item.exercise.muscleBadge} · L{item.level}</span>
                  <span>·</span>
                  <span>{item.sets} sets x {item.repTarget}</span>
                  <span>·</span>
                  <span>RPE {item.rpeTarget}</span>
                  <span>·</span>
                  <span>Rest {item.restSec}s</span>
                  {item.painSwapped && (
                    <span className="inline-status-chip inline-status-chip--warn">
                      · {item.painReason || "Tendon-Safe Swap"}
                    </span>
                  )}
                  {!item.painSwapped && item.swappedFromId && (
                    <span className="inline-status-chip inline-status-chip--info">· Swapped</span>
                  )}
                </div>
              </div>

              {canSwap && (
                <button
                  type="button"
                  className="swap-icon-btn"
                  title="One-tap swap alternative drill"
                  aria-label={`Swap ${item.variantTitle}`}
                  onClick={() => cycleNextSwap(baseTemplateId, item.exercise.id, baseSpec.swapPool)}
                >
                  <Icon name="swap" size={16} />
                </button>
              )}
            </article>
          );
        })}
      </section>

      {/* Primary Action Strip */}
      <div className="today-cta-dock">
        <button
          type="button"
          className="fa-btn fa-btn--primary fa-btn--large fa-btn--block"
          onClick={onStartWorkout}
        >
          <Icon name="play" size={18} />
          START WORKOUT · DAY {profile.currentDay}
        </button>
        <button
          type="button"
          className="fa-btn fa-btn--ghost"
          onClick={() => launchSuite("jump")}
          title="Jump & RSI Analyzer"
        >
          <Icon name="jump" size={18} />
          Jump Test
        </button>
      </div>
    </div>
  );
}
