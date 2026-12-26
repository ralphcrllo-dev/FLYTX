// Pure FLYTX BWS-adapted diagnostic quiz catalog, starter draft persistence,
// and science insight builder. Zero React imports, zero em dashes.

import { VALID_EQUIPMENT_TRACKS, type EquipmentTrack } from "../../shared/catalog";
import {
  clampDunkLineCm,
  FLIGHT_THRESHOLDS,
} from "./flightDiagnosis";

export type FlightGoalId =
  | "first_dunk"
  | "add_vertical"
  | "tendon_rebuild"
  | "game_bounce";

export type TakeoffArchetypeId =
  | "one_foot"
  | "two_foot"
  | "hybrid"
  | "new_jumper";

export type TendonScreenId =
  | "pain_free"
  | "mild_knee"
  | "achilles_tight"
  | "active_rehab";

export type RoadmapBlockKey =
  | "tendon_rebuild"
  | "force"
  | "reactive"
  | "transfer"
  | "baseline_needed";

export interface AssessmentStarterDraft {
  goal?: FlightGoalId;
  archetype?: TakeoffArchetypeId;
  standingReachCm?: number;
  approachVertCm?: number;
  dunkLineCm?: number;
  equipmentTrack?: EquipmentTrack;
}

export interface FlightGoalCard {
  id: FlightGoalId;
  title: string;
  subtitle: string;
  metricTag: string;
  curvePath: string;
  baselinePath: string;
}

export interface TakeoffArchetypeCard {
  id: TakeoffArchetypeId;
  title: string;
  subtitle: string;
  focusLabel: string;
}

export interface TendonScreenCard {
  id: TendonScreenId;
  title: string;
  subtitle: string;
  tag: string;
}

export interface EquipmentChoiceCard {
  id: EquipmentTrack;
  title: string;
  subtitle: string;
  tag: string;
}

export interface ScienceInsight {
  title: string;
  headline: string;
  body: string;
  benchmarkLine: string;
  curveNote: string;
  projectionWeeks: number;
  projectedGainCm: number;
}

export interface RoadmapWeek {
  week: string;
  phase: string;
  focus: string;
}

const STARTER_STORAGE_KEY = "flytx_assessment_starter_v1";

const VALID_GOALS: readonly FlightGoalId[] = [
  "first_dunk",
  "add_vertical",
  "tendon_rebuild",
  "game_bounce",
];

const VALID_ARCHETYPES: readonly TakeoffArchetypeId[] = [
  "one_foot",
  "two_foot",
  "hybrid",
  "new_jumper",
];

function isFlightGoal(value: unknown): value is FlightGoalId {
  return typeof value === "string" && (VALID_GOALS as readonly string[]).includes(value);
}

function isTakeoffArchetype(value: unknown): value is TakeoffArchetypeId {
  return typeof value === "string" && (VALID_ARCHETYPES as readonly string[]).includes(value);
}

function isEquipmentTrack(value: unknown): value is EquipmentTrack {
  return (
    typeof value === "string" &&
    (VALID_EQUIPMENT_TRACKS as readonly string[]).includes(value)
  );
}

function sanitizePositiveCm(value: unknown, min: number, max: number): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value * 10) / 10;
  if (rounded < min || rounded > max) return undefined;
  return rounded;
}

function sanitizeDraft(raw: unknown): AssessmentStarterDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const draft: AssessmentStarterDraft = {};

  if (isFlightGoal(record.goal)) draft.goal = record.goal;
  if (isTakeoffArchetype(record.archetype)) draft.archetype = record.archetype;

  const standingReachCm = sanitizePositiveCm(record.standingReachCm, 150, 300);
  if (standingReachCm !== undefined) draft.standingReachCm = standingReachCm;

  const approachVertCm = sanitizePositiveCm(record.approachVertCm, 20, 150);
  if (approachVertCm !== undefined) draft.approachVertCm = approachVertCm;

  if (typeof record.dunkLineCm === "number" && Number.isFinite(record.dunkLineCm)) {
    draft.dunkLineCm = clampDunkLineCm(record.dunkLineCm);
  }

  if (isEquipmentTrack(record.equipmentTrack)) {
    draft.equipmentTrack = record.equipmentTrack;
  }

  return Object.keys(draft).length > 0 ? draft : null;
}

