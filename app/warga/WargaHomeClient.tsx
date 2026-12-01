// app/warga/WargaHomeClient.tsx
"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { HAZARD_CATALOG, getHazardByCode } from "@/lib/hazard-catalog";
import {
  DashboardLayout,
  type DashboardNavItem,
} from "@/components/dashboard/DashboardLayout";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import { DashboardWidget } from "@/components/dashboard/DashboardWidget";
import {
  ActivityList,
  type ActivityItem,
} from "@/components/dashboard/ActivityList";
import { MaterialIcon } from "@/components/dashboard/MaterialIcon";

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

function getRiskAppearance(score: number) {
  if (score >= 65) {
    return {
      label: "Perlu Segera Dirapikan",
      tone: "danger" as const,
      icon: "warning",
      barClass: "bg-[#DC2626]",
    };
  }
  if (score >= 35) {
    return {
      label: "Waspada",
      tone: "warning" as const,
      icon: "info",
      barClass: "bg-[#D97706]",
    };
  }
  return {
    label: "Rumah Sudah Aman",
    tone: "safe" as const,
    icon: "check_circle",
    barClass: "bg-[#166534]",
  };
}

function formatKelurahanLabel(code?: string) {
  if (!code) return "Kel. Ketintang";
  const cleaned = code.replace(/^KEL-/i, "").replace(/-/g, " ").toLowerCase();
  return "Kel. " + cleaned.replace(/\b\w/g, (ch) => ch.toUpperCase());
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
  const [searchQuery, setSearchQuery] = useState("");
  const [activeNav, setActiveNav] = useState("ringkasan");

  const [isOnline, setIsOnline] = useState(true);
  const [bootLoading, setBootLoading] = useState(!initialHousehold);

  // Dual-zone camera state
  const kamarInputRef = useRef<HTMLInputElement>(null);
  const gangInputRef = useRef<HTMLInputElement>(null);
  const [analyzingZone, setAnalyzingZone] = useState<ZoneKey | null>(null);
  const [cameraFeedback, setCameraFeedback] = useState<string | null>(null);

  // Human-in-the-Loop modal state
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
          } catch {
            // Ignore
          }
        }
      } catch {
        // Offline cache fallback
      } finally {
        if (active) setBootLoading(false);
      }
    };

    void Promise.resolve().then(hydrate);
    return () => {
      active = false;
    };
  }, [initialHousehold, initialNotes, initialAdvisory]);

  useEffect(() => {
    if (!hitlOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setHitlOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [hitlOpen]);

  const priorityActions = useMemo(
    () =>
      (advisory?.priorityActions?.length
        ? advisory.priorityActions
        : getDefaultActions(household?.vulnerabilityType || "KURSI_RODA")
      ).slice(0, 3),
    [advisory, household]
  );

  const resolvedCount = resolvedStepIndices.filter(
    (idx) => idx >= 0 && idx < priorityActions.length
  ).length;

  const baseScore = household?.latestScore ?? 68;
  const displayedScore = Math.max(
    12,
    baseScore -
      resolvedCount * Math.round(baseScore / Math.max(priorityActions.length + 1, 3))
  );
  const risk = getRiskAppearance(displayedScore);

  const hasCheckedKamar = notes.some(
    (n) => n.zone === "KAMAR" || n.zone === "ZONE_INDOOR"
  );
  const hasCheckedGang = notes.some(
    (n) => n.zone === "GANG" || n.zone === "ZONE_OUTDOOR"
  );
  const checkedZonesCount = (hasCheckedKamar ? 1 : 0) + (hasCheckedGang ? 1 : 0);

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
        idx === 0 ? { ...n, scoreAfter: nextScore, isResolved: allDone } : n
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

  const initials = greetingTitle
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  const scrollToSection = (id: string) => {
    setActiveNav(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  const navItems: DashboardNavItem[] = [
    {
      id: "ringkasan",
      label: "Ringkasan Rumah",
      icon: "dashboard",
      active: activeNav === "ringkasan",
      onClick: () => scrollToSection("ringkasan"),
    },
    {
      id: "cek-foto",
      label: "Cek Foto AI",
      icon: "photo_camera",
      active: activeNav === "cek-foto",
      onClick: () => scrollToSection("cek-foto"),
    },
    {
      id: "panduan-aman",
      label: "Panduan 3 Langkah",
      icon: "checklist",
      active: activeNav === "panduan-aman",
      onClick: () => scrollToSection("panduan-aman"),
    },
    {
      id: "catatan-keluarga",
      label: "Catatan Keluarga",
      icon: "lock",
      active: activeNav === "catatan-keluarga",
      onClick: () => scrollToSection("catatan-keluarga"),
    },
    {
      id: "riwayat-kode",
      label: "Riwayat & Keamanan",
      icon: "history",
      active: activeNav === "riwayat-kode",
      onClick: () => scrollToSection("riwayat-kode"),
    },
  ];

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) =>
      `${n.zone} ${n.aiObservationNote} ${n.userNote || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [notes, searchQuery]);

  const activityItems: ActivityItem[] = filteredNotes.slice(0, 5).map((n) => {
    const isGang = n.zone === "GANG" || n.zone === "ZONE_OUTDOOR";
    const afterScore = n.scoreAfter ?? n.scoreBefore;
    return {
      id: n.id,
      title: isGang
        ? "Pemeriksaan AI — Pintu & Akses Gang"
        : "Pemeriksaan AI — Kamar Tidur",
      subtitle: formatDateId(n.createdAt),
      meta: `Skor ${n.scoreBefore} → ${afterScore}`,
      statusLabel: n.isResolved ? "Sudah Aman" : "Tercatat",
      statusTone: n.isResolved ? "safe" : "warning",
      icon: isGang ? "door_front" : "bed",
    };
  });

  return (
    <>
      <DashboardLayout
        navItems={navItems}
        userName={greetingTitle}
        userRoleLabel={`Warga • ${household?.rtCode || "RT05-RW02"}`}
        userInitials={initials || "KW"}
        searchPlaceholder="Cari panduan atau riwayat pemeriksaan..."
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        onLogout={handleLogout}
        loggingOut={loggingOut}
        statusPill={
          isOnline ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#ECF7EE] border border-[#B7E0C0] text-[#166534] text-[14px] font-bold">
              <MaterialIcon name="offline_pin" className="text-[18px]" />
              Siap Tanpa Sinyal
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FEF3C7] border border-[#D97706] text-[#92400E] text-[14px] font-bold">
              <MaterialIcon name="wifi_off" className="text-[18px]" />
              Mode Luring Aktif
            </span>
          )
        }
        topBanner={
          !isOnline ? (
            <div
              role="status"
              className="bg-[#FEF3C7] border-t border-[#D97706] px-4 sm:px-6 lg:px-8 py-2.5"
            >
              <p className="text-[15px] font-bold text-[#92400E] flex items-center gap-2">
                <MaterialIcon name="wifi_off" className="text-[20px] shrink-0" />
                <span>
                  Internet sedang putus. Panduan aman 3 langkah &amp; catatan
                  keluarga tetap bisa dibaca tanpa sinyal.
                </span>
              </p>
            </div>
          ) : undefined
        }
      >
        {/* Hidden Dual-Zone Camera Inputs */}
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

        {/* 1. Header Konten Utama */}
        <div id="ringkasan">
          <DashboardHeader
            title="Dashboard Kesiapsiagaan Rumah"
            description="Pantau skor bahaya, periksa kamar dengan AI tanpa penyimpanan foto, dan ikuti panduan aman keluarga."
            action={
              <button
                type="button"
                disabled={analyzingZone !== null}
                onClick={() => kamarInputRef.current?.click()}
                className="min-h-[48px] px-6 rounded-full bg-[#A21CAD] hover:bg-[#7E008A] disabled:opacity-60 text-white font-bold text-[16px] inline-flex items-center gap-2 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
              >
                <MaterialIcon name="photo_camera" className="text-[20px]" />
                <span>
                  {analyzingZone ? "Memeriksa Foto..." : "Mulai Cek Foto Rumah"}
                </span>
              </button>
            }
          />
        </div>

        {bootLoading ? (
          <div className="bg-white rounded-[20px] border border-[#E4E2F2] p-8 text-center text-[#474553]">
            Memuat data kesiapsiagaan rumah Anda...
          </div>
        ) : (
          <>
            {/* 2. Grid 4 Kartu Statistik Horizontal */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <StatCard
                label="Skor Risiko Rumah"
                value={displayedScore}
                unit="/ 100"
                hint={risk.label}
                icon={risk.icon}
                tone={risk.tone}
              />
              <StatCard
                label="Langkah Dirapikan"
                value={`${resolvedCount}/${priorityActions.length}`}
                hint={
                  resolvedCount === priorityActions.length
                    ? "Semua langkah tuntas"
                    : "Progres Before-After"
                }
                icon="task_alt"
                tone="safe"
              />
              <StatCard
                label="Zona Foto Diperiksa"
                value={`${checkedZonesCount}/2`}
                hint={
                  checkedZonesCount === 2
                    ? "Kamar & Gang lengkap"
                    : "Kamar Tidur & Gang"
                }
                icon="photo_camera"
                tone="primary"
              />
              <StatCard
                label="Total Analisis AI"
                value={notes.length}
                unit="riwayat"
                hint="0 foto disimpan server"
                icon="verified_user"
                tone="safe"
              />
            </div>

            {/* 3. Area Widget Tengah (Grid 12 Kolom Fleksibel) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Widget Besar Kiri: Panduan Aman 3 Langkah + Progres */}
              <DashboardWidget
                id="panduan-aman"
                title="Panduan Aman 3 Langkah"
                subtitle={
                  advisory?.personalMessage ||
                  "Tandai setiap langkah yang sudah dirapikan untuk menurunkan skor risiko rumah secara langsung."
                }
                icon="checklist"
                headerAction={
                  <span className="px-3 py-1 rounded-full bg-[#F1EEFF] text-[#4330AB] text-[13px] font-bold">
                    Bisa Tanpa Sinyal
                  </span>
                }
                className="xl:col-span-7"
              >
                <div className="space-y-4">
                  {/* Bar Progres Before-After */}
                  <div className="p-4 rounded-[16px] bg-[#FBFBFB] border border-[#E4E2F2] space-y-2">
                    <div className="flex items-center justify-between text-[15px] font-bold">
                      <span className="text-[#1C1A27]">
                        Progres Perbaikan Rumah
                      </span>
                      <span className="text-[#4330AB] tabular-nums">
                        {resolvedCount} dari {priorityActions.length} selesai
                      </span>
                    </div>
                    <div className="h-3 rounded-full bg-[#EBE5F8] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${risk.barClass}`}
                        style={{
                          width: `${Math.max(
                            10,
                            Math.round(
                              (resolvedCount /
                                Math.max(priorityActions.length, 1)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Daftar 3 Langkah */}
                  <div className="space-y-3">
                    {priorityActions.map((action, index) => {
                      const isDone = resolvedStepIndices.includes(index);
                      return (
                        <div
                          key={index}
                          className={`p-4 rounded-[16px] border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                            isDone
                              ? "bg-[#ECF7EE] border-[#166534]"
                              : "bg-[#FBFBFB] border-[#E4E2F2]"
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <span
                              className={`w-8 h-8 rounded-full font-bold text-[14px] grid place-items-center shrink-0 mt-0.5 ${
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
                            <p className="text-[16px] text-[#1C1A27] font-medium leading-snug">
                              {action}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleStepResolved(index)}
                            className={`min-h-[48px] px-4 rounded-full font-bold text-[15px] inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px] ${
                              isDone
                                ? "bg-[#166534] text-white hover:bg-[#14532d]"
                                : "bg-white border-2 border-[#4330AB] text-[#4330AB] hover:bg-[#F1EEFF]"
                            }`}
                          >
                            <MaterialIcon
                              name={
                                isDone
                                  ? "check_circle"
                                  : "radio_button_unchecked"
                              }
                              className="text-[20px]"
                            />
                            <span>
                              {isDone ? "Sudah Dirapikan" : "Tandai Dirapikan"}
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </DashboardWidget>

              {/* Widget Kanan: Aksi Cepat Cek Foto AI 2 Zona */}
              <DashboardWidget
                id="cek-foto"
                title="Cek Rumah 2 Zona (AI)"
                subtitle="Foto diperiksa langsung lalu dihapus otomatis dari server."
                icon="photo_camera"
                className="xl:col-span-5"
              >
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={analyzingZone !== null}
                    onClick={() => kamarInputRef.current?.click()}
                    className="w-full min-h-[84px] p-4 rounded-[16px] border-2 border-[#E4E2F2] hover:border-[#4330AB] bg-[#FBFBFB] hover:bg-[#F1EEFF]/50 text-left flex items-start gap-3 transition-colors cursor-pointer"
                  >
                    <span className="w-11 h-11 rounded-[12px] bg-[#E4DFFF] text-[#4330AB] grid place-items-center shrink-0 mt-0.5">
                      <MaterialIcon name="bed" className="text-[24px]" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-bold text-[17px] text-[#1C1A27]">
                          Zona 1: Kamar Tidur
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[12px] font-bold border ${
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
                      <p className="text-[14px] text-[#474553] mt-1">
                        Potret kasur, lemari tinggi, atau benda berisiko jatuh.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={analyzingZone !== null}
                    onClick={() => gangInputRef.current?.click()}
                    className="w-full min-h-[84px] p-4 rounded-[16px] border-2 border-[#E4E2F2] hover:border-[#4330AB] bg-[#FBFBFB] hover:bg-[#F1EEFF]/50 text-left flex items-start gap-3 transition-colors cursor-pointer"
                  >
                    <span className="w-11 h-11 rounded-[12px] bg-[#E4DFFF] text-[#4330AB] grid place-items-center shrink-0 mt-0.5">
                      <MaterialIcon name="door_front" className="text-[24px]" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-bold text-[17px] text-[#1C1A27]">
                          Zona 2: Pintu &amp; Akses Gang
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[12px] font-bold border ${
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
                      <p className="text-[14px] text-[#474553] mt-1">
                        Cek lebar jalur minimal 90 cm, undakan, atau got
                        terbuka.
                      </p>
                    </div>
                  </button>

                  {cameraFeedback && (
                    <div
                      role="status"
                      className="p-3 rounded-[14px] bg-[#ECF7EE] border border-[#B7E0C0] text-[#166534] text-[14px] font-bold"
                    >
                      {cameraFeedback}
                    </div>
                  )}

                  <p className="text-[14px] text-[#166534] bg-[#ECF7EE] border border-[#B7E0C0] rounded-[14px] px-3.5 py-2.5 flex items-start gap-2 font-semibold">
                    <MaterialIcon
                      name="verified_user"
                      className="text-[18px] shrink-0 mt-0.5"
                    />
                    <span>
                      Foto langsung dihapus otomatis setelah diperiksa, tidak
                      disimpan di server.
                    </span>
                  </p>
                </div>
              </DashboardWidget>
            </div>

            {/* 4. Area Bawah Dashboard: 2 Card Berdampingan */}
            <div
              id="riwayat-kode"
              className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start"
            >
              {/* Card Bawah Kiri: Riwayat Pemeriksaan AI Terbaru */}
              <DashboardWidget
                title="Riwayat Pemeriksaan AI Terbaru"
                subtitle="Perbandingan skor risiko rumah sebelum dan sesudah dirapikan."
                icon="history"
              >
                <ActivityList
                  items={activityItems}
                  emptyTitle="Belum ada riwayat pemeriksaan"
                  emptyDescription="Mulai cek foto Kamar Tidur atau Pintu & Gang untuk mencatat kesiapsiagaan rumah Anda."
                />
              </DashboardWidget>

              {/* Card Bawah Kanan: Catatan Pribadi Keluarga + Kode Rumah & Keamanan */}
              <div id="catatan-keluarga" className="space-y-6">
                <DashboardWidget
                  title="Catatan Pribadi Keluarga"
                  subtitle="Hanya bisa dilihat keluarga Anda, tidak terlihat oleh RT atau BPBD."
                  icon="lock"
                >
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
                      className="w-full p-3.5 rounded-[14px] border border-[#C9C4D5] bg-[#FBFBFB] text-[16px] text-[#1C1A27] placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                    />

                    {noteStatusMsg && (
                      <p
                        role="status"
                        className="text-[14px] font-bold text-[#166534]"
                      >
                        {noteStatusMsg}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={savingNote}
                      className="min-h-[48px] px-6 rounded-full bg-[#A21CAD] hover:bg-[#7E008A] disabled:opacity-60 text-white font-bold text-[16px] transition-colors cursor-pointer"
                    >
                      {savingNote ? "Menyimpan..." : "Simpan Catatan"}
                    </button>
                  </form>
                </DashboardWidget>

                {household && (
                  <DashboardWidget
                    title="Kode Rumah & Keamanan Perangkat"
                    subtitle={`${household.rtCode} • ${formatKelurahanLabel(
                      household.kelurahanCode
                    )}${
                      household.streetAddress
                        ? ` • ${household.streetAddress}`
                        : ""
                    }`}
                    icon="key"
                  >
                    <div className="space-y-4">
                      <div className="p-4 rounded-[16px] bg-[#F1EEFF] border border-[#E4E2F2] flex flex-wrap items-center justify-between gap-3">
                        <span className="font-mono text-[28px] font-extrabold tracking-wider text-[#4330AB]">
                          {household.familyCode}
                        </span>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={handleCopyCode}
                            className="min-h-[44px] px-4 rounded-full border-2 border-[#4330AB] bg-white hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[14px] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <MaterialIcon
                              name={copiedCode ? "check" : "content_copy"}
                              className="text-[18px]"
                            />
                            <span>{copiedCode ? "Tersalin" : "Salin Kode"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleShareWhatsApp}
                            className="min-h-[44px] px-4 rounded-full border-2 border-[#166534] bg-[#ECF7EE] hover:bg-[#dcf2e1] text-[#166534] font-bold text-[14px] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <MaterialIcon name="share" className="text-[18px]" />
                            <span>WhatsApp</span>
                          </button>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-dashed border-[#C9C4D5] space-y-2.5">
                        {securityMsg && (
                          <p
                            role="status"
                            className="p-3 rounded-[12px] bg-[#FBFBFB] border border-[#E4E2F2] text-[14px] font-bold text-[#1C1A27]"
                          >
                            {securityMsg}
                          </p>
                        )}
                        {!confirmRevoke ? (
                          <button
                            type="button"
                            onClick={() => setConfirmRevoke(true)}
                            className="w-full min-h-[48px] px-4 rounded-full border border-[#DC2626] bg-white hover:bg-[#FEE2E2] text-[#991B1B] font-bold text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <MaterialIcon
                              name="devices_off"
                              className="text-[20px]"
                            />
                            <span>Keluarkan Semua Perangkat Lain</span>
                          </button>
                        ) : (
                          <div className="p-3.5 rounded-[14px] bg-[#FEE2E2]/40 border border-[#DC2626] space-y-2.5">
                            <p className="text-[14px] font-bold text-[#991B1B]">
                              Yakin keluarkan semua HP pendamping lain? Hanya HP
                              ini yang tetap masuk.
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => setConfirmRevoke(false)}
                                className="h-11 rounded-full border border-[#4330AB] bg-white text-[#4330AB] font-bold text-[15px] cursor-pointer"
                              >
                                Batal
                              </button>
                              <button
                                type="button"
                                disabled={revokingDevices}
                                onClick={handleRevokeOtherDevices}
                                className="h-11 rounded-full bg-[#DC2626] text-white font-bold text-[15px] cursor-pointer"
                              >
                                {revokingDevices
                                  ? "Memproses..."
                                  : "Ya, Keluarkan"}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </DashboardWidget>
                )}
              </div>
            </div>
          </>
        )}
      </DashboardLayout>

      {/* Modal Verifikasi Temuan Human-in-the-Loop */}
      {hitlOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="hitl-modal-title"
          className="fixed inset-0 z-50 bg-[#1C1A27]/65 flex items-end sm:items-center justify-center p-4"
        >
          <div className="w-full max-w-[540px] max-h-[90vh] overflow-y-auto bg-white rounded-[24px] border border-[#E4E2F2] p-6 space-y-5 shadow-2xl">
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
              <p className="text-[15px] text-[#474553]">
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
                    <span className="block font-bold text-[16px] text-[#1C1A27] leading-snug">
                      {item.label}
                    </span>
                    {item.evidence && (
                      <span className="block text-[14px] text-[#474553] mt-0.5 leading-snug">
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
                className="w-full h-14 px-6 rounded-full bg-[#A21CAD] hover:bg-[#7E008A] disabled:opacity-60 text-white font-bold text-[17px] cursor-pointer"
              >
                {savingHitl ? "Menyimpan..." : "Simpan & Hitung Skor"}
              </button>
              <button
                type="button"
                onClick={() => setHitlOpen(false)}
                className="w-full h-12 rounded-full border border-[#E4E2F2] bg-white text-[#474553] font-bold text-[15px] cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
