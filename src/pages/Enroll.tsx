import { useEffect, useState } from "react";
import { MAX_ATHLETE_AGE, MIN_ATHLETE_AGE, VALID_ATHLETE_TIERS, type AthleteTier } from "../../shared/catalog";
import { Icon } from "../components/Icons";
import PriceDiscountBlock from "../components/PriceDiscountBlock";
import {
  BOOKING_PROGRAMS,
  type BookingState,
  DIGITAL_SLOT_LABEL,
  FLAGSHIP_PROGRAM,
  getProgram,
  getProgramByTierModel,
  peso,
  type ProgramId,
  type SourceChannelId,
  SOURCE_CHANNELS,
  toIn,
} from "../data";
import { getManilaDateKey } from "../db/fazoneDb";
import { isValidStrictClientEmail, type PublicAthleteAccount } from "../lib/api";
import { parseHashParams, type Route } from "../router";

function normalizePhDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("63") && digits.length === 12) return `0${digits.slice(2)}`;
  if (digits.startsWith("9") && digits.length === 10) return `0${digits}`;
  return digits;
}

export default function Enroll({
  booking,
  update,
  account,
  go,
  onOpenPrivacyModal,
}: {
  booking: BookingState;
  update: (patch: Partial<BookingState>) => void;
  account: PublicAthleteAccount | null;
  go: (r: Route, q?: string) => void;
  onOpenPrivacyModal: () => void;
}) {
  const params = parseHashParams();
  const [error, setError] = useState<string | null>(null);

  const rawTierParam = params.tier?.trim().toLowerCase() ?? "";
  const urlTier: AthleteTier | null = VALID_ATHLETE_TIERS.includes(rawTierParam as AthleteTier)
    ? (rawTierParam as AthleteTier)
    : null;
  const rawProgramParam = params.program?.trim().toLowerCase() ?? "";
  const urlProgram = rawProgramParam
    ? BOOKING_PROGRAMS.find((p) => p.id === rawProgramParam) ?? null
    : null;
  const initialSelectedProgram =
    urlProgram ??
    (urlTier ? getProgramByTierModel(urlTier) : null) ??
    getProgram(booking.programId) ??
    FLAGSHIP_PROGRAM;
  const [selectedProgramId, setSelectedProgramId] = useState<ProgramId>(initialSelectedProgram.id);
  const selectedProgram = getProgram(selectedProgramId) ?? FLAGSHIP_PROGRAM;

  useEffect(() => {
    const initialProgram =
      urlProgram ??
      (urlTier ? getProgramByTierModel(urlTier) : null) ??
      getProgram(booking.programId) ??
      FLAGSHIP_PROGRAM;
    setSelectedProgramId(initialProgram.id);

    const patch: Partial<BookingState> = {
      programId: initialProgram.id,
      date: getManilaDateKey(),
      time: DIGITAL_SLOT_LABEL,
    };

    if (account) {
      patch.athlete = {
        ...booking.athlete,
        fullName: booking.athlete.fullName || account.fullName,
        age: booking.athlete.age || String(account.age),
        email: account.email,
        phone: booking.athlete.phone || account.phone || "",
        guardianConsent: booking.athlete.guardianConsent || account.guardianConsent,
        guardianName: booking.athlete.guardianName || account.guardianName || "",
        guardianPhone: booking.athlete.guardianPhone || account.guardianPhone || "",
        privacyConsent: true,
      };
    }

    if (params.src) {
      const s = params.src.toLowerCase();
      const mapped: SourceChannelId =
        s === "fb" || s === "facebook" || s === "messenger"
          ? "facebook"
          : s === "tt" || s === "tiktok"
            ? "tiktok"
            : "instagram";
      patch.athlete = {
        ...(patch.athlete ?? booking.athlete),
        sourceChannel: mapped,
      };
    }

    update(patch);
    // Sync initial defaults once on mount or when account identity updates
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.id]);

  const selectProgram = (id: ProgramId) => {
    setError(null);
    setSelectedProgramId(id);
    update({ programId: id });
    const chosen = getProgram(id);
    if (chosen && typeof window !== "undefined") {
      const nextParams = new URLSearchParams(params);
      nextParams.set("tier", chosen.tier);
      nextParams.delete("program");
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}#/enroll?${nextParams.toString()}`
      );
    }
  };

  const a = booking.athlete;
  const ageNum = Number(a.age);
  const needsGuardian = Number.isFinite(ageNum) && ageNum > 0 && ageNum < 18;

  const setAth = <K extends keyof typeof a>(key: K, val: (typeof a)[K]) => {
    setError(null);
    update({
      athlete: {
        ...a,
        [key]: val,
      },
    });
  };

  const proceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (a.fullName.trim().length < 2) {
      setError("Enter athlete full name.");
      return;
    }
    if (!Number.isInteger(ageNum) || ageNum < MIN_ATHLETE_AGE || ageNum > MAX_ATHLETE_AGE) {
      setError(`Enter a valid age between ${MIN_ATHLETE_AGE} and ${MAX_ATHLETE_AGE}.`);
      return;
    }
    if (!isValidStrictClientEmail(account ? account.email : a.email)) {
      setError("Enter the email address linked to your FLYTX account.");
      return;
    }
    if (!/^09\d{9}$/.test(normalizePhDigits(a.phone))) {
      setError("Enter a valid 11-digit Philippine mobile number (for example 0917 482 1190).");
      return;
    }
    if (needsGuardian) {
      if (a.guardianName.trim().length < 2) {
        setError("Enter Parent or Legal Guardian full name for athletes under 18.");
        return;
      }
      if (!/^09\d{9}$/.test(normalizePhDigits(a.guardianPhone))) {
        setError("Enter a valid 11-digit Philippine guardian mobile number.");
        return;
      }
      if (!a.guardianConsent) {
        setError("Confirm Parent or Legal Guardian permission for athletes under 18.");
        return;
      }
    }

    const hCm = Number(a.height);
    const wKg = Number(a.weight);
    const srCm = a.standingReach.trim() ? Number(a.standingReach) : 0;
    const cvIn = a.currentVertical.trim() ? Number(a.currentVertical) : 0;
    if (!Number.isFinite(hCm) || hCm < 100 || hCm > 240) {
      setError("Enter height in cm between 100 and 240 (calibrated for Sayers Jump Power).");
      return;
    }
    if (!Number.isFinite(wKg) || wKg < 15 || wKg > 200) {
      setError("Enter weight in kg between 15 and 200 (used for Recovery Fueling macros).");
      return;
    }
    if (a.standingReach.trim() && (!Number.isFinite(srCm) || srCm < 120 || srCm > 320)) {
      setError("Standing reach must be between 120 and 320 cm, or leave blank.");
      return;
    }
    if (a.currentVertical.trim() && (!Number.isFinite(cvIn) || cvIn < 6 || cvIn > 55)) {
      setError("Current vertical must be between 16 cm and 135 cm (6-55 in), or leave blank.");
      return;
    }
    if (!a.privacyConsent) {
      setError("Accept RA 10173 privacy terms and physical waiver agreement before payment.");
      return;
    }

    update({
      programId: selectedProgram.id,
      date: getManilaDateKey(),
      time: DIGITAL_SLOT_LABEL,
      ...(account ? { athlete: { ...a, email: account.email } } : {}),
    });
    go("payment");
  };

  return (
    <div className="flow">
      <div className="flow-inner" style={{ maxWidth: "56rem" }}>
        <button type="button" className="flow-back" onClick={() => go(account ? "app" : "home")}>
          <Icon name="back" size={18} />
          {account ? "Back to Account Status" : "Back to FLYTX Website"}
        </button>

        <div className="flow-head">
          <h1 className="flow-title">
            {selectedProgram.name}
          </h1>
          <p className="enroll-subtitle">
            One-time launch offer at <strong style={{ color: "var(--fx-accent, #f55422)" }}>{selectedProgram.discountPercent}% OFF</strong>:{" "}
            pay <strong style={{ color: "var(--fx-ink-1, #f4f6fa)" }}>{peso(selectedProgram.price)}</strong>{" "}
            (regular {peso(selectedProgram.regularPrice)}, save {peso(selectedProgram.savings)}) with zero monthly subscriptions.
          </p>
        </div>

        <div className="fx-enroll-tiers-wrap">
          <span className="fx-enroll-tiers-label fx-mono">Choose Your Tier (60% OFF Launch Offer)</span>
          <div className="fx-enroll-tiers" role="group" aria-label="Select training tier">
            {BOOKING_PROGRAMS.map((prog) => {
              const active = prog.id === selectedProgram.id;
              return (
                <button
                  key={prog.id}
                  type="button"
                  aria-pressed={active}
                  className={`fx-enroll-tier-btn${active ? " is-active" : ""}`}
                  onClick={() => selectProgram(prog.id)}
                >
                  <span className="fx-enroll-tier-btn__badge fx-mono">{prog.badge}</span>
                  <span className="fx-enroll-tier-btn__name">{prog.tierLabel}</span>
                  <PriceDiscountBlock
                    price={prog.price}
                    regularPrice={prog.regularPrice}
                    size="sm"
                  />
                  <span className="fx-enroll-tier-btn__meta">{prog.duration}</span>
                </button>
              );
            })}
          </div>
        </div>

        {!account && (
          <div className="info-banner">
            <div>
              <strong>Already created an account?</strong>
              <p className="muted" style={{ margin: "0.2rem 0 0", fontSize: "0.84rem" }}>
                Sign in first to link this payment to your account email.
              </p>
            </div>
            <button type="button" className="fa-btn fa-btn--ghost fa-btn--small" onClick={() => go("login", "next=enroll")}>
              Sign In First
            </button>
          </div>
        )}

        <div className="enroll-layout">
          <form className="enroll-form" onSubmit={proceedToPayment}>
            <div className="field-row">
              <div className="field">
                <label htmlFor="enr-name">Athlete Full Name</label>
                <input
                  id="enr-name"
                  type="text"
                  placeholder="Marco Reyes"
                  value={a.fullName}
                  onChange={(e) => setAth("fullName", e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="enr-age">Age (4-99)</label>
                <input
                  id="enr-age"
                  type="number"
                  min={MIN_ATHLETE_AGE}
                  max={MAX_ATHLETE_AGE}
                  placeholder="19"
                  value={a.age}
                  onChange={(e) => setAth("age", e.target.value)}
                  required
                />
              </div>
            </div>

            {needsGuardian && (
              <div className="guardian-box">
                <strong style={{ fontSize: "0.86rem", color: "var(--fx-state-warn, #f5a623)" }}>
                  Parent / Legal Guardian Details (Under-18)
                </strong>
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="enr-guard-name">Guardian Full Name</label>
                    <input
                      id="enr-guard-name"
                      type="text"
                      value={a.guardianName}
                      onChange={(e) => setAth("guardianName", e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="enr-guard-phone">Guardian Mobile</label>
                    <input
                      id="enr-guard-phone"
                      type="tel"
                      value={a.guardianPhone}
                      onChange={(e) => setAth("guardianPhone", e.target.value)}
                      required
                    />
                  </div>
                </div>
                <label className="consent-check">
                  <input
                    type="checkbox"
                    checked={a.guardianConsent}
                    onChange={(e) => setAth("guardianConsent", e.target.checked)}
                  />
                  <span>Parent or legal guardian authorizes participation and app setup.</span>
                </label>
              </div>
            )}

            <div className="field-row">
              <div className="field">
                <label htmlFor="enr-email">Account Email (App Login)</label>
                {account && <span className="field-hint">Locked to your signed-in account.</span>}
                <input
                  id="enr-email"
                  type="email"
                  autoComplete="email"
                  placeholder="athlete@example.com"
                  value={account ? account.email : a.email}
                  readOnly={Boolean(account)}
                  onChange={(e) => {
                    if (!account) setAth("email", e.target.value);
                  }}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="enr-phone">Philippine Mobile Number</label>
                <input
                  id="enr-phone"
                  type="tel"
                  placeholder="0917 482 1190"
                  value={a.phone}
                  onChange={(e) => setAth("phone", e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field-row">
              <div className="field">
                <label htmlFor="enr-height">Height (cm)</label>
                <input
                  id="enr-height"
                  type="number"
                  min={100}
                  max={240}
                  placeholder="176"
                  value={a.height}
                  onChange={(e) => setAth("height", e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="enr-weight">Bodyweight (kg)</label>
                <input
                  id="enr-weight"
                  type="number"
                  min={15}
                  max={200}
                  placeholder="68"
                  value={a.weight}
                  onChange={(e) => setAth("weight", e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field-row">
              <div className="field">
                <label htmlFor="enr-vert">Current Vertical cm (optional)</label>
                <input
                  id="enr-vert"
                  type="number"
                  min={16}
                  max={135}
                  placeholder="66"
                  value={a.currentVertical ? String(Math.round(Number(a.currentVertical) * 2.54)) : ""}
                  onChange={(e) => {
                    const cmVal = Number(e.target.value);
                    setAth("currentVertical", cmVal > 0 ? String(toIn(cmVal)) : "");
                  }}
                />
              </div>
              <div className="field">
                <label htmlFor="enr-src">How You Found FLYTX</label>
                <select
                  id="enr-src"
                  value={a.sourceChannel}
                  onChange={(e) => setAth("sourceChannel", e.target.value as SourceChannelId)}
                >
                  {SOURCE_CHANNELS.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="enr-notes">Knee / Achilles History (optional)</label>
              <input
                id="enr-notes"
                type="text"
                placeholder="e.g. Mild right knee soreness on landings, otherwise healthy"
                value={a.injuryNotes}
                onChange={(e) => setAth("injuryNotes", e.target.value)}
              />
            </div>

            <label className="consent-check">
              <input
                type="checkbox"
                checked={a.privacyConsent}
                onChange={(e) => setAth("privacyConsent", e.target.checked)}
              />
              <span>
                I confirm the{" "}
                <button type="button" className="link-btn" onClick={onOpenPrivacyModal}>
                  RA 10173 Data Privacy Policy &amp; Athletic Waiver
                </button>
                .
              </span>
            </label>

            {error && <p className="field-error" role="alert" style={{ margin: 0 }}>{error}</p>}

            <button type="submit" className="fa-btn fa-btn--primary fa-btn--block fa-btn--large">
              Continue to Online Payment ({peso(selectedProgram.price)}) →
            </button>
          </form>

          <aside className="summary">
            <img
              src={selectedProgram.image}
              alt="Flight Albiso clearing two standing people for a high-rim dunk"
              width={682}
              height={1024}
              style={{
                width: "100%",
                height: "11rem",
                objectFit: "cover",
                objectPosition: "50% 20%",
                borderRadius: "0.45rem",
                display: "block",
                marginBottom: "0.95rem",
                border: "1px solid var(--fx-border)",
              }}
            />
            <div style={{ display: "grid", gap: "0.65rem", marginBottom: "0.95rem" }}>
              <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800 }}>
                {selectedProgram.name}
              </h2>
              <PriceDiscountBlock
                price={selectedProgram.price}
                regularPrice={selectedProgram.regularPrice}
                size="md"
              />
            </div>
            <ul className="enroll-perks">
              {selectedProgram.deliverables.map((d) => (
                <li key={d}>
                  <Icon name="check" size={16} />
                  <span>{d}</span>
                </li>
              ))}
            </ul>
            <p className="muted" style={{ margin: "1rem 0 0", fontSize: "0.8rem", lineHeight: 1.55 }}>
              Zero monthly recurring charges. Zero surcharge via QR Ph, GCash, Maya, or InstaPay.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