export function loadAssessmentStarter(): AssessmentStarterDraft | null {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(STARTER_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeDraft(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveAssessmentStarter(patch: Partial<AssessmentStarterDraft>): void {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) return;
    const existing = loadAssessmentStarter() ?? {};
    const merged = sanitizeDraft({ ...existing, ...patch });
    if (!merged) return;
    window.sessionStorage.setItem(STARTER_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore sessionStorage restrictions in private/sandboxed browsing contexts.
  }
}

export function clearAssessmentStarter(): void {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) return;
    window.sessionStorage.removeItem(STARTER_STORAGE_KEY);
  } catch {
    // Ignore sessionStorage restrictions.
  }
}

export const FLIGHT_GOAL_CARDS: readonly FlightGoalCard[] = [
  {
    id: "first_dunk",
    title: "Touch Rim / First Dunk",
    subtitle: "Close the exact centimeter gap to the 305 cm rim and your 320 cm dunk line.",
    metricTag: "Target: 305-320 cm Reach",
    curvePath: "M8 38 C 32 36, 56 26, 82 14 C 96 8, 106 6, 114 5",
    baselinePath: "M8 38 C 40 36, 72 34, 114 31",
  },
  {
    id: "add_vertical",
    title: "Add 4-6 Inches of Vertical",
    subtitle: "Break past a jump plateau by training your measured weak link.",
    metricTag: "Target: +10 to 15 cm Gain",
    curvePath: "M8 36 C 28 34, 52 24, 78 15 C 94 10, 104 8, 114 6",
    baselinePath: "M8 36 C 42 35, 76 31, 114 30",
  },
  {
    id: "tendon_rebuild",
    title: "Jump Pain-Free & Rebuild Tendons",
    subtitle: "Calm patellar or Achilles soreness with staged isometrics before ramping plyometrics.",
    metricTag: "Priority: Load Tolerance",
    curvePath: "M8 30 C 26 32, 42 29, 64 20 C 84 12, 100 9, 114 7",
    baselinePath: "M8 30 C 34 38, 66 36, 114 35",
  },
  {
    id: "game_bounce",
    title: "Explosive In-Game Bounce",
    subtitle: "Cut ground contact time so your approach vertical shows up during live rebounds and finishes.",
    metricTag: "Target: GCT <= 250 ms",
    curvePath: "M8 37 C 30 33, 48 16, 76 11 C 94 8, 105 7, 114 6",
    baselinePath: "M8 37 C 38 35, 74 33, 114 32",
  },
] as const;

export const TAKEOFF_ARCHETYPE_CARDS: readonly TakeoffArchetypeCard[] = [
  {
    id: "one_foot",
    title: "One-Foot Speed",
    subtitle: "You glide off a fast runway with rhythm and prefer elastic single-leg takeoffs.",
    focusLabel: "Elastic Stiffness & Sprint Conversion",
  },
  {
    id: "two_foot",
    title: "Two-Foot Power",
    subtitle: "You load low on a hard penultimate block step and drive vertically with leg strength.",
    focusLabel: "Max Force & Block-Step Transfer",
  },
  {
    id: "hybrid",
    title: "Hybrid Court",
    subtitle: "You jump off one foot on fast breaks and two feet in traffic depending on the play.",
    focusLabel: "Balanced Force + Reactive Ratio",
  },
  {
    id: "new_jumper",
    title: "Foundation Beginner",
    subtitle: "You are building structured jump mechanics, landing control, and baseline leg strength.",
    focusLabel: "Safe Landing Mechanics & Base Floor",
  },
] as const;

export const TENDON_SCREEN_CARDS: readonly TendonScreenCard[] = [
  {
    id: "pain_free",
    title: "Pain-Free",
    subtitle: "Zero lingering kneecap or Achilles soreness during and after jumping.",
    tag: "Full Plyometric Track",
  },
  {
    id: "mild_knee",
    title: "Mild Patellar Knee",
    subtitle: "Soreness or stiffness right below the kneecap after court runs or squats.",
    tag: "Patellar Isometric Swap",
  },
  {
    id: "achilles_tight",
    title: "Tight Achilles",
    subtitle: "Morning stiffness or calf-tendon tightness near the back of the heel.",
    tag: "Soleus & Calf Armor",
  },
  {
    id: "active_rehab",
    title: "Active Rehab",
    subtitle: "Pain alters takeoff mechanics or forces you to hold back on max jumps.",
    tag: "Stage 1 Load Reset",
  },
] as const;

