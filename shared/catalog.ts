// Canonical shared catalog imported by both frontend and Vercel /api/* handlers.
// Zero browser/Node globals so pricing and capacities cannot drift.

export type CoachId = "flight" | "ralph" | "chen";
export type ProgramId = "jump-foundation" | "jump-intermediate" | "jump-advanced";
export type ProgramMode = "FACILITY_SESSION" | "DIGITAL_PROGRAM" | "HYBRID_PASS" | "COURT_RENTAL";
export type PayMethodId = "qrph" | "dob" | "maya" | "gcash" | "card" | "cash";
export type SourceChannelId = "messenger" | "instagram" | "tiktok" | "facebook" | "walkin" | "web";
export type PainTrackId = "healthy" | "patellar" | "achilles";

export type AthleteTier = "beginner" | "intermediate" | "advanced";
export type EquipmentTrack = "court_bodyweight" | "home_dumbbell" | "full_gym";
export type JumpProtocol = "cmj" | "approach_2ft" | "approach_1ft" | "drop_rsi";

export const VALID_COACH_IDS: readonly CoachId[] = ["flight", "ralph", "chen"] as const;
export const VALID_PROGRAM_IDS: readonly ProgramId[] = [
  "jump-foundation",
  "jump-intermediate",
  "jump-advanced",
] as const;
export const FLAGSHIP_PROGRAM_ID: ProgramId = "jump-foundation";

// VALID_PAY_METHODS includes historical DB values for schema parity; active checkout uses ONLINE_MANUAL_PAY_METHODS
export const VALID_PAY_METHODS: readonly PayMethodId[] = ["qrph", "dob", "maya", "gcash", "card", "cash"] as const;
export const ONLINE_MANUAL_PAY_METHODS: readonly PayMethodId[] = ["qrph", "gcash", "maya", "dob"] as const;
export const VALID_SOURCE_CHANNELS: readonly SourceChannelId[] = ["messenger", "instagram", "tiktok", "facebook", "walkin", "web"] as const;
export const VALID_PAIN_TRACKS: readonly PainTrackId[] = ["healthy", "patellar", "achilles"] as const;

export const VALID_ATHLETE_TIERS: readonly AthleteTier[] = ["beginner", "intermediate", "advanced"] as const;
export const VALID_EQUIPMENT_TRACKS: readonly EquipmentTrack[] = ["court_bodyweight", "home_dumbbell", "full_gym"] as const;
export const VALID_JUMP_PROTOCOLS: readonly JumpProtocol[] = ["cmj", "approach_2ft", "approach_1ft", "drop_rsi"] as const;

export const MIN_ATHLETE_AGE = 4;
export const MAX_ATHLETE_AGE = 99;
export const BOOKING_HOLD_TTL_MS = 25 * 60 * 1000;
export const MAX_UNPAID_ACTIVE_HOLDS = 2;
export const CASH_HOLD_ENABLED = false;
export const BOOKING_CODE_REGEX = /^FAZ-\d{6}-[A-Z0-9]{4,12}$/;

export const TIME_SLOTS = [
  "8:00 AM",
  "9:00 AM",
  "10:00 AM",
  "11:00 AM",
  "12:00 PM",
  "1:00 PM",
  "2:00 PM",
  "3:00 PM",
  "4:00 PM",
  "5:00 PM",
  "6:00 PM",
  "7:00 PM",
] as const;
export const DIGITAL_SLOT_LABEL = "Instant App Unlock";

export interface CatalogProgram {
  id: ProgramId;
  name: string;
  tier: AthleteTier;
  tierLabel: string;
  mode: ProgramMode;
  pricePhp: number;
  regularPricePhp: number;
  discountPercent: number;
  duration: string;
  maxCapacity: number;
  includedGymCredits: number;
  defaultCoachId: CoachId;
}

