// app/sandbox/page.tsx
"use client";

import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  VulnerableCategory,
  ConfirmedHazard,
  TriageResult,
} from "@/lib/contracts";
import {
  calculateDeterministicTriage,
  initializeConfirmedHazards,
} from "@/lib/triage-engine";
import { HAZARD_CATALOG } from "@/lib/hazard-catalog";
import {
  HouseholdRecord,
  INITIAL_SEED_HOUSEHOLDS,
} from "@/lib/seed-data";
import {
  compressImageToCanvas,
  compressVideoFrameToCanvas,
} from "@/lib/image-compress";
import type {
  HouseholdWithRelations,
  CaptureNoteModel,
  PersonalAdvisoryModel,
} from "@/lib/prisma";
import {
  Copy,
  Check,
  KeyRound,
  Camera,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  FileText,
  Users,
  ArrowLeft,
  Save,
} from "lucide-react";

type DemoRole = "WARGA" | "ADMIN_RT";

const LOCAL_STORAGE_CACHE_KEY = "kawal_ai_household_offline_cache_v1";

interface OfflineHouseholdCache {
  household: HouseholdWithRelations;
  notes: CaptureNoteModel[];
  latestAdvisory: PersonalAdvisoryModel | null;
  updatedAt: string;
}

export default function InclusiveMitigationApp() {
  // Navigation Role Switcher State (Hanya Mode Warga & Mode Admin RT)
  const [activeRole, setActiveRole] = useState<DemoRole>("WARGA");

  // Shared Multi-Household State (Untuk Dasbor Admin RT)
  const [households, setHouseholds] = useState<HouseholdRecord[]>(
    INITIAL_SEED_HOUSEHOLDS
  );
  const [rtPriorityFilter, setRtPriorityFilter] = useState<string>("ALL");
  const [dispatchedHouseholds, setDispatchedHouseholds] = useState<
    Record<string, boolean>
  >({});

  // Zero-Friction Identity ("Kode Rumah") & Longitudinal Notes State
  const [familyCode, setFamilyCode] = useState<string>("KWL-482");
  const [householdId, setHouseholdId] = useState<string>(
    "hh_default_kwl482"
  );
  const [captureNotes, setCaptureNotes] = useState<CaptureNoteModel[]>([]);
  const [personalAdvisory, setPersonalAdvisory] =
    useState<PersonalAdvisoryModel | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);
  const [savedNoteToast, setSavedNoteToast] = useState<string | null>(null);

  // UI Control untuk "Salin Kode" & "Punya Kode Rumah? Masukkan di sini"
  const [codeCopied, setCodeCopied] = useState<boolean>(false);
  const [showCodeSwitcher, setShowCodeSwitcher] = useState<boolean>(false);
  const [inputCodeValue, setInputCodeValue] = useState<string>("");
  const [loadingCodeSync, setLoadingCodeSync] = useState<boolean>(false);
  const [isOfflineCacheUsed, setIsOfflineCacheUsed] = useState<boolean>(false);

  // Input Audit State (Mode Warga)
  const [category, setCategory] = useState<VulnerableCategory>(
    "FULL_WHEELCHAIR_OR_BLIND"
  );
  const [helpersCount, setHelpersCount] = useState<number>(1);
  const [residentName, setResidentName] = useState<string>(
    "Keluarga Bpk. Sutrisno"
  );
  const [neighborhood, setNeighborhood] = useState<string>(
    "RT 04 / RW 02 - Unit 14A"
  );
  const [initialFamilyNote, setInitialFamilyNote] = useState<string>("");

  // Zone 1: Kamar Tidur (Wajib) & Zone 2: Teras / Gang (Opsional)
  const [zone1Base64, setZone1Base64] = useState<string | null>(null);
  const [zone1SizeKb, setZone1SizeKb] = useState<number>(0);
  const [zone2Base64, setZone2Base64] = useState<string | null>(null);
  const [zone2SizeKb, setZone2SizeKb] = useState<number>(0);

  // Status & Respon State
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [isFallbackMode, setIsFallbackMode] = useState<boolean>(false);

  // Human-in-the-Loop Confirmed Hazards State
  const [confirmedHazards, setConfirmedHazards] = useState<ConfirmedHazard[]>(
    []
  );
  const [familyPlan, setFamilyPlan] = useState<{
    estimated_evacuation_minutes: number;
    role_assignments: { member_role: string; specific_task: string }[];
    emergency_bag_essentials: string[];
  } | null>(null);
  const [dispatchNote, setDispatchNote] = useState<string>("");

  // Live Phone Camera Viewfinder State
  const [activeCameraZone, setActiveCameraZone] = useState<
    "ZONE_1" | "ZONE_2" | null
  >(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    "environment"
  );
  const [cameraLoading, setCameraLoading] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Simpan state rumah ke localStorage untuk ketahanan Offline PWA
  const persistOfflineCache = useCallback(
    (
      hh: HouseholdWithRelations,
      notes: CaptureNoteModel[],
      advisory: PersonalAdvisoryModel | null
    ) => {
      try {
        const payload: OfflineHouseholdCache = {
          household: hh,
          notes,
          latestAdvisory: advisory,
          updatedAt: new Date().toISOString(),
        };
        localStorage.setItem(LOCAL_STORAGE_CACHE_KEY, JSON.stringify(payload));
      } catch {
        // Ignore storage quota errors
      }
    },
    []
  );

  // Muat data Household berdasarkan familyCode (dengan fallback cache offline)
  const loadHouseholdByCode = useCallback(
    async (targetCode?: string) => {
      setLoadingCodeSync(true);
      try {
        const query = targetCode
          ? `?familyCode=${encodeURIComponent(targetCode.trim().toUpperCase())}`
          : "";
        const res = await fetch(`/api/notes${query}`);
        if (!res.ok) throw new Error("Gagal memuat data dari server");
        const data = await res.json();

        if (data.household) {
          const hh: HouseholdWithRelations = data.household;
          const notes: CaptureNoteModel[] = data.notes || hh.notes || [];
          const adv: PersonalAdvisoryModel | null =
            data.latestAdvisory ||
            hh.advisories?.[0] ||
            notes[0]?.advisory ||
            null;

          setHouseholdId(hh.id);
          setFamilyCode(hh.familyCode);
          setCaptureNotes(notes);
          setPersonalAdvisory(adv);
          setIsOfflineCacheUsed(false);

          const drafts: Record<string, string> = {};
          notes.forEach((n) => {
            drafts[n.id] = n.userNote || "";
          });
          setNoteDrafts(drafts);

          persistOfflineCache(hh, notes, adv);
        }
      } catch {
        // Gunakan Offline Cache dari localStorage jika jaringan terputus
        try {
          const raw = localStorage.getItem(LOCAL_STORAGE_CACHE_KEY);
          if (raw) {
            const cached: OfflineHouseholdCache = JSON.parse(raw);
            setHouseholdId(cached.household.id);
            setFamilyCode(cached.household.familyCode);
            setCaptureNotes(cached.notes || []);
            setPersonalAdvisory(cached.latestAdvisory || null);
            setIsOfflineCacheUsed(true);

            const drafts: Record<string, string> = {};
            (cached.notes || []).forEach((n) => {
              drafts[n.id] = n.userNote || "";
            });
            setNoteDrafts(drafts);
          }
        } catch {
          // Ignore parse error
        }
      } finally {
        setLoadingCodeSync(false);
      }
    },
    [persistOfflineCache]
  );

  // Hydrate pada kunjungan pertama dari localStorage lalu sinkronisasi ke /api/notes
  useEffect(() => {
    let initialCode: string | undefined;
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_CACHE_KEY);
      if (raw) {
        const cached: OfflineHouseholdCache = JSON.parse(raw);
        if (cached?.household?.familyCode) {
          initialCode = cached.household.familyCode;
          setHouseholdId(cached.household.id);
          setFamilyCode(cached.household.familyCode);
          setCaptureNotes(cached.notes || []);
          setPersonalAdvisory(cached.latestAdvisory || null);
          const drafts: Record<string, string> = {};
          (cached.notes || []).forEach((n) => {
            drafts[n.id] = n.userNote || "";
          });
          setNoteDrafts(drafts);
        }
      }
    } catch {
      // Ignore
    }
    loadHouseholdByCode(initialCode || "KWL-482");
  }, [loadHouseholdByCode]);

  const handleCopyFamilyCode = async () => {
    try {
      await navigator.clipboard.writeText(familyCode);
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2500);
    } catch {
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2500);
    }
  };

  const handleSwitchFamilyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputCodeValue.trim()) return;
    await loadHouseholdByCode(inputCodeValue.trim().toUpperCase());
    setShowCodeSwitcher(false);
    setInputCodeValue("");
    setSyncNotice(
      `Berhasil memuat catatan dan saran pribadi untuk Kode Rumah ${inputCodeValue
        .trim()
        .toUpperCase()}.`
    );
  };

  // Stop active camera stream
  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const startCameraStream = async (
    targetFacingMode: "environment" | "user"
  ) => {
    stopCameraStream();
    setCameraLoading(true);
    setCameraError(null);

    try {
      if (!navigator?.mediaDevices?.getUserMedia) {
        throw new Error(
          "Kamera langsung tidak didukung di browser ini. Silakan gunakan tombol Kamera Bawaan HP."
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: targetFacingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraLoading(false);
    } catch (err: unknown) {
      setCameraLoading(false);
      const msg =
        err instanceof Error ? err.message : "Tidak dapat membuka kamera";
      setCameraError(
        msg.includes("Permission") || msg.includes("NotAllowed")
          ? "Izin akses kamera belum diberikan. Silakan izinkan kamera atau gunakan tombol Kamera Bawaan HP."
          : "Kamera tidak dapat diakses. Silakan gunakan tombol Kamera Bawaan HP atau pilih foto dari Galeri."
      );
    }
  };

  const handleOpenLiveCamera = (zone: "ZONE_1" | "ZONE_2") => {
    setActiveCameraZone(zone);
    setCameraError(null);
    startCameraStream(facingMode);
  };

  const handleCloseLiveCamera = () => {
    stopCameraStream();
    setActiveCameraZone(null);
    setCameraError(null);
  };

  const handleFlipCamera = () => {
    const nextFacing = facingMode === "environment" ? "user" : "environment";
    setFacingMode(nextFacing);
    startCameraStream(nextFacing);
  };

  const handleCaptureFromVideo = () => {
    if (!videoRef.current) return;
    try {
      const result = compressVideoFrameToCanvas(videoRef.current, 1024, 0.7);
      if (activeCameraZone === "ZONE_1") {
        setZone1Base64(result.base64);
        setZone1SizeKb(result.sizeKb);
      } else if (activeCameraZone === "ZONE_2") {
        setZone2Base64(result.base64);
        setZone2SizeKb(result.sizeKb);
      }
      handleCloseLiveCamera();
    } catch (err: unknown) {
      setCameraError(
        err instanceof Error
          ? err.message
          : "Gagal mengambil foto dari kamera"
      );
    }
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  const handleZone1Upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const { base64, sizeKb } = await compressImageToCanvas(file, 1024, 0.7);
      setZone1Base64(base64);
      setZone1SizeKb(sizeKb);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal memproses foto kamar"
      );
    }
  };

  const handleZone2Upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const { base64, sizeKb } = await compressImageToCanvas(file, 1024, 0.7);
      setZone2Base64(base64);
      setZone2SizeKb(sizeKb);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal memproses foto teras/gang"
      );
    }
  };

  const handleLoadDemoPreset = () => {
    setErrorMsg(null);
    const sampleImageBase64 =
      "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";

    setZone1Base64(sampleImageBase64);
    setZone1SizeKb(42);
    setZone2Base64(sampleImageBase64);
    setZone2SizeKb(38);
    setCategory("FULL_WHEELCHAIR_OR_BLIND");
    setHelpersCount(1);
    setResidentName("Keluarga Bpk. Sutrisno");
    setNeighborhood("RT 04 / RW 02 - Unit 14A");
    setInitialFamilyNote("Kursi roda lipat diletakkan di dekat pintu kamar depan.");
  };

  // Kirim ke API Audit Spasial (Zero Raw-Photo Retention + Context-Injected Personal AI Advisor)
  const handleRunAudit = async () => {
    if (!zone1Base64) {
      setErrorMsg("Foto Kamar Tidur (Zona 1) wajib dimasukkan sebelum memulai pengecekan.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSyncNotice(null);

    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          zone1_indoor_image: zone1Base64,
          zone2_outdoor_image: zone2Base64,
          vulnerable_category: category,
          healthy_helpers_count: helpersCount,
          resident_name: residentName,
          neighborhood_id: neighborhood,
          household_id: householdId,
          family_code: familyCode,
          user_note: initialFamilyNote || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(
          data.details || data.error || "Gagal memproses pengecekan ruangan."
        );
      }

      setIsFallbackMode(Boolean(data._isFallbackMode || data.meta?.isFallback));
      const initialized = initializeConfirmedHazards(
        data.detected_hazards || []
      );
      setConfirmedHazards(initialized);
      setFamilyPlan(data.family_action_plan || null);
      const note =
        data.community_triage_metadata?.public_dispatch_note ||
        "Butuh 2 relawan & papan ramp portabel untuk membantu evakuasi kursi roda.";
      setDispatchNote(note);

      // Update Catatan Hasil Foto & Saran Pribadi Rumahku dari response
      if (data.household) {
        const hh: HouseholdWithRelations = data.household;
        const updatedNotes: CaptureNoteModel[] = hh.notes || [];
        const latestAdv: PersonalAdvisoryModel | null =
          data.personal_advisory || hh.advisories?.[0] || null;

        setHouseholdId(hh.id);
        setFamilyCode(hh.familyCode);
        setCaptureNotes(updatedNotes);
        setPersonalAdvisory(latestAdv);

        const drafts: Record<string, string> = {};
        updatedNotes.forEach((n) => {
          drafts[n.id] = n.userNote || "";
        });
        setNoteDrafts(drafts);

        persistOfflineCache(hh, updatedNotes, latestAdv);
      }

      const initialTriage = calculateDeterministicTriage({
        category,
        confirmedHazards: initialized,
        healthyHelpersCount: helpersCount,
      });

      const categoryLabelMap: Record<VulnerableCategory, string> = {
        FULL_WHEELCHAIR_OR_BLIND: "Pengguna Kursi Roda / Tunanetra",
        ELDERLY_CANE_OR_DEAF: "Lansia Tongkat Jalan / Tunarungu",
        MODERATE_VULNERABLE: "Kerentanan Sedang",
      };

      const liveRecord: HouseholdRecord = {
        id: "HH-LIVE-001",
        resident_name: `Rumah ${familyCode} (${neighborhood})`,
        address_rt: neighborhood || "RT 04 / RW 02",
        vulnerable_category: category,
        category_label: categoryLabelMap[category] || "Warga Rentan",
        healthy_helpers_count: helpersCount,
        initial_score: initialTriage.scores.finalScore,
        current_score: initialTriage.scores.finalScore,
        priority_category: initialTriage.scores.priorityCategory,
        active_hazards_count: initialTriage.activeHazards.length,
        resolved_hazards_count: initialTriage.resolvedHazards.length,
        public_dispatch_note: note,
        interventions: [],
        scanned_at: "Baru Saja",
        is_live_scan: true,
      };

      setHouseholds((prev) => [
        liveRecord,
        ...prev.filter((h) => h.id !== "HH-LIVE-001"),
      ]);
      setSyncNotice(
        `Catatan hasil foto & Saran Pribadi berhasil disimpan ke Kode Rumah ${familyCode}. Foto asli telah dihapus dari memori demi privasi keluarga.`
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Terjadi kendala jaringan saat memproses data."
      );
    } finally {
      setLoading(false);
    }
  };

  // Human-in-the-Loop: Warga mencentang / menghapus centang temuan
  const toggleHazardConfirmation = (index: number) => {
    const updated = confirmedHazards.map((item, idx) =>
      idx === index ? { ...item, confirmed: !item.confirmed } : item
    );
    setConfirmedHazards(updated);
    syncLiveHousehold(updated);
  };

  // Before-After Verification pada daftar temuan aktif
  const toggleHazardResolved = (index: number) => {
    const updated = confirmedHazards.map((item, idx) =>
      idx === index ? { ...item, is_resolved: !item.is_resolved } : item
    );
    setConfirmedHazards(updated);
    syncLiveHousehold(updated);
  };

  const syncLiveHousehold = (currentConfirmed: ConfirmedHazard[]) => {
    const recalculated = calculateDeterministicTriage({
      category,
      confirmedHazards: currentConfirmed,
      healthyHelpersCount: helpersCount,
    });

    setHouseholds((prev) =>
      prev.map((h) => {
        if (h.is_live_scan || h.id === "HH-LIVE-001") {
          return {
            ...h,
            current_score: recalculated.scores.finalScore,
            priority_category: recalculated.scores.priorityCategory,
            active_hazards_count: recalculated.activeHazards.length,
            resolved_hazards_count: recalculated.resolvedHazards.length,
          };
        }
        return h;
      })
    );
  };

  // Simpan Catatan Tambahan Keluarga (userNote) pada kartu CaptureNote
  const handleSaveUserNote = async (noteId: string) => {
    setSavingNoteId(noteId);
    const noteText = noteDrafts[noteId] ?? "";

    try {
      const res = await fetch("/api/notes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noteId,
          userNote: noteText,
        }),
      });
      const data = await res.json();
      if (res.ok && data.household) {
        const hh: HouseholdWithRelations = data.household;
        setCaptureNotes(hh.notes || []);
        persistOfflineCache(hh, hh.notes || [], personalAdvisory);
        setSavedNoteToast("Catatan keluarga berhasil disimpan.");
        setTimeout(() => setSavedNoteToast(null), 3000);
      }
    } catch {
      // Fallback update local state & localStorage jika offline
      const updatedNotes = captureNotes.map((n) =>
        n.id === noteId ? { ...n, userNote: noteText } : n
      );
      setCaptureNotes(updatedNotes);
      setSavedNoteToast("Catatan disimpan di memori perangkat (Mode Offline).");
      setTimeout(() => setSavedNoteToast(null), 3000);
    } finally {
      setSavingNoteId(null);
    }
  };

  // Tombol "Tandai Sudah Dirapikan" pada kartu CaptureNote
  const handleToggleNoteResolved = async (note: CaptureNoteModel) => {
    const nextResolved = !note.isResolved;
    const computedScoreAfter = nextResolved
      ? Math.max(22, note.scoreBefore - 26)
      : null;

    try {
      const res = await fetch("/api/notes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noteId: note.id,
          isResolved: nextResolved,
          scoreAfter: computedScoreAfter ?? undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.household) {
        const hh: HouseholdWithRelations = data.household;
        setCaptureNotes(hh.notes || []);
        persistOfflineCache(hh, hh.notes || [], personalAdvisory);

        // Sinkronkan skor terbaru ke Dasbor Admin RT (tanpa mengekspos isi catatan pribadi!)
        const newLatestScore = hh.latestScore;
        setHouseholds((prev) =>
          prev.map((h) => {
            if (h.is_live_scan || h.id === "HH-001") {
              return {
                ...h,
                current_score: newLatestScore,
                priority_category:
                  newLatestScore >= 75
                    ? "CRITICAL_PRIORITY"
                    : newLatestScore >= 50
                    ? "HIGH_PRIORITY"
                    : "MODERATE",
                resolved_hazards_count: nextResolved
                  ? h.resolved_hazards_count + 1
                  : Math.max(0, h.resolved_hazards_count - 1),
                active_hazards_count: nextResolved
                  ? Math.max(0, h.active_hazards_count - 1)
                  : h.active_hazards_count + 1,
              };
            }
            return h;
          })
        );
      }
    } catch {
      // Offline fallback
      const updatedNotes = captureNotes.map((n) =>
        n.id === note.id
          ? { ...n, isResolved: nextResolved, scoreAfter: computedScoreAfter }
          : n
      );
      setCaptureNotes(updatedNotes);
    }
  };

  const triageResult: TriageResult | null = useMemo(() => {
    if (confirmedHazards.length === 0 && !familyPlan) return null;
    return calculateDeterministicTriage({
      category,
      confirmedHazards,
      healthyHelpersCount: helpersCount,
    });
  }, [category, confirmedHazards, helpersCount, familyPlan]);

  const toggleDispatchVolunteer = (id: string) => {
    setDispatchedHouseholds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const rtStats = useMemo(() => {
    const totalCount = households.length;
    const criticalCount = households.filter(
      (h) => h.priority_category === "CRITICAL_PRIORITY"
    ).length;
    const highCount = households.filter(
      (h) => h.priority_category === "HIGH_PRIORITY"
    ).length;
    const moderateCount = households.filter(
      (h) => h.priority_category === "MODERATE"
    ).length;

    return {
      totalCount,
      criticalCount,
      highCount,
      moderateCount,
    };
  }, [households]);

  const sortedRtHouseholds = useMemo(() => {
    return [...households]
      .filter((h) => {
        if (rtPriorityFilter === "ALL") return true;
        return h.priority_category === rtPriorityFilter;
      })
      .sort((a, b) => b.current_score - a.current_score);
  }, [households, rtPriorityFilter]);

  return (
    <div className="min-h-screen bg-[#FBFBFB] text-[#151419] font-sans pb-20">
      {/* ========================================================================= */}
      {/* HEADER BAR & HOUSEHOLD "KODE RUMAH" BAR (Sesuai DESIGN.md)               */}
      {/* ========================================================================= */}
      <header className="bg-[#FBFBFB] text-[#151419] border-b border-[#262626] sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          {/* Kiri: Brand & Back Link */}
          <div className="flex items-center gap-3">
            <Link
              href="/"
              aria-label="Kembali ke Halaman Utama"
              className="inline-flex items-center justify-center min-h-[48px] min-w-[48px] rounded-xl border border-[#262626] bg-white hover:bg-[#151419] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-5 h-5" strokeWidth={1.75} />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-black text-lg sm:text-xl tracking-tight text-[#151419]">
                  KAWAL.AI &bull; Mitigasi Rumah Inklusif
                </h1>
                <span className="text-xs font-bold bg-[#1A8750] text-white px-2.5 py-0.5 rounded-sm">
                  TERKAWAL.
                </span>
              </div>
              <p className="text-sm text-[#6A7678]">
                Perhitungan Jalur Aman Resmi BNPB &amp; Catatan Pribadi Keluarga
              </p>
            </div>
          </div>

          {/* Kanan: Household Pill ("Kode Rumah: KWL-XXX") + Role Switcher */}
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-between md:justify-end">
            {/* Pill Kode Rumah (Hanya di Mode Warga) */}
            {activeRole === "WARGA" && (
              <div className="inline-flex items-center gap-2 bg-white border border-[#262626] px-3.5 py-2 rounded-xl">
                <KeyRound
                  className="w-4 h-4 text-[#F56E0F]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="text-sm font-bold text-[#151419]">
                  Kode Rumah:{" "}
                  <strong className="font-mono text-base tracking-wider">
                    {familyCode}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={handleCopyFamilyCode}
                  aria-label="Salin Kode Rumah"
                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-lg bg-[#FBFBFB] hover:bg-[#151419] text-[#151419] hover:text-white border border-[#262626]/30 text-xs font-bold transition-colors cursor-pointer"
                >
                  {codeCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCodeSwitcher(!showCodeSwitcher)}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold text-[#F56E0F] hover:underline cursor-pointer"
                >
                  Ganti Kode
                </button>
              </div>
            )}

            {/* Role Switcher (Mode Warga vs Mode Admin RT) */}
            <div className="inline-flex items-center bg-white p-1 rounded-xl border border-[#262626]">
              <button
                type="button"
                onClick={() => setActiveRole("WARGA")}
                className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                  activeRole === "WARGA"
                    ? "bg-[#151419] text-white"
                    : "text-[#151419] hover:bg-neutral-100"
                }`}
              >
                Mode Warga
              </button>
              <button
                type="button"
                onClick={() => setActiveRole("ADMIN_RT")}
                className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-bold transition-colors cursor-pointer flex items-center gap-2 ${
                  activeRole === "ADMIN_RT"
                    ? "bg-[#151419] text-white"
                    : "text-[#151419] hover:bg-neutral-100"
                }`}
              >
                <span>Dasbor Admin RT</span>
                <span className="bg-[#F56E0F] text-white text-xs px-2 py-0.5 rounded-full font-bold">
                  {households.length}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Panel Input Sinkronisasi Lintas Perangkat ("Punya Kode Rumah? Masukkan di sini") */}
        {activeRole === "WARGA" && showCodeSwitcher && (
          <div className="border-t border-[#262626] bg-white px-4 sm:px-6 py-4">
            <form
              onSubmit={handleSwitchFamilyCode}
              className="max-w-6xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
            >
              <div>
                <label
                  htmlFor="input-family-code"
                  className="block text-base font-bold text-[#151419]"
                >
                  Punya Kode Rumah dari HP Anggota Keluarga Lain? Masukkan di
                  sini:
                </label>
                <p className="text-sm text-[#6A7678]">
                  Tanpa perlu email atau kata sandi. Cukup ketik 6 karakter kode
                  (contoh: KWL-482) untuk membuka catatan rumah yang sama.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="input-family-code"
                  type="text"
                  value={inputCodeValue}
                  onChange={(e) =>
                    setInputCodeValue(e.target.value.toUpperCase())
                  }
                  placeholder="Contoh: KWL-482"
                  className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#262626] font-mono text-base font-bold uppercase text-[#151419] bg-[#FBFBFB] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                />
                <button
                  type="submit"
                  disabled={loadingCodeSync}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#F56E0F] hover:bg-[#D95D07] text-white font-bold text-base transition-colors cursor-pointer"
                >
                  {loadingCodeSync ? "Memuat..." : "Buka Catatan"}
                </button>
              </div>
            </form>
          </div>
        )}
      </header>

      {/* Notifikasi Sinkronisasi / Offline Cache */}
      {syncNotice && (
        <div
          role="status"
          aria-live="polite"
          className="max-w-6xl mx-auto px-4 sm:px-6 mt-4"
        >
          <div className="p-4 rounded-xl border border-[#16A34A] bg-[#F0FDF4] text-[#151419] text-base flex items-center justify-between gap-3">
            <span className="flex items-center gap-2.5 font-medium">
              <CheckCircle2
                className="w-5 h-5 text-[#16A34A] flex-shrink-0"
                strokeWidth={1.75}
              />
              <span>{syncNotice}</span>
            </span>
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              className="min-h-[40px] px-3 text-sm font-bold text-[#166534] hover:underline cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {savedNoteToast && (
        <div
          role="status"
          aria-live="polite"
          className="max-w-6xl mx-auto px-4 sm:px-6 mt-4"
        >
          <div className="p-3.5 rounded-xl border border-[#262626] bg-white text-[#151419] text-base font-bold flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-[#16A34A]" />
            <span>{savedNoteToast}</span>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. MODE WARGA (100% STRICT LIGHT MODE #FBFBFB, WARGA-ABLE, RAMAH LANSIA) */}
      {/* ========================================================================= */}
      {activeRole === "WARGA" && (
        <main className="max-w-6xl mx-auto px-4 sm:px-6 mt-6 space-y-8">
          {/* Peringatan Koneksi Padat / Offline */}
          {(isFallbackMode || isOfflineCacheUsed) && (
            <div className="p-4 rounded-xl border border-[#262626] bg-white text-[#151419] text-base flex items-start gap-3">
              <AlertTriangle
                className="w-6 h-6 text-[#F56E0F] flex-shrink-0 mt-0.5"
                strokeWidth={1.75}
              />
              <div>
                <strong className="font-bold block">
                  {isOfflineCacheUsed
                    ? "Menampilkan Catatan Tersimpan di Perangkat (Siap Offline)"
                    : "Koneksi sedang padat. Menampilkan panduan standar BNPB."}
                </strong>
                <p className="text-sm text-[#6A7678] mt-0.5">
                  Seluruh catatan rumah dan panduan keselamatan tetap dapat
                  dibaca penuh oleh keluarga.
                </p>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-4 rounded-xl border border-[#DC2626] bg-[#FEF2F2] text-[#151419] text-base flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-6 h-6 text-[#DC2626] flex-shrink-0" />
                <span className="font-bold text-[#991B1B]">{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="min-h-[44px] px-3 text-sm font-bold text-[#991B1B] underline cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}

          {/* ===================================================================== */}
          {/* LANGKAH 1: FORM FOTO KAMAR & JALUR KELUAR (ZERO RAW-PHOTO RETENTION)  */}
          {/* ===================================================================== */}
          <section
            aria-labelledby="step1-heading"
            className="bg-white rounded-2xl border border-[#262626] p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 border-b border-[#E4E4E7] pb-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#F56E0F]">
                  Langkah 1 dari 3 &bull; Privasi Foto 100% Terjaga
                </span>
                <h2
                  id="step1-heading"
                  className="text-xl sm:text-2xl font-black text-[#151419] mt-1"
                >
                  Ambil Foto Kamar Tidur &amp; Jalur Keluar Rumah
                </h2>
                <p className="text-base text-[#6A7678] mt-1">
                  Foto hanya diproses seketika untuk mencatat rintangan dan{" "}
                  <strong className="text-[#151419]">
                    tidak pernah disimpan
                  </strong>{" "}
                  di server kami.
                </p>
              </div>

              <button
                type="button"
                onClick={handleLoadDemoPreset}
                className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#262626] bg-[#FBFBFB] hover:bg-[#151419] text-[#151419] hover:text-white text-sm font-bold transition-colors self-start sm:self-auto cursor-pointer"
              >
                Isi Contoh Rumah Otomatis
              </button>
            </div>

            {/* Profil Penghuni Rumah */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label
                  htmlFor="input-resident-name"
                  className="block text-sm font-bold text-[#151419] mb-1.5"
                >
                  Nama Panggilan Keluarga / Lansia
                </label>
                <input
                  id="input-resident-name"
                  type="text"
                  value={residentName}
                  onChange={(e) => setResidentName(e.target.value)}
                  className="w-full min-h-[48px] text-base px-3.5 py-2.5 rounded-xl border border-[#262626] bg-[#FBFBFB] text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                />
              </div>

              <div>
                <label
                  htmlFor="input-rt-unit"
                  className="block text-sm font-bold text-[#151419] mb-1.5"
                >
                  Wilayah RT / Nomor Rumah
                </label>
                <input
                  id="input-rt-unit"
                  type="text"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  className="w-full min-h-[48px] text-base px-3.5 py-2.5 rounded-xl border border-[#262626] bg-[#FBFBFB] text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                />
              </div>

              <div>
                <label
                  htmlFor="select-vulnerability"
                  className="block text-sm font-bold text-[#151419] mb-1.5"
                >
                  Kondisi Mobilitas Penghuni
                </label>
                <select
                  id="select-vulnerability"
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as VulnerableCategory)
                  }
                  className="w-full min-h-[48px] text-base px-3.5 py-2.5 rounded-xl border border-[#262626] bg-[#FBFBFB] text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                >
                  <option value="FULL_WHEELCHAIR_OR_BLIND">
                    Pengguna Kursi Roda / Tunanetra
                  </option>
                  <option value="ELDERLY_CANE_OR_DEAF">
                    Lansia dengan Tongkat Jalan / Tunarungu
                  </option>
                  <option value="MODERATE_VULNERABLE">
                    Lansia Mandiri / Ibu Hamil
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="select-companions"
                  className="block text-sm font-bold text-[#151419] mb-1.5"
                >
                  Jumlah Pendamping di Rumah
                </label>
                <select
                  id="select-companions"
                  value={helpersCount}
                  onChange={(e) => setHelpersCount(Number(e.target.value))}
                  className="w-full min-h-[48px] text-base px-3.5 py-2.5 rounded-xl border border-[#262626] bg-[#FBFBFB] text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                >
                  <option value={0}>Sering Sendirian (0 Pendamping)</option>
                  <option value={1}>Ada 1 Orang Pendamping</option>
                  <option value={2}>Ada 2 Orang Pendamping</option>
                  <option value={3}>Ada 3+ Orang Pendamping</option>
                </select>
              </div>
            </div>

            {/* Catatan Awal Keluarga (Opsional) */}
            <div>
              <label
                htmlFor="input-initial-note"
                className="block text-sm font-bold text-[#151419] mb-1.5"
              >
                Catatan Keluarga untuk Rumah Ini (Opsional)
              </label>
              <input
                id="input-initial-note"
                type="text"
                value={initialFamilyNote}
                onChange={(e) => setInitialFamilyNote(e.target.value)}
                placeholder="Misal: Kursi roda lipat disimpan di dekat pintu teras, kunci cadangan tergantung di dinding..."
                className="w-full min-h-[48px] text-base px-4 py-2.5 rounded-xl border border-[#262626] bg-[#FBFBFB] text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
              />
            </div>

            {/* Dual-Zone Camera / Upload Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              {/* ZONA 1: KAMAR TIDUR */}
              <div className="p-5 rounded-2xl border border-[#262626] bg-[#FBFBFB] flex flex-col justify-between gap-4">
                <div>
                  <span className="inline-block px-3 py-1 rounded-md bg-[#151419] text-white text-xs font-bold uppercase tracking-wider mb-2">
                    Zona 1 &bull; Kamar Tidur (Wajib)
                  </span>
                  <h3 className="text-lg font-black text-[#151419]">
                    Foto Area Tempat Tidur &amp; Lemari
                  </h3>
                  <p className="text-base text-[#6A7678] mt-1">
                    Arahkan kamera ke kasur, lemari pakaian tinggi, dan jalan
                    menuju pintu kamar.
                  </p>
                </div>

                {zone1Base64 ? (
                  <div className="space-y-3">
                    <div className="relative rounded-xl overflow-hidden border border-[#262626] bg-neutral-900 max-h-48 flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={zone1Base64}
                        alt="Pratinjau Foto Kamar Tidur"
                        className="object-contain max-h-48 w-full"
                      />
                      <span className="absolute bottom-2 right-2 bg-[#151419] text-white text-xs px-2.5 py-1 rounded font-mono">
                        Ringan: {zone1SizeKb} KB
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenLiveCamera("ZONE_1")}
                        className="min-h-[48px] px-4 py-2 rounded-xl border border-[#262626] bg-white hover:bg-[#151419] text-[#151419] hover:text-white text-sm font-bold transition-colors cursor-pointer"
                      >
                        Foto Ulang
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setZone1Base64(null);
                          setZone1SizeKb(0);
                        }}
                        className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-bold text-[#DC2626] hover:underline cursor-pointer"
                      >
                        Hapus Foto
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleOpenLiveCamera("ZONE_1")}
                      className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F56E0F] hover:bg-[#D95D07] text-white text-sm font-bold transition-colors cursor-pointer"
                    >
                      <Camera className="w-4 h-4" strokeWidth={1.75} />
                      <span>Buka Kamera HP</span>
                    </button>

                    <label className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#262626] bg-white hover:bg-[#151419] text-[#151419] hover:text-white text-sm font-bold transition-colors cursor-pointer">
                      <Upload className="w-4 h-4" strokeWidth={1.75} />
                      <span>Pilih Foto Galeri</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleZone1Upload}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* ZONA 2: TERAS / AKSES GANG */}
              <div className="p-5 rounded-2xl border border-[#262626] bg-[#FBFBFB] flex flex-col justify-between gap-4">
                <div>
                  <span className="inline-block px-3 py-1 rounded-md bg-white border border-[#262626] text-[#151419] text-xs font-bold uppercase tracking-wider mb-2">
                    Zona 2 &bull; Akses Teras / Gang (Opsional)
                  </span>
                  <h3 className="text-lg font-black text-[#151419]">
                    Foto Pintu Keluar &amp; Undakan Teras
                  </h3>
                  <p className="text-base text-[#6A7678] mt-1">
                    Arahkan kamera ke undakan pintu keluar, teras depan, atau
                    mulut gang rumah.
                  </p>
                </div>

                {zone2Base64 ? (
                  <div className="space-y-3">
                    <div className="relative rounded-xl overflow-hidden border border-[#262626] bg-neutral-900 max-h-48 flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={zone2Base64}
                        alt="Pratinjau Foto Teras"
                        className="object-contain max-h-48 w-full"
                      />
                      <span className="absolute bottom-2 right-2 bg-[#151419] text-white text-xs px-2.5 py-1 rounded font-mono">
                        Ringan: {zone2SizeKb} KB
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenLiveCamera("ZONE_2")}
                        className="min-h-[48px] px-4 py-2 rounded-xl border border-[#262626] bg-white hover:bg-[#151419] text-[#151419] hover:text-white text-sm font-bold transition-colors cursor-pointer"
                      >
                        Foto Ulang
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setZone2Base64(null);
                          setZone2SizeKb(0);
                        }}
                        className="min-h-[48px] px-4 py-2 rounded-xl text-sm font-bold text-[#DC2626] hover:underline cursor-pointer"
                      >
                        Hapus Foto
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleOpenLiveCamera("ZONE_2")}
                      className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#151419] hover:bg-neutral-800 text-white text-sm font-bold transition-colors cursor-pointer"
                    >
                      <Camera className="w-4 h-4" strokeWidth={1.75} />
                      <span>Buka Kamera HP</span>
                    </button>

                    <label className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#262626] bg-white hover:bg-[#151419] text-[#151419] hover:text-white text-sm font-bold transition-colors cursor-pointer">
                      <Upload className="w-4 h-4" strokeWidth={1.75} />
                      <span>Pilih Foto Galeri</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleZone2Upload}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>

            {/* Tombol Utama Analisis Foto */}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                disabled={loading || !zone1Base64}
                onClick={handleRunAudit}
                className={`min-h-[54px] px-8 py-4 rounded-xl font-bold text-[18px] flex items-center gap-3 text-white transition-colors cursor-pointer ${
                  loading || !zone1Base64
                    ? "bg-neutral-400 cursor-not-allowed"
                    : "bg-[#F56E0F] hover:bg-[#D95D07]"
                }`}
              >
                {loading ? (
                  <span>Mencatat Kondisi Ruangan &amp; Menyusun Saran...</span>
                ) : (
                  <span>Periksa Keselamatan Ruangan Sekarang &rarr;</span>
                )}
              </button>
            </div>
          </section>

          {/* ===================================================================== */}
          {/* SECTION: "SARAN PRIBADI UNTUK RUMAH INI" (PERSONALIZED AI ADVISOR)     */}
          {/* ===================================================================== */}
          {personalAdvisory && (
            <section
              aria-labelledby="advisory-heading"
              className="bg-[#FBFBFB] rounded-2xl border border-[#262626] p-6 sm:p-8 space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626]/20 pb-4">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-xl bg-[#151419] text-white flex items-center justify-center">
                    <ShieldCheck className="w-6 h-6" strokeWidth={1.75} />
                  </span>
                  <div>
                    <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#1A8750]">
                      Penasihat Keselamatan Keluarga &bull; Mengingat Progres
                      Rumah
                    </span>
                    <h2
                      id="advisory-heading"
                      className="text-xl sm:text-2xl font-black text-[#151419]"
                    >
                      Saran Pribadi untuk Rumah Ini ({familyCode})
                    </h2>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold px-3 py-1.5 rounded-lg bg-white border border-[#262626]">
                  Tersimpan Offline di Perangkat
                </span>
              </div>

              {/* Pesan Personal (>= 18px, Kontras Tinggi) */}
              <div className="p-5 sm:p-6 rounded-xl bg-white border border-[#262626]">
                <p className="text-[18px] sm:text-[20px] text-[#151419] leading-[1.65] font-medium">
                  {personalAdvisory.personalMessage}
                </p>
              </div>

              {/* 3 Langkah Prioritas Konkret */}
              <div className="space-y-3">
                <h3 className="text-lg font-black text-[#151419]">
                  3 Langkah Prioritas yang Disarankan untuk Keluarga:
                </h3>
                <ol className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(personalAdvisory.priorityActions || []).map(
                    (actionText, idx) => (
                      <li
                        key={idx}
                        className="p-5 rounded-xl bg-white border border-[#262626] flex flex-col justify-between gap-3"
                      >
                        <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#151419] text-white font-mono font-black text-base">
                          {idx + 1}
                        </span>
                        <p className="text-[18px] text-[#151419] leading-[1.6] font-medium">
                          {actionText}
                        </p>
                      </li>
                    )
                  )}
                </ol>
              </div>
            </section>
          )}

          {/* ===================================================================== */}
          {/* LANGKAH 2 & 3: CEK ULANG TEMUAN & PERHITUNGAN JALUR AMAN RESMI BNPB   */}
          {/* ===================================================================== */}
          {triageResult && (
            <section className="bg-white rounded-2xl border border-[#262626] p-6 sm:p-8 space-y-6">
              <div
                role="status"
                aria-live="polite"
                className="flex flex-col md:flex-row justify-between md:items-center gap-4 pb-6 border-b border-[#E4E4E7]"
              >
                <div>
                  <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#6A7678]">
                    Perhitungan Jalur Aman Resmi BNPB
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black text-[#151419] mt-1">
                    Nilai Risiko Saat Ini: {triageResult.scores.finalScore} /
                    100
                  </h2>
                  <p className="text-base text-[#6A7678] mt-1 max-w-2xl">
                    {triageResult.scores.rationale}
                  </p>
                </div>

                <div className="flex flex-col items-start md:items-end gap-1.5">
                  <span
                    className={`px-4 py-2 rounded-xl font-black text-sm uppercase tracking-wider ${
                      triageResult.scores.badgeColor === "red"
                        ? "bg-[#DC2626] text-white"
                        : triageResult.scores.badgeColor === "yellow"
                        ? "bg-[#F56E0F] text-white"
                        : "bg-[#16A34A] text-white"
                    }`}
                  >
                    {triageResult.scores.badgeLabel}
                  </span>
                  <span className="text-xs font-mono text-[#6A7678]">
                    Rumus Resmi: S = 0.45(V) + 0.35(H) + 0.20(C)
                  </span>
                </div>
              </div>

              {/* Daftar Cek Ulang Temuan (Human-in-the-Loop tanpa Jargon Confidence Score) */}
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-black text-[#151419]">
                    Cek Ulang Temuan di Ruangan Anda
                  </h3>
                  <p className="text-base text-[#6A7678]">
                    Periksa apakah benda-benda ini memang ada di ruangan Anda.
                    Hapus centang jika keliru, atau tekan{" "}
                    <strong className="text-[#151419]">
                      Tandai Sudah Dirapikan
                    </strong>{" "}
                    untuk menurunkan nilai risiko.
                  </p>
                </div>

                {confirmedHazards.map((item, idx) => {
                  const catalog = HAZARD_CATALOG[item.hazard_code];
                  return (
                    <div
                      key={idx}
                      className={`p-5 rounded-xl border transition-colors ${
                        !item.confirmed
                          ? "bg-neutral-100 border-neutral-300 opacity-65"
                          : item.is_resolved
                          ? "bg-[#F0FDF4] border-[#16A34A]"
                          : "bg-[#FBFBFB] border-[#262626]"
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                        <div className="flex items-start gap-3.5">
                          <input
                            type="checkbox"
                            checked={item.confirmed}
                            onChange={() => toggleHazardConfirmation(idx)}
                            aria-label={`Konfirmasi keberadaan ${
                              catalog?.name_id || "rintangan"
                            }`}
                            className="mt-1.5 h-6 w-6 rounded border-[#262626] text-[#F56E0F] focus:ring-[#F56E0F] cursor-pointer"
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-2 mb-1.5">
                              <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-[#151419] text-white">
                                {item.zone === "ZONE_INDOOR"
                                  ? "Kamar Tidur"
                                  : "Akses Gang / Teras"}
                              </span>
                              <span
                                className={`text-xs font-black px-2.5 py-0.5 rounded uppercase ${
                                  item.is_resolved
                                    ? "bg-[#16A34A] text-white"
                                    : "bg-[#FEF2F2] text-[#DC2626] border border-[#DC2626]/30"
                                }`}
                              >
                                {item.is_resolved
                                  ? "Sudah Dirapikan"
                                  : `Perlu Dirapikan (+${
                                      catalog?.weight || 15
                                    } Poin)`}
                              </span>
                            </div>

                            <h4
                              className={`text-lg font-black ${
                                item.is_resolved || !item.confirmed
                                  ? "line-through text-[#6A7678]"
                                  : "text-[#151419]"
                              }`}
                            >
                              {catalog?.name_id || item.hazard_code}
                            </h4>

                            <p className="text-base text-[#151419] mt-1">
                              <strong>Kondisi Terlihat:</strong>{" "}
                              {item.visual_evidence}
                            </p>

                            <div className="mt-2.5 p-3 rounded-lg bg-white border border-[#262626]/20 text-base text-[#151419]">
                              <strong className="block text-sm uppercase tracking-wider text-[#1A8750]">
                                Cara Merapikan (Estimasi{" "}
                                {catalog?.quick_fix_time_estimate || "15 menit"}
                                ):
                              </strong>
                              <span>{catalog?.official_mitigation}</span>
                            </div>
                          </div>
                        </div>

                        {item.confirmed && (
                          <button
                            type="button"
                            onClick={() => toggleHazardResolved(idx)}
                            className={`min-h-[48px] px-5 py-2.5 rounded-xl font-bold text-sm transition-colors shrink-0 cursor-pointer ${
                              item.is_resolved
                                ? "bg-[#16A34A] text-white hover:bg-[#15803D]"
                                : "bg-[#F56E0F] text-white hover:bg-[#D95D07]"
                            }`}
                          >
                            {item.is_resolved
                              ? "✓ Sudah Dirapikan"
                              : "Tandai Sudah Dirapikan"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* ===================================================================== */}
          {/* SECTION: "CATATAN HASIL FOTO & PROGRES" (CHRONOLOGICAL CAPTURE NOTES) */}
          {/* ===================================================================== */}
          <section
            aria-labelledby="capture-notes-heading"
            className="bg-white rounded-2xl border border-[#262626] p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-[#E4E4E7] pb-4">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-xl bg-[#FBFBFB] border border-[#262626] flex items-center justify-center">
                  <FileText className="w-6 h-6 text-[#151419]" strokeWidth={1.75} />
                </span>
                <div>
                  <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#6A7678]">
                    Riwayat Pengecekan Rumah ({familyCode})
                  </span>
                  <h2
                    id="capture-notes-heading"
                    className="text-xl sm:text-2xl font-black text-[#151419]"
                  >
                    Catatan Hasil Foto &amp; Progres Perbaikan
                  </h2>
                </div>
              </div>
              <span className="text-sm font-bold text-[#6A7678]">
                Total Catatan: {captureNotes.length}
              </span>
            </div>

            {captureNotes.length === 0 ? (
              <div className="p-8 text-center rounded-xl bg-[#FBFBFB] border border-dashed border-[#262626]/40 text-base text-[#6A7678]">
                Belum ada catatan hasil foto untuk rumah ini. Silakan ambil foto
                kamar tidur di atas untuk membuat catatan pertama.
              </div>
            ) : (
              <div className="space-y-5">
                {captureNotes.map((note) => {
                  const formattedDate = new Date(
                    note.createdAt
                  ).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  });

                  return (
                    <article
                      key={note.id}
                      className={`p-6 rounded-2xl border transition-colors space-y-4 ${
                        note.isResolved
                          ? "bg-[#F0FDF4] border-[#16A34A]"
                          : "bg-[#FBFBFB] border-[#262626]"
                      }`}
                    >
                      {/* Baris Atas: Badge Zona, Tanggal, & Tombol Tandai Sudah Dirapikan */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="px-3 py-1 rounded-lg bg-[#151419] text-white text-xs font-bold uppercase tracking-wider">
                            {note.zone === "KAMAR"
                              ? "Kamar Tidur"
                              : "Akses Gang"}
                          </span>
                          <span className="text-sm font-medium text-[#6A7678]">
                            {formattedDate}
                          </span>
                          <span className="text-sm font-bold px-3 py-1 rounded-lg bg-white border border-[#262626]">
                            Nilai Risiko Awal: {note.scoreBefore}
                            {note.scoreAfter !== null && (
                              <strong className="text-[#16A34A] ml-1.5">
                                &rarr; Sesudah Dirapikan: {note.scoreAfter}
                              </strong>
                            )}
                          </span>
                        </div>

                        {/* Tombol Prominent "Tandai Sudah Dirapikan" */}
                        <button
                          type="button"
                          onClick={() => handleToggleNoteResolved(note)}
                          className={`min-h-[48px] px-5 py-2.5 rounded-xl font-bold text-base transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                            note.isResolved
                              ? "bg-[#16A34A] text-white hover:bg-[#15803D]"
                              : "bg-[#F56E0F] text-white hover:bg-[#D95D07]"
                          }`}
                        >
                          <CheckCircle2 className="w-5 h-5" strokeWidth={2} />
                          <span>
                            {note.isResolved
                              ? "Sudah Dirapikan"
                              : "Tandai Sudah Dirapikan"}
                          </span>
                        </button>
                      </div>

                      {/* Ringkasan Kondisi Hasil Foto (aiObservationNote) */}
                      <div className="p-4 rounded-xl bg-white border border-[#262626]/20">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#6A7678] block mb-1">
                          Ringkasan Kondisi Ruangan:
                        </span>
                        <p className="text-[18px] text-[#151419] leading-relaxed font-medium">
                          {note.aiObservationNote}
                        </p>
                      </div>

                      {/* Inline Editable Input: Catatan Keluarga */}
                      <div className="pt-1">
                        <label
                          htmlFor={`user-note-${note.id}`}
                          className="block text-sm font-bold text-[#151419] mb-1.5"
                        >
                          Catatan Tambahan Keluarga (Hanya Terlihat oleh
                          Keluarga):
                        </label>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                          <input
                            id={`user-note-${note.id}`}
                            type="text"
                            value={noteDrafts[note.id] ?? ""}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({
                                ...prev,
                                [note.id]: e.target.value,
                              }))
                            }
                            placeholder="Tambah catatan keluarga (misal: kursi roda disimpan di teras)..."
                            className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#262626] bg-white text-[16px] text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                          />
                          <button
                            type="button"
                            disabled={savingNoteId === note.id}
                            onClick={() => handleSaveUserNote(note.id)}
                            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl border border-[#262626] bg-[#151419] hover:bg-neutral-800 text-white text-sm font-bold transition-colors cursor-pointer"
                          >
                            <Save className="w-4 h-4" strokeWidth={1.75} />
                            <span>
                              {savingNoteId === note.id
                                ? "Menyimpan..."
                                : "Simpan Catatan"}
                            </span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      )}

      {/* ========================================================================= */}
      {/* 2. DASBOR ADMIN RT (STRICT PRIVACY BOUNDARY: TANPA CATATAN PRIBADI WARGA) */}
      {/* ========================================================================= */}
      {activeRole === "ADMIN_RT" && (
        <main className="max-w-6xl mx-auto px-4 sm:px-6 mt-6 space-y-6">
          {/* Header & Jaminan Batas Privasi RT */}
          <div className="bg-[#151419] text-white rounded-2xl p-6 sm:p-8 border border-[#262626] flex flex-col md:flex-row justify-between md:items-center gap-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-3 py-1 rounded bg-[#1A8750] text-white text-xs font-bold uppercase tracking-wider">
                  Privacy-by-Design
                </span>
                <span className="text-xs font-mono text-neutral-300">
                  Foto Kamar &amp; Catatan Pribadi Keluarga Tidak Ditampilkan ke
                  Publik/RT
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                Dasbor Prioritas Penjemputan Evakuasi: Pengurus RT 04 / RW 02
              </h2>
              <p className="text-sm sm:text-base text-neutral-300 max-w-2xl">
                Menampilkan urutan prioritas rumah warga rentan beserta
                kebutuhan alat bantu dan jumlah relawan penjemput saat darurat.
              </p>
            </div>

            <div className="flex items-center gap-3 text-center">
              <div className="bg-neutral-800 px-4 py-3 rounded-xl border border-neutral-700">
                <div className="text-[#FF7A6B] font-black text-xl">
                  {rtStats.criticalCount}
                </div>
                <div className="text-xs text-neutral-300">Prioritas Utama</div>
              </div>
              <div className="bg-neutral-800 px-4 py-3 rounded-xl border border-neutral-700">
                <div className="text-[#F56E0F] font-black text-xl">
                  {rtStats.highCount}
                </div>
                <div className="text-xs text-neutral-300">Perlu Pantauan</div>
              </div>
              <div className="bg-neutral-800 px-4 py-3 rounded-xl border border-neutral-700">
                <div className="text-[#3FB877] font-black text-xl">
                  {rtStats.moderateCount}
                </div>
                <div className="text-xs text-neutral-300">Sudah Dirapikan</div>
              </div>
            </div>
          </div>

          {/* Filter Kategori Prioritas */}
          <div className="bg-white p-4 rounded-2xl border border-[#262626] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              {[
                {
                  id: "ALL",
                  label: `Semua Rumah (${households.length})`,
                },
                {
                  id: "CRITICAL_PRIORITY",
                  label: `Prioritas Utama Merah (${rtStats.criticalCount})`,
                },
                {
                  id: "HIGH_PRIORITY",
                  label: `Prioritas Kuning (${rtStats.highCount})`,
                },
                {
                  id: "MODERATE",
                  label: `Sudah Aman Hijau (${rtStats.moderateCount})`,
                },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRtPriorityFilter(tab.id)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                    rtPriorityFilter === tab.id
                      ? "bg-[#151419] text-white"
                      : "bg-[#FBFBFB] text-[#151419] border border-[#262626]/20 hover:bg-neutral-100"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Daftar Kartu Prioritas Rumah (Hanya Data Operasional Penjemputan, Tanpa Catatan Pribadi) */}
          <div className="space-y-4">
            {sortedRtHouseholds.map((item, idx) => {
              const isCritical =
                item.priority_category === "CRITICAL_PRIORITY";
              const isHigh = item.priority_category === "HIGH_PRIORITY";
              const isDispatched = dispatchedHouseholds[item.id] ?? false;

              return (
                <div
                  key={item.id}
                  className="p-6 rounded-2xl border border-[#262626] bg-white flex flex-col lg:flex-row justify-between items-start gap-6"
                >
                  <div className="space-y-3 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-black px-2.5 py-1 rounded bg-[#151419] text-white">
                        #{idx + 1}
                      </span>
                      <h3 className="font-black text-lg text-[#151419]">
                        Unit Warga {item.address_rt}
                      </h3>
                      <span
                        className={`text-xs font-black px-3 py-1 rounded-md uppercase ${
                          isCritical
                            ? "bg-[#DC2626] text-white"
                            : isHigh
                            ? "bg-[#F56E0F] text-white"
                            : "bg-[#16A34A] text-white"
                        }`}
                      >
                        {isCritical
                          ? "Prioritas Utama Evakuasi (Merah)"
                          : isHigh
                          ? "Perlu Pendampingan Khusus (Kuning)"
                          : "Jalur Sudah Dirapikan (Hijau)"}
                      </span>
                    </div>

                    <div className="text-base text-[#151419] flex flex-wrap items-center gap-x-4 gap-y-1 font-medium">
                      <span>Kebutuhan Alat Bantu: {item.category_label}</span>
                      <span>&bull;</span>
                      <span>
                        Pendamping di Rumah: {item.healthy_helpers_count} Orang
                      </span>
                      <span>&bull;</span>
                      <span>
                        Status Rintangan: {item.resolved_hazards_count} Sudah
                        Dirapikan / {item.active_hazards_count} Perlu Dibantu
                      </span>
                    </div>

                    {/* Hanya Instruksi Logistik Relawan (Tanpa aiObservationNote atau userNote) */}
                    <div className="p-4 rounded-xl bg-[#FBFBFB] border border-[#262626] flex items-start gap-3">
                      <Users
                        className="w-5 h-5 text-[#F56E0F] flex-shrink-0 mt-0.5"
                        strokeWidth={1.75}
                      />
                      <div className="text-base text-[#151419]">
                        <strong className="font-bold block">
                          Kebutuhan Logistik Regu Penjemput RT:
                        </strong>
                        <span>{item.public_dispatch_note}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-4 w-full lg:w-auto border-t lg:border-t-0 pt-4 lg:pt-0 border-[#E4E4E7]">
                    <div className="text-left lg:text-right">
                      <span className="text-xs font-bold uppercase text-[#6A7678] block">
                        Nilai Prioritas
                      </span>
                      <span className="text-3xl font-black text-[#151419]">
                        {item.current_score}
                      </span>
                      <span className="text-sm text-[#6A7678]"> / 100</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleDispatchVolunteer(item.id)}
                      className={`min-h-[48px] px-5 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                        isDispatched
                          ? "bg-[#16A34A] text-white"
                          : "bg-[#F56E0F] hover:bg-[#D95D07] text-white"
                      }`}
                    >
                      {isDispatched
                        ? "✓ Regu Relawan RT Siaga"
                        : "Siagakan 2 Relawan Penjemput"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      )}

      {/* MODAL LIVE CAMERA VIEWFINDER */}
      {activeCameraZone && (
        <div className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#151419] border border-[#262626] rounded-2xl overflow-hidden flex flex-col">
            <div className="p-4 bg-[#151419] border-b border-white/15 flex items-center justify-between text-white">
              <div>
                <h4 className="text-base font-bold">
                  {activeCameraZone === "ZONE_1"
                    ? "Kamera HP: Foto Kamar Tidur"
                    : "Kamera HP: Foto Akses Teras / Gang"}
                </h4>
                <p className="text-xs text-neutral-400">
                  Foto otomatis diringankan dan tidak pernah disimpan di server
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseLiveCamera}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="relative bg-black aspect-[4/3] flex items-center justify-center overflow-hidden">
              {cameraError ? (
                <div className="p-6 text-center text-white space-y-3">
                  <p className="text-sm text-[#FF7A6B] font-bold">
                    {cameraError}
                  </p>
                  <label className="inline-block min-h-[48px] px-5 py-3 bg-[#F56E0F] text-white rounded-xl text-sm font-bold cursor-pointer">
                    <span>Buka Kamera Bawaan HP</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => {
                        if (activeCameraZone === "ZONE_1") {
                          handleZone1Upload(e);
                        } else {
                          handleZone2Upload(e);
                        }
                        handleCloseLiveCamera();
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {cameraLoading && (
                    <div className="absolute inset-0 bg-black/80 flex items-center justify-center text-white text-sm font-bold">
                      Mengaktifkan Kamera...
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="p-4 bg-[#151419] flex items-center justify-between">
              <button
                type="button"
                onClick={handleFlipCamera}
                className="min-h-[48px] px-4 py-2 rounded-xl bg-neutral-800 text-white text-xs font-bold cursor-pointer"
              >
                Putar Kamera
              </button>
              <button
                type="button"
                onClick={handleCaptureFromVideo}
                disabled={cameraLoading || Boolean(cameraError)}
                className="min-h-[52px] px-6 py-3 rounded-xl bg-[#F56E0F] text-white text-base font-bold cursor-pointer"
              >
                Ambil Foto
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
