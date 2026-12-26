// Typed client bridge calling hardened Vercel `/api/*` endpoints.
// Zero raw database credentials live in the browser bundle.

import type {
  CoachId,
  PainTrackId,
  PayMethodId,
  ProgramId,
  SourceChannelId,
} from "../../shared/catalog";

export type BookingRecordStatus =
  | "PENDING_VERIFICATION"
  | "PENDING_PAYMENT"
  | "PAID_CONFIRMED"
  | "CASH_HOLD"
  | "CHECKED_IN"
  | "CANCELLED"
  | "EXPIRED";

export interface PublicAthleteAccount {
  id: string;
  email: string;
  fullName: string;
  age: number;
  phone: string;
  guardianConsent: boolean;
  guardianName: string;
  guardianPhone: string;
  consentAcceptedAt: string | null;
  hasPaidAccess: boolean;
  paidProgramId: string | null;
  paidAt: string | null;
  pendingBookingNumber?: string | null;
  pendingPaymentRef?: string | null;
  pendingPaymentMethod?: PayMethodId | null;
  trainingState: Record<string, unknown>;
  recoveryState: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSessionResponse {
  authenticated: boolean;
  account: PublicAthleteAccount | null;
  ok?: boolean;
  message?: string;
}

export interface BookingRecord {
  id: string;
  bookingNumber: string;
  accountId?: string | null;
  paymentReference: string;
  programId: ProgramId;
  programName: string;
  date: string;
  time: string;
  athleteName: string;
  age: number;
  guardianConsent: boolean;
  guardianName?: string;
  guardianPhone?: string;
  consentAcceptedAt?: string;
  sport: string;
  phone: string;
  email: string;
  heightCm: number;
  weightKg: number;
  standingReachCm: number;
  baselineVerticalIn: number;
  currentVerticalIn: number;
  rimStatus: string;
  takeoffStyle: string;
  injuryNotes: string;
  sourceChannel: SourceChannelId;
  socialHandle: string;
  coachId: CoachId;
  paymentMethod: PayMethodId;
  baseAmountPhp: number;
  feeAmountPhp: number;
  totalAmountPhp: number;
  status: BookingRecordStatus;
  completedDrills: string[];
  activePainTrackId: PainTrackId;
  morningPainScore: number;
  createdAt: string;
}

export interface JumpLogRecord {
  id: string;
  bookingNumber: string;
  athleteName: string;
  weekLabel: string;
  recordedDate: string;
  standingReachCm: number;
  verticalInches: number;
  coachId: CoachId;
  coachNote: string;
  coachVerified?: boolean;
}

export interface VideoSubmissionRecord {
  id: string;
  bookingNumber: string;
  athleteName: string;
  clipTitle: string;
  videoUrlOrNote: string;
  coachId: CoachId;
  coachFeedback: string;
  status: "REVIEWED" | "PENDING_REVIEW";
  submittedAt: string;
}

export interface InquiryRecord {
  id: string;
  name: string;
  age: string;
  guardianName?: string;
  guardianPhone?: string;
  consentAcceptedAt?: string;
  phone: string;
  email: string;
  sourceChannel: SourceChannelId;
  socialHandle: string;
  interest: string;
  message: string;
  createdAt: string;
  resolved: boolean;
}

export interface HealthResponse {
  ok: boolean;
  turnstileEnabled: boolean;
  paymentMode: "manual" | "paymongo";
  emailConfigured: boolean;
  portalAuthMode: "otp" | "credentials";
  programId: ProgramId;
  programPricePhp: number;
}

export interface BookingPassSummary {
  bookingNumber: string;
  programId: ProgramId;
  programName: string;
  date: string;
  time: string;
  coachId: CoachId;
  paymentMethod: PayMethodId;
  paymentReference: string;
  totalAmountPhp: number;
  status: BookingRecordStatus;
  athleteName: string;
  age: number;
  sport: string;
  takeoffStyle: string;
  sourceChannel: SourceChannelId;
  socialHandle: string;
  portalEntitled: boolean;
}

export interface CatalogSyncSummary {
  mode: "supabase" | "local_memory";
  status: "synced" | "skipped_local_memory" | "error";
  syncedCount: number;
  deactivatedIds: string[];
  lastSyncedAt: string | null;
  error?: string;
}

export interface AdminSnapshotResponse {
  authenticated: boolean;
  storageMode: "supabase" | "local_memory";
  catalogSync?: CatalogSyncSummary;
  bookings: BookingRecord[];
  hasMoreBookings?: boolean;
  jumpLogs: JumpLogRecord[];
  videoSubmissions: VideoSubmissionRecord[];
  inquiries: InquiryRecord[];
}

export function isValidStrictClientEmail(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  if (trimmed.length < 5 || trimmed.length > 120) return false;
  if (trimmed.includes("..")) return false;
  const atIdx = trimmed.indexOf("@");
  if (atIdx <= 0 || trimmed.indexOf("@", atIdx + 1) >= 0) return false;
  const tld = trimmed.slice(atIdx + 1).split(".").pop() ?? "";
  if (!/^[a-z]{2,24}$/.test(tld)) return false;
  return /^[a-z0-9](?:[a-z0-9._+-]{0,62}[a-z0-9])?@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(
    trimmed
  );
}

export interface NetworkActivityState {
  activeRequests: number;
  activeLabel: string;
}

interface PendingNetworkRequest {
  id: number;
  label: string;
}

const DEFAULT_NETWORK_ACTIVITY: NetworkActivityState = {
  activeRequests: 0,
  activeLabel: "",
};

let nextRequestId = 1;
const pendingRequests: PendingNetworkRequest[] = [];
const networkListeners = new Set<() => void>();
let networkSnapshot: NetworkActivityState = DEFAULT_NETWORK_ACTIVITY;

function syncNetworkSnapshot(): void {
  const count = pendingRequests.length;
  const label = count > 0 ? pendingRequests[count - 1]!.label : "";
  if (networkSnapshot.activeRequests === count && networkSnapshot.activeLabel === label) {
    return;
  }
  networkSnapshot = count === 0 ? DEFAULT_NETWORK_ACTIVITY : { activeRequests: count, activeLabel: label };
  for (const listener of networkListeners) {
    listener();
  }
}

function beginNetworkRequest(label: string): () => void {
  const id = nextRequestId++;
  pendingRequests.push({ id, label });
  syncNetworkSnapshot();
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    const idx = pendingRequests.findIndex((item) => item.id === id);
    if (idx >= 0) pendingRequests.splice(idx, 1);
    syncNetworkSnapshot();
  };
}

