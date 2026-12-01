// app/warga/WargaHomeClient.tsx
"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SikawalLogo } from "@/components/ui/SikawalLogo";
import { HAZARD_CATALOG, getHazardByCode } from "@/lib/hazard-catalog";

const LOCAL_STORAGE_CACHE_KEY = "kawal_ai_household_offline_cache_v2";
const RESOLVED_STEPS_STORAGE_PREFIX = "sikawal_resolved_steps_";

type ZoneKey = "KAMAR" | "GANG";

export interface WargaCaptureNote {
  id: string;
  zone: string;
  verifiedHazards: string[];
  aiObservationNote: string;
  userNote?: string | null;
  scoreBefore: number;
  scoreAfter?: number | null;
  isResolved: boolean;
  createdAt: string;
}

export interface WargaAdvisory {
  id: string;
  personalMessage: string;
  priorityActions: string[];
  createdAt: string;
}

export interface WargaHousehold {
  id: string;
  familyCode: string;
  familyName?: string;
  rtCode: string;
  kelurahanCode?: string;
  streetAddress?: string;
  vulnerabilityType: string;
  companionCount: number;
  latestScore: number;
  publicLogisticsLabel?: string;
}

type HitlItem = {
  code: string;
  label: string;
  evidence: string;
  checked: boolean;
};

type WargaHomeClientProps = {
  initialHousehold: WargaHousehold | null;
  initialNotes: WargaCaptureNote[];
  initialAdvisory: WargaAdvisory | null;
};

