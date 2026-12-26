// Auto-generated from bryllim/workout-guide manifest entries (CC BY-SA 4.0 visual assets).
// All SVG files under public/assets/exercises/ remain byte-for-byte unmodified.
// White monochrome SVGs render directly on dark obsidian surfaces without mutating source bytes.
import type { EquipmentTrack } from "../../shared/catalog";

export const EXERCISE_ILLUSTRATION_ATTRIBUTION = {
  creditText: "Original exercise artwork by Everkinetic, expanded by Bryl Lim, licensed under CC BY-SA 4.0.",
  everkineticUrl: "https://github.com/everkinetic/data",
  brylUrl: "https://bryllim.com",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  sourceRepoUrl: "https://github.com/bryllim/workout-guide",
} as const;

export interface ExerciseIllustrationMeta {
  title: string;
  frames: readonly [string, string, string];
  creator: string;
  creatorUrl: string;
  license: string;
  licenseUrl: string;
  sourceName?: string;
  sourceUrl?: string;
  notes?: string;
}

export interface ExerciseIllustrationBinding {
  defaultSlug: string;
  byTrack?: Partial<Record<EquipmentTrack, string>>;
}

export const SLUG_METADATA: Record<string, ExerciseIllustrationMeta> = {
  "squat": {
    "title": "Squat",
    "frames": [
      "/assets/exercises/squat/frame-1.svg",
      "/assets/exercises/squat/frame-2.svg",
      "/assets/exercises/squat/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "sourceName": "Everkinetic",
    "sourceUrl": "https://github.com/everkinetic/data/blob/main/dist/svg/0122-tension.svg",
    "notes": "Rasterized on a transparent 512x512 canvas, recolored for monochrome display, and vector-traced."
  },
  "goblet-squat": {
    "title": "Goblet Squat",
    "frames": [
      "/assets/exercises/goblet-squat/frame-1.svg",
      "/assets/exercises/goblet-squat/frame-2.svg",
      "/assets/exercises/goblet-squat/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "bodyweight-squat": {
    "title": "Bodyweight Squat",
    "frames": [
      "/assets/exercises/bodyweight-squat/frame-1.svg",
      "/assets/exercises/bodyweight-squat/frame-2.svg",
      "/assets/exercises/bodyweight-squat/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "trap-bar-deadlift": {
    "title": "Trap Bar Deadlift",
    "frames": [
      "/assets/exercises/trap-bar-deadlift/frame-1.svg",
      "/assets/exercises/trap-bar-deadlift/frame-2.svg",
      "/assets/exercises/trap-bar-deadlift/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "dumbbell-sumo-deadlift": {
    "title": "Dumbbell Sumo Deadlift",
    "frames": [
      "/assets/exercises/dumbbell-sumo-deadlift/frame-1.svg",
      "/assets/exercises/dumbbell-sumo-deadlift/frame-2.svg",
      "/assets/exercises/dumbbell-sumo-deadlift/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "bulgarian-split-squat": {
    "title": "Bulgarian Split Squat",
    "frames": [
      "/assets/exercises/bulgarian-split-squat/frame-1.svg",
      "/assets/exercises/bulgarian-split-squat/frame-2.svg",
      "/assets/exercises/bulgarian-split-squat/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "romanian-deadlift": {
    "title": "Romanian Deadlift",
    "frames": [
      "/assets/exercises/romanian-deadlift/frame-1.svg",
      "/assets/exercises/romanian-deadlift/frame-2.svg",
      "/assets/exercises/romanian-deadlift/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "sourceName": "Everkinetic",
    "sourceUrl": "https://github.com/everkinetic/data/blob/main/dist/svg/0118-tension.svg",
    "notes": "Rasterized on a transparent 512x512 canvas, recolored for monochrome display, and vector-traced."
  },
  "dumbbell-romanian-deadlift": {
    "title": "Dumbbell Romanian Deadlift",
    "frames": [
      "/assets/exercises/dumbbell-romanian-deadlift/frame-1.svg",
      "/assets/exercises/dumbbell-romanian-deadlift/frame-2.svg",
      "/assets/exercises/dumbbell-romanian-deadlift/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "single-leg-romanian-deadlift": {
    "title": "Single-Leg Romanian Deadlift",
    "frames": [
      "/assets/exercises/single-leg-romanian-deadlift/frame-1.svg",
      "/assets/exercises/single-leg-romanian-deadlift/frame-2.svg",
      "/assets/exercises/single-leg-romanian-deadlift/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "step-up": {
    "title": "Step-Up",
    "frames": [
      "/assets/exercises/step-up/frame-1.svg",
      "/assets/exercises/step-up/frame-2.svg",
      "/assets/exercises/step-up/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "sourceName": "Everkinetic",
    "sourceUrl": "https://github.com/everkinetic/data/blob/main/dist/svg/0137-tension.svg",
    "notes": "Rasterized on a transparent 512x512 canvas, recolored for monochrome display, and vector-traced."
  },
  "cossack-squat": {
    "title": "Cossack Squat",
    "frames": [
      "/assets/exercises/cossack-squat/frame-1.svg",
      "/assets/exercises/cossack-squat/frame-2.svg",
      "/assets/exercises/cossack-squat/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "standing-calf-raise": {
    "title": "Standing Calf Raise",
    "frames": [
      "/assets/exercises/standing-calf-raise/frame-1.svg",
      "/assets/exercises/standing-calf-raise/frame-2.svg",
      "/assets/exercises/standing-calf-raise/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "sourceName": "Everkinetic",
    "sourceUrl": "https://github.com/everkinetic/data/blob/main/dist/svg/0282-tension.svg",
    "notes": "Rasterized on a transparent 512x512 canvas, recolored for monochrome display, and vector-traced."
  },
  "calf-raise": {
    "title": "Calf Raise",
    "frames": [
      "/assets/exercises/calf-raise/frame-1.svg",
      "/assets/exercises/calf-raise/frame-2.svg",
      "/assets/exercises/calf-raise/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "single-leg-calf-raise": {
    "title": "Single-Leg Calf Raise",
    "frames": [
      "/assets/exercises/single-leg-calf-raise/frame-1.svg",
      "/assets/exercises/single-leg-calf-raise/frame-2.svg",
      "/assets/exercises/single-leg-calf-raise/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "seated-calf-raise": {
    "title": "Seated Calf Raise",
    "frames": [
      "/assets/exercises/seated-calf-raise/frame-1.svg",
      "/assets/exercises/seated-calf-raise/frame-2.svg",
      "/assets/exercises/seated-calf-raise/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "sourceName": "Everkinetic",
    "sourceUrl": "https://github.com/everkinetic/data/blob/main/dist/svg/0279-tension.svg",
    "notes": "Rasterized on a transparent 512x512 canvas, recolored for monochrome display, and vector-traced."
  },
  "nordic-hamstring-curl": {
    "title": "Nordic Hamstring Curl",
    "frames": [
      "/assets/exercises/nordic-hamstring-curl/frame-1.svg",
      "/assets/exercises/nordic-hamstring-curl/frame-2.svg",
      "/assets/exercises/nordic-hamstring-curl/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "towel-hamstring-curl": {
    "title": "Towel Hamstring Curl",
    "frames": [
      "/assets/exercises/towel-hamstring-curl/frame-1.svg",
      "/assets/exercises/towel-hamstring-curl/frame-2.svg",
      "/assets/exercises/towel-hamstring-curl/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "lying-hamstring-walkout": {
    "title": "Lying Hamstring Walkout",
    "frames": [
      "/assets/exercises/lying-hamstring-walkout/frame-1.svg",
      "/assets/exercises/lying-hamstring-walkout/frame-2.svg",
      "/assets/exercises/lying-hamstring-walkout/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "hip-thrust": {
    "title": "Hip Thrust",
    "frames": [
      "/assets/exercises/hip-thrust/frame-1.svg",
      "/assets/exercises/hip-thrust/frame-2.svg",
      "/assets/exercises/hip-thrust/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "dumbbell-hip-thrust": {
    "title": "Dumbbell Hip Thrust",
    "frames": [
      "/assets/exercises/dumbbell-hip-thrust/frame-1.svg",
      "/assets/exercises/dumbbell-hip-thrust/frame-2.svg",
      "/assets/exercises/dumbbell-hip-thrust/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "single-leg-glute-bridge": {
    "title": "Single-Leg Glute Bridge",
    "frames": [
      "/assets/exercises/single-leg-glute-bridge/frame-1.svg",
      "/assets/exercises/single-leg-glute-bridge/frame-2.svg",
      "/assets/exercises/single-leg-glute-bridge/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "wall-sit": {
    "title": "Wall Sit",
    "frames": [
      "/assets/exercises/wall-sit/frame-1.svg",
      "/assets/exercises/wall-sit/frame-2.svg",
      "/assets/exercises/wall-sit/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "split-squat": {
    "title": "Split Squat",
    "frames": [
      "/assets/exercises/split-squat/frame-1.svg",
      "/assets/exercises/split-squat/frame-2.svg",
      "/assets/exercises/split-squat/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "jump-squat": {
    "title": "Jump Squat",
    "frames": [
      "/assets/exercises/jump-squat/frame-1.svg",
      "/assets/exercises/jump-squat/frame-2.svg",
      "/assets/exercises/jump-squat/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "fast-feet": {
    "title": "Fast Feet",
    "frames": [
      "/assets/exercises/fast-feet/frame-1.svg",
      "/assets/exercises/fast-feet/frame-2.svg",
      "/assets/exercises/fast-feet/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "single-leg-box-squat": {
    "title": "Single-Leg Box Squat",
    "frames": [
      "/assets/exercises/single-leg-box-squat/frame-1.svg",
      "/assets/exercises/single-leg-box-squat/frame-2.svg",
      "/assets/exercises/single-leg-box-squat/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "forward-lunge": {
    "title": "Forward Lunge",
    "frames": [
      "/assets/exercises/forward-lunge/frame-1.svg",
      "/assets/exercises/forward-lunge/frame-2.svg",
      "/assets/exercises/forward-lunge/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "high-knees": {
    "title": "High Knees",
    "frames": [
      "/assets/exercises/high-knees/frame-1.svg",
      "/assets/exercises/high-knees/frame-2.svg",
      "/assets/exercises/high-knees/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "step-down": {
    "title": "Step-Down",
    "frames": [
      "/assets/exercises/step-down/frame-1.svg",
      "/assets/exercises/step-down/frame-2.svg",
      "/assets/exercises/step-down/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "skater-hop": {
    "title": "Skater Hop",
    "frames": [
      "/assets/exercises/skater-hop/frame-1.svg",
      "/assets/exercises/skater-hop/frame-2.svg",
      "/assets/exercises/skater-hop/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "lateral-shuffle": {
    "title": "Lateral Shuffle",
    "frames": [
      "/assets/exercises/lateral-shuffle/frame-1.svg",
      "/assets/exercises/lateral-shuffle/frame-2.svg",
      "/assets/exercises/lateral-shuffle/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "kneeling-hip-flexor-stretch": {
    "title": "Kneeling Hip Flexor Stretch",
    "frames": [
      "/assets/exercises/kneeling-hip-flexor-stretch/frame-1.svg",
      "/assets/exercises/kneeling-hip-flexor-stretch/frame-2.svg",
      "/assets/exercises/kneeling-hip-flexor-stretch/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "hip-airplane": {
    "title": "Hip Airplane",
    "frames": [
      "/assets/exercises/hip-airplane/frame-1.svg",
      "/assets/exercises/hip-airplane/frame-2.svg",
      "/assets/exercises/hip-airplane/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "dead-bug": {
    "title": "Dead Bug",
    "frames": [
      "/assets/exercises/dead-bug/frame-1.svg",
      "/assets/exercises/dead-bug/frame-2.svg",
      "/assets/exercises/dead-bug/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "hollow-body-hold": {
    "title": "Hollow Body Hold",
    "frames": [
      "/assets/exercises/hollow-body-hold/frame-1.svg",
      "/assets/exercises/hollow-body-hold/frame-2.svg",
      "/assets/exercises/hollow-body-hold/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "pallof-press": {
    "title": "Pallof Press",
    "frames": [
      "/assets/exercises/pallof-press/frame-1.svg",
      "/assets/exercises/pallof-press/frame-2.svg",
      "/assets/exercises/pallof-press/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "farmer-carry": {
    "title": "Farmer Carry",
    "frames": [
      "/assets/exercises/farmer-carry/frame-1.svg",
      "/assets/exercises/farmer-carry/frame-2.svg",
      "/assets/exercises/farmer-carry/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
  },
  "side-plank": {
    "title": "Side Plank",
    "frames": [
      "/assets/exercises/side-plank/frame-1.svg",
      "/assets/exercises/side-plank/frame-2.svg",
      "/assets/exercises/side-plank/frame-3.svg"
    ],
    "creator": "Bryl Lim",
    "creatorUrl": "https://bryllim.com",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "sourceName": "Everkinetic",
    "sourceUrl": "https://github.com/everkinetic/data/blob/main/dist/svg/0113-tension.svg",
    "notes": "Rasterized on a transparent 512x512 canvas, recolored for monochrome display, and vector-traced."
  }
};

export const EXERCISE_ILLUSTRATION_MAP: Record<string, ExerciseIllustrationBinding | null> = {
  ex_tempo_squat: { defaultSlug: "squat", byTrack: { court_bodyweight: "bodyweight-squat", home_dumbbell: "goblet-squat", full_gym: "squat" } },
  ex_trap_squat_drive: { defaultSlug: "trap-bar-deadlift", byTrack: { court_bodyweight: "jump-squat", home_dumbbell: "dumbbell-sumo-deadlift", full_gym: "trap-bar-deadlift" } },
  ex_bulgarian_split: { defaultSlug: "bulgarian-split-squat" },
  ex_rdl_hinge: { defaultSlug: "romanian-deadlift", byTrack: { court_bodyweight: "single-leg-romanian-deadlift", home_dumbbell: "dumbbell-romanian-deadlift", full_gym: "romanian-deadlift" } },
  ex_step_up_drive: { defaultSlug: "step-up" },
  ex_calf_raise_heavy: { defaultSlug: "standing-calf-raise", byTrack: { court_bodyweight: "single-leg-calf-raise", home_dumbbell: "calf-raise", full_gym: "standing-calf-raise" } },
  ex_soleus_bent_knee: { defaultSlug: "seated-calf-raise" },
  ex_nordic_ham: { defaultSlug: "nordic-hamstring-curl", byTrack: { court_bodyweight: "lying-hamstring-walkout", home_dumbbell: "towel-hamstring-curl", full_gym: "nordic-hamstring-curl" } },
  ex_hip_thrust_drive: { defaultSlug: "hip-thrust", byTrack: { court_bodyweight: "single-leg-glute-bridge", home_dumbbell: "dumbbell-hip-thrust", full_gym: "hip-thrust" } },
  ex_cossack_adductor: { defaultSlug: "cossack-squat" },
  ex_spanish_squat_iso: { defaultSlug: "wall-sit" },
  ex_split_iso_hold: { defaultSlug: "split-squat" },
  ex_achilles_iso_hold: { defaultSlug: "single-leg-calf-raise", byTrack: { full_gym: "standing-calf-raise" } },
  // Native shin-lift biomechanical vector loop preserves dorsiflexion accuracy.
  ex_tibialis_raise: null,
  ex_snap_down_stick: { defaultSlug: "bodyweight-squat" },
  ex_ankling_pogo: { defaultSlug: "fast-feet" },
  ex_line_hops_multi: { defaultSlug: "fast-feet" },
  ex_sl_balance_stick: { defaultSlug: "single-leg-box-squat" },
  ex_broad_jump_stick: { defaultSlug: "jump-squat" },
  ex_pause_cmj: { defaultSlug: "jump-squat" },
  ex_seated_box_jump: { defaultSlug: "jump-squat" },
  ex_penultimate_step: { defaultSlug: "forward-lunge" },
  ex_approach_2ft: { defaultSlug: "jump-squat" },
  ex_approach_1ft: { defaultSlug: "high-knees" },
  ex_hurdle_hop_series: { defaultSlug: "fast-feet" },
  ex_depth_drop_land: { defaultSlug: "step-down" },
  ex_depth_jump_rsi: { defaultSlug: "step-down" },
  ex_french_contrast_cluster: { defaultSlug: "squat", byTrack: { court_bodyweight: "jump-squat", home_dumbbell: "goblet-squat" } },
  ex_lateral_skate_bound: { defaultSlug: "skater-hop" },
  ex_alternating_bound: { defaultSlug: "high-knees" },
  ex_shuttle_decel: { defaultSlug: "lateral-shuffle" },
  ex_repeat_tip_jump: { defaultSlug: "jump-squat" },
  ex_couch_hip_flow: { defaultSlug: "kneeling-hip-flexor-stretch" },
  ex_hip_airplane_control: { defaultSlug: "hip-airplane" },
  ex_deadbug_hollow: { defaultSlug: "dead-bug", byTrack: { home_dumbbell: "hollow-body-hold" } },
  ex_paloff_anti_rot: { defaultSlug: "pallof-press", byTrack: { court_bodyweight: "side-plank", home_dumbbell: "farmer-carry" } },
};

export interface ResolvedExerciseIllustration {
  slug: string;
  meta: ExerciseIllustrationMeta;
}

export function resolveExerciseIllustration(
  exerciseId: string,
  equipmentTrack?: EquipmentTrack
): ResolvedExerciseIllustration | null {
  const binding = EXERCISE_ILLUSTRATION_MAP[exerciseId];
  if (!binding) return null;
  const slug = (equipmentTrack && binding.byTrack?.[equipmentTrack]) || binding.defaultSlug;
  const meta = SLUG_METADATA[slug];
  if (!meta) return null;
  return { slug, meta };
}