export function subscribeNetworkActivity(listener: () => void): () => void {
  networkListeners.add(listener);
  return () => {
    networkListeners.delete(listener);
  };
}

export function getNetworkActivity(): NetworkActivityState {
  return networkSnapshot;
}

const DEFAULT_API_TIMEOUT_MS = 15_000;

function labelForAuthPayload(payload: Record<string, unknown>): string {
  const action = typeof payload.action === "string" ? payload.action : "";
  if (action === "login") return "Signing in to FLYTX";
  if (action === "register") return "Creating FLYTX account";
  if (action === "request_reset") return "Sending reset code";
  if (action === "reset_password") return "Updating FLYTX password";
  if (action === "logout") return "Signing out of FLYTX";
  return "Syncing FLYTX account";
}

function labelForAdminPayload(payload: Record<string, unknown>): string {
  const action = typeof payload.action === "string" ? payload.action : "";
  if (action === "login") return "Signing in to FLYTX admin";
  if (action === "logout") return "Signing out of FLYTX admin";
  if (action === "update_status") return "Verifying payment proof";
  if (action === "sync_catalog") return "Syncing FLYTX catalog";
  return "Saving FLYTX record";
}

async function apiJson<T>(
  url: string,
  init?: RequestInit,
  timeoutMs = DEFAULT_API_TIMEOUT_MS,
  activityLabel = "Syncing FLYTX"
): Promise<T> {
  const endRequest = beginNetworkRequest(activityLabel);
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  if (controller && timeoutMs > 0) {
    timer = setTimeout(() => controller.abort(), timeoutMs);
  }
  try {
    const resp = await fetch(url, {
      credentials: "same-origin",
      signal: init?.signal ?? controller?.signal,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
      ...init,
    });
    const body = (await resp.json().catch(() => ({}))) as { error?: string } & T;
    if (!resp.ok) {
      throw new Error(body.error || `Request failed (${resp.status}).`);
    }
    return body;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Connection timed out. Check your mobile data or Wi-Fi and try again.");
    }
    throw err;
  } finally {
    if (timer !== null) clearTimeout(timer);
    endRequest();
  }
}

