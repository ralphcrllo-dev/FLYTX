import { useEffect, useId, useMemo, useRef, useState } from "react";
import { MAX_ATHLETE_AGE, MIN_ATHLETE_AGE, type EquipmentTrack } from "../../shared/catalog";
import { Icon } from "../components/Icons";
import type { CoachId } from "../config";
import {
  analyzeJumpDeficit,
  DEFAULT_PAIN_TRACK,
  FLAGSHIP_PROGRAM,
  getProgram,
  PAIN_TRACKS,
  peso,
  toCm,
  toIn,
  type PainTrackId,
  type ProgramId,
} from "../data";
import {
  ARCHETYPE_LABELS,
  buildFourWeekRoadmap,
  buildScienceInsight,
  clearAssessmentStarter,
  EQUIPMENT_CHOICE_CARDS,
  EQUIPMENT_LABELS,
  FLIGHT_GOAL_CARDS,
  GOAL_LABELS,
  loadAssessmentStarter,
  saveAssessmentStarter,
  TAKEOFF_ARCHETYPE_CARDS,
  TENDON_SCREEN_CARDS,
  type AssessmentStarterDraft,
  type FlightGoalId,
  type RoadmapBlockKey,
  type TakeoffArchetypeId,
  type TendonScreenId,
} from "../data/assessmentFlow";
import {
  clampDunkLineCm,
  computeDunkGap,
  DEFAULT_DUNK_LINE_CM,
  diagnoseWeakLink,
  FLIGHT_ALBISO_HEIGHT_CM,
  FLIGHT_THRESHOLDS,
  MAX_DUNK_LINE_CM,
  MIN_DUNK_LINE_CM,
  RIM_HEIGHT_CM,
} from "../data/flightDiagnosis";
import type { Route } from "../router";

type QuizStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

const STEP_PROGRESS: Record<QuizStep, number> = {
  1: 12,
  2: 26,
  3: 40,
  4: 54,
  5: 68,
  6: 82,
  7: 93,
  8: 100,
};

const PREV_STEP: Record<QuizStep, QuizStep> = {
  1: 1,
  2: 1,
  3: 2,
  4: 3,
  5: 4,
  6: 5,
  7: 6,
  8: 6,
};

const PILLAR_KEYS: readonly ("force" | "reactive" | "transfer")[] = [
  "force",
  "reactive",
  "transfer",
];

const ANALYSIS_ITEMS: readonly string[] = [
  "Calculating gap to 305 cm rim and Dunk Line",
  "Comparing force vs elastic takeoff ratio",
  "Building your 4-week equipment roadmap",
];

const MILESTONES: readonly { id: 1 | 2 | 3; label: string }[] = [
  { id: 1, label: "1. Flight Profile" },
  { id: 2, label: "2. Jump & Force Data" },
  { id: 3, label: "3. Flight Blueprint" },
];

export interface CalcPrefill {
  height: string;
  weight: string;
  age: string;
  standingReach: string;
  currentVertical: string;
}

