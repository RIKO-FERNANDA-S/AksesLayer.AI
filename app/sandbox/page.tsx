// src/app/sandbox/page.tsx
"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  VulnerableCategory,
  ConfirmedHazard,
  TriageResult,
  HazardZone,
  PriorityCategory,
} from "@/lib/contracts";
import {
  calculateDeterministicTriage,
  initializeConfirmedHazards,
  V_PROFILE_WEIGHTS,
} from "@/lib/triage-engine";
import { HAZARD_CATALOG, HazardCode } from "@/lib/hazard-catalog";
import {
  HouseholdRecord,
  INITIAL_SEED_HOUSEHOLDS,
  InterventionItem,
} from "@/lib/seed-data";
import { compressImageToCanvas, compressVideoFrameToCanvas } from "@/lib/image-compress";

type DemoRole = "WARGA" | "ADMIN_RT" | "ADMIN_BPBD";

export default function InclusiveMitigationApp() {
  // Navigation Role Switcher State
  const [activeRole, setActiveRole] = useState<DemoRole>("WARGA");

  // Shared Multi-Household State (Seed Data + Hasil Scan Live Mode Warga)
  const [households, setHouseholds] = useState<HouseholdRecord[]>(INITIAL_SEED_HOUSEHOLDS);

  // RT Filter State
  const [rtPriorityFilter, setRtPriorityFilter] = useState<string>("ALL");
  const [dispatchedHouseholds, setDispatchedHouseholds] = useState<Record<string, boolean>>({});

  // Input Audit State (Mode Warga)
  const [category, setCategory] = useState<VulnerableCategory>(
    "FULL_WHEELCHAIR_OR_BLIND"
  );
  const [helpersCount, setHelpersCount] = useState<number>(0);
  const [residentName, setResidentName] = useState<string>("Bpk. Sutrisno (Lansia Kursi Roda)");
  const [neighborhood, setNeighborhood] = useState<string>("RT 04 / RW 02 - No. 14A, Petamburan");

  // Zone 1: Kamar Tidur (Wajib)
  const [zone1Base64, setZone1Base64] = useState<string | null>(null);
  const [zone1SizeKb, setZone1SizeKb] = useState<number>(0);

  // Zone 2: Teras / Jalan Gang (Opsional)
  const [zone2Base64, setZone2Base64] = useState<string | null>(null);
  const [zone2SizeKb, setZone2SizeKb] = useState<number>(0);

  // Status & Respon State
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [isFallbackMode, setIsFallbackMode] = useState<boolean>(false);
  const [auditMeta, setAuditMeta] = useState<{ usedModel: string; isFallback: boolean } | null>(null);

  // Human-in-the-Loop Confirmed Hazards State
  const [confirmedHazards, setConfirmedHazards] = useState<ConfirmedHazard[]>([]);
  const [familyPlan, setFamilyPlan] = useState<{
    estimated_evacuation_minutes: number;
    role_assignments: { member_role: string; specific_task: string }[];
    emergency_bag_essentials: string[];
  } | null>(null);
  const [dispatchNote, setDispatchNote] = useState<string>("");

  // Live Phone Camera Viewfinder State
  const [activeCameraZone, setActiveCameraZone] = useState<"ZONE_1" | "ZONE_2" | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraLoading, setCameraLoading] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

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

  // Start live camera stream
  const startCameraStream = async (targetFacingMode: "environment" | "user") => {
    stopCameraStream();
    setCameraLoading(true);
    setCameraError(null);

    try {
      if (!navigator?.mediaDevices?.getUserMedia) {
        throw new Error("Kamera langsung tidak didukung di browser ini. Silakan gunakan tombol Kamera Bawaan HP.");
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
      const msg = err instanceof Error ? err.message : "Tidak dapat membuka kamera";
      console.warn("Gagal membuka kamera:", err);
      setCameraError(
        msg.includes("Permission") || msg.includes("NotAllowed")
          ? "Izin akses kamera ditolak. Izinkan izin kamera di browser atau gunakan opsi Kamera Bawaan HP."
          : `Kamera tidak dapat diakses (${msg}). Silakan gunakan opsi Kamera Bawaan HP.`
      );
    }
  };

  // Open camera modal
  const handleOpenLiveCamera = (zone: "ZONE_1" | "ZONE_2") => {
    setActiveCameraZone(zone);
    setCameraError(null);
    startCameraStream(facingMode);
  };

  // Close camera modal
  const handleCloseLiveCamera = () => {
    stopCameraStream();
    setActiveCameraZone(null);
    setCameraError(null);
  };

  // Flip camera (Belakang <-> Depan)
  const handleFlipCamera = () => {
    const nextFacing = facingMode === "environment" ? "user" : "environment";
    setFacingMode(nextFacing);
    startCameraStream(nextFacing);
  };

  // Capture frame from active camera stream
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
      setCameraError(err instanceof Error ? err.message : "Gagal mengambil foto dari kamera");
    }
  };

  // Cleanup stream on component unmount
  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  // Handle upload & kompresi Zona 1 (Maks 1024px, JPEG 0.7)
  const handleZone1Upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const { base64, sizeKb } = await compressImageToCanvas(file, 1024, 0.7);
      setZone1Base64(base64);
      setZone1SizeKb(sizeKb);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memproses foto kamar");
    }
  };

  // Handle upload & kompresi Zona 2 (Maks 1024px, JPEG 0.7)
  const handleZone2Upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const { base64, sizeKb } = await compressImageToCanvas(file, 1024, 0.7);
      setZone2Base64(base64);
      setZone2SizeKb(sizeKb);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memproses foto teras/gang");
    }
  };

  // Quick Demo Simulator (1-Click Test untuk Dewan Juri / Penguji)
  const handleLoadDemoPreset = () => {
    setErrorMsg(null);
    // 1x1 pixel base64 dummy jpeg placeholder
    const sampleImageBase64 =
      "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";

    setZone1Base64(sampleImageBase64);
    setZone1SizeKb(42);
    setZone2Base64(sampleImageBase64);
    setZone2SizeKb(38);
    setCategory("FULL_WHEELCHAIR_OR_BLIND");
    setHelpersCount(0);
    setResidentName("Bpk. Sutrisno (Lansia Kursi Roda)");
    setNeighborhood("RT 04 / RW 02 - No. 14A, Petamburan");
  };

  // Kirim ke API Audit Spasial
  const handleRunAudit = async () => {
    if (!zone1Base64) {
      setErrorMsg("Foto Kamar Tidur (Zona 1) wajib diunggah sebelum audit.");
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
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.details || data.error || "Gagal memproses sensor audit AI.");
      }

      setIsFallbackMode(Boolean(data._isFallbackMode || data.meta?.isFallback));
      setAuditMeta(data.meta || null);
      const initialized = initializeConfirmedHazards(data.detected_hazards || []);
      setConfirmedHazards(initialized);
      setFamilyPlan(data.family_action_plan || null);
      const note = data.community_triage_metadata?.public_dispatch_note || "";
      setDispatchNote(note);

      // Hitung skor deterministik awal untuk sinkronisasi ke multi-role state
      const initialTriage = calculateDeterministicTriage({
        category,
        confirmedHazards: initialized,
        healthyHelpersCount: helpersCount,
      });

      // Update / masukkan data live scan ke daftar rumah tangga bersama
      const categoryLabelMap: Record<VulnerableCategory, string> = {
        FULL_WHEELCHAIR_OR_BLIND: "Disabilitas Kursi Roda / Tunanetra",
        ELDERLY_CANE_OR_DEAF: "Lansia Tongkat / Tunarungu",
        MODERATE_VULNERABLE: "Kerentanan Sedang",
      };

      const liveRecord: HouseholdRecord = {
        id: "HH-LIVE-001",
        resident_name: residentName || "Keluarga Warga Baru",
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
        interventions: [
          {
            id: "INT-LIVE-1",
            type: "RAMP_PORTABLE",
            label: "Papan Ramp Portabel Akses Teras Depan",
            estimated_cost_idr: 350000,
            is_fulfilled: false,
          },
          {
            id: "INT-LIVE-2",
            type: "L_BRACKET",
            label: "Siku Pengaman Lemari Pakaian Dinding",
            estimated_cost_idr: 45000,
            is_fulfilled: false,
          },
        ],
        scanned_at: "Baru Saja (Hasil Scan Mode Warga)",
        is_live_scan: true,
      };

      setHouseholds((prev) => [liveRecord, ...prev.filter((h) => h.id !== "HH-LIVE-001")]);
      setSyncNotice("Data audit spasial berhasil disinkronisasi ke Dashboard Admin RT dan BPBD/CSR!");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan saat memproses data.");
    } finally {
      setLoading(false);
    }
  };

  // Human-in-the-Loop: Pengguna mencentang / uncheck keabsahan deteksi AI
  const toggleHazardConfirmation = (index: number) => {
    const updated = confirmedHazards.map((item, idx) =>
      idx === index ? { ...item, confirmed: !item.confirmed } : item
    );
    setConfirmedHazards(updated);
    syncLiveHousehold(updated);
  };

  // Before-After Verification: Pengguna menandai bahaya sudah diperbaiki di rumah
  const toggleHazardResolved = (index: number) => {
    const updated = confirmedHazards.map((item, idx) =>
      idx === index ? { ...item, is_resolved: !item.is_resolved } : item
    );
    setConfirmedHazards(updated);
    syncLiveHousehold(updated);
  };

  // Sinkronisasi perubahan Before-After ke data agregat bersama secara instan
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

  // Perhitungan Deterministik Reaktif secara real-time untuk Mode Warga
  const triageResult: TriageResult | null = useMemo(() => {
    if (confirmedHazards.length === 0 && !familyPlan) return null;
    return calculateDeterministicTriage({
      category,
      confirmedHazards,
      healthyHelpersCount: helpersCount,
    });
  }, [category, confirmedHazards, helpersCount, familyPlan]);

  // Simulasi Toggle Dispatch Relawan (Mode Admin RT)
  const toggleDispatchVolunteer = (householdId: string) => {
    setDispatchedHouseholds((prev) => ({
      ...prev,
      [householdId]: !prev[householdId],
    }));
  };

  // Simulasi Donasi / Pemenuhan Kebutuhan Logistik (Mode Admin BPBD/CSR)
  const toggleInterventionFulfillment = (householdId: string, interventionId: string) => {
    setHouseholds((prev) =>
      prev.map((h) => {
        if (h.id === householdId) {
          const updatedInterventions = h.interventions.map((item) =>
            item.id === interventionId
              ? {
                  ...item,
                  is_fulfilled: !item.is_fulfilled,
                  sponsor: !item.is_fulfilled ? "CSR Mitra Tanggap Bencana" : undefined,
                }
              : item
          );
          return { ...h, interventions: updatedInterventions };
        }
        return h;
      })
    );
  };

  // Agregasi Data Statistik untuk Mode Admin BPBD / CSR
  const bpbdStats = useMemo(() => {
    const totalCount = households.length;
    const criticalCount = households.filter((h) => h.priority_category === "CRITICAL_PRIORITY").length;
    const highCount = households.filter((h) => h.priority_category === "HIGH_PRIORITY").length;
    const moderateCount = households.filter((h) => h.priority_category === "MODERATE").length;

    const avgInitialScore =
      totalCount > 0
        ? Number((households.reduce((acc, h) => acc + h.initial_score, 0) / totalCount).toFixed(1))
        : 0;

    const avgCurrentScore =
      totalCount > 0
        ? Number((households.reduce((acc, h) => acc + h.current_score, 0) / totalCount).toFixed(1))
        : 0;

    const totalRiskReductionPercent =
      avgInitialScore > 0
        ? Number((((avgInitialScore - avgCurrentScore) / avgInitialScore) * 100).toFixed(1))
        : 0;

    // Kebutuhan Logistik Keseluruhan
    let totalInterventions = 0;
    let fulfilledInterventions = 0;
    let totalFundingRequired = 0;
    let totalFundingFulfilled = 0;

    households.forEach((h) => {
      h.interventions.forEach((item) => {
        totalInterventions += 1;
        totalFundingRequired += item.estimated_cost_idr;
        if (item.is_fulfilled) {
          fulfilledInterventions += 1;
          totalFundingFulfilled += item.estimated_cost_idr;
        }
      });
    });

    return {
      totalCount,
      criticalCount,
      highCount,
      moderateCount,
      avgInitialScore,
      avgCurrentScore,
      totalRiskReductionPercent,
      totalInterventions,
      fulfilledInterventions,
      totalFundingRequired,
      totalFundingFulfilled,
    };
  }, [households]);

  // Daftar RT yang terurut dari skor tertinggi ke terendah (Mode Admin RT)
  const sortedRtHouseholds = useMemo(() => {
    return [...households]
      .filter((h) => {
        if (rtPriorityFilter === "ALL") return true;
        return h.priority_category === rtPriorityFilter;
      })
      .sort((a, b) => b.current_score - a.current_score);
  }, [households, rtPriorityFilter]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-16">
      {/* HEADER UTAMA & ROLE SWITCHER */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-50 shadow-md">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center font-black text-lg text-white shadow-inner">
              K
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-base md:text-lg tracking-tight">
                  KAWAL.AI &bull; Mitigasi Bencana Inklusif
                </h1>
                <span className="text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                  Zero-Hallucination Engine
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">
                Dual-Zone Spatial Audit &amp; Deterministic Triage BNPB
              </p>
            </div>
          </div>

          {/* Quick Role Switcher */}
          <div className="flex items-center bg-slate-800/80 p-1 rounded-xl border border-slate-700/60 text-xs">
            <button
              type="button"
              onClick={() => setActiveRole("WARGA")}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                activeRole === "WARGA"
                  ? "bg-red-600 text-white shadow-sm font-semibold"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Mode Warga
            </button>
            <button
              type="button"
              onClick={() => setActiveRole("ADMIN_RT")}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer flex items-center gap-1.5 ${
                activeRole === "ADMIN_RT"
                  ? "bg-red-600 text-white shadow-sm font-semibold"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <span>Mode Admin RT</span>
              <span className="bg-red-500/40 text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                {households.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveRole("ADMIN_BPBD")}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer flex items-center gap-1.5 ${
                activeRole === "ADMIN_BPBD"
                  ? "bg-red-600 text-white shadow-sm font-semibold"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <span>Mode BPBD / CSR</span>
              <span className="bg-emerald-500/30 text-emerald-300 text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                Agregat
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* SINKRONISASI NOTIFIKASI TOAST */}
      {syncNotice && (
        <div className="max-w-6xl mx-auto px-4 mt-3">
          <div className="p-3 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-900 text-xs flex items-center justify-between shadow-sm">
            <span className="flex items-center gap-2">
              <span className="font-bold text-emerald-700">✓ Sinkronisasi Berhasil:</span> {syncNotice}
            </span>
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              className="text-[11px] font-bold text-emerald-800 hover:underline"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. TAMPILAN MODE WARGA (AUDIT SPASIAL & HUMAN-IN-THE-LOOP)               */}
      {/* ========================================================================= */}
      {activeRole === "WARGA" && (
        <main className="max-w-6xl mx-auto px-4 mt-6 space-y-6">
          {/* BANNER FALLBACK RESILIENCE */}
          {isFallbackMode && (
            <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-sm flex items-start gap-3 shadow-sm">
              <span className="text-xl">⚠️</span>
              <div>
                <h2 className="font-bold">Mode Siaga Fallback Aktif (Resilience BNPB)</h2>
                <p className="text-xs text-amber-800 mt-0.5">
                  Koneksi Google Gemini API dialihkan otomatis ke benchmark spasial cadangan berstandar BNPB. Sistem kalkulasi deterministik tetap 100% akurat tanpa crash.
                </p>
              </div>
            </div>
          )}

          {/* ERROR NOTIFICATION */}
          {errorMsg && (
            <div className="p-4 rounded-xl border border-red-300 bg-red-50 text-red-900 text-sm flex items-start justify-between gap-3 shadow-sm">
              <div>
                <h2 className="font-bold text-red-800">Perhatian</h2>
                <p className="text-xs text-red-700 mt-0.5">{errorMsg}</p>
              </div>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-xs text-red-600 font-bold hover:underline"
              >
                Tutup
              </button>
            </div>
          )}

          {/* CARD INPUT AUDIT SPASIAL */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <span>📸</span> Audit Spasial Ruangan &amp; Akses Jalur Evakuasi
                </h2>
                <p className="text-xs text-slate-500">
                  AI bertindak sebagai Sensor tertutup (Closed-Vocabulary). Penilaian risiko dihitung deterministik oleh sistem.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLoadDemoPreset}
                className="text-xs px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 font-semibold hover:bg-red-100 transition self-start sm:self-auto cursor-pointer"
              >
                ⚡ Muat Preset Demo Cepat
              </button>
            </div>

            {/* PARAMETER DATA KELUARGA & KERENTANAN */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nama Kepala Keluarga / Lansia
                </label>
                <input
                  type="text"
                  value={residentName}
                  onChange={(e) => setResidentName(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-red-500"
                  placeholder="Contoh: Bpk. Sutrisno"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Lokasi Domisili (RT/RW)
                </label>
                <input
                  type="text"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-red-500"
                  placeholder="RT 04 / RW 02"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Kategori Kerentanan (V_profile)
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as VulnerableCategory)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  <option value="FULL_WHEELCHAIR_OR_BLIND">
                    Kursi Roda / Tunanetra (Skor 100)
                  </option>
                  <option value="ELDERLY_CANE_OR_DEAF">
                    Lansia Tongkat / Tunarungu (Skor 70)
                  </option>
                  <option value="MODERATE_VULNERABLE">
                    Kerentanan Sedang (Skor 40)
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Pendamping Sehat di Rumah (C_deficit)
                </label>
                <select
                  value={helpersCount}
                  onChange={(e) => setHelpersCount(Number(e.target.value))}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  <option value={0}>0 Orang (Defisit Kritis - 100)</option>
                  <option value={1}>1 Orang (Defisit Tinggi - 70)</option>
                  <option value={2}>2 Orang (Kapasitas Aman - 30)</option>
                  <option value={3}>3+ Orang (Kapasitas Aman - 30)</option>
                </select>
              </div>
            </div>

            {/* DUAL-ZONE PHOTO UPLOAD (KOMPRESI CANVAS OTOMATIS) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {/* ZONA 1: KAMAR TIDUR */}
              <div className="p-4 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 flex flex-col items-center justify-center text-center relative">
                <span className="text-2xl mb-1">🛏️</span>
                <strong className="text-xs font-bold text-slate-900">
                  Zona 1: Foto Kamar Tidur (Wajib)
                </strong>
                <p className="text-[11px] text-slate-500 max-w-xs mt-0.5">
                  Sorot tempat tidur, lemari pakaian tinggi, dan akses lantai menuju pintu keluar.
                </p>

                {zone1Base64 ? (
                  <div className="mt-3 w-full">
                    <div className="relative rounded-lg overflow-hidden border border-slate-300 bg-black max-h-44 flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={zone1Base64}
                        alt="Pratinjau Zona 1"
                        className="object-contain max-h-44 w-full"
                      />
                      <span className="absolute bottom-1 right-1 bg-black/70 text-white text-[10px] px-1.5 py-0.5 rounded font-mono">
                        Canvas 1024px: {zone1SizeKb} KB (JPEG 0.7)
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenLiveCamera("ZONE_1")}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 font-semibold transition cursor-pointer flex items-center gap-1"
                      >
                        <span>📸 Foto Ulang</span>
                      </button>
                      <label className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold transition cursor-pointer flex items-center gap-1">
                        <span>🖼️ Ganti File</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleZone1Upload}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setZone1Base64(null);
                          setZone1SizeKb(0);
                        }}
                        className="text-[11px] px-2 py-1 text-slate-400 hover:text-red-600 font-semibold transition cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    {/* Opsi 1: Kamera HP Live Viewfinder */}
                    <button
                      type="button"
                      onClick={() => handleOpenLiveCamera("ZONE_1")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 active:scale-95 transition shadow-sm cursor-pointer"
                    >
                      <span>📸</span>
                      <span>Kamera HP (Live)</span>
                    </button>

                    {/* Opsi 2: Kamera Bawaan HP (Direct Native Capture) */}
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 active:scale-95 transition shadow-sm cursor-pointer">
                      <span>📱</span>
                      <span>Kamera Bawaan</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleZone1Upload}
                        className="hidden"
                      />
                    </label>

                    {/* Opsi 3: Unggah File / Galeri */}
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white text-slate-700 border border-slate-300 text-xs font-semibold hover:bg-slate-100 active:scale-95 transition shadow-sm cursor-pointer">
                      <span>🖼️</span>
                      <span>Galeri / File</span>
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

              {/* ZONA 2: TERAS / GANG */}
              <div className="p-4 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 flex flex-col items-center justify-center text-center relative">
                <span className="text-2xl mb-1">🚪</span>
                <strong className="text-xs font-bold text-slate-900">
                  Zona 2: Foto Teras / Jalan Gang (Opsional)
                </strong>
                <p className="text-[11px] text-slate-500 max-w-xs mt-0.5">
                  Sorot undakan tangga teras, selokan depan rumah, pot tanaman, atau mulut gang.
                </p>

                {zone2Base64 ? (
                  <div className="mt-3 w-full">
                    <div className="relative rounded-lg overflow-hidden border border-slate-300 bg-black max-h-44 flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={zone2Base64}
                        alt="Pratinjau Zona 2"
                        className="object-contain max-h-44 w-full"
                      />
                      <span className="absolute bottom-1 right-1 bg-black/70 text-white text-[10px] px-1.5 py-0.5 rounded font-mono">
                        Canvas 1024px: {zone2SizeKb} KB (JPEG 0.7)
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenLiveCamera("ZONE_2")}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 font-semibold transition cursor-pointer flex items-center gap-1"
                      >
                        <span>📸 Foto Ulang</span>
                      </button>
                      <label className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold transition cursor-pointer flex items-center gap-1">
                        <span>🖼️ Ganti File</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleZone2Upload}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setZone2Base64(null);
                          setZone2SizeKb(0);
                        }}
                        className="text-[11px] px-2 py-1 text-slate-400 hover:text-red-600 font-semibold transition cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    {/* Opsi 1: Kamera HP Live Viewfinder */}
                    <button
                      type="button"
                      onClick={() => handleOpenLiveCamera("ZONE_2")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 active:scale-95 transition shadow-sm cursor-pointer"
                    >
                      <span>📸</span>
                      <span>Kamera HP (Live)</span>
                    </button>

                    {/* Opsi 2: Kamera Bawaan HP (Direct Native Capture) */}
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 active:scale-95 transition shadow-sm cursor-pointer">
                      <span>📱</span>
                      <span>Kamera Bawaan</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleZone2Upload}
                        className="hidden"
                      />
                    </label>

                    {/* Opsi 3: Unggah File / Galeri */}
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white text-slate-700 border border-slate-300 text-xs font-semibold hover:bg-slate-100 active:scale-95 transition shadow-sm cursor-pointer">
                      <span>🖼️</span>
                      <span>Galeri / File</span>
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

            {/* TOMBOL AKSI AUDIT */}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                disabled={loading || !zone1Base64}
                onClick={handleRunAudit}
                className={`px-6 py-3 rounded-xl font-bold text-xs flex items-center gap-2 text-white shadow-md transition cursor-pointer ${
                  loading || !zone1Base64
                    ? "bg-slate-400 cursor-not-allowed"
                    : "bg-red-600 hover:bg-red-700 active:scale-95"
                }`}
              >
                {loading ? (
                  <>
                    <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                    <span>Memindai Bahaya Spasial (Sensor Closed-Vocabulary)...</span>
                  </>
                ) : (
                  <>
                    <span>Jalankan Audit Spasial (Sensor AI BNPB)</span>
                    <span>&rarr;</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* HASIL AUDIT, HUMAN-IN-THE-LOOP, & ENGINE DETERMINISTIK */}
          {triageResult && (
            <section className="space-y-6 animate-fadeIn">
              {/* KARTU SKOR PRIORITAS DETERMINISTIK */}
              <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-xl border border-slate-800">
                <div className="flex flex-col md:flex-row justify-between md:items-center gap-6 pb-6 border-b border-slate-800">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Deterministic Triage Engine Result
                    </span>
                    <h3 className="text-xl md:text-2xl font-black text-white mt-1">
                      Skor Prioritas Evakuasi: {triageResult.scores.finalScore} / 100
                    </h3>
                    <p className="text-xs text-slate-300 mt-1 max-w-xl">
                      {triageResult.scores.rationale}
                    </p>
                  </div>

                  <div className="flex flex-col items-start md:items-end gap-1 shrink-0">
                    <span
                      className={`px-3 py-1.5 rounded-xl font-bold text-xs uppercase tracking-wide shadow-sm ${
                        triageResult.scores.badgeColor === "red"
                          ? "bg-red-600 text-white"
                          : triageResult.scores.badgeColor === "yellow"
                          ? "bg-amber-400 text-slate-950 font-black"
                          : "bg-emerald-500 text-white"
                      }`}
                    >
                      {triageResult.scores.badgeLabel}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      Formula: S_priority = 0.45(V) + 0.35(H) + 0.20(C)
                    </span>
                    {auditMeta && (
                      <span className="text-[10px] font-mono text-emerald-400 bg-slate-800/90 border border-slate-700/80 px-2 py-0.5 rounded">
                        Model: {auditMeta.usedModel} {auditMeta.isFallback ? "(Fallback)" : "(Live)"}
                      </span>
                    )}
                  </div>
                </div>

                {/* RINCIAN MATEMATIS RUMUS DETERMINISTIK */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6 text-xs">
                  <div className="bg-slate-800/80 p-3.5 rounded-xl border border-slate-700/60">
                    <div className="text-slate-400 text-[11px] font-medium">
                      1. Kerentanan Fisik (V_profile &times; 45%)
                    </div>
                    <div className="text-lg font-bold text-amber-400 mt-1">
                      {triageResult.scores.vProfileWeighted} poin
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Basis Skor: {triageResult.scores.vProfile} (Bobot 0.45)
                    </div>
                  </div>

                  <div className="bg-slate-800/80 p-3.5 rounded-xl border border-slate-700/60">
                    <div className="text-slate-400 text-[11px] font-medium">
                      2. Bahaya Ruangan Aktif (H_room &times; 35%)
                    </div>
                    <div className="text-lg font-bold text-red-400 mt-1">
                      {triageResult.scores.hRoomWeighted} poin
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Basis Skor: {triageResult.scores.hRoom} ({triageResult.activeHazards.length} bahaya aktif)
                    </div>
                  </div>

                  <div className="bg-slate-800/80 p-3.5 rounded-xl border border-slate-700/60">
                    <div className="text-slate-400 text-[11px] font-medium">
                      3. Defisit Pendamping (C_deficit &times; 20%)
                    </div>
                    <div className="text-lg font-bold text-blue-400 mt-1">
                      {triageResult.scores.cDeficitWeighted} poin
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Basis Skor: {triageResult.scores.cDeficit} ({helpersCount} pendamping sehat)
                    </div>
                  </div>
                </div>
              </div>

              {/* HUMAN-IN-THE-LOOP & VERIFIKASI PERBAIKAN */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                      <span>🛡️</span> Hasil Sensor AI &amp; Konfirmasi Pengguna (Human-in-the-Loop)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Pengguna memiliki kendali penuh: uncheck deteksi yang keliru, atau klik tombol untuk memverifikasi perbaikan mandiri.
                    </p>
                  </div>
                  <div className="text-xs text-slate-500">
                    <span className="font-bold text-emerald-600">{triageResult.resolvedHazards.length}</span> selesai &bull;{" "}
                    <span className="font-bold text-red-600">{triageResult.activeHazards.length}</span> aktif
                  </div>
                </div>

                {confirmedHazards.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 text-xs bg-slate-50 rounded-xl border border-dashed">
                    Sensor AI tidak mendeteksi bahaya struktural kritis pada foto yang diunggah. Ruangan dalam batas aman.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {confirmedHazards.map((item, idx) => {
                      const catalog = HAZARD_CATALOG[item.hazard_code];
                      const isHigh = catalog?.risk_level === "HIGH";
                      const isMed = catalog?.risk_level === "MEDIUM";

                      return (
                        <div
                          key={idx}
                          className={`p-4 rounded-xl border transition ${
                            !item.confirmed
                              ? "bg-slate-100 border-slate-200 opacity-60"
                              : item.is_resolved
                              ? "bg-emerald-50/70 border-emerald-300"
                              : "bg-white border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                            <div className="flex items-start gap-3">
                              {/* Checkbox Human-in-the-Loop */}
                              <input
                                type="checkbox"
                                checked={item.confirmed}
                                onChange={() => toggleHazardConfirmation(idx)}
                                className="mt-1 h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500 cursor-pointer"
                                title="Centang untuk mengonfirmasi bahwa bahaya ini benar-benar ada di rumah Anda"
                              />

                              <div>
                                <div className="flex flex-wrap items-center gap-2 mb-1">
                                  <span
                                    className={`text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-wider ${
                                      item.is_resolved
                                        ? "bg-emerald-600 text-white"
                                        : isHigh
                                        ? "bg-red-600 text-white"
                                        : isMed
                                        ? "bg-amber-500 text-white"
                                        : "bg-slate-600 text-white"
                                    }`}
                                  >
                                    {item.is_resolved
                                      ? "RESOLVED ✓"
                                      : `${catalog?.risk_level || "MEDIUM"} (+${catalog?.weight || 15} POIN)`}
                                  </span>

                                  <span className="text-[10px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                                    {item.zone === "ZONE_INDOOR" ? "Zona 1: Kamar Tidur" : "Zona 2: Teras / Gang"}
                                  </span>

                                  <span className="text-[10px] font-mono text-slate-400">
                                    AI Conf: {Math.round(item.confidence * 100)}%
                                  </span>
                                </div>

                                <strong
                                  className={`text-sm block ${
                                    item.is_resolved
                                      ? "line-through text-slate-400"
                                      : !item.confirmed
                                      ? "line-through text-slate-400"
                                      : "text-slate-900"
                                  }`}
                                >
                                  {catalog?.name_id || item.hazard_code}
                                </strong>

                                {/* Bukti Visual Sensor AI */}
                                <p className="text-xs text-slate-600 mt-1">
                                  <span className="font-semibold text-slate-700">Bukti Visual:</span> {item.visual_evidence}
                                </p>

                                {/* Solusi Deterministik Resmi BNPB */}
                                <div className="mt-2 p-2.5 rounded-lg bg-blue-50/70 border border-blue-100 text-xs text-blue-950">
                                  <span className="font-bold text-blue-900 block mb-0.5">
                                    🛠️ Solusi Mitigasi Resmi BNPB ({catalog?.quick_fix_time_estimate || "15 menit"}):
                                  </span>
                                  <span>{catalog?.official_mitigation}</span>
                                </div>
                              </div>
                            </div>

                            {/* Tombol Before-After Verification */}
                            <div className="shrink-0 self-end sm:self-start">
                              {item.confirmed && (
                                <button
                                  type="button"
                                  onClick={() => toggleHazardResolved(idx)}
                                  className={`px-3 py-1.5 text-xs font-bold rounded-xl transition cursor-pointer ${
                                    item.is_resolved
                                      ? "bg-slate-200 text-slate-700 hover:bg-slate-300"
                                      : "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm"
                                  }`}
                                >
                                  {item.is_resolved ? "Batalkan Selesai" : "✓ Tandai Sudah Diperbaiki"}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* SOP AKSI KELUARGA & TAS SIAGA BENCANA */}
              {familyPlan && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
                    <h4 className="font-bold text-sm text-slate-900 flex items-center justify-between">
                      <span>📋 SOP Pembagian Peran Evakuasi Cepat</span>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-red-100 text-red-700">
                        Target: {familyPlan.estimated_evacuation_minutes} Menit
                      </span>
                    </h4>
                    <p className="text-xs text-slate-500">
                      Prosedur operasional standar mandiri keluarga untuk menyelamatkan anggota rentan sebelum tim SAR tiba.
                    </p>
                    <ul className="space-y-2.5 pt-1">
                      {familyPlan.role_assignments.map((role, rIdx) => (
                        <li key={rIdx} className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                          <strong className="block text-slate-900 mb-0.5">{role.member_role}</strong>
                          <span className="text-slate-600 leading-relaxed">{role.specific_task}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
                    <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                      <span>🎒</span> Isi Tas Siaga Bencana (Inklusif Spesifik)
                    </h4>
                    <p className="text-xs text-slate-500">
                      Perlengkapan wajib yang harus ditempatkan tepat di samping pintu keluar evakuasi.
                    </p>
                    <ul className="space-y-2 pt-1 text-xs">
                      {familyPlan.emergency_bag_essentials.map((essential, eIdx) => (
                        <li key={eIdx} className="flex items-start gap-2 text-slate-700">
                          <span className="text-emerald-600 font-bold">✓</span>
                          <span>{essential}</span>
                        </li>
                      ))}
                    </ul>

                    {dispatchNote && (
                      <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                        <strong className="block text-amber-900 mb-1">
                          📢 Catatan Dispatch untuk Komunitas RT / Relawan:
                        </strong>
                        <p className="text-slate-700">{dispatchNote}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}
        </main>
      )}

      {/* ========================================================================= */}
      {/* 2. TAMPILAN MODE ADMIN RT (TRIAGE PRIORITAS EVAKUASI & DISPATCH WARGA)    */}
      {/* ========================================================================= */}
      {activeRole === "ADMIN_RT" && (
        <main className="max-w-6xl mx-auto px-4 mt-6 space-y-6">
          {/* BANNER IDENTITAS ADMIN RT */}
          <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-md border border-slate-800 flex flex-col md:flex-row justify-between md:items-center gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl">🏘️</span>
                <h2 className="text-lg font-bold text-white">
                  Dashboard Siaga Bencana: Pengurus RT 04 / RW 02
                </h2>
                <span className="text-[10px] bg-red-600 text-white px-2 py-0.5 rounded-full font-bold">
                  Live Triage
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 max-w-2xl">
                Daftar rumah warga rentan terurut secara otomatis dari skor prioritas tertinggi ke terendah. Gunakan catatan dispatch untuk mengarahkan relawan lingkungan saat status siaga/sirine berbunyi.
              </p>
            </div>

            {/* QUICK STAT PILLS */}
            <div className="flex items-center gap-2 text-xs">
              <div className="bg-slate-800 px-3 py-2 rounded-xl border border-slate-700 text-center">
                <div className="text-red-400 font-black text-base">{bpbdStats.criticalCount}</div>
                <div className="text-[10px] text-slate-400">Prioritas Kritis</div>
              </div>
              <div className="bg-slate-800 px-3 py-2 rounded-xl border border-slate-700 text-center">
                <div className="text-amber-400 font-black text-base">{bpbdStats.highCount}</div>
                <div className="text-[10px] text-slate-400">Prioritas Tinggi</div>
              </div>
              <div className="bg-slate-800 px-3 py-2 rounded-xl border border-slate-700 text-center">
                <div className="text-emerald-400 font-black text-base">{bpbdStats.moderateCount}</div>
                <div className="text-[10px] text-slate-400">Moderat/Aman</div>
              </div>
            </div>
          </div>

          {/* FILTER PRIORITAS & KONTROL */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="flex items-center gap-1.5 flex-wrap text-xs">
              <span className="font-bold text-slate-600 mr-1">Filter Kategori:</span>
              <button
                type="button"
                onClick={() => setRtPriorityFilter("ALL")}
                className={`px-3 py-1.5 rounded-xl font-semibold transition cursor-pointer ${
                  rtPriorityFilter === "ALL"
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Semua ({households.length})
              </button>
              <button
                type="button"
                onClick={() => setRtPriorityFilter("CRITICAL_PRIORITY")}
                className={`px-3 py-1.5 rounded-xl font-semibold transition cursor-pointer ${
                  rtPriorityFilter === "CRITICAL_PRIORITY"
                    ? "bg-red-600 text-white"
                    : "bg-red-50 text-red-700 hover:bg-red-100"
                }`}
              >
                Kritis Merah ({bpbdStats.criticalCount})
              </button>
              <button
                type="button"
                onClick={() => setRtPriorityFilter("HIGH_PRIORITY")}
                className={`px-3 py-1.5 rounded-xl font-semibold transition cursor-pointer ${
                  rtPriorityFilter === "HIGH_PRIORITY"
                    ? "bg-amber-500 text-white"
                    : "bg-amber-50 text-amber-700 hover:bg-amber-100"
                }`}
              >
                Tinggi Kuning ({bpbdStats.highCount})
              </button>
              <button
                type="button"
                onClick={() => setRtPriorityFilter("MODERATE")}
                className={`px-3 py-1.5 rounded-xl font-semibold transition cursor-pointer ${
                  rtPriorityFilter === "MODERATE"
                    ? "bg-emerald-600 text-white"
                    : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                }`}
              >
                Moderat Hijau ({bpbdStats.moderateCount})
              </button>
            </div>

            <div className="text-xs text-slate-500">
              Terurut: <strong className="text-slate-900">Skor Prioritas Tertinggi &rarr; Terendah</strong>
            </div>
          </div>

          {/* DAFTAR KARTU RUMAH TANGGA PRIORITAS */}
          <div className="space-y-4">
            {sortedRtHouseholds.map((item, idx) => {
              const isCritical = item.priority_category === "CRITICAL_PRIORITY";
              const isHigh = item.priority_category === "HIGH_PRIORITY";
              const isDispatched = dispatchedHouseholds[item.id] ?? false;

              return (
                <div
                  key={item.id}
                  className={`p-5 rounded-2xl border transition shadow-sm bg-white ${
                    isCritical
                      ? "border-red-300 hover:border-red-400"
                      : isHigh
                      ? "border-amber-300 hover:border-amber-400"
                      : "border-slate-200"
                  }`}
                >
                  <div className="flex flex-col lg:flex-row justify-between items-start gap-4">
                    {/* INFO UTAMA WARGA */}
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-400">
                          #{idx + 1}
                        </span>
                        <h3 className="font-bold text-base text-slate-900">
                          {item.resident_name}
                        </h3>
                        {item.is_live_scan && (
                          <span className="text-[10px] bg-blue-100 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full font-bold">
                            Live Scan Mode Warga
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                            isCritical
                              ? "bg-red-600 text-white"
                              : isHigh
                              ? "bg-amber-400 text-slate-950 font-black"
                              : "bg-emerald-500 text-white"
                          }`}
                        >
                          {isCritical
                            ? "PRIORITAS KRITIS (Merah)"
                            : isHigh
                            ? "PRIORITAS TINGGI (Kuning)"
                            : "MODERAT (Hijau)"}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 flex flex-wrap items-center gap-y-1 gap-x-3">
                        <span>📍 {item.address_rt}</span>
                        <span>&bull;</span>
                        <span className="font-medium text-slate-800">♿ {item.category_label}</span>
                        <span>&bull;</span>
                        <span>
                          👥 {item.healthy_helpers_count} Pendamping Sehat di Rumah
                        </span>
                      </div>

                      {/* CATATAN DISPATCH RELAWAN (PUBLIC DISPATCH NOTE) */}
                      <div className="mt-3 p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs">
                        <div className="flex items-center gap-1.5 font-bold text-amber-900 mb-0.5">
                          <span>📢</span>
                          <span>Instruksi Dispatch Relawan RT:</span>
                        </div>
                        <p className="text-slate-800 leading-relaxed">
                          {item.public_dispatch_note}
                        </p>
                      </div>

                      {/* INDIKATOR STATUS BAHAYA RUANG */}
                      <div className="flex items-center gap-2 text-xs pt-1">
                        <span className="text-slate-500">Status Bahaya Fisik:</span>
                        <span className="px-2 py-0.5 rounded bg-red-100 text-red-700 font-semibold text-[11px]">
                          {item.active_hazards_count} Belum Diperbaiki
                        </span>
                        {item.resolved_hazards_count > 0 && (
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-semibold text-[11px]">
                            {item.resolved_hazards_count} Sudah Diperbaiki
                          </span>
                        )}
                      </div>
                    </div>

                    {/* SKOR PRIORITAS & TOMBOL DISPATCH RELAWAN */}
                    <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end justify-between gap-3 shrink-0 self-stretch lg:self-auto border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
                      <div className="text-left lg:text-right">
                        <div className="text-xs text-slate-400 font-medium">Skor Prioritas</div>
                        <div className="text-3xl font-black text-slate-900 leading-none mt-0.5">
                          {item.current_score}
                          <span className="text-xs font-normal text-slate-400"> / 100</span>
                        </div>
                        {item.initial_score !== item.current_score && (
                          <div className="text-[11px] text-emerald-600 font-semibold mt-1">
                            Turun dari {item.initial_score} (-{(item.initial_score - item.current_score).toFixed(1)} poin)
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleDispatchVolunteer(item.id)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition shadow-sm cursor-pointer flex items-center gap-1.5 ${
                          isDispatched
                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                            : "bg-red-600 text-white hover:bg-red-700 active:scale-95"
                        }`}
                      >
                        {isDispatched ? (
                          <>
                            <span>✓ Relawan RT Siaga</span>
                          </>
                        ) : (
                          <>
                            <span>🚨 Siagakan Relawan Evakuasi</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      )}

      {/* ========================================================================= */}
      {/* 3. TAMPILAN MODE ADMIN BPBD / CSR (AGREGAT STATISTIK & IMPACT MITIGASI)  */}
      {/* ========================================================================= */}
      {activeRole === "ADMIN_BPBD" && (
        <main className="max-w-6xl mx-auto px-4 mt-6 space-y-6">
          {/* HEADER BPBD / CSR */}
          <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-md border border-slate-800 flex flex-col md:flex-row justify-between md:items-center gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl">📊</span>
                <h2 className="text-lg font-bold text-white">
                  Dashboard Agregat Kesiapsiagaan: BPBD &amp; Mitra CSR
                </h2>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full font-bold">
                  Wilayah RT 04 / RW 02 Petamburan
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 max-w-2xl">
                Pantauan metrik dampak intervensi mitigasi sebelum vs sesudah (*Before-After*), distribusi tingkat risiko lingkungan, dan penyaluran alokasi logistik CSR tepat sasaran.
              </p>
            </div>

            <div className="text-xs text-slate-400 text-left md:text-right">
              <div>Total Anggaran Terhimpun:</div>
              <div className="text-lg font-black text-emerald-400">
                Rp {bpbdStats.totalFundingFulfilled.toLocaleString("id-ID")}
              </div>
            </div>
          </div>

          {/* 4 KARTU STATISTIK UTAMA (IMPACT & RISK REDUCTION) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* KPI 1: PERSENTASE PENURUNAN RISIKO */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs text-slate-500 font-semibold block">
                Penurunan Risiko Lingkungan
              </span>
              <div className="text-3xl font-black text-emerald-600">
                {bpbdStats.totalRiskReductionPercent}%
              </div>
              <p className="text-[11px] text-slate-500 pt-1">
                Dihitung dari selisih skor awal vs sesudah perbaikan fisik mandiri &amp; CSR.
              </p>
            </div>

            {/* KPI 2: RATA-RATA SKOR BEFORE VS AFTER */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs text-slate-500 font-semibold block">
                Rata-rata Skor Risiko (Before &rarr; After)
              </span>
              <div className="text-2xl font-black text-slate-900 flex items-center gap-2">
                <span className="text-red-600 line-through text-xl">{bpbdStats.avgInitialScore}</span>
                <span>&rarr;</span>
                <span className="text-emerald-600 text-3xl">{bpbdStats.avgCurrentScore}</span>
              </div>
              <p className="text-[11px] text-slate-500 pt-1">
                Dari target standar aman BNPB (Skor &lt; 50).
              </p>
            </div>

            {/* KPI 3: POPULASI RENTAN TERDATA */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs text-slate-500 font-semibold block">
                Warga Rentan Terdata
              </span>
              <div className="text-3xl font-black text-slate-900">
                {bpbdStats.totalCount} <span className="text-sm font-normal text-slate-500">Rumah</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-1">
                <span className="text-red-600 font-bold">{bpbdStats.criticalCount} Kritis</span> &bull;
                <span className="text-amber-600 font-bold">{bpbdStats.highCount} Tinggi</span> &bull;
                <span className="text-emerald-600 font-bold">{bpbdStats.moderateCount} Moderat</span>
              </div>
            </div>

            {/* KPI 4: TINGKAT PEMENUHAN LOGISTIK */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs text-slate-500 font-semibold block">
                Realisasi Bantuan Logistik CSR
              </span>
              <div className="text-3xl font-black text-blue-600">
                {bpbdStats.fulfilledInterventions} / {bpbdStats.totalInterventions}
              </div>
              <p className="text-[11px] text-slate-500 pt-1">
                Paket ramp, siku besi, dan anti-slip tersalurkan ke rumah warga.
              </p>
            </div>
          </div>

          {/* TABEL LOGISTIK INTERVENSI & CSR SPONSORSHIP MATRIX */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <span>📦</span> Matriks Kebutuhan Logistik Mitigasi &amp; CSR Sponsorship
                </h3>
                <p className="text-xs text-slate-500">
                  Daftar intervensi fisik spesifik hasil audit spasial yang dapat didanai oleh program CSR perusahaan atau anggaran BPBD.
                </p>
              </div>
              <div className="text-xs text-slate-500">
                Kebutuhan Dana Sisa: <strong className="text-red-600">Rp {(bpbdStats.totalFundingRequired - bpbdStats.totalFundingFulfilled).toLocaleString("id-ID")}</strong>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-700 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Penerima &amp; Lokasi</th>
                    <th className="py-3 px-4">Kebutuhan Item Logistik</th>
                    <th className="py-3 px-4">Estimasi Biaya</th>
                    <th className="py-3 px-4">Status &amp; Mitra Sponsor</th>
                    <th className="py-3 px-4 text-right">Aksi Alokasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {households.map((h) =>
                    h.interventions.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-3 px-4">
                          <strong className="block text-slate-900">{h.resident_name}</strong>
                          <span className="text-slate-500 text-[11px]">{h.address_rt}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-slate-800 block">{item.label}</span>
                          <span className="text-[10px] text-slate-500 font-mono">Kode: {item.type}</span>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-800">
                          Rp {item.estimated_cost_idr.toLocaleString("id-ID")}
                        </td>
                        <td className="py-3 px-4">
                          {item.is_fulfilled ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                              <span>✓ Terpenuhi</span>
                              {item.sponsor && <span className="font-normal">({item.sponsor})</span>}
                            </span>
                          ) : (
                            <span className="inline-block px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">
                              Menunggu Alokasi
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => toggleInterventionFulfillment(h.id, item.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                              item.is_fulfilled
                                ? "bg-slate-200 text-slate-700 hover:bg-slate-300"
                                : "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm"
                            }`}
                          >
                            {item.is_fulfilled ? "Batalkan" : "Alokasikan CSR"}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      )}

      {/* MODAL LIVE CAMERA VIEWFINDER (HP / WEBCAM) */}
      {activeCameraZone && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
            {/* Modal Header */}
            <div className="p-3 bg-slate-800/90 border-b border-slate-700 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <span className="text-base">📸</span>
                <div>
                  <h4 className="text-xs font-bold text-white">
                    {activeCameraZone === "ZONE_1"
                      ? "Kamera HP: Foto Kamar Tidur (Zona 1)"
                      : "Kamera HP: Foto Teras / Gang (Zona 2)"}
                  </h4>
                  <p className="text-[10px] text-slate-400">
                    {activeCameraZone === "ZONE_1"
                      ? "Arahkan ke kasur, lemari pakaian, dan lantai akses pintu"
                      : "Arahkan ke undakan teras, got drainase, atau akses gang"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseLiveCamera}
                className="w-7 h-7 rounded-full bg-slate-700 hover:bg-slate-600 flex items-center justify-center text-slate-300 hover:text-white text-xs cursor-pointer transition"
                title="Tutup Kamera"
              >
                ✕
              </button>
            </div>

            {/* Video Viewfinder Area */}
            <div className="relative bg-black aspect-[4/3] flex items-center justify-center overflow-hidden">
              {cameraError ? (
                <div className="p-6 text-center text-slate-300 max-w-xs">
                  <span className="text-3xl mb-2 block">⚠️</span>
                  <p className="text-xs text-red-400 font-semibold mb-3">{cameraError}</p>
                  <div className="flex flex-col gap-2">
                    <label className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold cursor-pointer transition shadow-sm">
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
                    <button
                      type="button"
                      onClick={() => startCameraStream(facingMode)}
                      className="text-[11px] text-slate-400 hover:text-white underline cursor-pointer"
                    >
                      Coba Buka Kamera Lagi
                    </button>
                  </div>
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

                  {/* Grid Framing Overlay (Pedoman Sudut Pandang) */}
                  <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3 border border-white/20">
                    <div className="border-r border-b border-white/10" />
                    <div className="border-r border-b border-white/10" />
                    <div className="border-b border-white/10" />
                    <div className="border-r border-b border-white/10" />
                    <div className="border-r border-b border-white/10" />
                    <div className="border-b border-white/10" />
                    <div className="border-r border-b border-white/10" />
                    <div className="border-r border-b border-white/10" />
                    <div />
                  </div>

                  {/* Loading State */}
                  {cameraLoading && (
                    <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center text-white gap-2">
                      <span className="animate-spin inline-block w-6 h-6 border-2 border-white border-t-transparent rounded-full" />
                      <span className="text-xs font-semibold">Mengaktifkan Sensor Kamera HP...</span>
                    </div>
                  )}

                  {/* Badge Resolusi & Kompresi */}
                  <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm text-[10px] text-white px-2 py-0.5 rounded font-mono border border-white/10">
                    Auto-Compress: 1024px JPEG 0.7
                  </div>
                </>
              )}
            </div>

            {/* Viewfinder Controls */}
            <div className="p-3 bg-slate-800 flex items-center justify-between">
              {/* Tombol Balik Kamera (Depan / Belakang) */}
              <button
                type="button"
                onClick={handleFlipCamera}
                disabled={cameraLoading || Boolean(cameraError)}
                className="flex flex-col items-center gap-1 text-[10px] text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer transition"
                title="Ganti Arah Kamera"
              >
                <span className="text-lg">🔄</span>
                <span>{facingMode === "environment" ? "Belakang" : "Depan"}</span>
              </button>

              {/* Tombol Shutter Ambil Foto */}
              <button
                type="button"
                onClick={handleCaptureFromVideo}
                disabled={cameraLoading || Boolean(cameraError)}
                className="w-14 h-14 rounded-full border-4 border-white/80 bg-red-600 hover:bg-red-500 active:scale-90 disabled:opacity-40 shadow-xl flex items-center justify-center cursor-pointer transition"
                title="Jepret Foto Sekarang"
              >
                <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center">
                  <span className="text-sm">📸</span>
                </div>
              </button>

              {/* Opsi Kamera Bawaan HP */}
              <label className="flex flex-col items-center gap-1 text-[10px] text-slate-300 hover:text-white cursor-pointer transition">
                <span className="text-lg">📱</span>
                <span>Kamera Asli</span>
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
          </div>
        </div>
      )}
    </div>
  );
}