export async function fetchHealthStatus(): Promise<HealthResponse> {
  return apiJson<HealthResponse>("/api/health", { method: "GET" }, DEFAULT_API_TIMEOUT_MS, "Checking FLYTX session");
}

export async function authGetSession(): Promise<AuthSessionResponse> {
  return apiJson<AuthSessionResponse>("/api/auth", { method: "GET" }, DEFAULT_API_TIMEOUT_MS, "Checking FLYTX session");
}

export async function authPostAction<T = AuthSessionResponse>(payload: Record<string, unknown>): Promise<T> {
  return apiJson<T>(
    "/api/auth",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    DEFAULT_API_TIMEOUT_MS,
    labelForAuthPayload(payload)
  );
}

export async function createBookingOnServer(
  payload: Record<string, unknown>
): Promise<{ booking: BookingPassSummary; ticketToken?: string | null }> {
  return apiJson<{ booking: BookingPassSummary; ticketToken?: string | null }>(
    "/api/bookings",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    DEFAULT_API_TIMEOUT_MS,
    "Submitting enrollment"
  );
}

export async function createPaymongoCheckoutOnServer(payload: Record<string, unknown>): Promise<{
  booking: BookingPassSummary;
  ticketToken?: string | null;
  checkoutSessionId: string;
  checkoutUrl: string;
}> {
  return apiJson(
    "/api/checkout",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    DEFAULT_API_TIMEOUT_MS,
    "Opening FLYTX checkout"
  );
}

export async function fetchTicketStatus(
  bookingNumber: string,
  token: string
): Promise<{ pass: BookingPassSummary }> {
  const qs = new URLSearchParams({ bookingNumber });
  return apiJson<{ pass: BookingPassSummary }>(
    `/api/bookings?${qs.toString()}`,
    {
      method: "GET",
      headers: {
        "X-Ticket-Token": token,
      },
    },
    DEFAULT_API_TIMEOUT_MS,
    "Verifying payment proof"
  );
}

export async function createInquiryOnServer(payload: Record<string, unknown>): Promise<{
  inquiry: {
    id: string;
    name: string;
    sourceChannel: SourceChannelId;
    interest: string;
    createdAt: string;
  };
}> {
  return apiJson(
    "/api/inquiries",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    DEFAULT_API_TIMEOUT_MS,
    "Sending FLYTX inquiry"
  );
}

export async function portalApiCall<T = Record<string, unknown>>(payload: Record<string, unknown>): Promise<T> {
  return apiJson<T>(
    "/api/portal",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    DEFAULT_API_TIMEOUT_MS,
    "Syncing training data"
  );
}

export async function adminCheckSession(limit = 250, offset = 0): Promise<AdminSnapshotResponse> {
  const qs = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  return apiJson<AdminSnapshotResponse>(
    `/api/admin?${qs.toString()}`,
    { method: "GET" },
    DEFAULT_API_TIMEOUT_MS,
    "Loading FLYTX records"
  );
}

export async function adminPostAction(payload: Record<string, unknown>): Promise<AdminSnapshotResponse> {
  return apiJson<AdminSnapshotResponse>(
    "/api/admin",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    DEFAULT_API_TIMEOUT_MS,
    labelForAdminPayload(payload)
  );
}

export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || "";