export const EQUIPMENT_CHOICE_CARDS: readonly EquipmentChoiceCard[] = [
  {
    id: "court_bodyweight",
    title: "Court / Bodyweight",
    subtitle: "Open court, curb or low box, stairs, and zero weights required.",
    tag: "Zero Gym Needed",
  },
  {
    id: "home_dumbbell",
    title: "Home Dumbbell",
    subtitle: "One pair of dumbbells or backpack load plus a sturdy step or wall.",
    tag: "Minimal Load Setup",
  },
  {
    id: "full_gym",
    title: "Full Gym",
    subtitle: "Barbell rack, plates, plyo boxes, and lower-body strength equipment.",
    tag: "Max Force Access",
  },
] as const;

export const GOAL_LABELS: Record<FlightGoalId, string> = {
  first_dunk: "Touch Rim / First Dunk",
  add_vertical: "Add 4-6 Inches",
  tendon_rebuild: "Tendon Rebuild",
  game_bounce: "In-Game Bounce",
};

export const ARCHETYPE_LABELS: Record<TakeoffArchetypeId, string> = {
  one_foot: "One-Foot Speed",
  two_foot: "Two-Foot Power",
  hybrid: "Hybrid Court",
  new_jumper: "Foundation Beginner",
};

export const EQUIPMENT_LABELS: Record<EquipmentTrack, string> = {
  court_bodyweight: "Court / Bodyweight",
  home_dumbbell: "Home Dumbbell",
  full_gym: "Full Gym",
};

const GOAL_INSIGHT_COPY: Record<
  FlightGoalId,
  { projectionWeeks: number; projectedGainCm: number; title: string }
> = {
  first_dunk: {
    projectionWeeks: 12,
    projectedGainCm: 11,
    title: "Rim clearance responds to fixing one bottleneck at a time",
  },
  add_vertical: {
    projectionWeeks: 12,
    projectedGainCm: 13,
    title: "Vertical plateaus break when volume matches your deficit",
  },
  tendon_rebuild: {
    projectionWeeks: 10,
    projectedGainCm: 8,
    title: "Calm tendons unlock hidden vertical faster than pushing pain",
  },
  game_bounce: {
    projectionWeeks: 10,
    projectedGainCm: 10,
    title: "In-game height comes from speed and stiffness, not fatigue",
  },
};

const ARCHETYPE_INSIGHT_NOTE: Record<TakeoffArchetypeId, string> = {
  one_foot:
    "As a one-foot speed jumper, long slow grinding reps dull elasticity. Your block keeps ground contact crisp while filling the strength floor underneath it.",
  two_foot:
    "As a two-foot power jumper, peak output depends on pushing force into a firm penultimate block step. Raising squat strength multiplies your vertical ceiling.",
  hybrid:
    "As a hybrid jumper, pairing heavy force exposure with short reactive rebounds lifts both open-court takeoffs and traffic finishes.",
  new_jumper:
    "As a developing jumper, coordinated landings and basic strength deliver your fastest first centimeters while protecting knees and ankles.",
};

export function buildScienceInsight(
  goal: FlightGoalId,
  archetype: TakeoffArchetypeId,
  tendon: TendonScreenId
): ScienceInsight {
  const base = GOAL_INSIGHT_COPY[goal];
  const tendonActive = tendon !== "pain_free";

  const projectionWeeks = tendonActive ? Math.max(base.projectionWeeks, 12) : base.projectionWeeks;
  const projectedGainCm = tendonActive ? Math.max(6, base.projectedGainCm - 2) : base.projectedGainCm;

  const tendonClause =
    tendon === "pain_free"
      ? "Because you screened pain-free, your body can absorb progressive plyometrics immediately once we verify your force and reactive baselines."
      : tendon === "achilles_tight"
        ? "Because your Achilles is tight, we swap harsh rebound volume for mid-range calf and bent-knee soleus isometrics before pushing fast contacts."
        : "Because your knee/tendon needs recovery space, we insert isometric holds and controlled tempos first to silence braking inhibition before max jumps.";

  const headline = tendonActive
    ? "Diagnosed load beats random jumping every time."
    : base.title;

  const body = `${ARCHETYPE_INSIGHT_NOTE[archetype]} ${tendonClause}`;

  const benchmarkLine = `FLYTX tracks progress with 3 sport-science checks: ${FLIGHT_THRESHOLDS.squatRatioTarget.toFixed(1)}x BW Squat floor, RSI >= ${FLIGHT_THRESHOLDS.rsiTarget.toFixed(1)} with GCT <= ${FLIGHT_THRESHOLDS.maxFastGctMs} ms, and real-gain verification via SWC = 0.2 x SD.`;

  const curveNote = `Modeled ${projectionWeeks}-week projection comparing random plyo reels against a sequenced FLYTX block (+${projectedGainCm} cm ceiling when adherence and recovery stay consistent).`;

  return {
    title: tendonActive ? "Tendon-First Projection" : "Diagnostic Projection",
    headline,
    body,
    benchmarkLine,
    curveNote,
    projectionWeeks,
    projectedGainCm,
  };
}

