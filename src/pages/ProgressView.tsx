import { useEffect, useMemo, useState } from "react";
import { VALID_JUMP_PROTOCOLS, type EquipmentTrack, type JumpProtocol } from "../../shared/catalog";
import { Icon } from "../components/Icons";
import {
  computeStackStreakDays,
  getDatesRange,
  getMondayOfWeek,
  shiftManilaDate,
} from "../components/TrainingStackCalendar";
import {
  clampDunkLineCm,
  computeDunkGap,
  computeSwcVerdict,
  diagnoseWeakLink,
  MAX_DUNK_LINE_CM,
  MIN_DUNK_LINE_CM,
  RIM_HEIGHT_CM,
  summarizeDunkAttempts,
  type DunkAttemptOutcome,
  type SwcVerdictKind,
} from "../data/flightDiagnosis";
import { cmToInches, formatHeightUnit, formatWeightUnit } from "../data/jumpPhysics";
import {
  computeEur,
  computeSingleLegAsymmetry,
  EXERCISE_VBT_PROFILES,
  SPRINT_DRILL_SPECS,
  type LiftExerciseKey,
  type SprintDrillKey,
} from "../data/metricPhysics";
import {
  buildMomentumBars,
  EQUIPMENT_TRACK_LABELS,
  filterMeasurementsByProtocol,
  PROTOCOL_LABELS,
} from "../data/programSystem";
import {
  deleteMediaBlobById,
  exportBackupJson,
  getManilaDateKey,
  importBackupJson,
  type AthleteProfileLocal,
  type JumpMeasurementRecord,
  type LengthUnit,
  type LiftVbtSessionRecord,
  type MediaBlobRecord,
  type SprintSessionRecord,
  type StackPlanEntryRecord,
  type WeightUnit,
  type WorkoutSessionRecord,
} from "../db/fazoneDb";
import type { PublicAthleteAccount } from "../lib/api";

type ProgressPillar = "jump" | "lift" | "sprint" | "stack";

function formatExerciseLabel(key: string): string {
  const known = EXERCISE_VBT_PROFILES[key as LiftExerciseKey];
  if (known) return known.label;
  return key
    .split("_")
    .map((p) => (p ? p[0]!.toUpperCase() + p.slice(1) : ""))
    .join(" ");
}

function formatDrillLabel(key: string): string {
  const known = SPRINT_DRILL_SPECS[key as SprintDrillKey];
  if (known) return known.label;
  return key.toUpperCase();
}

