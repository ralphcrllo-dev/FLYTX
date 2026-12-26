import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from "react";
import type { AthleteTier, EquipmentTrack } from "../../shared/catalog";
import {
  BOOKING_PROGRAMS,
  getProgramByTierModel,
  isTierUnlockedForProgram,
  peso,
} from "../data";
import {
  EQUIPMENT_CHOICE_CARDS,
  FLIGHT_GOAL_CARDS,
  saveAssessmentStarter,
  type FlightGoalId,
} from "../data/assessmentFlow";
import { EXERCISE_ILLUSTRATION_ATTRIBUTION } from "../data/exerciseIllustrations";
import { EXERCISES } from "../data/exercises";
import {
  computeDunkGap,
  DEFAULT_DUNK_LINE_CM,
  RIM_HEIGHT_CM,
} from "../data/flightDiagnosis";
import { getDayTemplate, TIER_OVERVIEWS } from "../data/programSystem";
import type { PublicAthleteAccount } from "../lib/api";
import type { Route } from "../router";
import FlytxLoader from "./FlytxLoader";
import { Icon, type IconName } from "./Icons";
import PriceDiscountBlock from "./PriceDiscountBlock";

const ExerciseMotionPlayer = lazy(() => import("./ExerciseMotionPlayer"));

type WorkbenchTabId = "jump" | "lift" | "sprint" | "forms";
type ScoreboardSimState = "idle" | "firing" | "lit";
type RailTone = "accent" | "cyan" | "gold" | "amber";
type WeekNumber = 1 | 2 | 3 | 4;
type DayNumber = 1 | 2 | 3 | 4 | 5;
type CssVarMap = Partial<Record<`--${string}`, string | number>>;

function cssVars(vars: CssVarMap): CSSProperties {
  return vars as CSSProperties;
}

const WORKBENCH_TABS: ReadonlyArray<{ id: WorkbenchTabId; label: string }> = [
  { id: "jump", label: "Jump & RSI AR" },
  { id: "lift", label: "Lift VBT" },
  { id: "sprint", label: "Sprint Gates" },
  { id: "forms", label: "SVG Form Demos" },
];

const MARQUEE_ITEMS: readonly string[] = [
  "5'5\" TO 305 CM RIM",
  "60% OFF LAUNCH OFFER",
  "BEGINNER ₱499 · INT ₱699 · ADV ₱999",
  "WORKS OFFLINE COURTSIDE",
  "ONE-TIME PAYMENT · ZERO SUBSCRIPTIONS",
];

const PROBLEM_CARDS: ReadonlyArray<{
  icon: IconName;
  title: string;
  body: string;
}> = [
  {
    icon: "swap",
    title: "Random Plyos Without Progression",
    body: "Copying high-volume social clips spikes jump fatigue without building weekly contacts, taper weeks, or measurable takeoff gains.",
  },
  {
    icon: "barbell",
    title: "Strength That Never Transfers to Takeoff",
    body: "Heavy squats alone teach slow grinding. Without paired elastic rebounds and penultimate rhythm, barbell strength stays stuck on the floor.",
  },
  {
    icon: "shield",
    title: "Sore Knees and Achilles Breaking Momentum",
    body: "Pushing through patellar or Achilles soreness forces missed weeks. Structured isometric armor and pain-gated swaps keep you on the court.",
  },
];