export function buildFourWeekRoadmap(
  block: RoadmapBlockKey,
  equipment: EquipmentTrack
): readonly RoadmapWeek[] {
  const loadLabel =
    equipment === "full_gym"
      ? "barbell squats & trap-bar pulls"
      : equipment === "home_dumbbell"
        ? "split squats & tempo dumbbell lifts"
        : "single-leg isometrics & wall-drive mechanics";

  if (block === "tendon_rebuild") {
    return [
      { week: "Week 1", phase: "Calm & Load", focus: "45-second isometric holds and soft landing resets." },
      { week: "Week 2", phase: "Tempo Strength", focus: `Slow eccentric ${loadLabel} with zero next-day flare.` },
      { week: "Week 3", phase: "Low-Impact Elastic", focus: "Controlled pogos and sub-max approach rhythm." },
      { week: "Week 4", phase: "Re-Test Gate", focus: "Pain-tolerance check plus CMJ baseline in Live Lab." },
    ];
  }

  if (block === "force") {
    return [
      { week: "Week 1", phase: "Force Base", focus: `Establish crisp depth and tempo on ${loadLabel}.` },
      { week: "Week 2", phase: "Load Climb", focus: "Progress lower-body tension while keeping jumps low-volume." },
      { week: "Week 3", phase: "Peak Tension", focus: "Heavy strength focus paired with fast intent snap jumps." },
      { week: "Week 4", phase: "Convert & Measure", focus: "Deload volume and re-test CMJ, approach, and SWC trend." },
    ];
  }

  if (block === "reactive") {
    return [
      { week: "Week 1", phase: "Ankle Stiffness", focus: "Short-contact pogos, isometric calf holds, and landing snaps." },
      { week: "Week 2", phase: "Elastic Rebound", focus: `Low-box rebounds paired with maintenance ${loadLabel}.` },
      { week: "Week 3", phase: "Speed Threshold", focus: "Hurdle hops and fast-contact rhythm targeting GCT <= 250 ms." },
      { week: "Week 4", phase: "RSI Check", focus: "Drop Jump RSI re-test in Live Lab against 2.0 benchmark." },
    ];
  }

  if (block === "baseline_needed") {
    return [
      { week: "Week 1", phase: "Measure Baseline", focus: "Run CMJ, approach jump, and Drop Jump RSI in Live Lab." },
      { week: "Week 2", phase: "Balanced Floor", focus: `Build clean reps on ${loadLabel} and penultimate footwork.` },
      { week: "Week 3", phase: "Elastic Primer", focus: "Add brisk pogos and sub-max rim touches twice weekly." },
      { week: "Week 4", phase: "Assign Next Block", focus: "Lock Force, Reactive, or Transfer focus from logged tests." },
    ];
  }

  return [
    { week: "Week 1", phase: "Gather Rhythm", focus: "Penultimate stride timing and low-braking block steps." },
    { week: "Week 2", phase: "Speed-to-Height", focus: `Max-intent approaches contrasted with crisp ${loadLabel}.` },
    { week: "Week 3", phase: "Peak Conversion", focus: "Full-runway rim touches with extended rest between reps." },
    { week: "Week 4", phase: "Dunk Line Trial", focus: "Fresh taper session chasing peak reach and Dunk Line clearance." },
  ];
}