export const CATALOG_PROGRAMS: readonly CatalogProgram[] = [
  {
    id: "jump-foundation",
    name: "FLYTX Beginner Jump System",
    tier: "beginner",
    tierLabel: "Beginner",
    mode: "DIGITAL_PROGRAM",
    pricePhp: 499,
    regularPricePhp: 1248,
    discountPercent: 60,
    duration: "4 Weeks · 5 Days/Wk (Beginner Track)",
    maxCapacity: 999,
    includedGymCredits: 0,
    defaultCoachId: "flight",
  },
  {
    id: "jump-intermediate",
    name: "FLYTX Intermediate Jump System",
    tier: "intermediate",
    tierLabel: "Intermediate",
    mode: "DIGITAL_PROGRAM",
    pricePhp: 699,
    regularPricePhp: 1748,
    discountPercent: 60,
    duration: "4 Weeks · 5 Days/Wk (Beginner + Intermediate)",
    maxCapacity: 999,
    includedGymCredits: 0,
    defaultCoachId: "flight",
  },
  {
    id: "jump-advanced",
    name: "FLYTX Advanced Jump System",
    tier: "advanced",
    tierLabel: "Advanced",
    mode: "DIGITAL_PROGRAM",
    pricePhp: 999,
    regularPricePhp: 2498,
    discountPercent: 60,
    duration: "4 Weeks · 5 Days/Wk (All 3 Tiers Unlocked)",
    maxCapacity: 999,
    includedGymCredits: 0,
    defaultCoachId: "flight",
  },
] as const;

export const TIER_RANK: Record<AthleteTier, number> = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
};

export const PROGRAM_ID_BY_TIER: Record<AthleteTier, ProgramId> = {
  beginner: "jump-foundation",
  intermediate: "jump-intermediate",
  advanced: "jump-advanced",
};

export function getProgramIdForTier(tier: AthleteTier): ProgramId {
  return PROGRAM_ID_BY_TIER[tier];
}

export function getProgramByTier(tier: AthleteTier): CatalogProgram {
  const id = PROGRAM_ID_BY_TIER[tier];
  return CATALOG_PROGRAMS.find((p) => p.id === id) ?? CATALOG_PROGRAMS[0]!;
}

export function getTierRankForProgram(programId: string | null | undefined): number {
  if (!programId) return 0;
  if (programId === "jump-advanced") return 3;
  if (programId === "jump-intermediate") return 2;
  if (programId === "jump-foundation") return 1;
  return 1;
}

export function getUnlockedTiersForProgram(programId: string | null | undefined): readonly AthleteTier[] {
  const rank = getTierRankForProgram(programId);
  if (rank >= 3) return ["beginner", "intermediate", "advanced"];
  if (rank >= 2) return ["beginner", "intermediate"];
  if (rank >= 1) return ["beginner"];
  return [];
}

export function isTierUnlockedForProgram(programId: string | null | undefined, tier: AthleteTier): boolean {
  return getTierRankForProgram(programId) >= TIER_RANK[tier];
}

export function computeDiscountMetrics(pricePhp: number, regularPricePhp: number): {
  discountPercent: number;
  savingsPhp: number;
} {
  const savingsPhp = Math.max(0, Math.round(regularPricePhp - pricePhp));
  const discountPercent = regularPricePhp > 0 ? Math.round((savingsPhp / regularPricePhp) * 100) : 0;
  return { discountPercent, savingsPhp };
}

export function isCourtRentalMode(mode: ProgramMode | null | undefined): boolean {
  return mode === "COURT_RENTAL";
}

export const GATEWAY_RATES: Record<PayMethodId, { athleteRate: number; fixedPhp: number; merchantRate: number }> = {
  qrph: { athleteRate: 0, fixedPhp: 0, merchantRate: 0.015 },
  dob: { athleteRate: 0, fixedPhp: 0, merchantRate: 0.008 },
  maya: { athleteRate: 0, fixedPhp: 0, merchantRate: 0.02 },
  gcash: { athleteRate: 0, fixedPhp: 0, merchantRate: 0.025 },
  card: { athleteRate: 0.035, fixedPhp: 15, merchantRate: 0.035 },
  cash: { athleteRate: 0, fixedPhp: 0, merchantRate: 0 },
};

export function findCatalogProgram(id: string | null | undefined): CatalogProgram | null {
  if (!id) return null;
  return CATALOG_PROGRAMS.find((p) => p.id === id) ?? null;
}

export function getFlagshipProgram(): CatalogProgram {
  return CATALOG_PROGRAMS[0]!;
}

export function computeCatalogFees(programId: ProgramId | null, methodId: PayMethodId | null) {
  const prog = findCatalogProgram(programId) ?? getFlagshipProgram();
  const training = prog.pricePhp;
  const rate = methodId ? GATEWAY_RATES[methodId] : undefined;
  if (!rate) {
    return { training, processing: 0, gatewayAbsorbed: 0, total: training };
  }
  const processing = Math.round((training * rate.athleteRate + rate.fixedPhp) * 100) / 100;
  const gatewayAbsorbed =
    rate.athleteRate === 0 ? Math.round(training * rate.merchantRate * 100) / 100 : 0;
  return { training, processing, gatewayAbsorbed, total: training + processing };
}