function TrendLineSvg({
  points,
  stroke,
  unit,
  ariaLabel,
  invertNote,
}: {
  points: { label: string; value: number }[];
  stroke: string;
  unit: string;
  ariaLabel: string;
  invertNote?: string;
}) {
  if (points.length === 0) return null;
  const w = 420;
  const h = 152;
  const padX = 34;
  const padTop = 22;
  const padBot = 28;
  const vals = points.map((p) => p.value);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const span = Math.max(rawMax - rawMin, rawMax === 0 ? 1 : Math.abs(rawMax) * 0.12);
  const minV = rawMin - span * 0.25;
  const maxV = rawMax + span * 0.25;
  const plotW = w - padX * 2;
  const plotH = h - padTop - padBot;

  const coords = points.map((pt, i) => {
    const x = points.length === 1 ? padX + plotW / 2 : padX + (i / (points.length - 1)) * plotW;
    const norm = (pt.value - minV) / (maxV - minV || 1);
    const y = padTop + plotH * (1 - norm);
    return { x, y, label: pt.label, value: pt.value };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");

  return (
    <div className="prog-svg-wrap">
      <svg viewBox={`0 0 ${w} ${h}`} className="ja-chart-svg" role="img" aria-label={ariaLabel}>
        {[0, 0.5, 1].map((t) => {
          const gy = padTop + plotH * (1 - t);
          const labelVal = minV + (maxV - minV) * t;
          return (
            <g key={t}>
              <line x1={padX} x2={w - padX} y1={gy} y2={gy} stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
              <text x={padX - 6} y={gy + 4} textAnchor="end" fill="#8f9bb0" fontSize="9.5" fontFamily="var(--fa-mono)">
                {labelVal.toFixed(unit === "s" ? 2 : unit === "m/s" ? 2 : 0)}
              </text>
            </g>
          );
        })}
        {coords.length >= 2 && (
          <polyline
            fill="none"
            stroke={stroke}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyline}
          />
        )}
        {coords.map((c, idx) => (
          <g key={`${c.label}-${idx}`}>
            <circle cx={c.x} cy={c.y} r={4} fill={stroke} stroke="#070a11" strokeWidth={1.5} />
            <text
              x={c.x}
              y={c.y - 9}
              textAnchor="middle"
              fill="#f4f6fa"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="var(--fa-mono)"
            >
              {c.value.toFixed(unit === "s" ? 2 : unit === "m/s" ? 2 : 1)}
            </text>
            <text x={c.x} y={h - 8} textAnchor="middle" fill="#8f9bb0" fontSize="9" fontFamily="var(--fa-mono)">
              {c.label}
            </text>
          </g>
        ))}
      </svg>
      {invertNote && <p className="ja-chart-caption">{invertNote}</p>}
    </div>
  );
}

function swcLabel(verdict: SwcVerdictKind): { text: string; tone: "is-good" | "is-warn" | "is-high" | "is-neutral" } {
  if (verdict === "better") return { text: "True Gain", tone: "is-good" };
  if (verdict === "worse") return { text: "Fatigue Drop", tone: "is-high" };
  if (verdict === "trivial") return { text: "Noise / Trivial", tone: "is-warn" };
  return { text: "Need 3 Tests", tone: "is-neutral" };
}

function DunkTrajectoryChart({
  rows,
  standingReachCm,
  dunkLineCm,
}: {
  rows: { id: string; date: string; protocolLabel: string; jumpCm: number; peakReachCm: number; gapToDunkCm: number }[];
  standingReachCm: number;
  dunkLineCm: number;
}) {
  const w = 460;
  const h = 190;
  const padX = 42;
  const padTop = 20;
  const padBot = 30;
  const plotW = w - padX * 2;
  const plotH = h - padTop - padBot;

  const allVals = [standingReachCm, RIM_HEIGHT_CM, dunkLineCm, ...rows.map((r) => r.peakReachCm)];
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const minV = Math.floor((rawMin - 8) / 5) * 5;
  const maxV = Math.ceil((rawMax + 8) / 5) * 5;
  const span = Math.max(10, maxV - minV);

  const toY = (val: number) => padTop + plotH * (1 - (val - minV) / span);
  const coords = rows.map((r, i) => ({
    ...r,
    x: rows.length === 1 ? padX + plotW / 2 : padX + (i / (rows.length - 1)) * plotW,
    y: toY(r.peakReachCm),
  }));
  const poly = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const rimY = toY(RIM_HEIGHT_CM);
  const dunkY = toY(dunkLineCm);

  return (
    <figure style={{ margin: 0, display: "grid", gap: "0.65rem" }}>
      <div className="prog-svg-wrap">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="ja-chart-svg"
          role="img"
          aria-label={`Peak reach trajectory versus ${RIM_HEIGHT_CM} cm rim and ${dunkLineCm} cm dunk line`}
        >
          {/* Dunk Line Reference */}
          <line
            x1={padX}
            x2={w - padX}
            y1={dunkY}
            y2={dunkY}
            stroke="#38d0f2"
            strokeWidth={1.5}
            strokeDasharray="6 4"
          />
          <text x={w - padX - 4} y={dunkY - 5} textAnchor="end" fill="#38d0f2" fontSize="9.5" fontWeight="700" fontFamily="var(--fa-mono)">
            Dunk Line {dunkLineCm} cm
          </text>
          <text x={padX - 6} y={dunkY + 3} textAnchor="end" fill="#38d0f2" fontSize="9" fontFamily="var(--fa-mono)">
            {dunkLineCm}
          </text>

          {/* 305 cm Rim Reference */}
          <line
            x1={padX}
            x2={w - padX}
            y1={rimY}
            y2={rimY}
            stroke="#f5a623"
            strokeWidth={1.5}
            strokeDasharray="4 4"
          />
          <text x={padX + 4} y={rimY + 12} textAnchor="start" fill="#f5c451" fontSize="9.5" fontWeight="700" fontFamily="var(--fa-mono)">
            Rim {RIM_HEIGHT_CM} cm
          </text>
          <text x={padX - 6} y={rimY + 3} textAnchor="end" fill="#f5c451" fontSize="9" fontFamily="var(--fa-mono)">
            {RIM_HEIGHT_CM}
          </text>

          {/* Baseline Standing Reach tick */}
          <line
            x1={padX}
            x2={w - padX}
            y1={toY(standingReachCm)}
            y2={toY(standingReachCm)}
            stroke="rgba(255,255,255,0.14)"
          />
          <text x={padX - 6} y={toY(standingReachCm) + 3} textAnchor="end" fill="#8f9bb0" fontSize="9" fontFamily="var(--fa-mono)">
            {Math.round(standingReachCm)}
          </text>

          {coords.length >= 2 && (
            <polyline
              fill="none"
              stroke="#f4f6fa"
              strokeWidth={2.25}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={poly}
            />
          )}

          {coords.map((c, idx) => (
            <g key={`${c.id}-${idx}`}>
              <circle
                cx={c.x}
                cy={c.y}
                r={4.2}
                fill={c.peakReachCm >= dunkLineCm ? "#38d0f2" : c.peakReachCm >= RIM_HEIGHT_CM ? "#f5a623" : "#f4f6fa"}
                stroke="#070a11"
                strokeWidth={1.5}
              />
              <text
                x={c.x}
                y={c.y - 8}
                textAnchor="middle"
                fill="#f4f6fa"
                fontSize="9"
                fontWeight="700"
                fontFamily="var(--fa-mono)"
              >
                {c.peakReachCm.toFixed(0)}
              </text>
              <text x={c.x} y={h - 9} textAnchor="middle" fill="#8f9bb0" fontSize="8.5" fontFamily="var(--fa-mono)">
                {c.date.slice(5)}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <figcaption className="muted" style={{ fontSize: "0.78rem" }}>
        Peak Reach (Standing Reach {Math.round(standingReachCm)} cm + Jump Height) plotted against the {RIM_HEIGHT_CM} cm rim and your {dunkLineCm} cm dunk line.
      </figcaption>
      {rows.length > 0 && (
        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: "0.78rem",
              fontFamily: "var(--fa-mono)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            <caption style={{ textAlign: "left", paddingBottom: "0.35rem", color: "var(--fa-text-muted)", fontFamily: "var(--fa-body)" }}>
              Peak Reach Test Summary (last {rows.length} tests)
            </caption>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--fa-border-control)", color: "var(--fa-text-muted)" }}>
                <th scope="col" style={{ textAlign: "left", padding: "0.35rem 0.45rem" }}>Date</th>
                <th scope="col" style={{ textAlign: "left", padding: "0.35rem 0.45rem" }}>Test</th>
                <th scope="col" style={{ textAlign: "right", padding: "0.35rem 0.45rem" }}>Jump</th>
                <th scope="col" style={{ textAlign: "right", padding: "0.35rem 0.45rem" }}>Peak Reach</th>
                <th scope="col" style={{ textAlign: "right", padding: "0.35rem 0.45rem" }}>To Dunk Line</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(-6).reverse().map((r) => (
                <tr key={r.id} style={{ borderBottom: "1px solid var(--fa-border)" }}>
                  <td style={{ padding: "0.35rem 0.45rem" }}>{r.date}</td>
                  <td style={{ padding: "0.35rem 0.45rem" }}>{r.protocolLabel}</td>
                  <td style={{ padding: "0.35rem 0.45rem", textAlign: "right" }}>{r.jumpCm.toFixed(1)} cm</td>
                  <td style={{ padding: "0.35rem 0.45rem", textAlign: "right", color: r.peakReachCm >= dunkLineCm ? "var(--fx-state-cleared)" : "var(--fa-white)" }}>
                    {r.peakReachCm.toFixed(1)} cm
                  </td>
                  <td style={{ padding: "0.35rem 0.45rem", textAlign: "right", color: r.gapToDunkCm <= 0 ? "var(--fx-state-cleared)" : "var(--fa-text-secondary)" }}>
                    {r.gapToDunkCm <= 0 ? `+${Math.abs(r.gapToDunkCm).toFixed(1)} cm cleared` : `-${r.gapToDunkCm.toFixed(1)} cm`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}

export default function ProgressView({
  account,
  profile,
  workouts,
  measurements,
  mediaBlobs,
  weightUnit,
  lengthUnit,
  liftSessions = [],
  sprintSessions = [],
  stackPlans = [],
  onUpdateProfile,
  onUpdateFlightTargets,
  onLogDunkAttempt,
  onToggleWeightUnit,
  onToggleLengthUnit,
  onOpenMeasure,
  onOpenLabSuite,
  onOpenPlanner,
  onRefreshData,
  onSignOut,
}: {
  account: PublicAthleteAccount;
  profile: AthleteProfileLocal;
  workouts: WorkoutSessionRecord[];
  measurements: JumpMeasurementRecord[];
  mediaBlobs: MediaBlobRecord[];
  weightUnit: WeightUnit;
  lengthUnit: LengthUnit;
  liftSessions?: LiftVbtSessionRecord[];
  sprintSessions?: SprintSessionRecord[];
  stackPlans?: StackPlanEntryRecord[];
  onUpdateProfile: (patch: Partial<Omit<AthleteProfileLocal, "id" | "accountId">>) => void;
  onUpdateFlightTargets?: (targets: {
    dunkLineCm?: number;
    squat1RmKg?: number | null;
    standingReachCm?: number;
  }) => Promise<void> | void;
  onLogDunkAttempt?: (outcome: DunkAttemptOutcome) => Promise<void> | void;
  onToggleWeightUnit: () => void;
  onToggleLengthUnit: () => void;
  onOpenMeasure: () => void;
  onOpenLabSuite?: (suite: "jump" | "lift" | "sprint") => void;
  onOpenPlanner?: () => void;
  onRefreshData: () => Promise<void>;
  onSignOut: () => void;
}) {
  const [pillar, setPillar] = useState<ProgressPillar>("jump");
  const [selectedProtocol, setSelectedProtocol] = useState<JumpProtocol>("cmj");
  const [liftFilter, setLiftFilter] = useState<string>("all");
  const [sprintFilter, setSprintFilter] = useState<string>("all");
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [playingBlobUrl, setPlayingBlobUrl] = useState<{ id: string; url: string } | null>(null);
  const [dunkLineDraft, setDunkLineDraft] = useState(() => String(clampDunkLineCm(profile.dunkLineCm)));
  const [squatDraft, setSquatDraft] = useState(() =>
    typeof profile.squat1RmKg === "number" && profile.squat1RmKg > 0
      ? String(weightUnit === "lb" ? Math.round(profile.squat1RmKg * 2.20462) : profile.squat1RmKg)
      : ""
  );
  const [targetsNotice, setTargetsNotice] = useState<string | null>(null);

  useEffect(() => {
    setDunkLineDraft(String(clampDunkLineCm(profile.dunkLineCm)));
  }, [profile.dunkLineCm]);

  useEffect(() => {
    setSquatDraft(
      typeof profile.squat1RmKg === "number" && profile.squat1RmKg > 0
        ? String(weightUnit === "lb" ? Math.round(profile.squat1RmKg * 2.20462) : profile.squat1RmKg)
        : ""
    );
  }, [profile.squat1RmKg, weightUnit]);

  const launchSuite = (suite: "jump" | "lift" | "sprint") => {
    if (onOpenLabSuite) {
      onOpenLabSuite(suite);
    } else {
      onOpenMeasure();
    }
  };

  // --- Pillar 1: Jump & RSI + EUR + Single-Leg Asymmetry ---
  const matchedMeasurements = filterMeasurementsByProtocol(measurements, selectedProtocol);
  const momentumBars = buildMomentumBars(matchedMeasurements, 8);
  const startingTest = matchedMeasurements[0] ?? null;
  const latestTest = matchedMeasurements[matchedMeasurements.length - 1] ?? null;
  const deltaCm =
    startingTest && latestTest ? Math.round((latestTest.heightCm - startingTest.heightCm) * 10) / 10 : 0;

  const sortedJumpsNewest = useMemo(
    () => [...measurements].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [measurements]
  );

  const latestCmj = useMemo(
    () => sortedJumpsNewest.find((j) => j.protocol === "cmj" && (!j.subProtocol || j.subProtocol === "cmj")) ?? null,
    [sortedJumpsNewest]
  );
  const latestSj = useMemo(
    () => sortedJumpsNewest.find((j) => j.subProtocol === "squat_jump") ?? null,
    [sortedJumpsNewest]
  );
  const eurResult = useMemo(
    () => (latestCmj && latestSj ? computeEur(latestCmj.heightCm, latestSj.heightCm) : null),
    [latestCmj, latestSj]
  );

  const latestLeft = useMemo(
    () => sortedJumpsNewest.find((j) => j.side === "left" || j.subProtocol === "single_leg_left") ?? null,
    [sortedJumpsNewest]
  );
  const latestRight = useMemo(
    () => sortedJumpsNewest.find((j) => j.side === "right" || j.subProtocol === "single_leg_right") ?? null,
    [sortedJumpsNewest]
  );
  const asymResult = useMemo(
    () => (latestLeft && latestRight ? computeSingleLegAsymmetry(latestLeft.heightCm, latestRight.heightCm) : null),
    [latestLeft, latestRight]
  );

  // --- FLYTX Dunk Line Trajectory, SWC Real-Change, 3-Pillar Weak Link & Court Tally ---
  const flightAnalytics = useMemo(() => {
    const dunkLineCm = clampDunkLineCm(profile.dunkLineCm);
    const chrono = [...measurements].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

    const trajectoryRows = chrono.slice(-12).map((j) => {
      const gap = computeDunkGap({
        standingReachCm: profile.standingReachCm,
        bestJumpCm: j.heightCm,
        dunkLineCm,
      });
      return {
        id: j.id,
        date: j.manilaDate,
        protocolLabel: PROTOCOL_LABELS[j.protocol]?.shortLabel ?? j.protocol.toUpperCase(),
        jumpCm: j.heightCm,
        peakReachCm: gap.peakReachCm,
        gapToDunkCm: gap.gapToDunkCm,
      };
    });

    const cmjChrono = chrono.filter(
      (j) =>
        j.protocol === "cmj" &&
        (!j.subProtocol || j.subProtocol === "cmj") &&
        j.side !== "left" &&
        j.side !== "right"
    );
    const rsiChrono = chrono.filter((j) => typeof j.rsi === "number" && j.rsi > 0);
    const sjRows = chrono.filter((j) => j.subProtocol === "squat_jump");
    const approachRows = chrono.filter(
      (j) => j.protocol === "approach_2ft" || j.protocol === "approach_1ft"
    );
    const dropRows = chrono.filter(
      (j) => j.protocol === "drop_rsi" || j.subProtocol === "drop_rsi" || j.subProtocol === "repeat_rsi_10_5"
    );

    const cmjSwc =
      cmjChrono.length >= 1
        ? computeSwcVerdict(
            cmjChrono.slice(0, -1).map((j) => j.heightCm),
            cmjChrono[cmjChrono.length - 1]!.heightCm
          )
        : computeSwcVerdict([], 0);

    const rsiSwc =
      rsiChrono.length >= 1
        ? computeSwcVerdict(
            rsiChrono.slice(0, -1).map((j) => j.rsi!),
            rsiChrono[rsiChrono.length - 1]!.rsi!
          )
        : computeSwcVerdict([], 0);

    const squatLifts = liftSessions.filter(
      (s) => s.exercise.toLowerCase().includes("squat") && typeof s.estimated1RmKg === "number" && s.estimated1RmKg > 0
    );
    const derivedSquat1RmKg =
      squatLifts.length > 0 ? Math.max(...squatLifts.map((s) => s.estimated1RmKg ?? 0)) : null;
    const effectiveSquat1RmKg =
      typeof profile.squat1RmKg === "number" && profile.squat1RmKg > 0
        ? profile.squat1RmKg
        : derivedSquat1RmKg;

    const bestCmjCm = cmjChrono.length > 0 ? Math.max(...cmjChrono.map((j) => j.heightCm)) : null;
    const bestSquatJumpCm = sjRows.length > 0 ? Math.max(...sjRows.map((j) => j.heightCm)) : null;
    const bestApproachCm = approachRows.length > 0 ? Math.max(...approachRows.map((j) => j.heightCm)) : null;
    const bestRsi = rsiChrono.length > 0 ? Math.max(...rsiChrono.map((j) => j.rsi!)) : null;
    const gctMsVals = dropRows
      .map((j) => (typeof j.gctSec === "number" && j.gctSec > 0 ? j.gctSec * 1000 : null))
      .filter((v): v is number => v !== null);
    const bestGctMs = gctMsVals.length > 0 ? Math.min(...gctMsVals) : null;

    const diagnosis = diagnoseWeakLink({
      bodyWeightKg: profile.weightKg,
      estimatedSquat1RmKg: effectiveSquat1RmKg,
      bestCmjCm,
      bestSquatJumpCm,
      bestApproachCm,
      bestRsi,
      bestGctMs,
      recentCmjCm: cmjChrono.map((j) => j.heightCm),
    });

    const attemptSummary = summarizeDunkAttempts(profile.dunkAttempts ?? []);

    return {
      dunkLineCm,
      trajectoryRows,
      cmjSwc,
      rsiSwc,
      diagnosis,
      attemptSummary,
    };
  }, [measurements, liftSessions, profile.dunkAttempts, profile.dunkLineCm, profile.squat1RmKg, profile.standingReachCm, profile.weightKg]);

  const handleSaveFlightTargets = async () => {
    setTargetsNotice(null);
    const nextLine = clampDunkLineCm(Number(dunkLineDraft));
    const trimmedSquat = squatDraft.trim();
    let nextSquatKg: number | null | undefined = undefined;
    if (trimmedSquat === "") {
      nextSquatKg = null;
    } else {
      const parsed = Number(trimmedSquat);
      if (Number.isFinite(parsed) && parsed > 0) {
        const kgVal = weightUnit === "lb" ? parsed / 2.20462 : parsed;
        nextSquatKg = Math.round(Math.min(400, Math.max(20, kgVal)) * 10) / 10;
      }
    }
    if (onUpdateFlightTargets) {
      await onUpdateFlightTargets({
        dunkLineCm: nextLine,
        ...(nextSquatKg !== undefined ? { squat1RmKg: nextSquatKg } : {}),
      });
    } else {
      onUpdateProfile({
        dunkLineCm: nextLine,
        ...(nextSquatKg !== undefined ? { squat1RmKg: nextSquatKg } : {}),
      });
    }
    setDunkLineDraft(String(nextLine));
    setTargetsNotice("Saved FLYTX targets.");
  };

  // --- Pillar 2: Lift VBT Analytics ---
  const liftExercises = useMemo(
    () => Array.from(new Set(liftSessions.map((s) => s.exercise))),
    [liftSessions]
  );
  const filteredLifts = useMemo(
    () =>
      (liftFilter === "all" ? liftSessions : liftSessions.filter((s) => s.exercise === liftFilter)).slice(),
    [liftSessions, liftFilter]
  );
  const liftsChrono = useMemo(
    () => [...filteredLifts].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)),
    [filteredLifts]
  );
  const latestLift = filteredLifts[0] ?? null;
  const bestMeanVel = filteredLifts.length > 0 ? Math.max(...filteredLifts.map((l) => l.bestMeanVelMs)) : null;
  const bestPeakVel = filteredLifts.length > 0 ? Math.max(...filteredLifts.map((l) => l.peakVelMs)) : null;
  const avgVelLoss =
    filteredLifts.length > 0
      ? Math.round((filteredLifts.reduce((sum, l) => sum + l.velocityLossPct, 0) / filteredLifts.length) * 10) / 10
      : null;
  const e1RmEntries = liftsChrono.filter((l) => l.estimated1RmKg !== null && l.estimated1RmKg > 0);
  const bestE1RmKg = e1RmEntries.length > 0 ? Math.max(...e1RmEntries.map((l) => l.estimated1RmKg ?? 0)) : null;

  const liftTrendPoints = useMemo(() => {
    if (e1RmEntries.length > 0) {
      return e1RmEntries.slice(-8).map((l) => ({
        label: l.manilaDate.slice(5),
        value: weightUnit === "lb" ? Math.round((l.estimated1RmKg ?? 0) * 2.20462 * 10) / 10 : (l.estimated1RmKg ?? 0),
      }));
    }
    return liftsChrono.slice(-8).map((l) => ({
      label: l.manilaDate.slice(5),
      value: l.bestMeanVelMs,
    }));
  }, [e1RmEntries, liftsChrono, weightUnit]);

  // --- Pillar 3: Sprint & Speed Analytics ---
  const sprintDrills = useMemo(
    () => Array.from(new Set(sprintSessions.map((s) => s.drill))),
    [sprintSessions]
  );
  const filteredSprints = useMemo(
    () =>
      (sprintFilter === "all" ? sprintSessions : sprintSessions.filter((s) => s.drill === sprintFilter)).slice(),
    [sprintSessions, sprintFilter]
  );
  const sprintsChrono = useMemo(
    () => [...filteredSprints].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)),
    [filteredSprints]
  );
  const bestSprintTime = filteredSprints.length > 0 ? Math.min(...filteredSprints.map((s) => s.totalSec)) : null;
  const peakSprintKmh = filteredSprints.length > 0 ? Math.max(...filteredSprints.map((s) => s.peakSpeedKmh)) : null;
  const peakSprintMs = filteredSprints.length > 0 ? Math.max(...filteredSprints.map((s) => s.peakSpeedMs)) : null;
  const maxSprintAccel = filteredSprints.length > 0 ? Math.max(...filteredSprints.map((s) => s.maxAccelMs2)) : null;
  const avgCadence =
    filteredSprints.length > 0
      ? Math.round((filteredSprints.reduce((a, s) => a + s.cadenceSps, 0) / filteredSprints.length) * 100) / 100
      : null;
  const avgStride =
    filteredSprints.length > 0
      ? Math.round((filteredSprints.reduce((a, s) => a + s.avgStrideLengthM, 0) / filteredSprints.length) * 100) / 100
      : null;
  const gctRows = filteredSprints.filter((s) => s.avgGctMs !== null && s.avgGctMs > 0);
  const avgGct =
    gctRows.length > 0
      ? Math.round(gctRows.reduce((a, s) => a + (s.avgGctMs ?? 0), 0) / gctRows.length)
      : null;
  const anyGctLowConf = gctRows.some((s) => s.gctLowConfidence);

  const sprintTrendPoints = useMemo(() => {
    const showTime = sprintFilter !== "all" || sprintDrills.length === 1;
    return sprintsChrono.slice(-8).map((s) => ({
      label: s.manilaDate.slice(5),
      value: showTime ? s.totalSec : s.peakSpeedKmh,
    }));
  }, [sprintsChrono, sprintFilter, sprintDrills.length]);

  // --- Pillar 4: Stack Compliance (Last 4 Weeks) ---
  const todayKey = useMemo(() => getManilaDateKey(), []);
  const currentWeekStart = useMemo(() => getMondayOfWeek(todayKey), [todayKey]);
  const fourWeekBuckets = useMemo(() => {
    return [-3, -2, -1, 0].map((wOffset, idx) => {
      const start = shiftManilaDate(currentWeekStart, wOffset * 7);
      const dates = new Set(getDatesRange(start, 7));
      const wkItems = stackPlans.filter((p) => dates.has(p.manilaDate));
      const done = wkItems.filter((p) => p.completed).length;
      const planned = wkItems.length;
      return {
        key: start,
        label: wOffset === 0 ? "This Wk" : `W-${3 - idx}`,
        range: start.slice(5),
        planned,
        done,
        pct: planned > 0 ? Math.round((done / planned) * 100) : 0,
      };
    });
  }, [currentWeekStart, stackPlans]);

  const maxBucketPlanned = Math.max(1, ...fourWeekBuckets.map((b) => b.planned));
  const last28Start = useMemo(() => shiftManilaDate(todayKey, -27), [todayKey]);
  const last28Items = useMemo(
    () => stackPlans.filter((p) => p.manilaDate >= last28Start && p.manilaDate <= todayKey),
    [stackPlans, last28Start, todayKey]
  );
  const gameDays28 = last28Items.filter((p) => p.category === "game_day").length;
  const recovery28 = last28Items.filter((p) => p.category === "recovery").length;
  const done28 = last28Items.filter((p) => p.completed).length;
  const compliance28 = last28Items.length > 0 ? Math.round((done28 / last28Items.length) * 100) : null;
  const stackStreakDays = useMemo(() => computeStackStreakDays(stackPlans, todayKey), [stackPlans, todayKey]);

  const totalContactsAllTime = workouts.reduce((a, w) => a + w.completedContacts, 0);

  const handleExport = async () => {
    setBackupError(null);
    setBackupNotice(null);
    try {
      const jsonStr = await exportBackupJson(profile.id);
      const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `flytx-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupNotice("Exported offline JSON backup cleanly (includes lifts, sprints & stack plans).");
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : "Could not export backup.");
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBackupError(null);
    setBackupNotice(null);
    try {
      const text = await file.text();
      const res = await importBackupJson(profile.id, text);
      await onRefreshData();
      setBackupNotice(
        `Restored ${res.workoutsImported} workouts, ${res.jumpsImported} jumps, ${res.checkinsImported} check-ins, ${res.liftVbtImported} lifts, ${res.sprintImported} sprints & ${res.stackPlansImported} stack plans.`
      );
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : "Invalid FLYTX JSON backup file.");
    }
  };

  return (
    <div className="app-section progress-layout">
      {/* Unified 4-Pillar Analytics Tab Strip */}
      <nav className="prog-pillar-tabs" role="tablist" aria-label="Progress analytics pillars">
        {(
          [
            { id: "jump", label: "Jump & RSI", icon: "jump" },
            { id: "lift", label: "Lift VBT", icon: "dumbbell" },
            { id: "sprint", label: "Sprint & Speed", icon: "activity" },
            { id: "stack", label: "Stack Compliance", icon: "calendar" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={pillar === tab.id}
            className={`prog-pillar-tab ${pillar === tab.id ? "is-active" : ""}`}
            onClick={() => setPillar(tab.id)}
          >
            <Icon name={tab.icon} size={15} />
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>

      {/* PILLAR 1: JUMP & RSI */}
      {pillar === "jump" && (
        <>
          {/* FLYTX Dunk Line Reach Trajectory Card */}
          <section className="dcard" style={{ display: "grid", gap: "0.95rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 800 }}>Dunk Line Reach Trajectory</h2>
                <span className="muted" style={{ fontSize: "0.82rem" }}>
                  Peak Reach vs {RIM_HEIGHT_CM} cm Rim &amp; {flightAnalytics.dunkLineCm} cm Dunk Line
                </span>
              </div>
              <span
                className="meta-pill tabular-nums"
                style={{ color: "var(--fa-green)", borderColor: "var(--fa-border-strong)" }}
              >
                Target {flightAnalytics.dunkLineCm} cm
              </span>
            </div>

            {flightAnalytics.trajectoryRows.length === 0 ? (
              <div className="prog-empty">
                <p className="muted" style={{ margin: 0 }}>
                  Log your first jump test in Lab to plot Peak Reach against the {RIM_HEIGHT_CM} cm rim and {flightAnalytics.dunkLineCm} cm dunk line.
                </p>
                <button type="button" className="fa-btn fa-btn--primary fa-btn--small" onClick={() => launchSuite("jump")}>
                  Run Lab Test
                </button>
              </div>
            ) : (
              <DunkTrajectoryChart
                rows={flightAnalytics.trajectoryRows}
                standingReachCm={profile.standingReachCm}
                dunkLineCm={flightAnalytics.dunkLineCm}
              />
            )}

            {/* SWC Real-Change Verdicts */}
            <div className="mlab-insight-grid">
              {(
                [
                  { label: "CMJ SWC Verdict", swc: flightAnalytics.cmjSwc, unit: "cm" },
                  { label: "Drop RSI SWC Verdict", swc: flightAnalytics.rsiSwc, unit: "RSI" },
                ] as const
              ).map((entry) => {
                const badge = swcLabel(entry.swc.verdict);
                return (
                  <div
                    key={entry.label}
                    style={{
                      padding: "0.75rem 0.85rem",
                      borderRadius: "var(--fa-radius-sm)",
                      background: "var(--fa-surface-raised)",
                      border: "1px solid var(--fa-border)",
                      display: "grid",
                      gap: "0.35rem",
                    }}
                  >
                    <div className="mlab-insight-card__head">
                      <strong style={{ fontSize: "0.86rem" }}>{entry.label}</strong>
                      <span className={`mlab-flag ${badge.tone}`}>{badge.text}</span>
                    </div>
                    <p className="muted tabular-nums" style={{ margin: 0, fontSize: "0.78rem", lineHeight: 1.4 }}>
                      {entry.swc.summary}
                      {entry.swc.verdict !== "insufficient" ? ` (${entry.unit})` : ""}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3-Pillar Weak-Link Breakdown + Editable Flight Targets */}
          <section className="dcard" style={{ display: "grid", gap: "0.95rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem", flexWrap: "wrap" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "1.15rem", fontWeight: 800 }}>3-Pillar Weak-Link Breakdown</h2>
                <span className="muted" style={{ fontSize: "0.82rem" }}>
                  Active focus: <strong style={{ color: "var(--fa-white)" }}>{flightAnalytics.diagnosis.title}</strong> · {flightAnalytics.diagnosis.headline}
                </span>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(13.5rem, 1fr))",
                gap: "0.65rem",
              }}
            >
              {(
                [
                  flightAnalytics.diagnosis.pillars.force,
                  flightAnalytics.diagnosis.pillars.reactive,
                  flightAnalytics.diagnosis.pillars.transfer,
                ] as const
              ).map((p) => {
                const badgeClass =
                  p.status === "strong" ? "is-good" : p.status === "below_target" ? "is-warn" : "is-neutral";
                const statusText =
                  p.status === "strong" ? "Cleared" : p.status === "below_target" ? "Priority" : "Needs Test";
                return (
                  <div
                    key={p.key}
                    style={{
                      padding: "0.8rem",
                      borderRadius: "var(--fa-radius-sm)",
                      background: "var(--fa-surface-raised)",
                      border: "1px solid var(--fa-border)",
                      display: "grid",
                      gap: "0.35rem",
                    }}
                  >
                    <div className="mlab-insight-card__head">
                      <strong style={{ fontSize: "0.85rem" }}>{p.label}</strong>
                      <span className={`mlab-flag ${badgeClass}`}>{statusText}</span>
                    </div>
                    <div className="tabular-nums" style={{ fontSize: "1.08rem", fontWeight: 800, color: "var(--fa-white)" }}>
                      {p.valueLabel}
                    </div>
                    <span className="muted tabular-nums" style={{ fontSize: "0.72rem", fontFamily: "var(--fa-mono)" }}>
                      Target: {p.targetLabel}
                    </span>
                    <p className="muted" style={{ margin: 0, fontSize: "0.78rem", lineHeight: 1.4 }}>
                      {p.note}
                    </p>
                  </div>
                );
              })}
            </div>

            <div
              style={{
                paddingTop: "0.75rem",
                borderTop: "1px solid var(--fa-border)",
                display: "grid",
                gap: "0.65rem",
              }}
            >
              <div className="field-row">
                <div className="field">
                  <label htmlFor="flight-squat-1rm">Estimated Squat 1RM ({weightUnit.toUpperCase()})</label>
                  <input
                    id="flight-squat-1rm"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={weightUnit === "lb" ? 880 : 400}
                    placeholder={weightUnit === "lb" ? "e.g. 225" : "e.g. 105"}
                    value={squatDraft}
                    onChange={(e) => {
                      setTargetsNotice(null);
                      setSquatDraft(e.target.value);
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="flight-dunk-line">Dunk Line Target ({MIN_DUNK_LINE_CM}-{MAX_DUNK_LINE_CM} cm)</label>
                  <input
                    id="flight-dunk-line"
                    type="number"
                    inputMode="numeric"
                    min={MIN_DUNK_LINE_CM}
                    max={MAX_DUNK_LINE_CM}
                    value={dunkLineDraft}
                    onChange={(e) => {
                      setTargetsNotice(null);
                      setDunkLineDraft(e.target.value);
                    }}
                  />
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flexWrap: "wrap" }}>
                <button type="button" className="fa-btn fa-btn--primary fa-btn--small" onClick={() => void handleSaveFlightTargets()}>
                  Save Flight Targets
                </button>
                {targetsNotice && (
                  <span role="status" style={{ fontSize: "0.8rem", color: "var(--fa-green)", fontWeight: 600 }}>
                    {targetsNotice}
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Court Dunk Attempt Summary Tally */}
          <section className="dcard" style={{ display: "grid", gap: "0.75rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>Court Dunk Attempt Tally</h2>
                <span className="muted tabular-nums" style={{ fontSize: "0.8rem" }}>
                  {flightAnalytics.attemptSummary.total} logged · {flightAnalytics.attemptSummary.dunkRatePct}% dunk rate
                  {flightAnalytics.attemptSummary.lastAttempt
                    ? ` · Last: ${flightAnalytics.attemptSummary.lastAttempt.outcome.replace("_", " ")}`
                    : ""}
                </span>
              </div>
              {onLogDunkAttempt && (
                <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                  <button type="button" className="mini-pill is-active" onClick={() => void onLogDunkAttempt("dunked")}>
                    + Dunked
                  </button>
                  <button type="button" className="mini-pill" onClick={() => void onLogDunkAttempt("rim_touch")}>
                    + Rim Touch
                  </button>
                  <button type="button" className="mini-pill" onClick={() => void onLogDunkAttempt("short")}>
                    + Short
                  </button>
                </div>
              )}
            </div>
            <div className="recap-stats tabular-nums">
              <div>
                <span>Dunked</span>
                <strong style={{ color: "var(--fa-green)" }}>{flightAnalytics.attemptSummary.dunked}</strong>
              </div>
              <div>
                <span>Rim Touch</span>
                <strong style={{ color: "#f5c451" }}>{flightAnalytics.attemptSummary.rimTouch}</strong>
              </div>
              <div>
                <span>Short</span>
                <strong>{flightAnalytics.attemptSummary.short}</strong>
              </div>
              <div>
                <span>Total Logged</span>
                <strong>{flightAnalytics.attemptSummary.total}</strong>
              </div>
            </div>
          </section>

          <section className="dcard">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap", marginBottom: "0.85rem" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 800 }}>
                  {PROTOCOL_LABELS[selectedProtocol].label}
                </h2>
                <span className="muted" style={{ fontSize: "0.82rem" }}>Compare matching tests only</span>
              </div>

              <button type="button" className="fa-btn fa-btn--primary fa-btn--small" onClick={() => launchSuite("jump")}>
                <Icon name="plus" size={14} /> Log Jump Test
              </button>
            </div>

            <div className="tablist-row" role="tablist" aria-label="Jump protocol comparison">
              {VALID_JUMP_PROTOCOLS.map((prot) => (
                <button
                  key={prot}
                  type="button"
                  role="tab"
                  aria-selected={selectedProtocol === prot}
                  className="underline-tab"
                  onClick={() => setSelectedProtocol(prot)}
                >
                  {PROTOCOL_LABELS[prot].shortLabel}
                </button>
              ))}
            </div>

            <div className="recap-stats" style={{ marginBottom: "1.1rem" }}>
              <div>
                <span>Baseline</span>
                <strong>{startingTest ? formatHeightUnit(startingTest.heightCm, lengthUnit) : "-"}</strong>
              </div>
              <div>
                <span>Latest Result</span>
                <strong style={{ color: "var(--fa-green)" }}>
                  {latestTest ? formatHeightUnit(latestTest.heightCm, lengthUnit) : "-"}
                </strong>
              </div>
              <div>
                <span>Net Gain</span>
                <strong style={{ color: deltaCm > 0 ? "var(--fa-green)" : undefined }}>
                  {matchedMeasurements.length >= 2
                    ? `${deltaCm >= 0 ? "+" : ""}${lengthUnit === "in" ? `${cmToInches(deltaCm).toFixed(1)} in` : `${deltaCm} cm`}`
                    : "Log 2 tests"}
                </strong>
              </div>
            </div>

            <div className="momentum-chart" role="img" aria-label="Last 8 jump test momentum bars">
              {momentumBars.map((bar) => (
                <div key={bar.id} className="momentum-bar-col">
                  <span className="momentum-bar-val">
                    {bar.isMeasured ? (lengthUnit === "in" ? `${cmToInches(bar.valueCm)}` : `${bar.valueCm}`) : ""}
                  </span>
                  <div className="momentum-bar-track">
                    <div
                      className={`momentum-bar-fill ${bar.isRecentOrPr && bar.isMeasured ? "is-pr" : ""} ${!bar.isMeasured ? "is-empty" : ""}`}
                      style={{ height: `${bar.heightPct}%` }}
                    />
                  </div>
                  <span className="momentum-bar-lbl">{bar.label}</span>
                </div>
              ))}
            </div>
          </section>

          {/* EUR (CMJ / SJ) & Single-Leg L/R Asymmetry Cards */}
          <div className="mlab-insight-grid">
            <section className="dcard mlab-insight-card">
              <div className="mlab-insight-card__head">
                <strong>EUR (CMJ / SJ Ratio)</strong>
                <span
                  className={`mlab-flag ${
                    !eurResult
                      ? "is-neutral"
                      : eurResult.band === "well_trained_ssc"
                        ? "is-good"
                        : eurResult.band === "high_ssc" || eurResult.band === "minimal_ssc"
                          ? "is-warn"
                          : "is-neutral"
                  }`}
                >
                  {eurResult ? eurResult.label : "Needs CMJ + SJ"}
                </span>
              </div>
              {eurResult && eurResult.ratio !== null && latestCmj && latestSj ? (
                <>
                  <div className="mlab-insight-card__value">{eurResult.ratio.toFixed(2)}</div>
                  <p className="mlab-insight-card__meta">
                    CMJ: <strong>{formatHeightUnit(latestCmj.heightCm, lengthUnit)}</strong> · SJ:{" "}
                    <strong>{formatHeightUnit(latestSj.heightCm, lengthUnit)}</strong>
                    {eurResult.pctDiff !== null ? ` (${eurResult.pctDiff >= 0 ? "+" : ""}${eurResult.pctDiff}%)` : ""}
                  </p>
                  {eurResult.warning && <p className="mlab-warning-banner">{eurResult.warning}</p>}
                </>
              ) : (
                <p className="muted" style={{ fontSize: "0.84rem" }}>
                  Log both a Countermovement Jump (CMJ) and a Squat Jump (SJ) in Jump Lab to compute your Eccentric Utilization Ratio.
                </p>
              )}
            </section>

            <section className="dcard mlab-insight-card">
              <div className="mlab-insight-card__head">
                <strong>Single-Leg L/R Asymmetry</strong>
                <span
                  className={`mlab-flag ${
                    !asymResult
                      ? "is-neutral"
                      : asymResult.severity === "high"
                        ? "is-high"
                        : asymResult.severity === "monitor"
                          ? "is-warn"
                          : "is-good"
                  }`}
                >
                  {asymResult ? asymResult.label : "Needs L + R tests"}
                </span>
              </div>
              {asymResult && asymResult.asymmetryPct !== null && latestLeft && latestRight ? (
                <>
                  <div className="mlab-insight-card__value">{asymResult.asymmetryPct.toFixed(1)}%</div>
                  <p className="mlab-insight-card__meta">
                    L: <strong>{formatHeightUnit(latestLeft.heightCm, lengthUnit)}</strong> · R:{" "}
                    <strong>{formatHeightUnit(latestRight.heightCm, lengthUnit)}</strong> · Dominant:{" "}
                    <strong>{asymResult.dominantSide ? asymResult.dominantSide.toUpperCase() : "-"}</strong>
                  </p>
                  {asymResult.diffCm !== null && (
                    <span className="muted" style={{ fontSize: "0.76rem" }}>
                      Difference: {formatHeightUnit(asymResult.diffCm, lengthUnit)}
                      {asymResult.asymmetryPct >= 15
                        ? " · >=15% historical RTS flag"
                        : asymResult.asymmetryPct >= 10
                          ? " · >=10% monitor threshold"
                          : " · Balanced (<10%)"}
                    </span>
                  )}
                </>
              ) : (
                <p className="muted" style={{ fontSize: "0.84rem" }}>
                  Log Single-Leg Left and Single-Leg Right jumps in Jump Lab to track bilateral balance.
                </p>
              )}
            </section>
          </div>
        </>
      )}

      {/* PILLAR 2: LIFT VBT */}
      {pillar === "lift" && (
        <section className="dcard prog-pillar-card">
          <div className="prog-pillar-head">
            <div>
              <h2 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 800 }}>Lift VBT Progression</h2>
              <span className="muted" style={{ fontSize: "0.82rem" }}>
                Barbell velocity, fatigue drop &amp; e1RM trend
              </span>
            </div>
            <button type="button" className="fa-btn fa-btn--primary fa-btn--small" onClick={() => launchSuite("lift")}>
              <Icon name="plus" size={14} /> Open Lift VBT
            </button>
          </div>

          {liftSessions.length === 0 ? (
            <div className="prog-empty">
              <p className="muted">No Lift VBT sessions logged yet. Record a lift or run the calibrated 5-rep demo in Lab.</p>
              <button type="button" className="fa-btn fa-btn--ghost fa-btn--small" onClick={() => launchSuite("lift")}>
                Launch Lift VBT Lab →
              </button>
            </div>
          ) : (
            <>
              <div className="prog-filter-row">
                <button
                  type="button"
                  className={`mini-pill ${liftFilter === "all" ? "is-active" : ""}`}
                  onClick={() => setLiftFilter("all")}
                >
                  All ({liftSessions.length})
                </button>
                {liftExercises.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    className={`mini-pill ${liftFilter === ex ? "is-active" : ""}`}
                    onClick={() => setLiftFilter(ex)}
                  >
                    {formatExerciseLabel(ex)}
                  </button>
                ))}
              </div>

              <div className="recap-stats">
                <div>
                  <span>Best Mean Vel</span>
                  <strong style={{ color: "var(--fa-green)" }}>
                    {bestMeanVel !== null ? `${bestMeanVel.toFixed(2)} m/s` : "-"}
                  </strong>
                </div>
                <div>
                  <span>Latest Mean Vel</span>
                  <strong>{latestLift ? `${latestLift.bestMeanVelMs.toFixed(2)} m/s` : "-"}</strong>
                </div>
                <div>
                  <span>Peak Vel</span>
                  <strong style={{ color: "#38d0f2" }}>
                    {bestPeakVel !== null ? `${bestPeakVel.toFixed(2)} m/s` : "-"}
                  </strong>
                </div>
                <div>
                  <span>Avg Vel Loss</span>
                  <strong style={{ color: (avgVelLoss ?? 0) >= 26 ? "#f55422" : undefined }}>
                    {avgVelLoss !== null ? `${avgVelLoss}%` : "-"}
                  </strong>
                </div>
                <div>
                  <span>Best e1RM</span>
                  <strong>{bestE1RmKg !== null ? formatWeightUnit(bestE1RmKg, weightUnit) : "N/A"}</strong>
                </div>
              </div>

              <TrendLineSvg
                points={liftTrendPoints}
                stroke={e1RmEntries.length > 0 ? "#38d0f2" : "#f55422"}
                unit={e1RmEntries.length > 0 ? weightUnit : "m/s"}
                ariaLabel={e1RmEntries.length > 0 ? "Estimated 1RM trend chart" : "Mean velocity trend chart"}
                invertNote={
                  e1RmEntries.length > 0
                    ? `Estimated 1RM trend (${weightUnit.toUpperCase()}) across recent sessions`
                    : "Best mean concentric velocity (m/s) across recent ballistic/unprofiled sets"
                }
              />

              <div className="prog-history-list">
                {filteredLifts.slice(0, 10).map((s) => (
                  <div key={s.id} className="vbt-history-row">
                    <div>
                      <strong>{formatExerciseLabel(s.exercise)}</strong>
                      <span className="muted">
                        {s.manilaDate} · {formatWeightUnit(s.loadKg, weightUnit)} · {s.repCount} reps · {s.fatigueZone}
                      </span>
                    </div>
                    <div className="prog-history-metrics">
                      <span style={{ color: "var(--fa-green)" }}>{s.bestMeanVelMs.toFixed(2)} m/s</span>
                      <span className="muted">Loss {s.velocityLossPct.toFixed(1)}%</span>
                      {s.estimated1RmKg !== null && (
                        <span>e1RM {formatWeightUnit(s.estimated1RmKg, weightUnit)}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {/* PILLAR 3: SPRINT & SPEED */}
      {pillar === "sprint" && (
        <section className="dcard prog-pillar-card">
          <div className="prog-pillar-head">
            <div>
              <h2 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 800 }}>Sprint &amp; Speed Progression</h2>
              <span className="muted" style={{ fontSize: "0.82rem" }}>
                Total time, peak speed, accel &amp; stride mechanics
              </span>
            </div>
            <button type="button" className="fa-btn fa-btn--primary fa-btn--small" onClick={() => launchSuite("sprint")}>
              <Icon name="plus" size={14} /> Open Sprint Lab
            </button>
          </div>

          {sprintSessions.length === 0 ? (
            <div className="prog-empty">
              <p className="muted">No Sprint or Agility sessions logged yet. Run a sideline gate test or demo in Lab.</p>
              <button type="button" className="fa-btn fa-btn--ghost fa-btn--small" onClick={() => launchSuite("sprint")}>
                Launch Sprint Lab →
              </button>
            </div>
          ) : (
            <>
              <div className="prog-filter-row">
                <button
                  type="button"
                  className={`mini-pill ${sprintFilter === "all" ? "is-active" : ""}`}
                  onClick={() => setSprintFilter("all")}
                >
                  All ({sprintSessions.length})
                </button>
                {sprintDrills.map((dr) => (
                  <button
                    key={dr}
                    type="button"
                    className={`mini-pill ${sprintFilter === dr ? "is-active" : ""}`}
                    onClick={() => setSprintFilter(dr)}
                  >
                    {formatDrillLabel(dr)}
                  </button>
                ))}
              </div>

              <div className="recap-stats">
                <div>
                  <span>Best Total Time</span>
                  <strong style={{ color: "#38d0f2" }}>
                    {bestSprintTime !== null ? `${bestSprintTime.toFixed(2)} s` : "-"}
                  </strong>
                </div>
                <div>
                  <span>Peak Speed</span>
                  <strong style={{ color: "var(--fa-green)" }}>
                    {peakSprintKmh !== null ? `${peakSprintKmh.toFixed(1)} km/h` : "-"}
                  </strong>
                </div>
                <div>
                  <span>Peak m/s</span>
                  <strong>{peakSprintMs !== null ? `${peakSprintMs.toFixed(2)} m/s` : "-"}</strong>
                </div>
                <div>
                  <span>Max Accel</span>
                  <strong>{maxSprintAccel !== null ? `${maxSprintAccel.toFixed(2)} m/s²` : "-"}</strong>
                </div>
              </div>

              <div className="prog-mech-strip">
                <div>
                  <span>Avg Cadence</span>
                  <strong>{avgCadence !== null ? `${avgCadence.toFixed(2)} steps/s` : "-"}</strong>
                </div>
                <div>
                  <span>Avg Stride</span>
                  <strong>{avgStride !== null ? `${avgStride.toFixed(2)} m` : "-"}</strong>
                </div>
                <div>
                  <span>Avg GCT</span>
                  <strong>{avgGct !== null ? `${avgGct} ms` : "-"}</strong>
                  {anyGctLowConf && <span className="spr-gct-warn">&lt;120 fps est.</span>}
                </div>
              </div>

              <TrendLineSvg
                points={sprintTrendPoints}
                stroke="#38d0f2"
                unit={sprintFilter !== "all" || sprintDrills.length === 1 ? "s" : "km/h"}
                ariaLabel="Sprint progression chart"
                invertNote={
                  sprintFilter !== "all" || sprintDrills.length === 1
                    ? "Total time (seconds, lower is faster)"
                    : "Peak speed (km/h) across mixed drills"
                }
              />

              <div className="prog-history-list">
                {filteredSprints.slice(0, 10).map((s) => (
                  <div key={s.id} className="spr-history-row">
                    <div>
                      <strong>{formatDrillLabel(s.drill)}</strong>
                      <span className="muted">
                        {s.manilaDate} · {s.distanceM.toFixed(0)}m · {s.detectorModel}
                      </span>
                    </div>
                    <div className="prog-history-metrics">
                      <span style={{ color: "#38d0f2" }}>{s.totalSec.toFixed(2)} s</span>
                      <span style={{ color: "var(--fa-green)" }}>{s.peakSpeedKmh.toFixed(1)} km/h</span>
                      <span className="muted">{s.maxAccelMs2.toFixed(2)} m/s²</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {/* PILLAR 4: STACK COMPLIANCE */}
      {pillar === "stack" && (
        <>
          <section className="dcard prog-pillar-card">
            <div className="prog-pillar-head">
              <div>
                <h2 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 800 }}>Last 4 Weeks Compliance</h2>
                <span className="muted" style={{ fontSize: "0.82rem" }}>
                  Scheduled vs completed Training Stack sessions
                </span>
              </div>
              {onOpenPlanner && (
                <button type="button" className="fa-btn fa-btn--primary fa-btn--small" onClick={onOpenPlanner}>
                  <Icon name="calendar" size={14} /> Open Stack Plan
                </button>
              )}
            </div>

            <div className="recap-stats">
              <div>
                <span>28-Day Compliance</span>
                <strong style={{ color: "var(--fa-green)" }}>
                  {compliance28 !== null ? `${compliance28}%` : "-"}
                </strong>
              </div>
              <div>
                <span>Current Streak</span>
                <strong>{stackStreakDays} days</strong>
              </div>
              <div>
                <span>Game Days (28d)</span>
                <strong style={{ color: "#f5a623" }}>{gameDays28}</strong>
              </div>
              <div>
                <span>Recovery Days (28d)</span>
                <strong style={{ color: "#a78bfa" }}>{recovery28}</strong>
              </div>
            </div>

            <div className="stk-compliance-chart" role="img" aria-label="4-week planned versus completed bar chart">
              {fourWeekBuckets.map((b) => {
                const plannedPct = Math.round((b.planned / maxBucketPlanned) * 100);
                const donePct = b.planned > 0 ? Math.round((b.done / maxBucketPlanned) * 100) : 0;
                return (
                  <div key={b.key} className="stk-comp-col">
                    <span className="stk-comp-val">
                      {b.done}/{b.planned}
                    </span>
                    <div className="stk-comp-track">
                      <div className="stk-comp-bar is-planned" style={{ height: `${b.planned > 0 ? Math.max(8, plannedPct) : 0}%` }} />
                      <div className="stk-comp-bar is-done" style={{ height: `${b.done > 0 ? Math.max(8, donePct) : 0}%` }} />
                    </div>
                    <span className="stk-comp-lbl">{b.label}</span>
                    <small className="muted" style={{ fontSize: "0.68rem" }}>{b.range}</small>
                  </div>
                );
              })}
            </div>

            <div className="stk-comp-legend">
              <span><i className="is-planned" /> Planned</span>
              <span><i className="is-done" /> Completed</span>
              <span>
                Game vs Recovery Balance:{" "}
                <strong>
                  {gameDays28 === 0
                    ? `${recovery28} recovery / 0 games`
                    : `${(recovery28 / gameDays28).toFixed(1)} recovery per game`}
                </strong>
              </span>
            </div>
          </section>

          {/* Existing 4-Week 3-Tier Workout Consistency Matrix */}
          <section className="dcard">
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.75rem" }}>
              <div>
                <strong style={{ fontSize: "1rem" }}>Training Consistency ({profile.tier.toUpperCase()} Track)</strong>
                <p className="muted" style={{ margin: "0.15rem 0 0", fontSize: "0.8rem" }}>
                  {workouts.length} workouts logged · {totalContactsAllTime} total plyometric contacts
                </p>
              </div>
              <span className="meta-pill">Week {profile.currentWeek}/4 · Day {profile.currentDay}/5</span>
            </div>

            <div className="heatmap-grid">
              {([1, 2, 3, 4] as const).map((wk) => (
                <div key={wk} className="heatmap-row">
                  <span className="heatmap-wk">W{wk}</span>
                  <div className="heatmap-cells">
                    {([1, 2, 3, 4, 5] as const).map((dy) => {
                      const key = `${profile.tier}-w${wk}-d${dy}`;
                      const done = profile.completedDayKeys.includes(key);
                      return (
                        <div key={key} className={`heatmap-cell ${done ? "is-done" : ""}`}>
                          D{dy}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {/* Permanent Clip Vault + Profile & Backup Grid */}
      <div className="recovery-two-col">
        <section className="dcard" style={{ display: "grid", gap: "0.75rem" }}>
          <h3 style={{ margin: 0, fontSize: "1rem" }}>Offline Recorded Jump Clip Vault</h3>
          {playingBlobUrl && (
            <div className="motion-player__video-wrap">
              <video src={playingBlobUrl.url} controls playsInline className="motion-player__video" />
              <button
                type="button"
                className="fa-btn fa-btn--ghost fa-btn--small"
                onClick={() => {
                  URL.revokeObjectURL(playingBlobUrl.url);
                  setPlayingBlobUrl(null);
                }}
              >
                Close player
              </button>
            </div>
          )}

          {mediaBlobs.length === 0 ? (
            <p className="muted" style={{ margin: 0, fontSize: "0.84rem" }}>
              Record live jump videos in the Lab tab or attach form clips inside Workouts to watch them offline anytime.
            </p>
          ) : (
            <div style={{ display: "grid", gap: "0.5rem" }}>
              {mediaBlobs.map((m) => (
                <div key={m.id} className="vault-item">
                  <div>
                    <strong style={{ fontSize: "0.86rem" }}>{m.label}</strong>
                    <span className="muted" style={{ display: "block", fontSize: "0.74rem" }}>
                      {(m.blob.size / (1024 * 1024)).toFixed(2)} MB · {m.createdAt.slice(0, 10)}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: "0.35rem" }}>
                    <button
                      type="button"
                      className="mini-pill is-active"
                      onClick={() => {
                        if (playingBlobUrl) URL.revokeObjectURL(playingBlobUrl.url);
                        setPlayingBlobUrl({ id: m.id, url: URL.createObjectURL(m.blob) });
                      }}
                    >
                      Play
                    </button>
                    <button
                      type="button"
                      className="mini-pill"
                      onClick={async () => {
                        await deleteMediaBlobById(m.id);
                        await onRefreshData();
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="dcard" style={{ display: "grid", gap: "0.85rem" }}>
          <h3 style={{ margin: 0, fontSize: "1rem" }}>Athlete Profile, Units &amp; Backup</h3>

          <div className="field-row">
            <div className="field">
              <label htmlFor="prof-weight">Bodyweight ({weightUnit.toUpperCase()})</label>
              <input
                id="prof-weight"
                type="number"
                value={weightUnit === "lb" ? Math.round(profile.weightKg * 2.20462) : profile.weightKg}
                onChange={(e) => {
                  const val = Math.max(15, Number(e.target.value) || 65);
                  onUpdateProfile({
                    weightKg: weightUnit === "lb" ? Math.round((val / 2.20462) * 10) / 10 : val,
                  });
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="prof-reach">Standing Reach (cm)</label>
              <input
                id="prof-reach"
                type="number"
                value={profile.standingReachCm}
                onChange={(e) => onUpdateProfile({ standingReachCm: Math.max(110, Number(e.target.value) || 225) })}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="prof-gear">Default Equipment Setup</label>
            <select
              id="prof-gear"
              value={profile.equipmentTrack}
              onChange={(e) => onUpdateProfile({ equipmentTrack: e.target.value as EquipmentTrack })}
            >
              {Object.entries(EQUIPMENT_TRACK_LABELS).map(([k, meta]) => (
                <option key={k} value={k}>{meta.label}</option>
              ))}
            </select>
          </div>

          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button type="button" className="mini-pill" onClick={onToggleWeightUnit}>
              Weight: {formatWeightUnit(profile.weightKg, weightUnit)}
            </button>
            <button type="button" className="mini-pill" onClick={onToggleLengthUnit}>
              Height Unit: {lengthUnit.toUpperCase()}
            </button>
          </div>

          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button type="button" className="fa-btn fa-btn--ghost fa-btn--small" onClick={handleExport}>
              <Icon name="download" size={14} /> Export JSON Backup
            </button>
            <label className="fa-btn fa-btn--ghost fa-btn--small" style={{ cursor: "pointer" }}>
              Restore JSON
              <input type="file" accept="application/json,.json" onChange={handleImport} style={{ display: "none" }} />
            </label>
          </div>

          {backupNotice && <p role="status" style={{ margin: 0, color: "var(--fa-green)", fontSize: "0.82rem" }}>{backupNotice}</p>}
          {backupError && <p role="alert" className="field-error" style={{ margin: 0 }}>{backupError}</p>}

          <div style={{ borderTop: "1px solid var(--fa-border)", paddingTop: "0.75rem", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
            <span className="muted" style={{ fontSize: "0.78rem" }}>
              Signed in: {account.email} (Paid Pass Active)
            </span>
            <button type="button" className="fa-btn fa-btn--danger-ghost fa-btn--small" onClick={onSignOut}>
              Sign Out
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