const TIER_TABS: ReadonlyArray<{ id: AthleteTier; label: string }> = [
  { id: "beginner", label: "Beginner" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
];

const EQUIPMENT_SHORT_LABELS: Record<EquipmentTrack, string> = {
  court_bodyweight: "Court / BW",
  home_dumbbell: "Home DB",
  full_gym: "Full Gym",
};

const WEEK_OPTIONS: ReadonlyArray<{ id: WeekNumber; label: string; shortLabel: string; focus: string }> = [
  { id: 1, label: "Week 1", shortLabel: "W1", focus: "Mechanics & Tendon Armor" },
  { id: 2, label: "Week 2", shortLabel: "W2", focus: "Force & Elastic Build" },
  { id: 3, label: "Week 3", shortLabel: "W3", focus: "Max Output Overreach" },
  { id: 4, label: "Week 4", shortLabel: "W4", focus: "CNS Taper & Jump Re-Test" },
];

const DAY_NUMBERS: readonly DayNumber[] = [1, 2, 3, 4, 5];

const OFFER_STACK_ITEMS: ReadonlyArray<{
  tag: string;
  variant: "default" | "cyan" | "gold";
  title: string;
  desc: string;
  points: readonly string[];
}> = [
  {
    tag: "3 TIERED TRACKS",
    variant: "default",
    title: "Beginner, Intermediate & Advanced Tracks",
    desc: "Start at your measured tier and swap exercises for Court, Home Dumbbell, or Full Gym gear in one tap.",
    points: [
      "Court / BW, Home DB & Full Gym tracks",
      "38 guided exercise sequences (114 SVG frames)",
      "Weekly contact caps & Week 4 taper",
    ],
  },
  {
    tag: "INCLUDED · CAMERA LAB",
    variant: "cyan",
    title: "On-Device Vertical, RSI, VBT & Sprint Gates",
    desc: "Turn any phone camera into a courtside biomechanics lab with zero cloud video uploads.",
    points: [
      "CMJ, Approach & Drop-Jump RSI tracking",
      "Barbell velocity loss & 5-0-5 laser splits",
      "Clips stay local inside browser IndexedDB",
    ],
  },
  {
    tag: "INCLUDED · TENDON + FUEL",
    variant: "gold",
    title: "Tendon Armor, Pain Gating & Recovery",
    desc: "Protects knees and Achilles across basketball and volleyball seasons through daily load management.",
    points: [
      "Patellar & Achilles iso swaps at soreness >= 3",
      "Game-day volume modulation",
      "Daily readiness, hydration & fueling targets",
    ],
  },
];

const FOR_YOU_ITEMS: readonly string[] = [
  "Basketball and volleyball players following a structured vertical progression",
  "Athletes training on a street court, at home with dumbbells, or inside a full barbell gym",
  "Jumpers who want objective camera tracking for Vertical, RSI, and Week 4 re-tests",
  "Athletes who prefer a single one-time payment to keep their training logs and tools",
];

const NOT_FOR_YOU_ITEMS: readonly string[] = [
  "Anyone expecting instant overnight dunking without consistent weekly reps and recovery",
  "Athletes currently dealing with acute tendon tears or sharp joint pain needing medical care",
  "Athletes looking for high-rep conditioning circuits over crisp, high-intent jump output",
  "Anyone who refuses to log baseline numbers or honor soreness and taper days",
];

const JUMP_METRICS: ReadonlyArray<{
  key: string;
  label: string;
  idleValue: string;
  litValue: string;
  idlePct: number;
  litPct: number;
  tone: RailTone;
  note: string;
}> = [
  {
    key: "cmj",
    label: "CMJ Height",
    idleValue: "56.4 cm",
    litValue: "59.8 cm PB",
    idlePct: 0.72,
    litPct: 0.94,
    tone: "accent",
    note: "+3.4 cm delta",
  },
  {
    key: "flight",
    label: "Flight Time",
    idleValue: "678 ms",
    litValue: "698 ms",
    idlePct: 0.68,
    litPct: 0.88,
    tone: "cyan",
    note: "+20 ms hang",
  },
  {
    key: "rsi",
    label: "Fast SSC RSI",
    idleValue: "2.86",
    litValue: "3.04",
    idlePct: 0.76,
    litPct: 0.96,
    tone: "gold",
    note: "GCT 229 ms",
  },
];

const VBT_REPS: ReadonlyArray<{
  rep: string;
  velocity: number;
  pct: number;
  tone: RailTone;
  flag: string;
}> = [
  { rep: "R1", velocity: 0.86, pct: 0.96, tone: "accent", flag: "Peak" },
  { rep: "R2", velocity: 0.82, pct: 0.9, tone: "accent", flag: "-5%" },
  { rep: "R3", velocity: 0.77, pct: 0.82, tone: "cyan", flag: "-10%" },
  { rep: "R4", velocity: 0.71, pct: 0.72, tone: "amber", flag: "-17%" },
  { rep: "R5", velocity: 0.65, pct: 0.61, tone: "amber", flag: "-24%" },
];

const SPRINT_GATES: ReadonlyArray<{
  id: string;
  label: string;
  time: string;
  dist: string;
  note: string;
}> = [
  { id: "start", label: "Start", time: "0.00 s", dist: "0 m", note: "Beam armed" },
  { id: "split", label: "Split", time: "1.12 s", dist: "5-0 turn", note: "Brake & plant" },
  { id: "finish", label: "Finish", time: "2.18 s", dist: "5 m exit", note: "8.9 m/s peak" },
];

interface IllustrationPreview {
  exerciseId: string;
  title: string;
  pattern: "squat_drive" | "cmj_jump" | "split_squat" | "calf_raise";
  track: EquipmentTrack;
}

const DEFAULT_PREVIEW: IllustrationPreview = {
  exerciseId: "ex_tempo_squat",
  title: "Tempo Back Squat",
  pattern: "squat_drive",
  track: "full_gym",
};

const ILLUSTRATION_PREVIEWS: readonly IllustrationPreview[] = [
  DEFAULT_PREVIEW,
  {
    exerciseId: "ex_pause_cmj",
    title: "Pause CMJ Jump",
    pattern: "cmj_jump",
    track: "court_bodyweight",
  },
  {
    exerciseId: "ex_bulgarian_split",
    title: "Bulgarian Split Squat",
    pattern: "split_squat",
    track: "home_dumbbell",
  },
  {
    exerciseId: "ex_calf_raise_heavy",
    title: "Standing Calf Raise",
    pattern: "calf_raise",
    track: "full_gym",
  },
];

const RIM_TICKS_CM: readonly number[] = Array.from({ length: 17 }, (_, i) => 180 + i * 10);
const RIM_MIN_CM = 180;
const RIM_MAX_CM = 340;

const FAQ_ITEMS = [
  {
    q: "How much does each tier cost with the 60% launch discount?",
    a: "All three tiers are 60% off regular pricing for a single one-time payment: Beginner is ₱499 (regular ₱1,248, save ₱749), Intermediate is ₱699 (regular ₱1,748, save ₱1,049 and includes Beginner), and Advanced is ₱999 (regular ₱2,498, save ₱1,499 and unlocks all 3 tiers). Pay via QR Ph, GCash, Maya, or Bank Transfer at checkout.",
  },
  {
    q: "Is there any monthly subscription or renewal fee?",
    a: "No. Every tier is a one-time payment with zero recurring charges. Higher tiers include all lower tiers, and you can upgrade your account to Intermediate (₱699) or Advanced (₱999) later at any time.",
  },
  {
    q: "Do I need a barbell gym to follow the program?",
    a: "No. Every training day supports Court / Bodyweight, Home Dumbbell, and Full Gym equipment tracks. Switching tracks updates your exercises, setups, and 3-frame form demos right away.",
  },
  {
    q: "Does the app work offline at the court?",
    a: "Yes. After unlocking and installing FLYTX to your phone home screen as a PWA, your daily workouts, cached 3-frame SVG demonstrations, Live Lab camera tools, and readiness logs run offline and sync numeric records when you reconnect.",
  },
  {
    q: "Are my jump videos uploaded to your servers?",
    a: "No. Camera tracking runs directly on your device using Canvas2D. Video clips stay stored locally inside browser IndexedDB unless you choose to export or share them; only numeric test results sync to your account.",
  },
  {
    q: "What if my knees or Achilles feel sore mid-week?",
    a: "Log soreness before training. Whenever patellar or Achilles soreness hits 3/10 or higher, FLYTX auto-swaps harsh plyometrics for tendon isometric holds and controlled options so you protect joints without guessing.",
  },
  {
    q: "How fast should I realistically expect vertical gains?",
    a: "Results depend on training age, consistency, sleep, and starting reach. FLYTX uses Week 4 CNS tapers and smallest-worthwhile-change (SWC) camera comparisons so you track verified height gains.",
  },
] as const;

function cmToRigPct(cm: number): number {
  const clamped = Math.max(RIM_MIN_CM, Math.min(RIM_MAX_CM, cm));
  return Math.round(((clamped - RIM_MIN_CM) / (RIM_MAX_CM - RIM_MIN_CM)) * 1000) / 10;
}

function moveTabFocus<T extends string>(
  event: KeyboardEvent<HTMLButtonElement>,
  items: ReadonlyArray<{ id: T }>,
  currentIdx: number,
  onSelect: (id: T) => void,
  refs: RefObject<Array<HTMLButtonElement | null>>
) {
  let nextIdx = -1;
  if (event.key === "ArrowRight") nextIdx = (currentIdx + 1) % items.length;
  else if (event.key === "ArrowLeft") nextIdx = (currentIdx - 1 + items.length) % items.length;
  else if (event.key === "Home") nextIdx = 0;
  else if (event.key === "End") nextIdx = items.length - 1;
  else return;

  event.preventDefault();
  const target = items[nextIdx];
  if (!target) return;
  onSelect(target.id);
  refs.current[nextIdx]?.focus();
}

const ProblemsBand = memo(function ProblemsBand() {
  const headingId = useId();
  return (
    <section
      id="program"
      className="fx-band fx-band--surface fx-diag-top"
      aria-labelledby={headingId}
    >
      <div className="fx-container">
        <div className="fx-band__head">
          <h2 id={headingId} className="fx-display fx-band__title" data-reveal="up">
            WHY MOST HOOPERS STAY BELOW THE RIM
          </h2>
          <p className="fx-lead" data-reveal="up" data-reveal-delay="1">
            Jumping higher is a structured skill built on force, elastic rebound, and healthy
            tendons. These three mistakes stall most vertical training blocks.
          </p>
        </div>

        <div className="fx-problems-grid" data-reveal="up" data-reveal-delay="2">
          {PROBLEM_CARDS.map((card) => (
            <article key={card.title} className="fx-problem-card">
              <div className="fx-problem-card__icon" aria-hidden="true">
                <Icon name={card.icon} size={20} />
              </div>
              <h3 className="fx-problem-card__title">{card.title}</h3>
              <p className="fx-problem-card__body">{card.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
});

const PhonePreviewBand = memo(function PhonePreviewBand({
  hasPaidAccess,
  paidProgramId,
  go,
}: {
  hasPaidAccess: boolean;
  paidProgramId: string | null;
  go: (r: Route, q?: string) => void;
}) {
  const [tier, setTier] = useState<AthleteTier>("intermediate");
  const [equipmentTrack, setEquipmentTrack] = useState<EquipmentTrack>("court_bodyweight");
  const [day, setDay] = useState<DayNumber>(1);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null);

  const tierTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const equipmentTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const headingId = useId();
  const idPrefix = useId();

  const dayTemplate = useMemo(() => getDayTemplate(tier, 1, day), [tier, day]);

  const previewItems = useMemo(() => {
    return dayTemplate.items.map((slot) => {
      const spec = EXERCISES[slot.exerciseId];
      const variantTitle = spec
        ? spec.equipmentVariants[equipmentTrack]?.title ?? spec.name
        : slot.exerciseId;
      const lvl = spec ? spec.levels[slot.defaultLevel] : undefined;
      const sets = slot.setsOverride ?? lvl?.sets ?? 3;
      const repTarget = lvl?.repTarget ?? "6-8 reps";
      return {
        exerciseId: slot.exerciseId,
        title: variantTitle,
        meta: `${sets} x ${repTarget}`,
        pattern: spec?.motionPattern ?? "squat_drive",
        cue: spec?.cues[0] ?? "Keep crisp takeoff posture on every rep.",
      };
    });
  }, [dayTemplate, equipmentTrack]);

  const activeExercise = useMemo(() => {
    if (!selectedExerciseId) return null;
    return previewItems.find((item) => item.exerciseId === selectedExerciseId) ?? null;
  }, [previewItems, selectedExerciseId]);

  const handleTierSelect = useCallback((nextTier: AthleteTier) => {
    setTier(nextTier);
    setSelectedExerciseId(null);
  }, []);

  const handleDaySelect = useCallback((nextDay: DayNumber) => {
    setDay(nextDay);
    setSelectedExerciseId(null);
  }, []);

  const handleExerciseToggle = useCallback((exerciseId: string) => {
    setSelectedExerciseId((prev) => (prev === exerciseId ? null : exerciseId));
  }, []);

  const panelId = `${idPrefix}-phone-panel`;
  const activeTierProg = getProgramByTierModel(tier);

  return (
    <section
      id="inside-app"
      className="fx-band fx-band--obsidian"
      aria-labelledby={headingId}
    >
      <div className="fx-container">
        <div className="fx-band__head">
          <h2 id={headingId} className="fx-display fx-band__title" data-reveal="up">
            YOUR JUMP PLAN. ALL IN ONE OFFLINE APP.
          </h2>
          <p className="fx-lead" data-reveal="up" data-reveal-delay="1">
            Preview the exact workout engine inside your phone. Switch tier, equipment, or training
            day and tap any exercise to open its 3-frame form demonstration.
          </p>
        </div>

        <div className="fx-asymmetric-grid">
          <div className="fx-phone-stage" data-reveal="up" data-reveal-delay="1">
            <div className="fx-phone-stage__top">
              <div className="fx-phone-stage__status">
                <span className="fx-live-dot" aria-hidden="true" />
                <span className="fx-mono">TODAY&apos;S WORKOUT · READY TO TRAIN</span>
              </div>
              <span className="fx-phone-price-pill fx-mono">
                {peso(activeTierProg.price)} · {activeTierProg.discountPercent}% OFF
              </span>
            </div>

            <div className="fx-phone-stage__controls">
              <div className="fx-phone-pills" role="tablist" aria-label="Preview training tier">
                {TIER_TABS.map((item, idx) => {
                  const selected = tier === item.id;
                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        tierTabRefs.current[idx] = el;
                      }}
                      type="button"
                      role="tab"
                      className={`fx-phone-pill${selected ? " is-active" : ""}`}
                      aria-selected={selected}
                      aria-controls={panelId}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => handleTierSelect(item.id)}
                      onKeyDown={(e) =>
                        moveTabFocus(e, TIER_TABS, idx, handleTierSelect, tierTabRefs)
                      }
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div className="fx-phone-pills" role="tablist" aria-label="Preview equipment track">
                {EQUIPMENT_CHOICE_CARDS.map((card, idx) => {
                  const selected = equipmentTrack === card.id;
                  return (
                    <button
                      key={card.id}
                      ref={(el) => {
                        equipmentTabRefs.current[idx] = el;
                      }}
                      type="button"
                      role="tab"
                      className={`fx-phone-pill${selected ? " is-active" : ""}`}
                      aria-selected={selected}
                      aria-controls={panelId}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setEquipmentTrack(card.id)}
                      onKeyDown={(e) =>
                        moveTabFocus(
                          e,
                          EQUIPMENT_CHOICE_CARDS,
                          idx,
                          setEquipmentTrack,
                          equipmentTabRefs
                        )
                      }
                    >
                      {EQUIPMENT_SHORT_LABELS[card.id]}
                    </button>
                  );
                })}
              </div>

              <div className="fx-phone-days" role="group" aria-label="Preview workout day">
                {DAY_NUMBERS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`fx-phone-day fx-mono${day === d ? " is-active" : ""}`}
                    aria-pressed={day === d}
                    onClick={() => handleDaySelect(d)}
                  >
                    Day {d}
                  </button>
                ))}
              </div>
            </div>

            <div id={panelId} role="region" aria-label={`${TIER_OVERVIEWS[tier].title} Day ${day}`}>
              <div className="fx-phone-stage__session">
                <h3 className="fx-phone-stage__title">{dayTemplate.title}</h3>
                <p className="fx-phone-stage__sub">
                  {TIER_OVERVIEWS[tier].title} ({TIER_OVERVIEWS[tier].weeklyContacts}) ·{" "}
                  {dayTemplate.focusSubtitle}
                </p>
              </div>

              <div className="fx-phone-list" role="list">
                {previewItems.map((item) => {
                  const isOpen = selectedExerciseId === item.exerciseId;
                  return (
                    <div key={item.exerciseId} role="listitem">
                      <button
                        type="button"
                        className={`fx-phone-item${isOpen ? " is-active" : ""}`}
                        aria-pressed={isOpen}
                        onClick={() => handleExerciseToggle(item.exerciseId)}
                      >
                        <span className="fx-phone-item__main">{item.title}</span>
                        <span className="fx-phone-item__meta fx-mono">{item.meta}</span>
                      </button>
                    </div>
                  );
                })}
              </div>

              {activeExercise ? (
                <div className="fx-phone-demo">
                  <div className="fx-phone-demo__head">
                    <span className="fx-mono">{activeExercise.cue}</span>
                    <button
                      type="button"
                      className="fx-link-btn"
                      onClick={() => setSelectedExerciseId(null)}
                    >
                      Hide demo
                    </button>
                  </div>
                  <Suspense fallback={<FlytxLoader mode="inline" label="Loading form demo" />}>
                    <ExerciseMotionPlayer
                      exerciseId={activeExercise.exerciseId}
                      title={activeExercise.title}
                      pattern={activeExercise.pattern}
                      equipmentTrack={equipmentTrack}
                      compact
                    />
                  </Suspense>
                </div>
              ) : (
                <p className="fx-phone-hint fx-mono">
                  Tap any exercise row above to open its 3-frame white monochrome form demo.
                </p>
              )}
            </div>
          </div>

          <div className="fx-offer-stack" data-reveal="up" data-reveal-delay="2">
            {OFFER_STACK_ITEMS.map((item) => (
              <article key={item.tag} className="fx-overhang-card">
                <span
                  className={`fx-overhang-tag${
                    item.variant === "cyan"
                      ? " fx-overhang-tag--cyan"
                      : item.variant === "gold"
                        ? " fx-overhang-tag--gold"
                        : ""
                  }`}
                >
                  {item.tag}
                </span>
                <h3 className="fx-overhang-card__title">{item.title}</h3>
                <p className="fx-overhang-card__desc">{item.desc}</p>
                <ul className="fx-overhang-card__list">
                  {item.points.map((point) => (
                    <li key={point}>
                      <Icon name="check" size={14} />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>

        <div id="tiers" className="fx-tier-pricing-section" data-reveal="up">
          <div id="offer" className="fx-tier-pricing-head">
            <h3 className="fx-display fx-tier-pricing-head__title">
              CHOOSE YOUR TIER. <span className="fx-accent">60% OFF LAUNCH OFFER.</span>
            </h3>
            <p className="fx-tier-pricing-head__sub">
              Every tier is a one-time payment with zero monthly subscriptions. Intermediate
              includes Beginner; Advanced unlocks all three tiers inside your offline courtside app.
            </p>
          </div>

          <div className="fx-tier-pricing-grid">
            {BOOKING_PROGRAMS.map((prog) => {
              const unlocked = hasPaidAccess && isTierUnlockedForProgram(paidProgramId, prog.tier);
              const tagClass = prog.featured
                ? "fx-overhang-tag"
                : prog.tier === "advanced"
                  ? "fx-overhang-tag fx-overhang-tag--gold"
                  : "fx-overhang-tag fx-overhang-tag--cyan";
              return (
                <article
                  key={prog.id}
                  className={`fx-tier-card-v2${prog.featured ? " fx-tier-card-v2--featured" : ""}`}
                >
                  <span className={tagClass}>{prog.badge}</span>
                  <div className="fx-tier-card-v2__head">
                    <h4 className="fx-tier-card-v2__title">{prog.tierLabel}</h4>
                    <p className="fx-tier-card-v2__desc">{prog.blurb}</p>
                  </div>

                  <PriceDiscountBlock
                    price={prog.price}
                    regularPrice={prog.regularPrice}
                    size="md"
                  />

                  <div className="fx-tier-card-v2__divider" />

                  <ul className="fx-tier-card-v2__list">
                    {prog.deliverables.map((point) => (
                      <li key={point}>
                        <Icon name="check" size={14} />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="fx-tier-card-v2__cta">
                    <button
                      type="button"
                      className={`fx-btn ${prog.featured ? "fx-btn--primary" : "fx-btn--ghost"} fx-btn--block`}
                      onClick={() => (unlocked ? go("app") : go("enroll", `tier=${prog.tier}`))}
                    >
                      {unlocked
                        ? `Open ${prog.tierLabel} in App`
                        : `Unlock ${prog.tierLabel} · ${peso(prog.price)}`}
                      <Icon name="chevron" size={16} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <p className="fx-tier-pricing-note fx-mono">
            All tiers are one-time payments via QR Ph, GCash, Maya, or Bank Transfer. Higher tiers include all lower tiers.
          </p>
        </div>
      </div>
    </section>
  );
});

const RoadmapBand = memo(function RoadmapBand() {
  const [roadmapWeek, setRoadmapWeek] = useState<WeekNumber>(1);
  const [roadmapTier, setRoadmapTier] = useState<AthleteTier>("intermediate");
  const weekTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const headingId = useId();
  const idPrefix = useId();

  const weekMeta = WEEK_OPTIONS.find((w) => w.id === roadmapWeek) ?? WEEK_OPTIONS[0];
  const weekDays = useMemo(() => {
    return DAY_NUMBERS.map((day) => {
      const template = getDayTemplate(roadmapTier, roadmapWeek, day);
      const totalSets = template.items.reduce((sum, item) => {
        const spec = EXERCISES[item.exerciseId];
        const fallbackSets = spec ? spec.levels[item.defaultLevel].sets : 3;
        return sum + (item.setsOverride ?? fallbackSets);
      }, 0);
      return { template, totalSets };
    });
  }, [roadmapTier, roadmapWeek]);

  const stepWeek = useCallback((delta: number) => {
    setRoadmapWeek((prev) => {
      const next = ((prev - 1 + delta + 4) % 4) + 1;
      return next as WeekNumber;
    });
  }, []);

  const handleWeekTabKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, idx: number) => {
      let nextIdx = -1;
      if (event.key === "ArrowRight") nextIdx = (idx + 1) % WEEK_OPTIONS.length;
      else if (event.key === "ArrowLeft") nextIdx = (idx - 1 + WEEK_OPTIONS.length) % WEEK_OPTIONS.length;
      else if (event.key === "Home") nextIdx = 0;
      else if (event.key === "End") nextIdx = WEEK_OPTIONS.length - 1;
      else return;

      event.preventDefault();
      const target = WEEK_OPTIONS[nextIdx];
      if (!target) return;
      setRoadmapWeek(target.id);
      weekTabRefs.current[nextIdx]?.focus();
    },
    []
  );

  const panelId = `${idPrefix}-roadmap-grid`;

  return (
    <section
      id="roadmap"
      className="fx-band fx-band--surface fx-diag-top"
      aria-labelledby={headingId}
    >
      <div className="fx-container fx-roadmap">
        <div className="fx-band__head">
          <h2 id={headingId} className="fx-display fx-band__title" data-reveal="up">
            YOUR 4-WEEK FLIGHT ROADMAP
          </h2>
          <p className="fx-lead" data-reveal="up" data-reveal-delay="1">
            Step through Week 1 to Week 4 across all three athlete tiers to see how volume builds,
            tendons recover, and Week 4 tapers into your jump re-test.
          </p>
        </div>

        <div className="fx-roadmap__bar" data-reveal="up" data-reveal-delay="1">
          <div className="fx-roadmap__weeks">
            <button
              type="button"
              className="fx-carousel-btn"
              aria-label="Previous week"
              onClick={() => stepWeek(-1)}
            >
              <Icon name="back" size={16} />
            </button>
            <div className="fx-tablist" role="tablist" aria-label="Training week selector">
              {WEEK_OPTIONS.map((w, idx) => {
                const selected = roadmapWeek === w.id;
                return (
                  <button
                    key={w.id}
                    ref={(el) => {
                      weekTabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    className="fx-tab"
                    aria-selected={selected}
                    aria-controls={panelId}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setRoadmapWeek(w.id)}
                    onKeyDown={(e) => handleWeekTabKeyDown(e, idx)}
                  >
                    {w.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="fx-carousel-btn"
              aria-label="Next week"
              onClick={() => stepWeek(1)}
            >
              <Icon name="chevron" size={16} />
            </button>
          </div>

          <div className="fx-phone-pills" role="group" aria-label="Roadmap athlete tier">
            {TIER_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`fx-phone-pill${roadmapTier === t.id ? " is-active" : ""}`}
                aria-pressed={roadmapTier === t.id}
                onClick={() => setRoadmapTier(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <p className="fx-roadmap__phase fx-mono">
          {TIER_OVERVIEWS[roadmapTier].badge.toUpperCase()} · {TIER_OVERVIEWS[roadmapTier].title.toUpperCase()} · WEEK {roadmapWeek} OF 4 · {weekMeta?.focus.toUpperCase()}
        </p>

        <div id={panelId} className="fx-roadmap__grid" role="tabpanel">
          {weekDays.map(({ template, totalSets }) => (
            <article key={`${roadmapTier}-${roadmapWeek}-${template.day}`} className="fx-roadmap-day">
              <div className="fx-roadmap-day__top fx-mono">
                <span>DAY {template.day}</span>
                <span>{template.isRecoveryDay ? "RECOVERY" : `${template.items.length} DRILLS`}</span>
              </div>
              <h3 className="fx-roadmap-day__title">{template.title}</h3>
              <p className="fx-roadmap-day__focus">{template.focusSubtitle}</p>
              <span className="fx-roadmap-day__meta fx-mono">
                {template.isRecoveryDay ? "Low-impact tendon flush" : `${totalSets} working sets`}
              </span>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
});

const WorkbenchBand = memo(function WorkbenchBand({
  go,
}: {
  go: (r: Route, q?: string) => void;
}) {
  const [workbenchTab, setWorkbenchTab] = useState<WorkbenchTabId>("jump");
  const [simState, setSimState] = useState<ScoreboardSimState>("idle");
  const [activeGateIdx, setActiveGateIdx] = useState(2);
  const [previewIdx, setPreviewIdx] = useState(0);

  const simTimerRef = useRef<number | null>(null);
  const replayTimerRef = useRef<number | null>(null);
  const workbenchTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const idPrefix = useId();

  useEffect(() => {
    return () => {
      if (simTimerRef.current !== null) window.clearTimeout(simTimerRef.current);
      if (replayTimerRef.current !== null) window.clearTimeout(replayTimerRef.current);
    };
  }, []);

  const activePreview = ILLUSTRATION_PREVIEWS[previewIdx] ?? DEFAULT_PREVIEW;
  const isScoreboardLit = simState === "lit";
  const isScoreboardFiring = simState === "firing";

  const runTakeoffSimulation = useCallback(() => {
    if (simState === "firing") return;
    if (simTimerRef.current !== null) window.clearTimeout(simTimerRef.current);
    if (replayTimerRef.current !== null) window.clearTimeout(replayTimerRef.current);

    if (simState === "lit") {
      setSimState("idle");
      replayTimerRef.current = window.setTimeout(() => {
        replayTimerRef.current = null;
        setSimState("firing");
        simTimerRef.current = window.setTimeout(() => {
          simTimerRef.current = null;
          setSimState("lit");
        }, 650);
      }, 48);
      return;
    }

    setSimState("firing");
    simTimerRef.current = window.setTimeout(() => {
      simTimerRef.current = null;
      setSimState("lit");
    }, 650);
  }, [simState]);

  const resetTakeoffSimulation = useCallback(() => {
    if (simTimerRef.current !== null) window.clearTimeout(simTimerRef.current);
    if (replayTimerRef.current !== null) window.clearTimeout(replayTimerRef.current);
    setSimState("idle");
  }, []);

  const tabId = (id: WorkbenchTabId) => `${idPrefix}-wb-tab-${id}`;
  const panelId = (id: WorkbenchTabId) => `${idPrefix}-wb-panel-${id}`;

  return (
    <section id="workbench" className="fx-band fx-band--obsidian">
      <div className="fx-container">
        <div className="fx-band__head">
          <h2 className="fx-display fx-band__title" data-reveal="up">
            LIVE LAB &amp; SVG FORM WORKBENCH
          </h2>
          <p className="fx-lead" data-reveal="up" data-reveal-delay="1">
            Test the scoreboard takeoff snap, barbell velocity decay bars, virtual 5-0-5 laser
            gates, and unmodified 3-frame exercise demonstrations running offline on-device.
          </p>
        </div>

        <div
          className="fx-tablist"
          role="tablist"
          aria-label="Live Lab modules"
          data-reveal="up"
          data-reveal-delay="2"
        >
          {WORKBENCH_TABS.map((tab, idx) => {
            const selected = workbenchTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  workbenchTabRefs.current[idx] = el;
                }}
                id={tabId(tab.id)}
                type="button"
                role="tab"
                className="fx-tab"
                aria-selected={selected}
                aria-controls={panelId(tab.id)}
                tabIndex={selected ? 0 : -1}
                onClick={() => setWorkbenchTab(tab.id)}
                onKeyDown={(e) =>
                  moveTabFocus(e, WORKBENCH_TABS, idx, setWorkbenchTab, workbenchTabRefs)
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {workbenchTab === "jump" && (
          <div
            id={panelId("jump")}
            role="tabpanel"
            aria-labelledby={tabId("jump")}
            className="fx-scoreboard"
            data-sim={simState}
          >
            <div className="fx-scoreboard__head">
              <div className="fx-scoreboard__status">
                <span className="fx-live-dot" aria-hidden="true" />
                <span className="fx-mono">JUMP &amp; RSI AR SCOREBOARD</span>
              </div>
              <span className="fx-scoreboard__badge fx-mono">
                {isScoreboardLit
                  ? "NEW BEST · 106% OF BASE"
                  : isScoreboardFiring
                    ? "SAMPLING TAKEOFF"
                    : "STANDBY · BASELINE"}
              </span>
            </div>

            <div className="fx-scoreboard__rails">
              {JUMP_METRICS.map((metric, idx) => {
                const pct = isScoreboardLit || isScoreboardFiring ? metric.litPct : metric.idlePct;
                return (
                  <div key={metric.key} className="fx-rail-col">
                    <div
                      className="fx-rail"
                      data-tone={metric.tone}
                      style={cssVars({ "--rail-pct": pct, "--rail-idx": idx })}
                    >
                      <div className="fx-rail__ticks" aria-hidden="true" />
                      <div className="fx-rail__fill" />
                    </div>
                    <div className="fx-rail-meta">
                      <span className="fx-rail-meta__label">{metric.label}</span>
                      <strong className="fx-rail-meta__val fx-mono">
                        {isScoreboardLit ? metric.litValue : metric.idleValue}
                      </strong>
                      <span className="fx-rail-meta__note fx-mono">
                        {isScoreboardLit ? metric.note : "Ready"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="fx-scoreboard__flash" data-lit={isScoreboardLit ? "true" : "false"}>
              <Icon name="zap" size={16} />
              <span className="fx-mono">
                {isScoreboardLit
                  ? "PB FLASH: 59.8 cm (+3.4 cm) · 698 ms · RSI 3.04"
                  : "Trigger Simulate Takeoff to snap ghost rails live"}
              </span>
            </div>

            <div className="fx-scoreboard__actions">
              <button
                type="button"
                className="fx-btn fx-btn--primary fx-sim-trigger"
                aria-busy={isScoreboardFiring}
                disabled={isScoreboardFiring}
                onClick={runTakeoffSimulation}
              >
                <Icon name={isScoreboardLit ? "refresh" : "jump"} size={16} />
                {isScoreboardFiring
                  ? "Sampling Takeoff..."
                  : isScoreboardLit
                    ? "Replay Takeoff"
                    : "Simulate Takeoff"}
              </button>
              {isScoreboardLit && (
                <button
                  type="button"
                  className="fx-btn fx-btn--ghost"
                  onClick={resetTakeoffSimulation}
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                className="fx-btn fx-btn--ghost"
                onClick={() => go("measure")}
              >
                <Icon name="video" size={16} />
                Launch Jump Lab
              </button>
            </div>
          </div>
        )}

        {workbenchTab === "lift" && (
          <div
            id={panelId("lift")}
            role="tabpanel"
            aria-labelledby={tabId("lift")}
            className="fx-scoreboard"
            data-sim="lit"
          >
            <div className="fx-scoreboard__head">
              <div className="fx-scoreboard__status">
                <span className="fx-live-dot" aria-hidden="true" />
                <span className="fx-mono">450 MM BARBELL VELOCITY DECAY</span>
              </div>
              <span className="fx-scoreboard__badge fx-scoreboard__badge--warn fx-mono">
                -24% STOP SET
              </span>
            </div>

            <div className="fx-vbt-bars" aria-label="Five repetition barbell velocity chart">
              {VBT_REPS.map((item, idx) => (
                <div key={item.rep} className="fx-rail-col">
                  <div
                    className="fx-rail"
                    data-tone={item.tone}
                    style={cssVars({ "--rail-pct": item.pct, "--rail-idx": idx })}
                  >
                    <div className="fx-rail__ticks" aria-hidden="true" />
                    <div className="fx-rail__fill" />
                  </div>
                  <div className="fx-rail-meta">
                    <span className="fx-rail-meta__label fx-mono">{item.rep}</span>
                    <strong className="fx-rail-meta__val fx-mono">
                      {item.velocity.toFixed(2)} m/s
                    </strong>
                    <span className="fx-rail-meta__note fx-mono">{item.flag}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="fx-scoreboard__summary fx-mono">
              <span>Best Rep MV: 0.86 m/s</span>
              <span>Velocity Loss: -24.4%</span>
              <span>Alert Gate: -20% Drop</span>
            </div>

            <div className="fx-scoreboard__actions">
              <button
                type="button"
                className="fx-btn fx-btn--primary"
                onClick={() => go("measure")}
              >
                <Icon name="barbell" size={16} />
                Launch Lift VBT
              </button>
            </div>
          </div>
        )}

        {workbenchTab === "sprint" && (
          <div
            id={panelId("sprint")}
            role="tabpanel"
            aria-labelledby={tabId("sprint")}
            className="fx-scoreboard"
            data-sim="lit"
          >
            <div className="fx-scoreboard__head">
              <div className="fx-scoreboard__status">
                <span className="fx-live-dot" aria-hidden="true" />
                <span className="fx-mono">VIRTUAL 5-0-5 LASER LANE</span>
              </div>
              <span className="fx-scoreboard__badge fx-mono">8.9 m/s PEAK</span>
            </div>

            <div
              className="fx-sprint-lane"
              role="group"
              aria-label="Interactive 5-0-5 timing gates"
            >
              <div className="fx-sprint-lane__track" aria-hidden="true">
                <div
                  className="fx-sprint-lane__beam"
                  style={cssVars({
                    "--beam-pct": activeGateIdx === 0 ? 0.08 : activeGateIdx === 1 ? 0.52 : 1,
                  })}
                />
              </div>
              <div className="fx-sprint-gates">
                {SPRINT_GATES.map((gate, idx) => {
                  const reached = idx <= activeGateIdx;
                  return (
                    <button
                      key={gate.id}
                      type="button"
                      className="fx-sprint-gate fx-card-outer"
                      data-active={reached ? "true" : "false"}
                      aria-pressed={idx === activeGateIdx}
                      onClick={() => setActiveGateIdx(idx)}
                    >
                      <span className="fx-card-surface fx-sprint-gate__surface">
                        <span className="fx-sprint-gate__label">{gate.label}</span>
                        <strong className="fx-sprint-gate__time fx-mono">{gate.time}</strong>
                        <span className="fx-sprint-gate__note fx-mono">
                          {gate.dist} · {gate.note}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="fx-scoreboard__summary fx-mono">
              <span>Total 5-0-5: 2.18 s</span>
              <span>Peak Speed: 8.9 m/s</span>
              <span>Max Accel: 4.6 m/s2</span>
            </div>

            <div className="fx-scoreboard__actions">
              <button
                type="button"
                className="fx-btn fx-btn--primary"
                onClick={() => go("measure")}
              >
                <Icon name="timer" size={16} />
                Launch Sprint Lab
              </button>
            </div>
          </div>
        )}

        {workbenchTab === "forms" && (
          <div
            id={panelId("forms")}
            role="tabpanel"
            aria-labelledby={tabId("forms")}
            className="fx-forms-panel"
          >
            <div className="fx-forms-picks" role="group" aria-label="Choose exercise demonstration">
              {ILLUSTRATION_PREVIEWS.map((item, idx) => (
                <button
                  key={item.exerciseId}
                  type="button"
                  className={`fx-pill-btn ${previewIdx === idx ? "is-active" : ""}`}
                  aria-pressed={previewIdx === idx}
                  onClick={() => setPreviewIdx(idx)}
                >
                  {item.title}
                </button>
              ))}
            </div>

            <Suspense fallback={<FlytxLoader mode="inline" label="Loading form demo" />}>
              <ExerciseMotionPlayer
                exerciseId={activePreview.exerciseId}
                title={activePreview.title}
                pattern={activePreview.pattern}
                equipmentTrack={activePreview.track}
                compact
              />
            </Suspense>

            <p className="fx-forms-credit">
              38 exercise sequences (114 unmodified SVG frames) are cached for offline playback.{" "}
              {EXERCISE_ILLUSTRATION_ATTRIBUTION.creditText}
            </p>
          </div>
        )}
      </div>
    </section>
  );
});

const RimGaugeBand = memo(function RimGaugeBand({
  hasPaidAccess,
  primaryTarget,
  go,
}: {
  hasPaidAccess: boolean;
  primaryTarget: Route;
  go: (r: Route, q?: string) => void;
}) {
  const [calcReachCm, setCalcReachCm] = useState(215);
  const [calcVerticalCm, setCalcVerticalCm] = useState(72);
  const reachSliderId = useId();
  const vertSliderId = useId();

  const gapPreview = useMemo(
    () =>
      computeDunkGap({
        standingReachCm: calcReachCm,
        bestJumpCm: calcVerticalCm,
        dunkLineCm: DEFAULT_DUNK_LINE_CM,
      }),
    [calcReachCm, calcVerticalCm]
  );

  const handleDiagnoseFromGauge = useCallback(() => {
    saveAssessmentStarter({
      standingReachCm: calcReachCm,
      approachVertCm: calcVerticalCm,
      dunkLineCm: DEFAULT_DUNK_LINE_CM,
    });
    go("deficit");
  }, [calcReachCm, calcVerticalCm, go]);

  const reachMarkerPct = cmToRigPct(calcReachCm);
  const peakMarkerPct = cmToRigPct(gapPreview.peakReachCm);
  const rimMarkerPct = cmToRigPct(RIM_HEIGHT_CM);
  const dunkMarkerPct = cmToRigPct(DEFAULT_DUNK_LINE_CM);

  return (
    <section id="rim-gauge" className="fx-band fx-band--obsidian">
      <div className="fx-container fx-rim-grid">
        <div className="fx-rim-controls">
          <h2 className="fx-display fx-band__title" data-reveal="up">
            ARENA RIM ELEVATION GAUGE
          </h2>
          <p className="fx-lead" data-reveal="up" data-reveal-delay="1">
            Set your standing reach and approach vertical to check your exact height gap against the
            305 cm rim and 320 cm Dunk Line.
          </p>

          <div className="fx-rim-readouts" data-reveal="up" data-reveal-delay="2">
            <div className="fx-rim-stat">
              <span className="fx-rim-stat__label">Peak Reach</span>
              <strong className="fx-rim-stat__val fx-mono">
                {gapPreview.peakReachCm.toFixed(1)} cm
              </strong>
            </div>
            <div className="fx-rim-stat">
              <span className="fx-rim-stat__label">Rim Gap ({RIM_HEIGHT_CM} cm)</span>
              <strong
                className="fx-rim-stat__val fx-mono"
                data-cleared={gapPreview.gapToRimCm <= 0 ? "true" : "false"}
              >
                {gapPreview.gapToRimCm <= 0 ? "CLEARED" : `${gapPreview.gapToRimCm.toFixed(1)} cm`}
              </strong>
            </div>
            <div className="fx-rim-stat">
              <span className="fx-rim-stat__label">Dunk Line ({DEFAULT_DUNK_LINE_CM} cm)</span>
              <strong
                className="fx-rim-stat__val fx-mono"
                data-cleared={gapPreview.dunkReady ? "true" : "false"}
              >
                {gapPreview.dunkReady ? "CLEARED" : `${gapPreview.gapToDunkCm.toFixed(1)} cm`}
              </strong>
            </div>
          </div>

          <div className="fx-slider-group">
            <label htmlFor={reachSliderId} className="fx-slider-label">
              <span>Standing Reach</span>
              <strong className="fx-mono">
                {calcReachCm} cm ({(calcReachCm / 2.54).toFixed(1)} in)
              </strong>
            </label>
            <input
              id={reachSliderId}
              type="range"
              min={185}
              max={265}
              value={calcReachCm}
              className="fx-range"
              onChange={(e) => setCalcReachCm(Number(e.target.value))}
            />

            <label htmlFor={vertSliderId} className="fx-slider-label">
              <span>Approach Vertical</span>
              <strong className="fx-mono">
                {calcVerticalCm} cm ({(calcVerticalCm / 2.54).toFixed(1)} in)
              </strong>
            </label>
            <input
              id={vertSliderId}
              type="range"
              min={35}
              max={125}
              value={calcVerticalCm}
              className="fx-range"
              onChange={(e) => setCalcVerticalCm(Number(e.target.value))}
            />
          </div>

          <p className="fx-rim-status fx-mono" data-cleared={gapPreview.dunkReady ? "true" : "false"}>
            {gapPreview.statusLabel}
          </p>

          <div className="fx-rim-actions">
            <button
              type="button"
              className="fx-btn fx-btn--primary"
              onClick={handleDiagnoseFromGauge}
            >
              Diagnose My Weak Link
              <Icon name="chevron" size={16} />
            </button>
            <button
              type="button"
              className="fx-btn fx-btn--ghost"
              onClick={() => {
                if (hasPaidAccess) {
                  go(primaryTarget);
                  return;
                }
                const reduced =
                  typeof window !== "undefined" &&
                  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
                document.getElementById("tiers")?.scrollIntoView({
                  behavior: reduced ? "auto" : "smooth",
                  block: "start",
                });
              }}
            >
              {hasPaidAccess ? "Open Training App" : "Choose Your Tier · 60% OFF"}
            </button>
          </div>
        </div>

        <div
          className="fx-rim-rig"
          role="img"
          aria-label={`Height standard showing standing reach ${calcReachCm} cm, peak reach ${gapPreview.peakReachCm.toFixed(1)} cm, rim ${RIM_HEIGHT_CM} cm, and Dunk Line ${DEFAULT_DUNK_LINE_CM} cm. ${gapPreview.statusLabel}.`}
          data-reveal="scale"
          data-reveal-delay="1"
        >
          <div className="fx-rim-rig__header fx-mono">
            <span>HEIGHT STANDARD</span>
            <span>
              {RIM_MIN_CM}-{RIM_MAX_CM} CM
            </span>
          </div>

          <div className="fx-rim-rig__stage">
            <div className="fx-rim-rig__ticks">
              {RIM_TICKS_CM.map((cm) => {
                const lit = cm <= gapPreview.peakReachCm;
                const isMajor = cm % 20 === 0 || cm === 310;
                return (
                  <div
                    key={cm}
                    className="fx-rim-tick"
                    data-lit={lit ? "true" : "false"}
                    data-major={isMajor ? "true" : "false"}
                    style={{ bottom: `${cmToRigPct(cm)}%` }}
                  >
                    <span className="fx-rim-tick__bar" />
                    {isMajor && <span className="fx-rim-tick__label fx-mono">{cm}</span>}
                  </div>
                );
              })}
            </div>

            <div className="fx-rim-rig__rail">
              <div
                className="fx-rim-rig__base"
                style={{ height: `${reachMarkerPct}%` }}
                aria-hidden="true"
              />
              <div
                className="fx-rim-rig__jump"
                style={{
                  bottom: `${reachMarkerPct}%`,
                  height: `${Math.max(0, peakMarkerPct - reachMarkerPct)}%`,
                }}
                data-cleared={gapPreview.dunkReady ? "true" : "false"}
                aria-hidden="true"
              />
            </div>

            <div
              className="fx-rim-marker fx-rim-marker--dunk"
              style={{ bottom: `${dunkMarkerPct}%` }}
            >
              <span className="fx-mono">DUNK {DEFAULT_DUNK_LINE_CM} CM</span>
            </div>

            <div
              className="fx-rim-marker fx-rim-marker--rim"
              style={{ bottom: `${rimMarkerPct}%` }}
            >
              <span className="fx-mono">RIM {RIM_HEIGHT_CM} CM</span>
            </div>

            <div
              className="fx-rim-marker fx-rim-marker--peak"
              data-cleared={gapPreview.dunkReady ? "true" : "false"}
              style={{ bottom: `${peakMarkerPct}%` }}
            >
              <span className="fx-mono">PEAK {gapPreview.peakReachCm.toFixed(0)} CM</span>
            </div>

            <div
              className="fx-rim-marker fx-rim-marker--reach"
              style={{ bottom: `${reachMarkerPct}%` }}
            >
              <span className="fx-mono">REACH {calcReachCm} CM</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});

const QualifierAssessBand = memo(function QualifierAssessBand({
  go,
}: {
  go: (r: Route, q?: string) => void;
}) {
  const [selectedGoal, setSelectedGoal] = useState<FlightGoalId | null>(null);
  const goalTimerRef = useRef<number | null>(null);
  const headingId = useId();

  useEffect(() => {
    return () => {
      if (goalTimerRef.current !== null) window.clearTimeout(goalTimerRef.current);
    };
  }, []);

  const handleGoalSelect = useCallback(
    (goalId: FlightGoalId) => {
      if (selectedGoal !== null) return;
      setSelectedGoal(goalId);
      saveAssessmentStarter({ goal: goalId });
      if (goalTimerRef.current !== null) window.clearTimeout(goalTimerRef.current);
      goalTimerRef.current = window.setTimeout(() => {
        goalTimerRef.current = null;
        go("deficit");
      }, 160);
    },
    [go, selectedGoal]
  );

  return (
    <section
      id="assess"
      className="fx-band fx-band--surface fx-diag-top fx-assess-band"
      aria-labelledby={headingId}
    >
      <div className="fx-container">
        <div className="fx-qualifier-grid" data-reveal="up">
          <article className="fx-qualifier-card fx-qualifier-card--yes">
            <h3 className="fx-qualifier-card__title">THIS PROGRAM IS FOR YOU IF</h3>
            <ul className="fx-qualifier-card__list">
              {FOR_YOU_ITEMS.map((item) => (
                <li key={item}>
                  <Icon name="check" size={15} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="fx-qualifier-card fx-qualifier-card--no">
            <h3 className="fx-qualifier-card__title">NOT FOR YOU IF</h3>
            <ul className="fx-qualifier-card__list">
              {NOT_FOR_YOU_ITEMS.map((item) => (
                <li key={item}>
                  <Icon name="close" size={15} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>
        </div>

        <div className="fx-band__head">
          <h2 id={headingId} className="fx-display fx-band__title" data-reveal="up">
            START WITH YOUR #1 FLIGHT GOAL
          </h2>
          <p className="fx-lead" data-reveal="up" data-reveal-delay="1">
            Not sure which tier fits today? Pick your target to open the free 60-second Flight
            Assessment with your weak-link blueprint pre-selected.
          </p>
        </div>

        <div
          className="fx-hero-options"
          role="group"
          aria-label="Choose your primary flight goal"
          data-reveal="up"
          data-reveal-delay="2"
        >
          {FLIGHT_GOAL_CARDS.map((card) => {
            const isSelected = selectedGoal === card.id;
            return (
              <button
                key={card.id}
                type="button"
                className="fx-hero-option fx-card-outer"
                data-selected={isSelected ? "true" : "false"}
                aria-pressed={isSelected}
                disabled={selectedGoal !== null && !isSelected}
                onClick={() => handleGoalSelect(card.id)}
              >
                <span className="fx-card-surface fx-hero-option__surface">
                  <span className="fx-hero-option__top">
                    <svg
                      viewBox="0 0 120 44"
                      width="52"
                      height="20"
                      className="fx-hero-option__spark"
                      aria-hidden="true"
                    >
                      <path
                        d={card.baselinePath}
                        fill="none"
                        stroke="rgba(244,246,250,0.22)"
                        strokeWidth="2"
                        strokeDasharray="3 3"
                      />
                      <path
                        d={card.curvePath}
                        fill="none"
                        stroke="var(--fx-accent, #f55422)"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="fx-hero-option__check" aria-hidden="true">
                      <Icon name={isSelected ? "check" : "chevron"} size={14} />
                    </span>
                  </span>
                  <span className="fx-hero-option__title">{card.title}</span>
                  <span className="fx-hero-option__sub">{card.subtitle}</span>
                  <span className="fx-hero-option__tag fx-mono">{card.metricTag}</span>
                </span>
              </button>
            );
          })}
        </div>

        <p className="fx-assess-panel__foot">
          60-second diagnostic · Instant Weak-Link Blueprint · No email wall
        </p>
      </div>
    </section>
  );
});

const FaqBand = memo(function FaqBand() {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const handleFaqSummaryClick = useCallback((event: MouseEvent<HTMLElement>, idx: number) => {
    event.preventDefault();
    setOpenFaqIdx((prev) => (prev === idx ? null : idx));
  }, []);

  return (
    <section id="faq" className="fx-band fx-band--obsidian fx-faq-band">
      <div className="fx-container fx-faq-grid">
        <div className="fx-faq-intro">
          <h2 className="fx-display fx-band__title" data-reveal="up">
            Direct answers.
          </h2>
          <p className="fx-lead" data-reveal="up" data-reveal-delay="1">
            Straight answers on 60% OFF tier pricing (₱499 / ₱699 / ₱999 one-time), offline
            courtside use, equipment swaps, tendon protection, and on-device camera privacy.
          </p>
        </div>

        <div className="fx-faq-list">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <details
                key={item.q}
                name="flytx-faq"
                className="fx-faq-item"
                open={isOpen}
              >
                <summary onClick={(e) => handleFaqSummaryClick(e, idx)}>
                  <span>{item.q}</span>
                  <span className="fx-faq-icon" aria-hidden="true">
                    <Icon name="plus" size={18} />
                  </span>
                </summary>
                <div className="fx-faq-panel">
                  <p>{item.a}</p>
                </div>
              </details>
            );
          })}
        </div>
      </div>
    </section>
  );
});

export default function LandingPage({
  account,
  go,
}: {
  account: PublicAthleteAccount | null;
  go: (r: Route, q?: string) => void;
}) {
  const [showStickyBuy, setShowStickyBuy] = useState(false);
  const [stickyDismissed, setStickyDismissed] = useState(false);

  const hasPaidAccess = Boolean(account?.hasPaidAccess);
  const paidProgramId = account?.paidProgramId ?? null;
  const primaryTarget: Route = hasPaidAccess ? "app" : "enroll";
  const beginnerProg = getProgramByTierModel("beginner");
  const primaryCtaLabel = hasPaidAccess
    ? "Open Training App"
    : "Choose Your Tier · 60% OFF";
  const stickyCtaLabel = hasPaidAccess ? "Open App" : "Get 60% OFF";
  const scrollToTiersOrApp = useCallback(() => {
    if (hasPaidAccess) {
      go("app");
      return;
    }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    document.getElementById("tiers")?.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "start",
    });
  }, [go, hasPaidAccess]);

  useEffect(() => {
    if (stickyDismissed) {
      setShowStickyBuy(false);
      return;
    }
    const updateSticky = () => {
      setShowStickyBuy(window.scrollY > 560);
    };
    updateSticky();
    window.addEventListener("scroll", updateSticky, { passive: true });
    return () => window.removeEventListener("scroll", updateSticky);
  }, [stickyDismissed]);

  return (
    <div className="fx-landing">
      {/* BAND 1: Sales Hero */}
      <section className="fx-hero">
        <div className="fx-container fx-hero__grid">
          <div className="fx-hero__copy">
            <h1 className="fx-display fx-hero__title">
              HEIGHT IS OPTIONAL.
              <br />
              FLIGHT IS TRAINED.
              <br />
              <span className="fx-accent">60-DAYS JUMP SYSTEM</span>
            </h1>

            <p className="fx-hero__lead">
              Train the 3-tier vertical jump system built by 5&apos;5&quot; 5x Dunk Champion Flight
              Albiso: guided daily workouts, 38 exercise form demos, on-device camera jump
              tracking, and tendon recovery running online and offline.
            </p>

            <div className="fx-offer-bar">
              <PriceDiscountBlock
                price={beginnerProg.price}
                regularPrice={beginnerProg.regularPrice}
                prefix="Starting at"
                size="lg"
              />
              <span className="fx-offer-bar__terms">
                Beginner ₱499 · Intermediate ₱699 · Advanced ₱999 · One-time · Zero monthly fees
              </span>
            </div>

            <div className="fx-hero__actions">
              <button
                type="button"
                className="fx-btn fx-btn--primary"
                onClick={scrollToTiersOrApp}
              >
                {primaryCtaLabel}
                <Icon name="chevron" size={16} />
              </button>
              <button
                type="button"
                className="fx-btn fx-btn--ghost"
                onClick={() => go("deficit")}
              >
                Take 60-Sec Jump Assessment
              </button>
            </div>

            <div className="fx-hero__trust">
              <span>
                <Icon name="wifiOff" size={14} />
                Offline courtside PWA
              </span>
              <span>
                <Icon name="shield" size={14} />
                On-device camera tracking
              </span>
            </div>
          </div>

          <div className="fx-hero__poster-wrap">
            <figure className="fx-hero__poster">
              <img
                src="/assets/photos/flight-albiso-dunk.jpg"
                alt="Flight Albiso clearing two standing people for a high-rim dunk"
                width={682}
                height={1024}
                fetchPriority="high"
                className="fx-hero__poster-img"
              />
              <figcaption className="fx-poster-tag fx-mono">
                FLIGHT ALBISO · 5&apos;5&quot; · 5X DUNK CHAMP · 305 CM
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* BAND 2: Minimal 5-Item Kinetic Ticker */}
      <section className="fx-marquee" aria-label="FLYTX program highlights">
        <div className="fx-marquee__viewport">
          <div className="fx-marquee__track">
            <div className="fx-marquee__group">
              {MARQUEE_ITEMS.map((item) => (
                <span key={`m1-${item}`} className="fx-marquee__item fx-mono">
                  <span className="fx-marquee__dot" aria-hidden="true" />
                  {item}
                </span>
              ))}
            </div>
            <div className="fx-marquee__group" aria-hidden="true">
              {MARQUEE_ITEMS.map((item) => (
                <span key={`m2-${item}`} className="fx-marquee__item fx-mono">
                  <span className="fx-marquee__dot" aria-hidden="true" />
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* BAND 3: Problem Agitation */}
      <ProblemsBand />

      {/* BAND 4: Interactive Phone-in-Hand App Preview & 3-Tier Offer Stack */}
      <PhonePreviewBand
        hasPaidAccess={hasPaidAccess}
        paidProgramId={paidProgramId}
        go={go}
      />

      {/* BAND 5: Interactive 4-Week Progression Roadmap */}
      <RoadmapBand />

      {/* BAND 6: Built-In Camera Lab & Rim Gap Proof */}
      <WorkbenchBand go={go} />
      <RimGaugeBand
        hasPaidAccess={hasPaidAccess}
        primaryTarget={primaryTarget}
        go={go}
      />

      {/* BAND 7: Honest Coaching Qualifier + Free 60-Sec Assessment */}
      <QualifierAssessBand go={go} />

      {/* BAND 8: Buyer Objection FAQ */}
      <FaqBand />

      {/* BAND 9: Final Conversion Close */}
      <section className="fx-band fx-close-band">
        <div className="fx-container fx-close-inner">
          <h2 className="fx-display fx-close-title" data-reveal="up">
            BUILD REAL VERTICAL OUTPUT.
            <br />
            TRAIN FOR FLIGHT.
          </h2>
          <p className="fx-close-price fx-mono" data-reveal="up" data-reveal-delay="1">
            60% OFF LAUNCH OFFER · BEGINNER ₱499 · INTERMEDIATE ₱699 · ADVANCED ₱999
          </p>
          <div className="fx-close-actions" data-reveal="up" data-reveal-delay="2">
            <button
              type="button"
              className="fx-btn fx-btn--primary fx-btn--lg"
              onClick={scrollToTiersOrApp}
            >
              {primaryCtaLabel}
              <Icon name="chevron" size={16} />
            </button>
            <button
              type="button"
              className="fx-btn fx-btn--ghost fx-btn--lg"
              onClick={() => go("deficit")}
            >
              Take 60-Sec Jump Assessment
            </button>
          </div>
        </div>
      </section>

      {showStickyBuy && !stickyDismissed && (
        <aside className="fx-sticky-buy" aria-label="Unlock FLYTX program">
          <div className="fx-sticky-buy__inner">
            <div className="fx-sticky-buy__info">
              <strong>Flight Albiso Jump System</strong>
              <span className="fx-mono">60% OFF · From ₱499</span>
            </div>
            <div className="fx-sticky-buy__actions">
              <button
                type="button"
                className="fx-btn fx-btn--primary fx-btn--small"
                onClick={scrollToTiersOrApp}
              >
                {stickyCtaLabel}
              </button>
              <button
                type="button"
                className="fx-sticky-buy__close"
                aria-label="Dismiss offer bar"
                onClick={() => setStickyDismissed(true)}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