function getActiveMilestone(step: QuizStep): 1 | 2 | 3 {
  if (step <= 4) return 1;
  if (step <= 6) return 2;
  return 3;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function scrollQuizTop(): void {
  if (typeof window === "undefined") return;
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

function formatCmAndIn(cm: number): string {
  return `${Math.round(cm * 10) / 10} cm (${toIn(cm).toFixed(1)} in)`;
}

function sanitizeFirstName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

function toDisplayInitialState(starter: AssessmentStarterDraft | null) {
  const initialGoal: FlightGoalId | null = starter?.goal ?? null;
  const initialStep: QuizStep = initialGoal ? 2 : 1;
  const initialApproach =
    starter?.approachVertCm !== undefined
      ? String(Math.round(starter.approachVertCm))
      : "71";
  const initialStanding =
    starter?.approachVertCm !== undefined
      ? String(Math.max(25, Math.round(starter.approachVertCm - 13)))
      : "58";
  const initialDunkLine =
    starter?.dunkLineCm !== undefined
      ? clampDunkLineCm(starter.dunkLineCm)
      : DEFAULT_DUNK_LINE_CM;
  const initialReach =
    starter?.standingReachCm !== undefined
      ? String(Math.round(starter.standingReachCm))
      : "";
  const initialEquipment: EquipmentTrack = starter?.equipmentTrack ?? "court_bodyweight";

  return {
    initialStep,
    initialGoal,
    initialArchetype: starter?.archetype ?? null,
    initialApproach,
    initialStanding,
    initialDunkLine,
    initialReach,
    initialEquipment,
  };
}

function formatPillarStatus(status: "strong" | "below_target" | "needs_test"): string {
  if (status === "strong") return "Cleared";
  if (status === "below_target") return "Priority";
  return "Test Needed";
}

function formatBlockLabel(block: RoadmapBlockKey): string {
  if (block === "tendon_rebuild") return "Tendon Rebuild";
  if (block === "force") return "Force";
  if (block === "reactive") return "Reactive";
  if (block === "transfer") return "Transfer";
  return "Baseline Needed";
}

export default function DeficitTest({
  go,
  book,
}: {
  go: (r: Route, q?: string) => void;
  book: (program?: ProgramId, coachId?: CoachId, calcPrefill?: CalcPrefill) => void;
}) {
  const [init] = useState(() => toDisplayInitialState(loadAssessmentStarter()));
  const formId = useId();

  const autoAdvanceTimerRef = useRef<number | null>(null);
  const analysisTimersRef = useRef<number[]>([]);

  const [step, setStep] = useState<QuizStep>(init.initialStep);

  // Steps 1-3: Profile & Readiness
  const [goal, setGoal] = useState<FlightGoalId | null>(init.initialGoal);
  const [archetype, setArchetype] = useState<TakeoffArchetypeId | null>(init.initialArchetype);
  const [tendonScreen, setTendonScreen] = useState<TendonScreenId | null>(null);
  const [painLocation, setPainLocation] = useState<"knee" | "achilles">("knee");
  const [deepSquatPain, setDeepSquatPain] = useState(2);
  const [halfSquatPain, setHalfSquatPain] = useState(4);
  const [boxDropPain, setBoxDropPain] = useState(4);
  const [approachJumpPain, setApproachJumpPain] = useState(6);

  // Step 5: Profile & Equipment
  const [firstName, setFirstName] = useState("");
  const [ageInput, setAgeInput] = useState("20");
  const [heightUnit, setHeightUnit] = useState<"CM" | "FT_IN">("CM");
  const [heightCmInput, setHeightCmInput] = useState("178");
  const [heightFtInput, setHeightFtInput] = useState("5");
  const [heightInInput, setHeightInInput] = useState("10");
  const [weightUnit, setWeightUnit] = useState<"KG" | "LB">("KG");
  const [bodyweightInput, setBodyweightInput] = useState("72");
  const [standingReachInput, setStandingReachInput] = useState(init.initialReach);
  const [equipmentTrack, setEquipmentTrack] = useState<EquipmentTrack>(init.initialEquipment);
  const [step5Error, setStep5Error] = useState<string | null>(null);

  // Step 6: Jump & Strength Benchmarks
  const [jumpUnit, setJumpUnit] = useState<"CM" | "IN">("CM");
  const [standingVertInput, setStandingVertInput] = useState(init.initialStanding);
  const [approachVertInput, setApproachVertInput] = useState(init.initialApproach);
  const [dunkLineCm, setDunkLineCm] = useState<number>(init.initialDunkLine);
  const [squatUnknown, setSquatUnknown] = useState(false);
  const [squatMaxInput, setSquatMaxInput] = useState("105");
  const [rsiInput, setRsiInput] = useState("");
  const [rsiSkipped, setRsiSkipped] = useState(false);
  const [step6Error, setStep6Error] = useState<string | null>(null);

  // Step 7: Analysis progress state
  const [completedChecks, setCompletedChecks] = useState(0);
  const [videoFailed, setVideoFailed] = useState(false);

  const clearAutoAdvance = () => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  };

  const clearAnalysisTimers = () => {
    for (const id of analysisTimersRef.current) {
      window.clearTimeout(id);
    }
    analysisTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearAutoAdvance();
      clearAnalysisTimers();
    };
  }, []);

  useEffect(() => {
    if (step !== 7) {
      clearAnalysisTimers();
      return;
    }

    if (prefersReducedMotion()) {
      setCompletedChecks(ANALYSIS_ITEMS.length);
      setStep(8);
      scrollQuizTop();
      return;
    }

    setCompletedChecks(0);
    setVideoFailed(false);
    clearAnalysisTimers();

    const t1 = window.setTimeout(() => setCompletedChecks(1), 240);
    const t2 = window.setTimeout(() => setCompletedChecks(2), 720);
    const t3 = window.setTimeout(() => setCompletedChecks(3), 1200);
    const tDone = window.setTimeout(() => {
      setStep(8);
      scrollQuizTop();
    }, 1620);

    analysisTimersRef.current = [t1, t2, t3, tDone];
    return () => clearAnalysisTimers();
  }, [step]);

  const goToStep = (next: QuizStep) => {
    clearAutoAdvance();
    setStep(next);
    scrollQuizTop();
  };

  const scheduleAutoAdvance = (next: QuizStep) => {
    clearAutoAdvance();
    autoAdvanceTimerRef.current = window.setTimeout(() => {
      autoAdvanceTimerRef.current = null;
      setStep(next);
      scrollQuizTop();
    }, 160);
  };

  const handleSelectGoal = (nextGoal: FlightGoalId) => {
    setGoal(nextGoal);
    saveAssessmentStarter({ goal: nextGoal });
    scheduleAutoAdvance(2);
  };

  const handleSelectArchetype = (nextArchetype: TakeoffArchetypeId) => {
    setArchetype(nextArchetype);
    saveAssessmentStarter({ archetype: nextArchetype });
    scheduleAutoAdvance(3);
  };

  const handleSelectTendon = (nextTendon: TendonScreenId) => {
    setTendonScreen(nextTendon);
    if (nextTendon === "pain_free") {
      scheduleAutoAdvance(4);
      return;
    }
    clearAutoAdvance();
    if (nextTendon === "achilles_tight") {
      setPainLocation("achilles");
      setDeepSquatPain(1);
      setHalfSquatPain(3);
      setBoxDropPain(5);
      setApproachJumpPain(5);
    } else if (nextTendon === "active_rehab") {
      setPainLocation("knee");
      setDeepSquatPain(5);
      setHalfSquatPain(7);
      setBoxDropPain(7);
      setApproachJumpPain(8);
    } else {
      setPainLocation("knee");
      setDeepSquatPain(2);
      setHalfSquatPain(4);
      setBoxDropPain(4);
      setApproachJumpPain(6);
    }
  };

  const switchHeightUnit = (next: "CM" | "FT_IN") => {
    if (next === heightUnit) return;
    if (next === "CM") {
      const ft = Number(heightFtInput);
      const inc = Number(heightInInput);
      if (Number.isFinite(ft) && Number.isFinite(inc) && ft > 0) {
        setHeightCmInput(String(Math.round((ft * 12 + inc) * 2.54)));
      }
    } else {
      const cm = Number(heightCmInput);
      if (Number.isFinite(cm) && cm > 0) {
        const totalIn = Math.round(cm / 2.54);
        setHeightFtInput(String(Math.floor(totalIn / 12)));
        setHeightInInput(String(totalIn % 12));
      }
    }
    setHeightUnit(next);
    setStep5Error(null);
  };

  const switchWeightUnit = (next: "KG" | "LB") => {
    if (next === weightUnit) return;
    const conv = (raw: string) => {
      const n = Number(raw);
      if (!raw.trim() || !Number.isFinite(n) || n <= 0) return "";
      const val = next === "LB" ? Math.round(n * 2.20462) : Math.round(n / 2.20462);
      return String(val);
    };
    setBodyweightInput(conv(bodyweightInput));
    if (!squatUnknown) {
      setSquatMaxInput(conv(squatMaxInput));
    }
    setWeightUnit(next);
    setStep5Error(null);
    setStep6Error(null);
  };

  const switchJumpUnit = (next: "CM" | "IN") => {
    if (next === jumpUnit) return;
    const conv = (raw: string) => {
      const n = Number(raw);
      if (!raw.trim() || !Number.isFinite(n) || n <= 0) return "";
      return String(next === "IN" ? toIn(n) : Math.round(toCm(n)));
    };
    setStandingVertInput(conv(standingVertInput));
    setApproachVertInput(conv(approachVertInput));
    setJumpUnit(next);
    setStep6Error(null);
  };

  const handleBack = () => {
    if (step === 1) {
      go("home");
      return;
    }
    if (step === 7) return;
    goToStep(PREV_STEP[step]);
  };

  const handleRetake = () => {
    clearAutoAdvance();
    clearAnalysisTimers();
    clearAssessmentStarter();
    setGoal(null);
    setArchetype(null);
    setTendonScreen(null);
    setPainLocation("knee");
    setDeepSquatPain(2);
    setHalfSquatPain(4);
    setBoxDropPain(4);
    setApproachJumpPain(6);
    setFirstName("");
    setAgeInput("20");
    setHeightUnit("CM");
    setHeightCmInput("178");
    setHeightFtInput("5");
    setHeightInInput("10");
    setWeightUnit("KG");
    setBodyweightInput("72");
    setStandingReachInput("");
    setEquipmentTrack("court_bodyweight");
    setJumpUnit("CM");
    setStandingVertInput("58");
    setApproachVertInput("71");
    setDunkLineCm(DEFAULT_DUNK_LINE_CM);
    setSquatUnknown(false);
    setSquatMaxInput("105");
    setRsiInput("");
    setRsiSkipped(false);
    setStep5Error(null);
    setStep6Error(null);
    setCompletedChecks(0);
    setStep(1);
    scrollQuizTop();
  };

  const parseHeightCm = (): number => {
    if (heightUnit === "CM") {
      return Number(heightCmInput);
    }
    const ft = Number(heightFtInput);
    const inc = heightInInput.trim() === "" ? 0 : Number(heightInInput);
    return (ft * 12 + inc) * 2.54;
  };

  const validateAndContinueStep5 = () => {
    const ageRaw = Number(ageInput);
    const hCmRaw = parseHeightCm();
    const bwRaw = Number(bodyweightInput);
    const bwKgCheck = weightUnit === "KG" ? bwRaw : bwRaw / 2.20462;

    if (!ageInput.trim() || !Number.isInteger(ageRaw) || ageRaw < MIN_ATHLETE_AGE || ageRaw > MAX_ATHLETE_AGE) {
      setStep5Error(`Enter an age between ${MIN_ATHLETE_AGE} and ${MAX_ATHLETE_AGE}.`);
      return;
    }
    if (!Number.isFinite(hCmRaw) || hCmRaw < 120 || hCmRaw > 230) {
      setStep5Error("Enter a height between 120 and 230 cm (about 3 ft 11 in to 7 ft 6 in).");
      return;
    }
    if (!bodyweightInput.trim() || !Number.isFinite(bwKgCheck) || bwKgCheck < 35 || bwKgCheck > 180) {
      setStep5Error("Enter a bodyweight between 35 and 180 kg (77 to 397 lb).");
      return;
    }
    if (standingReachInput.trim()) {
      const rCm = Number(standingReachInput);
      if (!Number.isFinite(rCm) || rCm < 150 || rCm > 300) {
        setStep5Error("Enter a standing reach between 150 and 300 cm, or leave it blank to auto-estimate.");
        return;
      }
      saveAssessmentStarter({ standingReachCm: Math.round(rCm) });
    }
    saveAssessmentStarter({ equipmentTrack });
    setStep5Error(null);
    goToStep(6);
  };

  const validateAndGenerateBlueprint = () => {
    const sRaw = Number(standingVertInput);
    const aRaw = Number(approachVertInput);
    if (!standingVertInput.trim() || !Number.isFinite(sRaw)) {
      setStep6Error("Enter your standing CMJ vertical jump.");
      return;
    }
    if (!approachVertInput.trim() || !Number.isFinite(aRaw)) {
      setStep6Error("Enter your running approach vertical jump.");
      return;
    }
    const sCm = jumpUnit === "CM" ? sRaw : toCm(sRaw);
    const aCm = jumpUnit === "CM" ? aRaw : toCm(aRaw);
    if (sCm < 20 || sCm > 130 || aCm < 20 || aCm > 150) {
      setStep6Error("Enter realistic vertical jumps (20 to 150 cm / 8 to 59 in).");
      return;
    }
    if (aCm < sCm) {
      setStep6Error("Approach vertical should equal or exceed your standing CMJ vertical.");
      return;
    }
    if (!squatUnknown) {
      const sqRaw = Number(squatMaxInput);
      const sqKgCheck = weightUnit === "KG" ? sqRaw : sqRaw / 2.20462;
      if (!squatMaxInput.trim() || !Number.isFinite(sqKgCheck) || sqKgCheck < 20 || sqKgCheck > 350) {
        setStep6Error("Enter an estimated Back Squat 1RM or check the Bodyweight / Don't know box.");
        return;
      }
    }
    if (!rsiSkipped && rsiInput.trim()) {
      const rsiRaw = Number(rsiInput);
      if (!Number.isFinite(rsiRaw) || rsiRaw <= 0 || rsiRaw > 6) {
        setStep6Error("Enter a Drop Jump RSI between 0.2 and 6.0, or tap Test later in Live Lab.");
        return;
      }
    }

    saveAssessmentStarter({
      approachVertCm: Math.round(aCm * 10) / 10,
      dunkLineCm: clampDunkLineCm(dunkLineCm),
      equipmentTrack,
    });
    setStep6Error(null);
    if (prefersReducedMotion()) {
      goToStep(8);
    } else {
      goToStep(7);
    }
  };

  // Normalized values for insight & final blueprint
  const safeGoal: FlightGoalId = goal ?? "first_dunk";
  const safeArchetype: TakeoffArchetypeId = archetype ?? "hybrid";
  const safeTendon: TendonScreenId = tendonScreen ?? "pain_free";
  const hasPain = safeTendon !== "pain_free";

  const displayName = sanitizeFirstName(firstName);
  const heightCmRaw = parseHeightCm();
  const heightCm = Number.isFinite(heightCmRaw) && heightCmRaw >= 120 ? Math.round(heightCmRaw) : 178;
  const estimatedStandingReachCm = Math.round(heightCm * 1.31);
  const parsedReach = Number(standingReachInput);
  const resolvedStandingReachCm =
    standingReachInput.trim() && Number.isFinite(parsedReach) && parsedReach >= 150 && parsedReach <= 300
      ? Math.round(parsedReach)
      : estimatedStandingReachCm;

  const bodyweightKg =
    Math.round(
      (weightUnit === "KG"
        ? Number(bodyweightInput) || 72
        : (Number(bodyweightInput) || 159) / 2.20462) * 10
    ) / 10;

  const standingVertCm = Math.max(
    20,
    Math.round(
      (jumpUnit === "CM"
        ? Number(standingVertInput) || 58
        : toCm(Number(standingVertInput) || 23)) * 10
    ) / 10
  );
  const approachVertCm = Math.max(
    standingVertCm,
    Math.round(
      (jumpUnit === "CM"
        ? Number(approachVertInput) || 71
        : toCm(Number(approachVertInput) || 28)) * 10
    ) / 10
  );

  const resolvedDunkLineCm = clampDunkLineCm(dunkLineCm);
  const squat1RmKg: number | null = squatUnknown
    ? null
    : Math.max(
        20,
        Math.round(
          (weightUnit === "KG"
            ? Number(squatMaxInput) || 105
            : (Number(squatMaxInput) || 231) / 2.20462) * 10
        ) / 10
      );

  const parsedRsi =
    !rsiSkipped && rsiInput.trim() && Number.isFinite(Number(rsiInput)) && Number(rsiInput) > 0
      ? Math.round(Number(rsiInput) * 100) / 100
      : null;

  const compositePainScore = hasPain
    ? Math.min(
        10,
        Math.max(
          3,
          Math.round((deepSquatPain + halfSquatPain + boxDropPain + approachJumpPain) / 4)
        )
      )
    : 0;

  const trainingYearsEst = safeArchetype === "new_jumper" ? 0 : 1.5;

  const baseAnalysis = useMemo(
    () =>
      analyzeJumpDeficit({
        standingVertCm,
        approachVertCm,
        bodyweightKg,
        squatKg: squat1RmKg ?? bodyweightKg,
        trainingYears: trainingYearsEst,
        rsi: parsedRsi,
        kneePainScore: compositePainScore,
      }),
    [
      standingVertCm,
      approachVertCm,
      bodyweightKg,
      squat1RmKg,
      trainingYearsEst,
      parsedRsi,
      compositePainScore,
    ]
  );

  const dunkGap = useMemo(
    () =>
      computeDunkGap({
        standingReachCm: resolvedStandingReachCm,
        bestJumpCm: approachVertCm,
        dunkLineCm: resolvedDunkLineCm,
      }),
    [resolvedStandingReachCm, approachVertCm, resolvedDunkLineCm]
  );

  const weakLink = useMemo(
    () =>
      diagnoseWeakLink({
        bodyWeightKg: bodyweightKg,
        estimatedSquat1RmKg: squat1RmKg,
        bestCmjCm: standingVertCm,
        bestApproachCm: approachVertCm,
        bestRsi: parsedRsi,
      }),
    [bodyweightKg, squat1RmKg, standingVertCm, approachVertCm, parsedRsi]
  );

  const activeBlockKey: RoadmapBlockKey =
    hasPain && compositePainScore >= 3 ? "tendon_rebuild" : weakLink.block;
  const activeBlockLabel = formatBlockLabel(activeBlockKey);
  const roadmapWeeks = useMemo(
    () => buildFourWeekRoadmap(activeBlockKey, equipmentTrack),
    [activeBlockKey, equipmentTrack]
  );
  const scienceInsight = useMemo(
    () => buildScienceInsight(safeGoal, safeArchetype, safeTendon),
    [safeGoal, safeArchetype, safeTendon]
  );

  const recommendedPainTrackId: PainTrackId = !hasPain
    ? "healthy"
    : painLocation === "achilles"
      ? "achilles"
      : "patellar";
  const activePainTrack =
    PAIN_TRACKS.find((t) => t.id === recommendedPainTrackId) ?? DEFAULT_PAIN_TRACK;

  const recommendedProgram = getProgram(baseAnalysis.recommendedProgramId) ?? FLAGSHIP_PROGRAM;
  const recommendedCoachId: CoachId = hasPain
    ? painLocation === "achilles"
      ? "chen"
      : "flight"
    : baseAnalysis.recommendedCoachId;

  const athleteVertToHeightPct = Math.round((approachVertCm / Math.max(120, heightCm)) * 1000) / 10;
  const heightDiffFromAlbisoCm = Math.round(heightCm - FLIGHT_ALBISO_HEIGHT_CM);
  const albisoRequiredJumpCm = Math.round(
    resolvedDunkLineCm - Math.round(FLIGHT_ALBISO_HEIGHT_CM * 1.31)
  );
  const squatRatioDisplay =
    squat1RmKg !== null ? `${(squat1RmKg / Math.max(1, bodyweightKg)).toFixed(2)}x BW` : "Not tested";

  const pct = STEP_PROGRESS[step];
  const activeMilestone = getActiveMilestone(step);
  const reducedMotion = prefersReducedMotion();

  const blueprintTitle = displayName
    ? `${displayName}'s Flight Blueprint`
    : "Your Flight Blueprint";

  const analyzingTitle = displayName
    ? `Building ${displayName}'s Flight Blueprint`
    : "Building your Flight Blueprint";

  const chartRandomPath = "M28 134 C 76 122, 114 140, 164 118 C 218 96, 260 128, 320 112 C 356 104, 382 110, 396 106";
  const chartFlytxPath =
    safeTendon !== "pain_free"
      ? "M28 134 C 78 130, 116 112, 168 88 C 228 60, 296 42, 396 28"
      : "M28 134 C 78 122, 126 98, 184 74 C 246 48, 314 34, 396 24";

  return (
    <div className="fx-quiz-page">
      <div className="fx-quiz-shell">
        <div className="fx-quiz-top">
          <div className="fx-quiz-top__row">
            {step !== 7 ? (
              <button type="button" className="fx-quiz-back" onClick={handleBack}>
                <Icon name="back" size={16} />
                <span>{step === 1 ? "Home" : "Back"}</span>
              </button>
            ) : (
              <span className="fx-quiz-top__spacer" aria-hidden="true" />
            )}

            <ol className="fx-quiz-milestones" aria-label="Assessment milestones">
              {MILESTONES.map((m) => {
                const isCurrent = m.id === activeMilestone;
                const isDone = m.id < activeMilestone;
                return (
                  <li
                    key={m.id}
                    className={`fx-quiz-milestone${isCurrent ? " is-active" : ""}${isDone ? " is-done" : ""}`}
                    aria-current={isCurrent ? "step" : undefined}
                  >
                    <span>{m.label}</span>
                  </li>
                );
              })}
            </ol>

            <span className="fx-quiz-step-count tabular-nums">
              {step <= 6 ? `${step} / 6` : step === 7 ? "Analyzing" : "Ready"}
            </span>
          </div>

          <div
            className="fx-quiz-progress"
            role="progressbar"
            aria-label="Flight assessment progress"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="fx-quiz-progress__fill" style={{ width: `${pct}%` }} />
          </div>
        </div>

        {/* STEP 1: FLIGHT GOAL */}
        {step === 1 && (
          <section className="fx-quiz-step" aria-labelledby="fx-quiz-title-1">
            <h1 id="fx-quiz-title-1" className="fx-quiz-title">
              What is your #1 flight goal right now?
            </h1>
            <p className="fx-quiz-lead">
              Select your target to calibrate your diagnostic thresholds and 4-week roadmap.
            </p>

            <div className="fx-quiz-grid fx-quiz-grid--2">
              {FLIGHT_GOAL_CARDS.map((card) => {
                const selected = goal === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    className={`fx-quiz-card fx-quiz-card--visual${selected ? " is-selected" : ""}`}
                    aria-pressed={selected}
                    onClick={() => handleSelectGoal(card.id)}
                  >
                    <svg
                      className="fx-quiz-card__chart"
                      viewBox="0 0 122 44"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M8 39 H114"
                        stroke="currentColor"
                        strokeOpacity="0.18"
                        strokeWidth="1"
                      />
                      <path
                        d={card.baselinePath}
                        stroke="currentColor"
                        strokeOpacity="0.34"
                        strokeWidth="1.6"
                        strokeDasharray="3 3"
                      />
                      <path
                        d={card.curvePath}
                        stroke="var(--fx-accent, #f55422)"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                      <circle cx="114" cy="6" r="3" fill="var(--fx-state-cleared, #38d0f2)" />
                    </svg>
                    <span className="fx-quiz-card__title">{card.title}</span>
                    <span className="fx-quiz-card__desc">{card.subtitle}</span>
                    <span className="fx-quiz-card__tag tabular-nums">{card.metricTag}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* STEP 2: TAKEOFF ARCHETYPE */}
        {step === 2 && (
          <section className="fx-quiz-step" aria-labelledby="fx-quiz-title-2">
            <h1 id="fx-quiz-title-2" className="fx-quiz-title">
              How do you take off best?
            </h1>
            <p className="fx-quiz-lead">
              Your jumping style tells us how heavily to weight reactive stiffness vs max lower-body force.
            </p>

            <div className="fx-quiz-grid fx-quiz-grid--2">
              {TAKEOFF_ARCHETYPE_CARDS.map((card) => {
                const selected = archetype === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    className={`fx-quiz-card${selected ? " is-selected" : ""}`}
                    aria-pressed={selected}
                    onClick={() => handleSelectArchetype(card.id)}
                  >
                    <span className="fx-quiz-card__title">{card.title}</span>
                    <span className="fx-quiz-card__desc">{card.subtitle}</span>
                    <span className="fx-quiz-card__tag">{card.focusLabel}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* STEP 3: TENDON & JOINT READINESS */}
        {step === 3 && (
          <section className="fx-quiz-step" aria-labelledby="fx-quiz-title-3">
            <h1 id="fx-quiz-title-3" className="fx-quiz-title">
              How do your knees and Achilles feel?
            </h1>
            <p className="fx-quiz-lead">
              Tendon pain triggers silent braking at takeoff. Screening it first keeps your gains safe and repeatable.
            </p>

            <div className="fx-quiz-grid fx-quiz-grid--2">
              {TENDON_SCREEN_CARDS.map((card) => {
                const selected = tendonScreen === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    className={`fx-quiz-card${selected ? " is-selected" : ""}`}
                    aria-pressed={selected}
                    onClick={() => handleSelectTendon(card.id)}
                  >
                    <span className="fx-quiz-card__title">{card.title}</span>
                    <span className="fx-quiz-card__desc">{card.subtitle}</span>
                    <span className="fx-quiz-card__tag">{card.tag}</span>
                  </button>
                );
              })}
            </div>

            {tendonScreen && tendonScreen !== "pain_free" && (
              <div className="fx-quiz-inline-panel">
                <div className="fx-quiz-field">
                  <span className="fx-quiz-label">Primary sore area</span>
                  <div className="fx-quiz-seg" role="group" aria-label="Primary sore tendon">
                    <button
                      type="button"
                      className={painLocation === "knee" ? "is-active" : ""}
                      aria-pressed={painLocation === "knee"}
                      onClick={() => setPainLocation("knee")}
                    >
                      Patellar / Front Knee
                    </button>
                    <button
                      type="button"
                      className={painLocation === "achilles" ? "is-active" : ""}
                      aria-pressed={painLocation === "achilles"}
                      onClick={() => setPainLocation("achilles")}
                    >
                      Achilles / Calf
                    </button>
                  </div>
                </div>

                <div className="fx-quiz-sliders">
                  <div className="fx-quiz-slider-row">
                    <div className="fx-quiz-slider-head">
                      <label htmlFor={`${formId}-pain-deep`}>Deep bodyweight squat</label>
                      <span className="tabular-nums">{deepSquatPain}/10</span>
                    </div>
                    <input
                      id={`${formId}-pain-deep`}
                      type="range"
                      min={1}
                      max={10}
                      step={1}
                      value={deepSquatPain}
                      onChange={(e) => setDeepSquatPain(Number(e.target.value))}
                      className="fx-quiz-range"
                    />
                  </div>

                  <div className="fx-quiz-slider-row">
                    <div className="fx-quiz-slider-head">
                      <label htmlFor={`${formId}-pain-half`}>Weighted half squat</label>
                      <span className="tabular-nums">{halfSquatPain}/10</span>
                    </div>
                    <input
                      id={`${formId}-pain-half`}
                      type="range"
                      min={1}
                      max={10}
                      step={1}
                      value={halfSquatPain}
                      onChange={(e) => setHalfSquatPain(Number(e.target.value))}
                      className="fx-quiz-range"
                    />
                  </div>

                  <div className="fx-quiz-slider-row">
                    <div className="fx-quiz-slider-head">
                      <label htmlFor={`${formId}-pain-drop`}>Box drop landing</label>
                      <span className="tabular-nums">{boxDropPain}/10</span>
                    </div>
                    <input
                      id={`${formId}-pain-drop`}
                      type="range"
                      min={1}
                      max={10}
                      step={1}
                      value={boxDropPain}
                      onChange={(e) => setBoxDropPain(Number(e.target.value))}
                      className="fx-quiz-range"
                    />
                  </div>

                  <div className="fx-quiz-slider-row">
                    <div className="fx-quiz-slider-head">
                      <label htmlFor={`${formId}-pain-approach`}>Max approach jump</label>
                      <span className="tabular-nums">{approachJumpPain}/10</span>
                    </div>
                    <input
                      id={`${formId}-pain-approach`}
                      type="range"
                      min={1}
                      max={10}
                      step={1}
                      value={approachJumpPain}
                      onChange={(e) => setApproachJumpPain(Number(e.target.value))}
                      className="fx-quiz-range"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  className="fx-quiz-cta"
                  onClick={() => goToStep(4)}
                >
                  Continue
                </button>
              </div>
            )}
          </section>
        )}

        {/* STEP 4: SCIENCE INSIGHT INTERSTITIAL */}
        {step === 4 && (
          <section className="fx-quiz-step" aria-labelledby="fx-quiz-title-4">
            <h1 id="fx-quiz-title-4" className="fx-quiz-title">
              {scienceInsight.headline}
            </h1>
            <p className="fx-quiz-lead">{scienceInsight.body}</p>

            <div className="fx-quiz-insight-surface">
              <div className="fx-quiz-chart-legend">
                <span className="fx-quiz-legend-item is-flytx">
                  <i aria-hidden="true" />
                  FLYTX Diagnosed Block
                </span>
                <span className="fx-quiz-legend-item is-random">
                  <i aria-hidden="true" />
                  Random Plyo Reels
                </span>
              </div>

              <svg
                className="fx-quiz-chart"
                viewBox="0 0 420 168"
                fill="none"
                role="img"
                aria-label={`Comparison chart over ${scienceInsight.projectionWeeks} weeks showing Random Plyo Reels plateauing while a FLYTX Diagnosed Block climbs by up to ${scienceInsight.projectedGainCm} centimeters.`}
              >
                <line x1="28" y1="24" x2="396" y2="24" stroke="currentColor" strokeOpacity="0.1" />
                <line x1="28" y1="68" x2="396" y2="68" stroke="currentColor" strokeOpacity="0.1" />
                <line x1="28" y1="112" x2="396" y2="112" stroke="currentColor" strokeOpacity="0.1" />
                <line x1="28" y1="142" x2="396" y2="142" stroke="currentColor" strokeOpacity="0.28" />

                <path
                  d={chartRandomPath}
                  stroke="currentColor"
                  strokeOpacity="0.45"
                  strokeWidth="2.2"
                  strokeDasharray="6 6"
                  strokeLinecap="round"
                />
                <path
                  d={chartFlytxPath}
                  stroke="var(--fx-accent, #f55422)"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />

                <circle cx="28" cy="134" r="4" fill="currentColor" fillOpacity="0.6" />
                <circle cx="396" cy="106" r="4" fill="currentColor" fillOpacity="0.55" />
                <circle cx="396" cy={safeTendon !== "pain_free" ? "28" : "24"} r="5" fill="var(--fx-state-cleared, #38d0f2)" />

                <text x="28" y="158" fill="currentColor" fillOpacity="0.6" fontSize="11">
                  Week 1
                </text>
                <text x="192" y="158" fill="currentColor" fillOpacity="0.6" fontSize="11">
                  Week {Math.round(scienceInsight.projectionWeeks / 2)}
                </text>
                <text x="348" y="158" fill="currentColor" fillOpacity="0.6" fontSize="11">
                  Week {scienceInsight.projectionWeeks}
                </text>

                <text
                  x="306"
                  y={safeTendon !== "pain_free" ? "20" : "16"}
                  fill="var(--fx-state-cleared, #38d0f2)"
                  fontSize="11"
                  fontWeight="700"
                >
                  +{scienceInsight.projectedGainCm} cm ceiling
                </text>
                <text x="292" y="128" fill="currentColor" fillOpacity="0.55" fontSize="11">
                  Plateau / fatigue
                </text>
              </svg>

              <p className="fx-quiz-benchmark-line tabular-nums">
                {scienceInsight.benchmarkLine}
              </p>

              <div className="fx-quiz-metric-strip tabular-nums">
                <div>
                  <strong>{FLIGHT_THRESHOLDS.squatRatioTarget.toFixed(1)}x BW</strong>
                  <span>Squat Force Floor</span>
                </div>
                <div>
                  <strong>RSI &gt;= {FLIGHT_THRESHOLDS.rsiTarget.toFixed(1)}</strong>
                  <span>GCT &lt;= {FLIGHT_THRESHOLDS.maxFastGctMs} ms</span>
                </div>
                <div>
                  <strong>0.2 x SD</strong>
                  <span>SWC Real-Gain Guard</span>
                </div>
              </div>

              <p className="fx-quiz-note">{scienceInsight.curveNote}</p>
            </div>

            <button type="button" className="fx-quiz-cta" onClick={() => goToStep(5)}>
              Continue to Biometrics
            </button>
          </section>
        )}

        {/* STEP 5: PROFILE & EQUIPMENT */}
        {step === 5 && (
          <section className="fx-quiz-step" aria-labelledby="fx-quiz-title-5">
            <h1 id="fx-quiz-title-5" className="fx-quiz-title">
              Your profile and gear setup
            </h1>
            <p className="fx-quiz-lead">
              Relative strength and reach depend on body size and equipment access, not hype.
            </p>

            <div className="fx-quiz-form">
              <div className="fx-quiz-form-grid">
                <div className="fx-quiz-field">
                  <label htmlFor={`${formId}-first-name`} className="fx-quiz-label">
                    First name (optional)
                  </label>
                  <input
                    id={`${formId}-first-name`}
                    type="text"
                    autoComplete="given-name"
                    maxLength={32}
                    placeholder="e.g. Marco"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                </div>

                <div className="fx-quiz-field">
                  <label htmlFor={`${formId}-age`} className="fx-quiz-label">
                    Age (years)
                  </label>
                  <input
                    id={`${formId}-age`}
                    type="number"
                    inputMode="numeric"
                    min={MIN_ATHLETE_AGE}
                    max={MAX_ATHLETE_AGE}
                    value={ageInput}
                    onChange={(e) => {
                      setStep5Error(null);
                      setAgeInput(e.target.value);
                    }}
                  />
                </div>
              </div>

              <div className="fx-quiz-field">
                <div className="fx-quiz-field-head">
                  <span className="fx-quiz-label">Height</span>
                  <div className="fx-quiz-seg fx-quiz-seg--compact" role="group" aria-label="Height units">
                    <button
                      type="button"
                      className={heightUnit === "CM" ? "is-active" : ""}
                      aria-pressed={heightUnit === "CM"}
                      onClick={() => switchHeightUnit("CM")}
                    >
                      CM
                    </button>
                    <button
                      type="button"
                      className={heightUnit === "FT_IN" ? "is-active" : ""}
                      aria-pressed={heightUnit === "FT_IN"}
                      onClick={() => switchHeightUnit("FT_IN")}
                    >
                      FT-IN
                    </button>
                  </div>
                </div>

                {heightUnit === "CM" ? (
                  <input
                    id={`${formId}-height-cm`}
                    type="number"
                    inputMode="numeric"
                    aria-label="Height in centimeters"
                    value={heightCmInput}
                    onChange={(e) => {
                      setStep5Error(null);
                      setHeightCmInput(e.target.value);
                    }}
                  />
                ) : (
                  <div className="fx-quiz-split">
                    <div className="fx-quiz-unit-input">
                      <input
                        id={`${formId}-height-ft`}
                        type="number"
                        inputMode="numeric"
                        aria-label="Height in feet"
                        value={heightFtInput}
                        onChange={(e) => {
                          setStep5Error(null);
                          setHeightFtInput(e.target.value);
                        }}
                      />
                      <span>ft</span>
                    </div>
                    <div className="fx-quiz-unit-input">
                      <input
                        id={`${formId}-height-in`}
                        type="number"
                        inputMode="numeric"
                        aria-label="Height in inches"
                        value={heightInInput}
                        onChange={(e) => {
                          setStep5Error(null);
                          setHeightInInput(e.target.value);
                        }}
                      />
                      <span>in</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="fx-quiz-form-grid">
                <div className="fx-quiz-field">
                  <div className="fx-quiz-field-head">
                    <label htmlFor={`${formId}-bodyweight`} className="fx-quiz-label">
                      Bodyweight ({weightUnit.toLowerCase()})
                    </label>
                    <div className="fx-quiz-seg fx-quiz-seg--compact" role="group" aria-label="Weight units">
                      <button
                        type="button"
                        className={weightUnit === "KG" ? "is-active" : ""}
                        aria-pressed={weightUnit === "KG"}
                        onClick={() => switchWeightUnit("KG")}
                      >
                        KG
                      </button>
                      <button
                        type="button"
                        className={weightUnit === "LB" ? "is-active" : ""}
                        aria-pressed={weightUnit === "LB"}
                        onClick={() => switchWeightUnit("LB")}
                      >
                        LB
                      </button>
                    </div>
                  </div>
                  <input
                    id={`${formId}-bodyweight`}
                    type="number"
                    inputMode="decimal"
                    value={bodyweightInput}
                    onChange={(e) => {
                      setStep5Error(null);
                      setBodyweightInput(e.target.value);
                    }}
                  />
                </div>

                <div className="fx-quiz-field">
                  <label htmlFor={`${formId}-standing-reach`} className="fx-quiz-label">
                    Standing reach (cm, optional)
                  </label>
                  <input
                    id={`${formId}-standing-reach`}
                    type="number"
                    inputMode="decimal"
                    placeholder={`Auto: ~${estimatedStandingReachCm} cm`}
                    value={standingReachInput}
                    onChange={(e) => {
                      setStep5Error(null);
                      setStandingReachInput(e.target.value);
                    }}
                  />
                  <span className="fx-quiz-hint">
                    Leave blank to estimate 1.31x height ({estimatedStandingReachCm} cm / {toIn(estimatedStandingReachCm).toFixed(1)} in).
                  </span>
                </div>
              </div>

              <div className="fx-quiz-field">
                <span className="fx-quiz-label">Training equipment available</span>
                <div className="fx-quiz-grid fx-quiz-grid--3">
                  {EQUIPMENT_CHOICE_CARDS.map((card) => {
                    const selected = equipmentTrack === card.id;
                    const iconName =
                      card.id === "full_gym"
                        ? "barbell"
                        : card.id === "home_dumbbell"
                          ? "dumbbell"
                          : "target";
                    return (
                      <button
                        key={card.id}
                        type="button"
                        className={`fx-quiz-card fx-quiz-card--compact${selected ? " is-selected" : ""}`}
                        aria-pressed={selected}
                        onClick={() => {
                          setEquipmentTrack(card.id);
                          saveAssessmentStarter({ equipmentTrack: card.id });
                        }}
                      >
                        <Icon name={iconName} size={20} className="fx-quiz-card__icon" />
                        <span className="fx-quiz-card__title">{card.title}</span>
                        <span className="fx-quiz-card__desc">{card.subtitle}</span>
                        <span className="fx-quiz-card__tag">{card.tag}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {step5Error && (
              <p className="fx-quiz-error" role="alert">
                {step5Error}
              </p>
            )}

            <button
              type="button"
              className="fx-quiz-cta"
              onClick={validateAndContinueStep5}
            >
              Continue
            </button>
          </section>
        )}

        {/* STEP 6: JUMP & STRENGTH BENCHMARKS */}
        {step === 6 && (
          <section className="fx-quiz-step" aria-labelledby="fx-quiz-title-6">
            <h1 id="fx-quiz-title-6" className="fx-quiz-title">
              Jump and force benchmarks
            </h1>
            <p className="fx-quiz-lead">
              Close estimates work fine. You can refine every metric inside the free Live Camera Lab later.
            </p>

            <div className="fx-quiz-form">
              <div className="fx-quiz-field-head">
                <span className="fx-quiz-label">Vertical jump measurements</span>
                <div className="fx-quiz-seg fx-quiz-seg--compact" role="group" aria-label="Jump measurement units">
                  <button
                    type="button"
                    className={jumpUnit === "CM" ? "is-active" : ""}
                    aria-pressed={jumpUnit === "CM"}
                    onClick={() => switchJumpUnit("CM")}
                  >
                    CM
                  </button>
                  <button
                    type="button"
                    className={jumpUnit === "IN" ? "is-active" : ""}
                    aria-pressed={jumpUnit === "IN"}
                    onClick={() => switchJumpUnit("IN")}
                  >
                    IN
                  </button>
                </div>
              </div>

              <div className="fx-quiz-form-grid">
                <div className="fx-quiz-field">
                  <label htmlFor={`${formId}-standing-vert`} className="fx-quiz-label">
                    Standing CMJ vertical ({jumpUnit.toLowerCase()})
                  </label>
                  <input
                    id={`${formId}-standing-vert`}
                    type="number"
                    inputMode="decimal"
                    value={standingVertInput}
                    onChange={(e) => {
                      setStep6Error(null);
                      setStandingVertInput(e.target.value);
                    }}
                  />
                  <span className="fx-quiz-hint">Two feet planted, no approach steps.</span>
                </div>

                <div className="fx-quiz-field">
                  <label htmlFor={`${formId}-approach-vert`} className="fx-quiz-label">
                    Approach vertical ({jumpUnit.toLowerCase()})
                  </label>
                  <input
                    id={`${formId}-approach-vert`}
                    type="number"
                    inputMode="decimal"
                    value={approachVertInput}
                    onChange={(e) => {
                      setStep6Error(null);
                      setApproachVertInput(e.target.value);
                    }}
                  />
                  <span className="fx-quiz-hint">Running takeoff off one or two feet.</span>
                </div>
              </div>

              <div className="fx-quiz-slider-row">
                <div className="fx-quiz-slider-head">
                  <label htmlFor={`${formId}-dunk-line`}>Target Dunk Line</label>
                  <span className="tabular-nums">
                    {resolvedDunkLineCm} cm ({toIn(resolvedDunkLineCm).toFixed(1)} in) · +{resolvedDunkLineCm - RIM_HEIGHT_CM} cm over rim
                  </span>
                </div>
                <input
                  id={`${formId}-dunk-line`}
                  type="range"
                  min={MIN_DUNK_LINE_CM}
                  max={MAX_DUNK_LINE_CM}
                  step={1}
                  value={resolvedDunkLineCm}
                  onChange={(e) => setDunkLineCm(clampDunkLineCm(Number(e.target.value)))}
                  className="fx-quiz-range"
                />
                <div className="fx-quiz-range-ends tabular-nums">
                  <span>{MIN_DUNK_LINE_CM} cm (rim grazing)</span>
                  <span>{MAX_DUNK_LINE_CM} cm (flush dunk)</span>
                </div>
              </div>

              <div className="fx-quiz-divider" />

              <div className="fx-quiz-field">
                <div className="fx-quiz-field-head">
                  <label htmlFor={`${formId}-squat-1rm`} className="fx-quiz-label">
                    Back Squat 1RM ({weightUnit.toLowerCase()})
                  </label>
                  <div className="fx-quiz-seg fx-quiz-seg--compact" role="group" aria-label="Squat weight units">
                    <button
                      type="button"
                      className={weightUnit === "KG" ? "is-active" : ""}
                      aria-pressed={weightUnit === "KG"}
                      onClick={() => switchWeightUnit("KG")}
                    >
                      KG
                    </button>
                    <button
                      type="button"
                      className={weightUnit === "LB" ? "is-active" : ""}
                      aria-pressed={weightUnit === "LB"}
                      onClick={() => switchWeightUnit("LB")}
                    >
                      LB
                    </button>
                  </div>
                </div>
                <input
                  id={`${formId}-squat-1rm`}
                  type="number"
                  inputMode="decimal"
                  disabled={squatUnknown}
                  placeholder={squatUnknown ? "Skipped (Bodyweight / Unknown)" : weightUnit === "KG" ? "105" : "231"}
                  value={squatUnknown ? "" : squatMaxInput}
                  onChange={(e) => {
                    setStep6Error(null);
                    setSquatMaxInput(e.target.value);
                  }}
                />
                <label className="fx-quiz-check">
                  <input
                    type="checkbox"
                    checked={squatUnknown}
                    onChange={(e) => {
                      setStep6Error(null);
                      setSquatUnknown(e.target.checked);
                    }}
                  />
                  <span>Bodyweight / Don&apos;t know Squat 1RM</span>
                </label>
              </div>

              <div className="fx-quiz-field">
                <div className="fx-quiz-field-head">
                  <label htmlFor={`${formId}-rsi`} className="fx-quiz-label">
                    Drop Jump RSI (optional)
                  </label>
                  <button
                    type="button"
                    className="fx-quiz-link-btn"
                    aria-pressed={rsiSkipped}
                    onClick={() => {
                      setStep6Error(null);
                      setRsiSkipped((prev) => !prev);
                    }}
                  >
                    {rsiSkipped ? "Enter RSI instead" : "Test later in Live Lab"}
                  </button>
                </div>
                {!rsiSkipped ? (
                  <input
                    id={`${formId}-rsi`}
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="e.g. 2.15 (target >= 2.0)"
                    value={rsiInput}
                    onChange={(e) => {
                      setStep6Error(null);
                      setRsiInput(e.target.value);
                    }}
                  />
                ) : (
                  <p className="fx-quiz-hint">
                    Marked to test later in Live Camera Lab. We will compute your blueprint from your jump, reach, and force data now.
                  </p>
                )}
              </div>
            </div>

            {step6Error && (
              <p className="fx-quiz-error" role="alert">
                {step6Error}
              </p>
            )}

            <button
              type="button"
              className="fx-quiz-cta"
              onClick={validateAndGenerateBlueprint}
            >
              Generate My Blueprint
            </button>
          </section>
        )}

        {/* STEP 7: ANIMATED MP4 ANALYSIS INTERSTITIAL */}
        {step === 7 && (
          <section className="fx-quiz-step fx-quiz-step--center" aria-live="polite">
            <div
              className="fx-quiz-loader-frame"
              style={{
                position: "relative",
                width: "120px",
                height: "120px",
                aspectRatio: "1 / 1",
                background: "var(--fx-canvas, #070a11)",
                overflow: "hidden",
                borderRadius: "12px",
                margin: "0 auto",
              }}
            >
              {!reducedMotion && !videoFailed ? (
                <video
                  src="/assets/flytx-loading.mp4"
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="auto"
                  poster="/assets/flytx-mark.png"
                  className="flytx-loader__video"
                  aria-hidden="true"
                  onError={() => setVideoFailed(true)}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    objectPosition: "center",
                    transform: "scale(1.18)",
                    display: "block",
                  }}
                />
              ) : (
                <img
                  src="/assets/flytx-mark.png"
                  alt=""
                  aria-hidden="true"
                  className="flytx-loader__static"
                  width={120}
                  height={120}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    objectPosition: "center",
                    display: "block",
                  }}
                />
              )}
            </div>

            <h1 className="fx-quiz-title fx-quiz-title--center">{analyzingTitle}</h1>

            <ul className="fx-quiz-checks">
              {ANALYSIS_ITEMS.map((item, idx) => {
                const done = completedChecks > idx;
                return (
                  <li key={item} className={done ? "is-done" : ""}>
                    <span className="fx-quiz-checks__mark" aria-hidden="true">
                      <Icon name="check" size={14} />
                    </span>
                    <span>{item}</span>
                  </li>
                );
              })}
            </ul>

            <button
              type="button"
              className="fx-quiz-link-btn"
              onClick={() => {
                clearAnalysisTimers();
                goToStep(8);
              }}
            >
              Skip to Results
            </button>
          </section>
        )}

        {/* STEP 8: PERSONALIZED FLIGHT BLUEPRINT */}
        {step === 8 && (
          <section className="fx-quiz-step" aria-labelledby="fx-quiz-title-8">
            <h1 id="fx-quiz-title-8" className="fx-quiz-title">
              {blueprintTitle}
            </h1>
            <p className="fx-quiz-lead">
              Built for {GOAL_LABELS[safeGoal]} ({ARCHETYPE_LABELS[safeArchetype]}) at {bodyweightKg} kg bodyweight and {heightCm} cm height.
            </p>

            {/* Arena Overhead Scoreboard Readout */}
            <div className="fx-quiz-scoreboard tabular-nums" aria-label="Flight Blueprint scoreboard">
              <div className="fx-quiz-stat">
                <span className="fx-quiz-stat__label">Peak Reach</span>
                <strong className="fx-quiz-stat__val">{dunkGap.peakReachCm.toFixed(1)} cm</strong>
                <span className="fx-quiz-stat__sub">{toIn(dunkGap.peakReachCm).toFixed(1)} in total</span>
              </div>

              <div className="fx-quiz-stat">
                <span className="fx-quiz-stat__label">Gap to {RIM_HEIGHT_CM} cm Rim</span>
                <strong className={`fx-quiz-stat__val${dunkGap.gapToRimCm <= 0 ? " is-cleared" : ""}`}>
                  {dunkGap.gapToRimCm <= 0 ? "CLEARED" : `${dunkGap.gapToRimCm.toFixed(1)} cm`}
                </strong>
                <span className="fx-quiz-stat__sub">
                  {dunkGap.gapToRimCm <= 0 ? "Above rim height" : `${toIn(dunkGap.gapToRimCm).toFixed(1)} in short`}
                </span>
              </div>

              <div className="fx-quiz-stat">
                <span className="fx-quiz-stat__label">Gap to {resolvedDunkLineCm} cm Line</span>
                <strong className={`fx-quiz-stat__val${dunkGap.dunkReady ? " is-cleared" : ""}`}>
                  {dunkGap.dunkReady ? "CLEARED" : `${dunkGap.gapToDunkCm.toFixed(1)} cm`}
                </strong>
                <span className="fx-quiz-stat__sub">
                  {dunkGap.dunkReady ? "Dunk line cleared" : `${toIn(dunkGap.gapToDunkCm).toFixed(1)} in short`}
                </span>
              </div>

              <div className="fx-quiz-stat">
                <span className="fx-quiz-stat__label">Weak-Link Block</span>
                <strong className="fx-quiz-stat__val is-accent">{activeBlockLabel}</strong>
                <span className="fx-quiz-stat__sub">
                  {hasPain ? activePainTrack.name.replace(" Track", "") : weakLink.headline}
                </span>
              </div>
            </div>

            {/* Matched Tier & Equipment Strip */}
            <div className="fx-quiz-badge-row">
              <span className="fx-quiz-pill is-primary">
                Tier: {baseAnalysis.recommendedTier.charAt(0).toUpperCase() + baseAnalysis.recommendedTier.slice(1)}
              </span>
              <span className="fx-quiz-pill">
                Track: {EQUIPMENT_LABELS[equipmentTrack]}
              </span>
              <span className="fx-quiz-pill">
                {activePainTrack.painRangeLabel}
              </span>
              <span className="fx-quiz-pill tabular-nums">
                Squat: {squatRatioDisplay}
              </span>
            </div>

            {/* Diagnosis Rationale & 3 Pillars */}
            <div className="fx-quiz-section-block">
              <h2 className="fx-quiz-subtitle">Why this block comes first</h2>
              <p className="fx-quiz-copy">
                {hasPain && compositePainScore >= 3
                  ? `Your average tendon soreness (${compositePainScore}/10, ${painLocation === "achilles" ? "Achilles" : "patellar knee"}) triggers nervous-system braking at takeoff. ${activePainTrack.summary}`
                  : weakLink.rationale}
              </p>

              <div className="fx-quiz-pillars">
                {PILLAR_KEYS.map((key) => {
                  const pillar = weakLink.pillars[key];
                  return (
                    <div key={key} className="fx-quiz-pillar-row">
                      <div className="fx-quiz-pillar-row__head">
                        <strong>{pillar.label}</strong>
                        <span className={`fx-quiz-status is-${pillar.status}`}>
                          {formatPillarStatus(pillar.status)}
                        </span>
                      </div>
                      <div className="fx-quiz-pillar-row__meta tabular-nums">
                        <span>{pillar.valueLabel}</span>
                        <span>Target: {pillar.targetLabel}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {weakLink.secondaryCues.length > 0 && (
                <ul className="fx-quiz-cues">
                  {weakLink.secondaryCues.map((cue) => (
                    <li key={cue}>{cue}</li>
                  ))}
                </ul>
              )}
            </div>

            {/* 4-Week Block Roadmap */}
            <div className="fx-quiz-section-block">
              <h2 className="fx-quiz-subtitle">
                Your 4-week {activeBlockLabel.toLowerCase()} roadmap ({EQUIPMENT_LABELS[equipmentTrack]})
              </h2>
              <ol className="fx-quiz-roadmap">
                {roadmapWeeks.map((row) => (
                  <li key={row.week} className="fx-quiz-roadmap__row">
                    <span className="fx-quiz-roadmap__week tabular-nums">{row.week}</span>
                    <strong className="fx-quiz-roadmap__phase">{row.phase}</strong>
                    <span className="fx-quiz-roadmap__focus">{row.focus}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Height-Independent Flight Albiso Benchmark Note */}
            <p className="fx-quiz-benchmark-note">
              <strong>Height-independent benchmark (Flight Albiso, 5&apos;5&quot; / {FLIGHT_ALBISO_HEIGHT_CM} cm): </strong>
              Because you are{" "}
              {heightDiffFromAlbisoCm === 0
                ? "the same height"
                : `${Math.abs(heightDiffFromAlbisoCm)} cm ${heightDiffFromAlbisoCm > 0 ? "taller" : "shorter"}`}{" "}
              than a {FLIGHT_ALBISO_HEIGHT_CM} cm rim-attacker (needing about {albisoRequiredJumpCm} cm of jump to clear {resolvedDunkLineCm} cm from estimated reach), FLYTX scores output by relative ratios: your jump-to-height is{" "}
              <strong className="tabular-nums">{athleteVertToHeightPct.toFixed(1)}%</strong> ({formatCmAndIn(approachVertCm)} / {heightCm} cm) against the {FLIGHT_THRESHOLDS.squatRatioTarget.toFixed(1)}x BW squat floor and RSI &gt;= {FLIGHT_THRESHOLDS.rsiTarget.toFixed(1)} reactive target.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="fx-quiz-actions">
              <button
                type="button"
                className="fx-quiz-cta"
                onClick={() =>
                  book(recommendedProgram.id, recommendedCoachId, {
                    height: String(heightCm),
                    weight: String(Math.round(bodyweightKg)),
                    age: ageInput.trim() || "20",
                    standingReach: String(resolvedStandingReachCm),
                    currentVertical: String(toIn(approachVertCm)),
                  })
                }
              >
                Unlock {recommendedProgram.tierLabel} Plan · {peso(recommendedProgram.price)} ({recommendedProgram.discountPercent}% OFF)
              </button>

              <button
                type="button"
                className="fx-quiz-cta-secondary"
                onClick={() => go("measure")}
              >
                Test Live Camera Lab Free
              </button>
            </div>
            <p className="fx-quiz-disclaimer" style={{ marginTop: "-0.35rem" }}>
              Regular {peso(recommendedProgram.regularPrice)} · Save {peso(recommendedProgram.savings)} one-time ({recommendedProgram.discountPercent}% off launch offer).
            </p>

            <div className="fx-quiz-footer-links">
              <button type="button" className="fx-quiz-link-btn" onClick={handleRetake}>
                Retake Assessment
              </button>
            </div>

            <p className="fx-quiz-disclaimer">
              Coaching guidance note: Tendon readiness scores support athletic load management and do not replace licensed medical diagnosis or physical therapy. Seek physician evaluation for acute injury or worsening pain.
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