function MaterialIcon({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block align-middle leading-none select-none ${className}`}
      style={{
        fontFamily: '"Material Symbols Outlined"',
        fontWeight: 400,
        fontStyle: "normal",
        fontFeatureSettings: '"liga"',
      }}
    >
      {name}
    </span>
  );
}

function getRiskAppearance(score: number) {
  if (score >= 65) {
    return {
      label: "Perlu Segera Dirapikan",
      icon: "warning",
      badgeClass: "bg-[#FEE2E2] text-[#991B1B] border-[#DC2626]",
      scoreClass: "text-[#DC2626]",
      barClass: "bg-[#DC2626]",
    };
  }
  if (score >= 35) {
    return {
      label: "Waspada",
      icon: "info",
      badgeClass: "bg-[#FEF3C7] text-[#92400E] border-[#D97706]",
      scoreClass: "text-[#B45309]",
      barClass: "bg-[#D97706]",
    };
  }
  return {
    label: "Rumah Sudah Aman",
    icon: "check_circle",
    badgeClass: "bg-[#ECF7EE] text-[#166534] border-[#166534]",
    scoreClass: "text-[#166534]",
    barClass: "bg-[#166534]",
  };
}

function formatKelurahanLabel(code?: string) {
  if (!code) return "Kel. Ketintang";
  const cleaned = code.replace(/^KEL-/i, "").replace(/-/g, " ").toLowerCase();
  return (
    "Kel. " +
    cleaned.replace(/\b\w/g, (ch) => ch.toUpperCase())
  );
}

function formatDateId(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function mapVulnerabilityToCategory(vulnerabilityType: string) {
  if (
    vulnerabilityType === "KURSI_RODA" ||
    vulnerabilityType === "BEDRIDDEN" ||
    vulnerabilityType === "GANGGUAN_PENGLIHATAN"
  ) {
    return "FULL_WHEELCHAIR_OR_BLIND";
  }
  return "ELDERLY_CANE_OR_DEAF";
}

function getDefaultActions(vulnerabilityType: string): string[] {
  if (vulnerabilityType === "KURSI_RODA") {
    return [
      "Pasang siku besi L-bracket pada lemari pakaian tinggi di samping kasur agar tidak roboh saat gempa.",
      "Siapkan papan miring (ramp kayu/besi) di undakan teras depan agar kursi roda mudah didorong keluar.",
      "Pastikan lebar jalur dari kamar ke pintu keluar bebas barang minimal 90 cm.",
    ];
  }
  if (vulnerabilityType === "BEDRIDDEN") {
    return [
      "Jauhkan tempat tidur dari bawah jendela kaca lebar atau pasang tirai tebal penahan pecahan kaca.",
      "Kosongkan lorong pintu kamar minimal 90 cm agar tandu evakuasi relawan RT dapat masuk lurus.",
      "Simpan Tas Siaga berisi obat rutin 7 hari dan peluit tepat di dekat pintu keluar utama.",
    ];
  }
  return [
    "Kaitkan lemari tinggi atau rak berat di kamar tidur ke dinding agar tidak menghalangi pintu keluar.",
    "Rapikan kabel dan barang di lantai jalur menuju pintu depan agar tidak membuat tersandung.",
    "Tutup saluran air atau got terbuka di depan akses keluar rumah dengan papan kuat.",
  ];
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 960;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = () => resolve(String(reader.result));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Gagal membaca file foto."));
    reader.readAsDataURL(file);
  });
}

export function WargaHomeClient({
  initialHousehold,
  initialNotes,
  initialAdvisory,
}: WargaHomeClientProps) {
  const router = useRouter();

  const [household, setHousehold] = useState<WargaHousehold | null>(
    initialHousehold
  );
  const [notes, setNotes] = useState<WargaCaptureNote[]>(initialNotes);
  const [advisory, setAdvisory] = useState<WargaAdvisory | null>(
    initialAdvisory
  );
  const [familyDisplayName, setFamilyDisplayName] = useState<string>("");

  const [isOnline, setIsOnline] = useState(true);
  const [bootLoading, setBootLoading] = useState(!initialHousehold);

  // Dual-zone camera state
  const kamarInputRef = useRef<HTMLInputElement>(null);
  const gangInputRef = useRef<HTMLInputElement>(null);
  const [analyzingZone, setAnalyzingZone] = useState<ZoneKey | null>(null);
  const [cameraFeedback, setCameraFeedback] = useState<string | null>(null);

  // Human-in-the-Loop modal state (muncul hanya setelah foto diproses)
  const [hitlOpen, setHitlOpen] = useState(false);
  const [hitlZone, setHitlZone] = useState<ZoneKey>("KAMAR");
  const [hitlNoteId, setHitlNoteId] = useState<string | null>(null);
  const [hitlItems, setHitlItems] = useState<HitlItem[]>([]);
  const [savingHitl, setSavingHitl] = useState(false);

  // 3-Step advisory interactive completion
  const [resolvedStepIndices, setResolvedStepIndices] = useState<number[]>([]);

  // Family private note
  const [userNote, setUserNote] = useState<string>(
    initialNotes[0]?.userNote || ""
  );
  const [savingNote, setSavingNote] = useState(false);
  const [noteStatusMsg, setNoteStatusMsg] = useState<string | null>(null);

  // Bottom code & security actions
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [revokingDevices, setRevokingDevices] = useState(false);
  const [securityMsg, setSecurityMsg] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  // Monitor online/offline state
  useEffect(() => {
    const syncOnline = () => setIsOnline(navigator.onLine);
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, []);

  // Hydrate offline cache & ensure session initialized
  useEffect(() => {
    let active = true;

    const hydrate = async () => {
      let cachedName = "";
      try {
        const raw = localStorage.getItem(LOCAL_STORAGE_CACHE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.household?.familyName) {
            cachedName = String(parsed.household.familyName);
            if (active) setFamilyDisplayName(cachedName);
          }
          if (!initialHousehold && parsed?.household && active) {
            setHousehold(parsed.household);
            setNotes(parsed.notes || []);
            setAdvisory(parsed.latestAdvisory || null);
            setUserNote(parsed.notes?.[0]?.userNote || "");
          }
        }
      } catch {
        // Ignore storage errors
      }

      if (initialHousehold) {
        try {
          const stepRaw = localStorage.getItem(
            `${RESOLVED_STEPS_STORAGE_PREFIX}${initialHousehold.familyCode}`
          );
          if (stepRaw && active) {
            setResolvedStepIndices(JSON.parse(stepRaw));
          }
          localStorage.setItem(
            LOCAL_STORAGE_CACHE_KEY,
            JSON.stringify({
              household: {
                ...initialHousehold,
                familyName: cachedName || initialHousehold.familyName,
              },
              notes: initialNotes,
              latestAdvisory: initialAdvisory,
              updatedAt: new Date().toISOString(),
            })
          );
        } catch {
          // Ignore
        }
        if (active) setBootLoading(false);
        return;
      }

      // Fallback: initialize household via API when no cookie existed yet
      try {
        const res = await fetch("/api/household/init", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
        const data = await res.json();
        if (data?.household && active) {
          setHousehold(data.household);
          setNotes(data.notes || []);
          setAdvisory(data.latestAdvisory || null);
          setUserNote(data.notes?.[0]?.userNote || "");
          try {
            const stepRaw = localStorage.getItem(
              `${RESOLVED_STEPS_STORAGE_PREFIX}${data.household.familyCode}`
            );
            if (stepRaw) setResolvedStepIndices(JSON.parse(stepRaw));
            localStorage.setItem(
              LOCAL_STORAGE_CACHE_KEY,
              JSON.stringify({
                household: {
                  ...data.household,
                  familyName: cachedName || data.household.familyName,
                },
                notes: data.notes || [],
                latestAdvisory: data.latestAdvisory || null,
                updatedAt: new Date().toISOString(),
              })
            );
          } catch {
            // Ignore
          }
        }
      } catch {
        // Keep offline cache if network unavailable
      } finally {
        if (active) setBootLoading(false);
      }
    };

    void Promise.resolve().then(hydrate);
    return () => {
      active = false;
    };
  }, [initialHousehold, initialNotes, initialAdvisory]);

  // Escape key closes HITL modal
  useEffect(() => {
    if (!hitlOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setHitlOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [hitlOpen]);

  const priorityActions = (
    advisory?.priorityActions?.length
      ? advisory.priorityActions
      : getDefaultActions(household?.vulnerabilityType || "KURSI_RODA")
  ).slice(0, 3);

  const resolvedCount = resolvedStepIndices.filter(
    (idx) => idx >= 0 && idx < priorityActions.length
  ).length;

  const baseScore = household?.latestScore ?? 68;
  const displayedScore = Math.max(
    12,
    baseScore - resolvedCount * Math.round(baseScore / Math.max(priorityActions.length + 1, 3))
  );
  const risk = getRiskAppearance(displayedScore);

  const hasCheckedKamar = notes.some(
    (n) => n.zone === "KAMAR" || n.zone === "ZONE_INDOOR"
  );
  const hasCheckedGang = notes.some(
    (n) => n.zone === "GANG" || n.zone === "ZONE_OUTDOOR"
  );

  const persistOfflineCache = (
    nextHousehold: WargaHousehold | null,
    nextNotes: WargaCaptureNote[],
    nextAdvisory: WargaAdvisory | null
  ) => {
    if (!nextHousehold) return;
    try {
      localStorage.setItem(
        LOCAL_STORAGE_CACHE_KEY,
        JSON.stringify({
          household: {
            ...nextHousehold,
            familyName: familyDisplayName || nextHousehold.familyName,
          },
          notes: nextNotes,
          latestAdvisory: nextAdvisory,
          updatedAt: new Date().toISOString(),
        })
      );
    } catch {
      // Ignore storage quota
    }
  };

  const handleZonePhotoSelected = async (
    zone: ZoneKey,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !household) return;

    setAnalyzingZone(zone);
    setCameraFeedback(null);

    try {
      const compressedDataUrl = await compressImageToDataUrl(file);
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          zone1_indoor_image: compressedDataUrl,
          zone2_outdoor_image: zone === "GANG" ? compressedDataUrl : null,
          vulnerable_category: mapVulnerabilityToCategory(
            household.vulnerabilityType
          ),
          healthy_helpers_count: household.companionCount ?? 1,
          resident_name: familyDisplayName || `Rumah ${household.familyCode}`,
          neighborhood_id: household.rtCode || "RT05-RW02",
          household_id: household.id,
          family_code: household.familyCode,
          street_address: household.streetAddress || "Jl. Ketintang Baru",
          user_note: userNote.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setCameraFeedback(
          data?.error ||
            "Gagal memeriksa foto. Pastikan koneksi stabil lalu coba lagi."
        );
        setAnalyzingZone(null);
        return;
      }

      const rawHazards: Array<{
        hazard_code?: string;
        visual_evidence?: string;
      }> = data?.detected_hazards || data?.confirmed_hazards || [];

      const mappedItems: HitlItem[] =
        rawHazards.length > 0
          ? rawHazards.map((h) => {
              const cat = h.hazard_code
                ? getHazardByCode(h.hazard_code)
                : undefined;
              return {
                code: h.hazard_code || "HAZ_IN_FLOOR_CLUTTER",
                label:
                  cat?.name_id ||
                  h.visual_evidence ||
                  "Hambatan jalur evakuasi terdeteksi",
                evidence: h.visual_evidence || cat?.official_mitigation || "",
                checked: true,
              };
            })
          : Object.values(HAZARD_CATALOG)
              .filter((item) =>
                zone === "KAMAR"
                  ? item.zone === "ZONE_INDOOR"
                  : item.zone === "ZONE_OUTDOOR"
              )
              .slice(0, 3)
              .map((cat) => ({
                code: cat.code,
                label: cat.name_id,
                evidence: cat.official_mitigation,
                checked: true,
              }));

      if (data?.saved_note) {
        const savedNote: WargaCaptureNote = {
          ...data.saved_note,
          zone,
        };
        const nextNotes = [
          savedNote,
          ...notes.filter((n) => n.id !== savedNote.id),
        ];
        setNotes(nextNotes);
        setHitlNoteId(savedNote.id);
      } else {
        setHitlNoteId(notes[0]?.id || null);
      }

      if (data?.personal_advisory) {
        const nextAdv: WargaAdvisory = {
          id: data.personal_advisory.id || `adv-${Date.now()}`,
          personalMessage:
            data.personal_advisory.personalMessage ||
            data.personal_advisory.personal_message ||
            "",
          priorityActions:
            data.personal_advisory.priorityActions ||
            data.personal_advisory.priority_actions ||
            priorityActions,
          createdAt: new Date().toISOString(),
        };
        setAdvisory(nextAdv);
        setResolvedStepIndices([]);
        try {
          localStorage.removeItem(
            `${RESOLVED_STEPS_STORAGE_PREFIX}${household.familyCode}`
          );
        } catch {
          // Ignore
        }
      }

      setHitlZone(zone);
      setHitlItems(mappedItems);
      setHitlOpen(true);
    } catch {
      setCameraFeedback(
        "Koneksi sedang putus. Pemeriksaan foto membutuhkan sinyal internet, namun panduan aman tetap bisa dibaca."
      );
    } finally {
      setAnalyzingZone(null);
    }
  };

  const handleToggleHitlItem = (index: number) => {
    setHitlItems((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, checked: !item.checked } : item
      )
    );
  };

  const handleSaveHitlVerification = async () => {
    if (!household) return;
    setSavingHitl(true);

    const confirmedCount = hitlItems.filter((i) => i.checked).length;
    const baseVulnScore =
      household.vulnerabilityType === "KURSI_RODA" ||
      household.vulnerabilityType === "BEDRIDDEN"
        ? 38
        : 22;
    const calculatedScore = Math.min(
      95,
      Math.max(15, baseVulnScore + confirmedCount * 18)
    );

    const nextHousehold: WargaHousehold = {
      ...household,
      latestScore: calculatedScore,
    };
    setHousehold(nextHousehold);

    const targetNoteId = hitlNoteId || notes[0]?.id;
    let nextNotes = notes;

    if (targetNoteId) {
      nextNotes = notes.map((n) =>
        n.id === targetNoteId
          ? {
              ...n,
              zone: hitlZone,
              scoreAfter: calculatedScore,
              isResolved: confirmedCount === 0,
            }
          : n
      );
      setNotes(nextNotes);

      try {
        await fetch("/api/notes", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            noteId: targetNoteId,
            scoreAfter: calculatedScore,
            isResolved: confirmedCount === 0,
          }),
        });
      } catch {
        // Offline-safe
      }
    }

    persistOfflineCache(nextHousehold, nextNotes, advisory);
    setSavingHitl(false);
    setHitlOpen(false);
    setCameraFeedback(
      `Pemeriksaan ${
        hitlZone === "KAMAR" ? "Kamar Tidur" : "Pintu & Akses Gang"
      } tersimpan. Foto sudah dihapus otomatis.`
    );
  };

  const handleToggleStepResolved = async (stepIndex: number) => {
    if (!household) return;

    const alreadyDone = resolvedStepIndices.includes(stepIndex);
    const nextResolved = alreadyDone
      ? resolvedStepIndices.filter((i) => i !== stepIndex)
      : [...resolvedStepIndices, stepIndex];

    setResolvedStepIndices(nextResolved);
    try {
      localStorage.setItem(
        `${RESOLVED_STEPS_STORAGE_PREFIX}${household.familyCode}`,
        JSON.stringify(nextResolved)
      );
    } catch {
      // Ignore
    }

    const nextScore = Math.max(
      12,
      baseScore -
        nextResolved.length *
          Math.round(baseScore / Math.max(priorityActions.length + 1, 3))
    );
    const allDone = nextResolved.length >= priorityActions.length;

    const latestNote = notes[0];
    if (latestNote) {
      const nextNotes = notes.map((n, idx) =>
        idx === 0
          ? { ...n, scoreAfter: nextScore, isResolved: allDone }
          : n
      );
      setNotes(nextNotes);
      persistOfflineCache(household, nextNotes, advisory);

      if (isOnline) {
        try {
          await fetch("/api/notes", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              noteId: latestNote.id,
              scoreAfter: nextScore,
              isResolved: allDone,
            }),
          });
        } catch {
          // Offline-safe
        }
      }
    }
  };

  const handleSaveUserNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNote(true);
    setNoteStatusMsg(null);

    const latestNote = notes[0];
    if (latestNote) {
      const nextNotes = notes.map((n, idx) =>
        idx === 0 ? { ...n, userNote: userNote.trim() } : n
      );
      setNotes(nextNotes);
      persistOfflineCache(household, nextNotes, advisory);

      if (isOnline) {
        try {
          await fetch("/api/notes", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              noteId: latestNote.id,
              userNote: userNote.trim(),
            }),
          });
        } catch {
          // Saved offline
        }
      }
    }

    setSavingNote(false);
    setNoteStatusMsg("Catatan pribadi keluarga tersimpan aman.");
    setTimeout(() => setNoteStatusMsg(null), 3500);
  };

  const handleCopyCode = async () => {
    if (!household?.familyCode) return;
    try {
      await navigator.clipboard.writeText(household.familyCode);
    } catch {
      // Ignore
    }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleShareWhatsApp = () => {
    if (!household?.familyCode) return;
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://sikawal.id";
    const text = [
      `Kode Rumah SIKAWAL ${familyDisplayName || "Keluarga"}:`,
      `*${household.familyCode}*`,
      `Alamat: ${household.streetAddress || "-"} (${household.rtCode})`,
      "",
      `Buka panduan aman rumah dari HP lain di ${origin}/login`,
    ].join("\n");
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleRevokeOtherDevices = async () => {
    if (!household?.id) return;
    setRevokingDevices(true);
    setSecurityMsg(null);
    try {
      const res = await fetch("/api/household/revoke-devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ householdId: household.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setSecurityMsg(
          data.message ||
            "Semua perangkat lain berhasil dikeluarkan. Hanya HP ini yang aktif."
        );
      } else {
        setSecurityMsg(data.error || "Gagal mengeluarkan perangkat lain.");
      }
    } catch {
      setSecurityMsg("Koneksi putus. Coba lagi saat internet kembali aktif.");
    } finally {
      setRevokingDevices(false);
      setConfirmRevoke(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/warga-logout", { method: "POST" });
      localStorage.removeItem(LOCAL_STORAGE_CACHE_KEY);
    } catch {
      // Ignore
    }
    router.push("/login");
    router.refresh();
  };

  const greetingTitle =
    familyDisplayName ||
    (household?.familyCode
      ? `Keluarga ${household.familyCode}`
      : "Keluarga Siaga");

  return (
    <div
      className="min-h-screen text-[#1C1A27] text-[18px] leading-[1.6]"
      style={{
        fontFamily: 'var(--font-atkinson), system-ui, sans-serif',
        background: "linear-gradient(#ECE8FF 0%, #FBFBFB 240px, #FBFBFB 100%)",
      }}
    >
      {/* 1. Header Ringkas & Status Luring */}
      <header className="sticky top-0 z-40 bg-[#FBFBFB] border-b border-[#E4E2F2]">
        <div className="max-w-[420px] lg:max-w-[1120px] mx-auto px-4 lg:px-6 py-3 lg:h-[78px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden shrink-0">
              <SikawalLogo variant="compact" />
            </span>
            <span className="hidden lg:inline-flex shrink-0">
              <SikawalLogo variant="horizontal" showSubtitle={false} />
            </span>
            <span
              className="hidden lg:block h-7 w-px bg-[#E4E2F2]"
              aria-hidden="true"
            />
            <div className="min-w-0 lg:flex lg:items-center lg:gap-3">
              <p className="text-[16px] lg:text-[18px] font-bold text-[#1C1A27] truncate leading-tight">
                {greetingTitle}
              </p>
              {isOnline ? (
                <span className="inline-flex items-center gap-1 mt-0.5 lg:mt-0 lg:px-3 lg:py-1 lg:rounded-full lg:bg-[#ECF7EE] lg:border lg:border-[#B7E0C0] text-[13px] lg:text-[14px] font-bold text-[#166534] shrink-0">
                  <MaterialIcon name="offline_pin" className="text-[16px]" />
                  Siap Tanpa Sinyal
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 mt-0.5 lg:mt-0 lg:px-3 lg:py-1 lg:rounded-full lg:bg-[#FEF3C7] lg:border lg:border-[#D97706] text-[13px] lg:text-[14px] font-bold text-[#92400E] shrink-0">
                  <MaterialIcon name="wifi_off" className="text-[16px]" />
                  Mode Luring Aktif
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="min-h-[48px] px-4 text-[15px] lg:text-[16px] font-bold text-[#474553] hover:text-[#DC2626] hover:bg-[#FEE2E2]/50 rounded-full cursor-pointer shrink-0 transition-colors focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
          >
            {loggingOut ? "Keluar..." : "Keluar"}
          </button>
        </div>

        {/* Bilah Peringatan Jelas Saat Internet Putus */}
        {!isOnline && (
          <div
            role="status"
            className="bg-[#FEF3C7] border-t border-[#D97706] px-4 lg:px-6 py-2.5"
          >
            <p className="max-w-[420px] lg:max-w-[1120px] mx-auto text-[15px] lg:text-[16px] font-bold text-[#92400E] flex items-center gap-2">
              <MaterialIcon name="wifi_off" className="text-[20px] shrink-0" />
              <span>
                Internet sedang putus. Panduan aman &amp; catatan rumah tetap
                bisa dibaca tanpa sinyal.
              </span>
            </p>
          </div>
        )}
      </header>

      <main className="max-w-[420px] lg:max-w-[1120px] mx-auto px-4 lg:px-6 py-6 lg:py-8 pb-16">
        {bootLoading ? (
          <div className="bg-white rounded-[22px] border border-[#E4E2F2] p-8 text-center text-[#474553]">
            Memuat data kesiapsiagaan rumah Anda...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-start">
            {/* KOLOM UTAMA (KIRI DI DESKTOP): Status, Kamera 2 Zona, Panduan 3 Langkah */}
            <div className="lg:col-span-7 space-y-6">
              {/* 2. Kartu Status Kesiapsiagaan Rumah (Paling Utama) */}
              <section
                aria-labelledby="status-rumah-heading"
                className="bg-white rounded-[24px] border border-[#E4E2F2] p-6 lg:p-7 shadow-[0_16px_36px_rgba(60,40,160,0.08)] space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h1
                      id="status-rumah-heading"
                      className="text-[16px] lg:text-[18px] font-bold text-[#474553]"
                    >
                      Status Kesiapsiagaan Rumah
                    </h1>
                    <div className="flex items-baseline gap-1.5 mt-1">
                      <span
                        className={`text-[48px] lg:text-[56px] font-extrabold leading-none tabular-nums ${risk.scoreClass}`}
                      >
                        {displayedScore}
                      </span>
                      <span className="text-[18px] lg:text-[20px] font-bold text-[#474553]">
                        / 100
                      </span>
                    </div>
                  </div>

                  <span
                    aria-live="polite"
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-[15px] lg:text-[16px] font-bold ${risk.badgeClass}`}
                  >
                    <MaterialIcon name={risk.icon} className="text-[20px]" />
                    <span>{risk.label}</span>
                  </span>
                </div>

                {/* Progres Before-After */}
                <div className="space-y-2 pt-1">
                  <div className="h-3.5 rounded-full bg-[#EBE5F8] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${risk.barClass}`}
                      style={{
                        width: `${Math.min(100, Math.max(8, displayedScore))}%`,
                      }}
                    />
                  </div>
                  <p
                    aria-live="polite"
                    className="text-[16px] lg:text-[17px] font-semibold text-[#1C1A27] flex items-center gap-1.5"
                  >
                    <MaterialIcon
                      name="task_alt"
                      className="text-[20px] text-[#166534]"
                    />
                    <span>
                      {resolvedCount} dari {priorityActions.length} temuan sudah
                      dirapikan
                    </span>
                  </p>
                </div>
              </section>

              {/* 3. Modul Cek Rumah 2 Zona (Kamera Dual-Zone) */}
              <section
                aria-labelledby="cek-zona-heading"
                className="bg-white rounded-[24px] border border-[#E4E2F2] p-5 lg:p-6 space-y-4"
              >
                <div>
                  <h2
                    id="cek-zona-heading"
                    className="text-[21px] lg:text-[23px] font-bold text-[#1C1A27]"
                  >
                    Cek Rumah dengan Foto
                  </h2>
                  <p className="text-[16px] text-[#474553]">
                    Pilih salah satu zona di bawah untuk mengambil atau
                    mengunggah foto.
                  </p>
                </div>

                <input
                  ref={kamarInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => handleZonePhotoSelected("KAMAR", e)}
                  className="sr-only"
                  aria-label="Ambil foto Zona 1 Kamar Tidur"
                />
                <input
                  ref={gangInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => handleZonePhotoSelected("GANG", e)}
                  className="sr-only"
                  aria-label="Ambil foto Zona 2 Pintu dan Akses Gang"
                />

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {/* Zona 1 — Kamar Tidur */}
                  <button
                    type="button"
                    disabled={analyzingZone !== null}
                    onClick={() => kamarInputRef.current?.click()}
                    className="w-full min-h-[84px] lg:min-h-[124px] p-4 rounded-[18px] border-2 border-[#E4E2F2] hover:border-[#4330AB] bg-[#FBFBFB] hover:bg-[#F1EEFF]/50 text-left flex items-start gap-3.5 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                  >
                    <span className="w-12 h-12 rounded-2xl bg-[#E4DFFF] text-[#4330AB] grid place-items-center shrink-0 mt-0.5">
                      <MaterialIcon name="bed" className="text-[26px]" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-bold text-[18px] text-[#1C1A27]">
                          Zona 1: Kamar Tidur
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[13px] font-bold border ${
                            hasCheckedKamar
                              ? "bg-[#ECF7EE] text-[#166534] border-[#B7E0C0]"
                              : "bg-[#F1EEFF] text-[#4330AB] border-[#E4E2F2]"
                          }`}
                        >
                          {analyzingZone === "KAMAR"
                            ? "Memeriksa..."
                            : hasCheckedKamar
                            ? "Sudah Dicek"
                            : "Belum Dicek"}
                        </span>
                      </div>
                      <p className="text-[15px] text-[#474553] mt-1 leading-snug">
                        Potret kasur, lemari tinggi, atau benda berisiko jatuh.
                      </p>
                    </div>
                  </button>

                  {/* Zona 2 — Pintu & Akses Gang */}
                  <button
                    type="button"
                    disabled={analyzingZone !== null}
                    onClick={() => gangInputRef.current?.click()}
                    className="w-full min-h-[84px] lg:min-h-[124px] p-4 rounded-[18px] border-2 border-[#E4E2F2] hover:border-[#4330AB] bg-[#FBFBFB] hover:bg-[#F1EEFF]/50 text-left flex items-start gap-3.5 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                  >
                    <span className="w-12 h-12 rounded-2xl bg-[#E4DFFF] text-[#4330AB] grid place-items-center shrink-0 mt-0.5">
                      <MaterialIcon name="door_front" className="text-[26px]" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-bold text-[18px] text-[#1C1A27]">
                          Zona 2: Pintu &amp; Akses Gang
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[13px] font-bold border ${
                            hasCheckedGang
                              ? "bg-[#ECF7EE] text-[#166534] border-[#B7E0C0]"
                              : "bg-[#F1EEFF] text-[#4330AB] border-[#E4E2F2]"
                          }`}
                        >
                          {analyzingZone === "GANG"
                            ? "Memeriksa..."
                            : hasCheckedGang
                            ? "Sudah Dicek"
                            : "Belum Dicek"}
                        </span>
                      </div>
                      <p className="text-[15px] text-[#474553] mt-1 leading-snug">
                        Cek lebar jalur minimal 90 cm, undakan, atau got
                        terbuka.
                      </p>
                    </div>
                  </button>
                </div>

                {cameraFeedback && (
                  <div
                    role="status"
                    className="p-3.5 rounded-[14px] bg-[#ECF7EE] border border-[#B7E0C0] text-[#166534] text-[15px] font-bold"
                  >
                    {cameraFeedback}
                  </div>
                )}

                {/* Jaminan Privasi */}
                <p className="text-[15px] text-[#166534] bg-[#ECF7EE] border border-[#B7E0C0] rounded-[14px] px-4 py-2.5 flex items-start gap-2 font-semibold">
                  <MaterialIcon
                    name="verified_user"
                    className="text-[20px] shrink-0 mt-0.5"
                  />
                  <span>
                    Foto langsung dihapus otomatis setelah diperiksa, tidak
                    disimpan di server.
                  </span>
                </p>
              </section>

              {/* 5. Kartu Panduan Aman 3 Langkah (PersonalAdvisory — Offline-Ready) */}
              <section
                aria-labelledby="panduan-aman-heading"
                className="bg-white rounded-[24px] border border-[#E4E2F2] p-5 lg:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2
                    id="panduan-aman-heading"
                    className="text-[21px] lg:text-[23px] font-bold text-[#1C1A27]"
                  >
                    Panduan Aman 3 Langkah
                  </h2>
                  <span className="px-3 py-1 rounded-full bg-[#F1EEFF] text-[#4330AB] text-[14px] font-bold">
                    Bisa Tanpa Sinyal
                  </span>
                </div>

                {advisory?.personalMessage && (
                  <p className="text-[16px] text-[#474553]">
                    {advisory.personalMessage}
                  </p>
                )}

                <div className="space-y-3.5">
                  {priorityActions.map((action, index) => {
                    const isDone = resolvedStepIndices.includes(index);
                    return (
                      <div
                        key={index}
                        className={`p-4 lg:p-5 rounded-[18px] border-2 space-y-3 transition-colors ${
                          isDone
                            ? "bg-[#ECF7EE] border-[#166534]"
                            : "bg-[#FBFBFB] border-[#E4E2F2]"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`w-8 h-8 rounded-full font-bold text-[15px] grid place-items-center shrink-0 mt-0.5 ${
                              isDone
                                ? "bg-[#166534] text-white"
                                : "bg-[#4330AB] text-white"
                            }`}
                          >
                            {isDone ? (
                              <MaterialIcon
                                name="check"
                                className="text-[18px]"
                              />
                            ) : (
                              index + 1
                            )}
                          </span>
                          <p className="text-[17px] text-[#1C1A27] font-medium leading-snug">
                            {action}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleStepResolved(index)}
                          className={`w-full lg:w-auto lg:min-w-[260px] h-14 px-5 rounded-full font-bold text-[17px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px] ${
                            isDone
                              ? "bg-[#166534] text-white hover:bg-[#14532d]"
                              : "bg-white border-2 border-[#4330AB] text-[#4330AB] hover:bg-[#F1EEFF]"
                          }`}
                        >
                          <MaterialIcon
                            name={
                              isDone ? "check_circle" : "radio_button_unchecked"
                            }
                            className="text-[22px]"
                          />
                          <span>
                            {isDone
                              ? "Sudah Dirapikan"
                              : "Tandai Sudah Dirapikan"}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* KOLOM PENDAMPING (KANAN DI DESKTOP): Catatan Keluarga, Riwayat, Kode & Keamanan */}
            <div className="lg:col-span-5 space-y-6">
              {/* 6. Kotak Catatan Pribadi Keluarga (userNote) */}
              <section
                aria-labelledby="catatan-keluarga-heading"
                className="bg-white rounded-[24px] border border-[#E4E2F2] p-5 lg:p-6 space-y-3.5"
              >
                <h2
                  id="catatan-keluarga-heading"
                  className="text-[21px] font-bold text-[#1C1A27]"
                >
                  Catatan Pribadi Keluarga
                </h2>

                <div className="inline-flex items-start gap-2 px-3.5 py-2 rounded-[14px] bg-[#ECF7EE] border border-[#B7E0C0] text-[#166534] text-[14px] font-bold">
                  <MaterialIcon
                    name="lock"
                    className="text-[18px] shrink-0 mt-0.5"
                  />
                  <span>
                    Hanya bisa dilihat keluarga Anda, tidak terlihat oleh RT
                    atau BPBD.
                  </span>
                </div>

                <form onSubmit={handleSaveUserNote} className="space-y-3">
                  <label htmlFor="warga-user-note" className="sr-only">
                    Catatan Pribadi Keluarga
                  </label>
                  <textarea
                    id="warga-user-note"
                    rows={3}
                    value={userNote}
                    onChange={(e) => setUserNote(e.target.value)}
                    placeholder="Contoh: Kursi roda lipat di balik pintu depan, obat rutin di laci atas."
                    className="w-full p-4 rounded-[16px] border border-[#C9C4D5] bg-[#FBFBFB] text-[17px] text-[#1C1A27] placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                  />

                  {noteStatusMsg && (
                    <p
                      role="status"
                      className="text-[15px] font-bold text-[#166534]"
                    >
                      {noteStatusMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={savingNote}
                    className="w-full h-14 px-6 rounded-full bg-[#A21CAD] hover:bg-[#7E008A] disabled:opacity-60 text-white font-bold text-[18px] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
                  >
                    {savingNote ? "Menyimpan..." : "Simpan Catatan"}
                  </button>
                </form>
              </section>

              {/* 8. Riwayat Pemeriksaan Singkat (CaptureNote) */}
              {notes.length > 0 && (
                <section
                  aria-labelledby="riwayat-heading"
                  className="bg-white rounded-[24px] border border-[#E4E2F2] p-5 lg:p-6 space-y-3.5"
                >
                  <h2
                    id="riwayat-heading"
                    className="text-[21px] font-bold text-[#1C1A27]"
                  >
                    Riwayat Pemeriksaan Singkat
                  </h2>
                  <ul className="space-y-2.5">
                    {notes.slice(0, 3).map((item) => {
                      const zoneLabel =
                        item.zone === "GANG" || item.zone === "ZONE_OUTDOOR"
                          ? "Pintu & Akses Gang"
                          : "Kamar Tidur";
                      const afterScore = item.scoreAfter ?? item.scoreBefore;
                      return (
                        <li
                          key={item.id}
                          className="p-3.5 rounded-[16px] bg-[#FBFBFB] border border-[#E4E2F2] flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-bold text-[16px] text-[#1C1A27]">
                              {zoneLabel}
                            </p>
                            <p className="text-[14px] text-[#474553]">
                              {formatDateId(item.createdAt)}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="inline-flex items-center gap-1 font-mono font-bold text-[16px] text-[#4330AB]">
                              {item.scoreBefore}
                              <MaterialIcon
                                name="arrow_forward"
                                className="text-[16px]"
                              />
                              {afterScore}
                            </span>
                            <span className="block text-[13px] font-bold text-[#166534]">
                              {item.isResolved ? "Sudah Aman" : "Tercatat"}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {/* 7. Kartu Kode Rumah & Keamanan Perangkat (Bagian Bawah) */}
              {household && (
                <section
                  aria-labelledby="kode-rumah-heading"
                  className="bg-[#F1EEFF] rounded-[24px] border border-[#E4E2F2] p-5 lg:p-6 space-y-4"
                >
                  <div>
                    <h2
                      id="kode-rumah-heading"
                      className="text-[16px] font-bold text-[#4330AB]"
                    >
                      Kode Rumah &amp; Keamanan Perangkat
                    </h2>
                    <p className="font-mono text-[32px] font-extrabold tracking-wider text-[#1C1A27] mt-1">
                      {household.familyCode}
                    </p>
                    <p className="text-[16px] text-[#474553]">
                      {household.rtCode} &bull;{" "}
                      {formatKelurahanLabel(household.kelurahanCode)}
                    </p>
                    {household.streetAddress && (
                      <p className="text-[15px] text-[#474553]">
                        {household.streetAddress}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="w-full h-14 px-5 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[17px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                    >
                      <MaterialIcon
                        name={copiedCode ? "check" : "content_copy"}
                        className="text-[20px]"
                      />
                      <span>
                        {copiedCode ? "Kode Tersalin" : "Salin Kode"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleShareWhatsApp}
                      className="w-full h-14 px-5 rounded-full border-2 border-[#166534] bg-[#ECF7EE] hover:bg-[#dcf2e1] text-[#166534] font-bold text-[17px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                    >
                      <MaterialIcon name="share" className="text-[20px]" />
                      <span>Kirim ke WhatsApp Keluarga</span>
                    </button>
                  </div>

                  {/* Tombol Keamanan Terpisah di Paling Bawah */}
                  <div className="pt-4 border-t border-dashed border-[#C9C4D5] space-y-3">
                    {securityMsg && (
                      <p
                        role="status"
                        className="p-3 rounded-[14px] bg-white border border-[#E4E2F2] text-[15px] font-bold text-[#1C1A27]"
                      >
                        {securityMsg}
                      </p>
                    )}

                    {!confirmRevoke ? (
                      <button
                        type="button"
                        onClick={() => setConfirmRevoke(true)}
                        className="w-full h-14 px-5 rounded-full border border-[#DC2626] bg-white hover:bg-[#FEE2E2] text-[#991B1B] font-bold text-[16px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                      >
                        <MaterialIcon
                          name="devices_off"
                          className="text-[20px]"
                        />
                        <span>Keluarkan Semua Perangkat Lain</span>
                      </button>
                    ) : (
                      <div className="p-4 rounded-[16px] bg-white border border-[#DC2626] space-y-3">
                        <p className="text-[15px] font-bold text-[#991B1B]">
                          Yakin ingin mengeluarkan semua HP pendamping lain?
                          Hanya HP ini yang tetap masuk.
                        </p>
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => setConfirmRevoke(false)}
                            className="h-12 rounded-full border border-[#4330AB] bg-white text-[#4330AB] font-bold text-[16px] cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            disabled={revokingDevices}
                            onClick={handleRevokeOtherDevices}
                            className="h-12 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-[16px] cursor-pointer"
                          >
                            {revokingDevices ? "Memproses..." : "Ya, Keluarkan"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>
          </div>
        )}
      </main>

      {/* 4. Panel Verifikasi Temuan (Human-in-the-Loop — Modal Khusus Setelah Foto Diproses) */}
      {hitlOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="hitl-modal-title"
          className="fixed inset-0 z-50 bg-[#1C1A27]/65 flex items-end sm:items-center justify-center p-4"
        >
          <div className="w-full max-w-[420px] sm:max-w-[540px] max-h-[90vh] overflow-y-auto bg-white rounded-[24px] border border-[#E4E2F2] p-6 lg:p-7 space-y-5 shadow-2xl">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECF7EE] text-[#166534] border border-[#B7E0C0] text-[13px] font-bold">
                <MaterialIcon name="delete_sweep" className="text-[16px]" />
                Foto sudah dihapus otomatis
              </span>
              <h2
                id="hitl-modal-title"
                className="text-[22px] font-bold text-[#1C1A27] pt-1"
              >
                Cek Ulang Temuan{" "}
                {hitlZone === "KAMAR" ? "Kamar Tidur" : "Pintu & Gang"}
              </h2>
              <p className="text-[16px] text-[#474553]">
                Centang temuan yang memang ada di rumah Anda. Lepas centang jika
                keliru.
              </p>
            </div>

            <div className="space-y-3">
              {hitlItems.map((item, index) => (
                <label
                  key={item.code + index}
                  className={`p-3.5 rounded-[16px] border-2 flex items-start gap-3 cursor-pointer transition-colors ${
                    item.checked
                      ? "border-[#4330AB] bg-[#F1EEFF]/70"
                      : "border-[#E4E2F2] bg-[#FBFBFB]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => handleToggleHitlItem(index)}
                    className="sr-only"
                  />
                  <span
                    className={`w-12 h-12 rounded-[14px] border-2 grid place-items-center shrink-0 transition-colors ${
                      item.checked
                        ? "bg-[#4330AB] border-[#4330AB] text-white"
                        : "bg-white border-[#C9C4D5] text-transparent"
                    }`}
                  >
                    <MaterialIcon name="check" className="text-[26px]" />
                  </span>
                  <div className="flex-1 min-w-0 pt-0.5">
                    <span className="block font-bold text-[17px] text-[#1C1A27] leading-snug">
                      {item.label}
                    </span>
                    {item.evidence && (
                      <span className="block text-[15px] text-[#474553] mt-0.5 leading-snug">
                        {item.evidence}
                      </span>
                    )}
                  </div>
                </label>
              ))}
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={savingHitl}
                onClick={handleSaveHitlVerification}
                className="w-full h-14 px-6 rounded-full bg-[#A21CAD] hover:bg-[#7E008A] disabled:opacity-60 text-white font-bold text-[18px] cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[3px]"
              >
                {savingHitl ? "Menyimpan..." : "Simpan & Hitung Skor"}
              </button>
              <button
                type="button"
                onClick={() => setHitlOpen(false)}
                className="w-full h-12 rounded-full border border-[#E4E2F2] bg-white text-[#474553] font-bold text-[16px] cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
