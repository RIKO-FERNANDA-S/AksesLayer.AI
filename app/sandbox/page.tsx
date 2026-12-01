// app/sandbox/page.tsx
"use client";

import React, {
  useState,
  useMemo,
  useRef,
  useEffect,
  useCallback,
} from "react";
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
  ArrowLeft,
  Save,
  Share2,
  Lock,
  LogOut,
  Building2,
  MapPin,
} from "lucide-react";

const LOCAL_STORAGE_CACHE_KEY = "kawal_ai_household_offline_cache_v2";

interface OfflineHouseholdCache {
  household: HouseholdWithRelations;
  notes: CaptureNoteModel[];
  latestAdvisory: PersonalAdvisoryModel | null;
  deviceToken?: string;
  updatedAt: string;
}

export default function InclusiveMitigationApp() {
  // Zero-Friction Identity ("Kode Rumah" 8-char KWL-8X9P2) & Longitudinal Notes
  const [familyCode, setFamilyCode] = useState<string>("KWL-8X9P2");
  const [householdId, setHouseholdId] = useState<string>("hh_seed_1");
  const [hasPin, setHasPin] = useState<boolean>(false);
  const [sessionVersion, setSessionVersion] = useState<number>(1);
  const [captureNotes, setCaptureNotes] = useState<CaptureNoteModel[]>([]);
  const [personalAdvisory, setPersonalAdvisory] =
    useState<PersonalAdvisoryModel | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);
  const [savedNoteToast, setSavedNoteToast] = useState<string | null>(null);

  // Layer 1, 2, 3, 4 Privacy Controls State
  const [codeCopied, setCodeCopied] = useState<boolean>(false);
  const [shareCopied, setShareCopied] = useState<boolean>(false);
  const [showCodeSwitcher, setShowCodeSwitcher] = useState<boolean>(false);
  const [inputCodeValue, setInputCodeValue] = useState<string>("");
  const [inputVerifyPin, setInputVerifyPin] = useState<string>("");
  const [requiresPinPrompt, setRequiresPinPrompt] = useState<boolean>(false);
  const [loadingCodeSync, setLoadingCodeSync] = useState<boolean>(false);
  const [verifyErrorMsg, setVerifyErrorMsg] = useState<string | null>(null);

  // Layer 2a: Set 4-Digit Family PIN State
  const [newPinValue, setNewPinValue] = useState<string>("");
  const [savingPin, setSavingPin] = useState<boolean>(false);
  const [pinSetupMessage, setPinSetupMessage] = useState<string | null>(null);

  // Layer 4: Revoke Other Devices State
  const [revokingDevices, setRevokingDevices] = useState<boolean>(false);

  const [isOfflineCacheUsed, setIsOfflineCacheUsed] = useState<boolean>(false);

  // Input Audit State (Mode Warga)
  const [category, setCategory] = useState<VulnerableCategory>(
    "FULL_WHEELCHAIR_OR_BLIND"
  );
  const [helpersCount, setHelpersCount] = useState<number>(1);
  const [residentName, setResidentName] = useState<string>(
    "Keluarga Bpk. Sutrisno"
  );
  const [neighborhood, setNeighborhood] = useState<string>("RT05-RW02");
  const [streetAddress, setStreetAddress] = useState<string>(
    "Jl. Ketintang Baru Gang II No. 14"
  );
  const [gpsCoords, setGpsCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [locatingGps, setLocatingGps] = useState<boolean>(false);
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

  // Simpan ke localStorage untuk ketahanan Offline PWA
  const persistOfflineCache = useCallback(
    (
      hh: HouseholdWithRelations,
      notes: CaptureNoteModel[],
      advisory: PersonalAdvisoryModel | null,
      deviceToken?: string
    ) => {
      try {
        const payload: OfflineHouseholdCache = {
          household: hh,
          notes,
          latestAdvisory: advisory,
          deviceToken,
          updatedAt: new Date().toISOString(),
        };
        localStorage.setItem(LOCAL_STORAGE_CACHE_KEY, JSON.stringify(payload));
      } catch {
        // Ignore storage quota errors
      }
    },
    []
  );

  const applyHouseholdState = useCallback(
    (
      hh: HouseholdWithRelations,
      notes: CaptureNoteModel[],
      adv: PersonalAdvisoryModel | null,
      deviceToken?: string
    ) => {
      setHouseholdId(hh.id);
      setFamilyCode(hh.familyCode);
      if (hh.streetAddress) {
        setStreetAddress(hh.streetAddress);
      }
      if (hh.rtCode) {
        setNeighborhood(hh.rtCode);
      }
      setHasPin(Boolean(hh.hasPin));
      setSessionVersion(hh.sessionVersion || 1);
      setCaptureNotes(notes);
      setPersonalAdvisory(adv);

      const drafts: Record<string, string> = {};
      notes.forEach((n) => {
        drafts[n.id] = n.userNote || "";
      });
      setNoteDrafts(drafts);

      persistOfflineCache(hh, notes, adv, deviceToken);
    },
    [persistOfflineCache]
  );

  // Layer 1: Primary Device Auto-Session (/api/household/init)
  const initPrimaryHouseholdSession = useCallback(
    async (cachedCode?: string, cachedId?: string) => {
      try {
        const res = await fetch("/api/household/init", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            familyCode: cachedCode,
            householdId: cachedId,
          }),
        });

        const data = await res.json();
        if (res.status === 401 && data.revoked) {
          // Perangkat sekunder telah di-revoke oleh perangkat utama
          localStorage.removeItem(LOCAL_STORAGE_CACHE_KEY);
          setSyncNotice(
            "Sesi perangkat ini telah diakhiri oleh pemilik rumah utama. Membuat Kode Rumah baru untuk perangkat ini."
          );
          const freshRes = await fetch("/api/household/init", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          });
          const freshData = await freshRes.json();
          if (freshData.household) {
            applyHouseholdState(
              freshData.household,
              freshData.notes || [],
              freshData.latestAdvisory || null,
              freshData.deviceToken
            );
          }
          return;
        }

        if (res.ok && data.household) {
          setIsOfflineCacheUsed(false);
          applyHouseholdState(
            data.household,
            data.notes || data.household.notes || [],
            data.latestAdvisory || null,
            data.deviceToken
          );
        }
      } catch {
        setIsOfflineCacheUsed(true);
      }
    },
    [applyHouseholdState]
  );

  // Hydrate dari localStorage lalu panggil /api/household/init
  useEffect(() => {
    let cachedCode: string | undefined;
    let cachedId: string | undefined;
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_CACHE_KEY);
      if (raw) {
        const cached: OfflineHouseholdCache = JSON.parse(raw);
        if (cached?.household?.familyCode) {
          cachedCode = cached.household.familyCode;
          cachedId = cached.household.id;
          setHouseholdId(cached.household.id);
          setFamilyCode(cached.household.familyCode);
          setHasPin(Boolean(cached.household.hasPin));
          setSessionVersion(cached.household.sessionVersion || 1);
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
    initPrimaryHouseholdSession(cachedCode || "KWL-8X9P2", cachedId);
  }, [initPrimaryHouseholdSession]);

  // Salin Kode Rumah
  const handleCopyFamilyCode = async () => {
    try {
      await navigator.clipboard.writeText(familyCode);
    } catch {
      // Ignore clipboard fallback
    }
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 2500);
  };

  // Layer 4a: Magic Share ("Bagikan Akses ke Keluarga")
  const handleShareAccessToFamily = async () => {
    const appOrigin =
      typeof window !== "undefined"
        ? window.location.origin
        : "http://localhost:3000";
    const shareMessage = `Assalamualaikum / Halo Keluarga, ini Kode Rumah SIKAWAL untuk memantau catatan keselamatan kamar & jalur evakuasi orang tua kita:\n\nKode Rumah: ${familyCode}${
      hasPin ? "\n(Dilindungi PIN 4 angka keluarga)" : ""
    }\nBuka di: ${appOrigin}/warga`;

    try {
      await navigator.clipboard.writeText(shareMessage);
    } catch {
      // Ignore
    }
    setShareCopied(true);
    setSyncNotice(
      "Pesan undangan keluarga beserta Kode Rumah berhasil disalin. Silakan tempel di WhatsApp keluarga."
    );
    setTimeout(() => setShareCopied(false), 3000);
  };

  // Layer 4b: Remote Device Revocation ("Keluarkan Semua Perangkat Lain")
  const handleRevokeOtherDevices = async () => {
    setRevokingDevices(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/household/revoke-devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ householdId }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setErrorMsg(data.error || "Gagal mengeluarkan perangkat lain.");
      } else {
        setSessionVersion(data.sessionVersion);
        setSyncNotice(
          `Berhasil! Semua perangkat lain telah dikeluarkan (Sesi v${data.sessionVersion}). Hanya HP ini yang memiliki akses aktif.`
        );
      }
    } catch {
      setErrorMsg("Gagal menghubungi server saat mengeluarkan perangkat lain.");
    } finally {
      setRevokingDevices(false);
    }
  };

  // Layer 2a: Set 4-Digit Family PIN (/api/household/set-pin)
  const handleSetFamilyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinSetupMessage(null);
    setErrorMsg(null);

    if (!/^\d{4}$/.test(newPinValue.trim())) {
      setErrorMsg("PIN Keluarga wajib terdiri dari tepat 4 angka (contoh: 2580).");
      return;
    }

    setSavingPin(true);
    try {
      const res = await fetch("/api/household/set-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          householdId,
          pin: newPinValue.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setErrorMsg(data.error || "Gagal menyimpan PIN 4 angka.");
      } else {
        setHasPin(true);
        setNewPinValue("");
        setPinSetupMessage(
          "PIN 4 angka berhasil diaktifkan! Perangkat lain kini wajib memasukkan PIN ini saat membuka Kode Rumah Anda."
        );
      }
    } catch {
      setErrorMsg("Gagal menyimpan PIN karena kendala koneksi.");
    } finally {
      setSavingPin(false);
    }
  };

  // Layer 2b & Layer 3: Buka Kode Rumah di Perangkat Kedua (/api/household/verify-pin)
  const handleVerifySecondaryDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputCodeValue.trim()) return;

    setLoadingCodeSync(true);
    setVerifyErrorMsg(null);

    try {
      const res = await fetch("/api/household/verify-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          familyCode: inputCodeValue.trim().toUpperCase(),
          pin: requiresPinPrompt ? inputVerifyPin.trim() : undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setVerifyErrorMsg(
          data.error || "Gagal memverifikasi Kode Rumah atau PIN."
        );
        return;
      }

      if (data.requiresPin) {
        setRequiresPinPrompt(true);
        setVerifyErrorMsg(data.message);
        return;
      }

      if (data.household) {
        applyHouseholdState(
          data.household,
          data.notes || data.household.notes || [],
          data.latestAdvisory || null,
          data.deviceToken
        );
        setShowCodeSwitcher(false);
        setRequiresPinPrompt(false);
        setInputCodeValue("");
        setInputVerifyPin("");
        setSyncNotice(
          `Berhasil memuat catatan dan saran pribadi untuk Kode Rumah ${data.household.familyCode}.`
        );
      }
    } catch {
      setVerifyErrorMsg("Tidak dapat menghubungi server verifikasi.");
    } finally {
      setLoadingCodeSync(false);
    }
  };

  // Camera controls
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

  const handleUseCurrentPhoneLocation = () => {
    setErrorMsg(null);
    if (!navigator?.geolocation) {
      setErrorMsg(
        "Fitur lokasi GPS tidak tersedia di browser ini. Anda tetap bisa mengisi alamat jalan/gang secara manual."
      );
      return;
    }

    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setLocatingGps(false);
        setSyncNotice(
          `Lokasi HP berhasil ditandai (${pos.coords.latitude.toFixed(
            5
          )}, ${pos.coords.longitude.toFixed(
            5
          )}) untuk peta penjemputan Pengurus RT.`
        );
      },
      () => {
        setLocatingGps(false);
        setErrorMsg(
          "Izin lokasi GPS belum diaktifkan. Sistem otomatis menggunakan alamat jalan wilayah RT Anda."
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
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
    setNeighborhood("RT05-RW02");
    setStreetAddress("Jl. Ketintang Baru Gang II No. 14");
    setInitialFamilyNote(
      "Kursi roda lipat diletakkan di dekat pintu kamar depan."
    );
  };

  const handleRunAudit = async () => {
    if (!zone1Base64) {
      setErrorMsg(
        "Foto Kamar Tidur (Zona 1) wajib dimasukkan sebelum memulai pengecekan."
      );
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
          street_address: streetAddress.trim() || undefined,
          latitude: gpsCoords?.lat ?? undefined,
          longitude: gpsCoords?.lng ?? undefined,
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

      if (data.household) {
        const hh: HouseholdWithRelations = data.household;
        const updatedNotes: CaptureNoteModel[] = hh.notes || [];
        const latestAdv: PersonalAdvisoryModel | null =
          data.personal_advisory || hh.advisories?.[0] || null;

        applyHouseholdState(hh, updatedNotes, latestAdv);
      }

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

  const toggleHazardConfirmation = (index: number) => {
    const updated = confirmedHazards.map((item, idx) =>
      idx === index ? { ...item, confirmed: !item.confirmed } : item
    );
    setConfirmedHazards(updated);
  };

  const toggleHazardResolved = (index: number) => {
    const updated = confirmedHazards.map((item, idx) =>
      idx === index ? { ...item, is_resolved: !item.is_resolved } : item
    );
    setConfirmedHazards(updated);
  };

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
      if (res.status === 401 && data.revoked) {
        setErrorMsg(data.error);
        return;
      }
      if (res.ok && data.household) {
        const hh: HouseholdWithRelations = data.household;
        setCaptureNotes(hh.notes || []);
        persistOfflineCache(hh, hh.notes || [], personalAdvisory);
        setSavedNoteToast("Catatan keluarga berhasil disimpan.");
        setTimeout(() => setSavedNoteToast(null), 3000);
      }
    } catch {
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
      if (res.status === 401 && data.revoked) {
        setErrorMsg(data.error);
        return;
      }
      if (res.ok && data.household) {
        const hh: HouseholdWithRelations = data.household;
        setCaptureNotes(hh.notes || []);
        persistOfflineCache(hh, hh.notes || [], personalAdvisory);
      }
    } catch {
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

  return (
    <div className="min-h-screen bg-[#FBFBFB] text-[#151419] font-sans pb-20">
      {/* ========================================================================= */}
      {/* HEADER BAR & 4-LAYER PRIVACY HOUSEHOLD BAR (Sesuai DESIGN.md)            */}
      {/* ========================================================================= */}
      <header className="bg-[#FBFBFB] text-[#151419] border-b border-[#262626] sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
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
                  SIKAWAL &bull; Mode Warga &amp; Keluarga
                </h1>
                <span className="text-xs font-bold bg-[#16A34A] text-white px-2.5 py-0.5 rounded-sm">
                  TANPA LOGIN
                </span>
              </div>
              <p className="text-sm text-[#6A7678]">
                Sistem Kesiapsiagaan Warga Rentan &amp; Evakuasi Lokal
              </p>
            </div>
          </div>

          {/* Kanan: Kode Rumah Pill, Magic Share, & Portal Petugas RT/BPBD */}
          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-between lg:justify-end">
            {/* Pill Kode Rumah (8-char High Entropy KWL-XXXXX) */}
            <div className="inline-flex flex-wrap items-center gap-2 bg-white border border-[#262626] px-3.5 py-2 rounded-xl">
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
              {hasPin && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F0FDF4] border border-[#16A34A] text-[#166534] text-xs font-bold">
                  <Lock className="w-3 h-3" />
                  <span>PIN Aktif</span>
                </span>
              )}
              <button
                type="button"
                onClick={handleCopyFamilyCode}
                aria-label="Salin Kode Rumah"
                className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1 rounded-lg bg-[#FBFBFB] hover:bg-[#151419] text-[#151419] hover:text-white border border-[#262626]/30 text-xs font-bold transition-colors cursor-pointer"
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
                onClick={handleShareAccessToFamily}
                className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1 rounded-lg bg-[#FBFBFB] hover:bg-[#151419] text-[#151419] hover:text-white border border-[#262626]/30 text-xs font-bold transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>
                  {shareCopied ? "Undangan Tersalin" : "Bagikan ke Keluarga"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowCodeSwitcher(!showCodeSwitcher);
                  setVerifyErrorMsg(null);
                  setRequiresPinPrompt(false);
                }}
                className="min-h-[38px] px-2.5 py-1 rounded-lg text-xs font-bold text-[#F56E0F] hover:underline cursor-pointer"
              >
                Punya Kode Rumah? Buka di HP Ini
              </button>
            </div>

            {/* Link ke Portal Login Petugas RT & BPBD */}
            <Link
              href="/petugas/login"
              className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#262626] bg-[#151419] hover:bg-neutral-800 text-white text-sm font-bold transition-colors"
            >
              <Building2 className="w-4 h-4 text-[#F56E0F]" strokeWidth={1.75} />
              <span>Portal Petugas RT &amp; BPBD</span>
            </Link>
          </div>
        </div>

        {/* Layer 2b & Layer 3: Form "Punya Kode Rumah? Buka di HP Ini" dengan PIN Gate & Rate Limit */}
        {showCodeSwitcher && (
          <div className="border-t border-[#262626] bg-white px-4 sm:px-6 py-5">
            <form
              onSubmit={handleVerifySecondaryDevice}
              className="max-w-6xl mx-auto space-y-3"
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-1">
                  <label
                    htmlFor="input-family-code"
                    className="block text-[18px] font-black text-[#151419]"
                  >
                    Buka Catatan Rumah Keluarga di Perangkat Ini
                  </label>
                  <p className="text-base text-[#6A7678]">
                    Masukkan Kode Rumah 8 karakter (contoh:{" "}
                    <strong className="font-mono text-[#151419]">
                      KWL-8X9P2
                    </strong>
                    ). Jika rumah dilindungi PIN, masukkan PIN 4 angka keluarga.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    id="input-family-code"
                    type="text"
                    value={inputCodeValue}
                    onChange={(e) =>
                      setInputCodeValue(e.target.value.toUpperCase())
                    }
                    placeholder="Kode: KWL-8X9P2"
                    className="min-h-[48px] w-44 px-4 py-2.5 rounded-xl border border-[#262626] font-mono text-base font-bold uppercase text-[#151419] bg-[#FBFBFB] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                  />

                  {requiresPinPrompt && (
                    <input
                      id="input-verify-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={inputVerifyPin}
                      onChange={(e) =>
                        setInputVerifyPin(e.target.value.replace(/\D/g, ""))
                      }
                      placeholder="PIN 4 Angka"
                      aria-label="Masukkan PIN 4 Angka Keluarga"
                      className="min-h-[48px] w-36 px-4 py-2.5 rounded-xl border border-[#F56E0F] font-mono text-base font-bold text-[#151419] bg-[#FFF7ED] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
                    />
                  )}

                  <button
                    type="submit"
                    disabled={loadingCodeSync}
                    className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#F56E0F] hover:bg-[#D95D07] text-white font-bold text-base transition-colors cursor-pointer"
                  >
                    {loadingCodeSync
                      ? "Memverifikasi..."
                      : requiresPinPrompt
                      ? "Verifikasi PIN & Buka"
                      : "Buka Catatan Rumah"}
                  </button>
                </div>
              </div>

              {verifyErrorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl border border-[#DC2626] bg-[#FEF2F2] text-[#991B1B] text-base font-bold flex items-center gap-2.5"
                >
                  <AlertTriangle className="w-5 h-5 text-[#DC2626] shrink-0" />
                  <span>{verifyErrorMsg}</span>
                </div>
              )}
            </form>
          </div>
        )}
      </header>

      {/* Notifikasi Sinkronisasi */}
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

      {/* MAIN CONTENT: MODE WARGA */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 mt-6 space-y-8">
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
                Seluruh catatan rumah dan panduan keselamatan tetap dapat dibaca
                penuh oleh keluarga.
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="p-4 rounded-xl border border-[#DC2626] bg-[#FEF2F2] text-[#151419] text-base flex items-center justify-between gap-3"
          >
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
                Langkah 1 &bull; Privasi Foto 100% Terjaga
              </span>
              <h2
                id="step1-heading"
                className="text-xl sm:text-2xl font-black text-[#151419] mt-1"
              >
                Ambil Foto Kamar Tidur &amp; Jalur Keluar Rumah
              </h2>
              <p className="text-[18px] text-[#6A7678] mt-1">
                Foto hanya diproses di memori untuk mencatat rintangan dan{" "}
                <strong className="text-[#151419]">
                  tidak pernah disimpan
                </strong>{" "}
                di database kami.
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
                Kode Wilayah RT / RW
              </label>
              <input
                id="input-rt-unit"
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value.toUpperCase())}
                className="w-full min-h-[48px] text-base font-mono px-3.5 py-2.5 rounded-xl border border-[#262626] bg-[#FBFBFB] text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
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

          {/* Alamat Jalan / Gang & Tombol Lokasi HP (Untuk Peta Penjemputan RT) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="input-street-address"
                  className="block text-sm font-bold text-[#151419]"
                >
                  Alamat Jalan / Gang &amp; Nomor Rumah (Untuk Peta Evakuasi RT)
                </label>
                <button
                  type="button"
                  onClick={handleUseCurrentPhoneLocation}
                  disabled={locatingGps}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1 rounded-lg border border-[#262626] bg-[#FBFBFB] hover:bg-[#151419] text-[#151419] hover:text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#F56E0F]" />
                  <span>
                    {locatingGps
                      ? "Mengambil GPS..."
                      : "Pakai Lokasi HP Sekarang"}
                  </span>
                </button>
              </div>
              <input
                id="input-street-address"
                type="text"
                value={streetAddress}
                onChange={(e) => setStreetAddress(e.target.value)}
                placeholder="Contoh: Jl. Melati Gang 2 No. 14"
                className="w-full min-h-[48px] text-base px-4 py-2.5 rounded-xl border border-[#262626] bg-[#FBFBFB] text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
              />
              {gpsCoords && (
                <p className="text-xs font-bold text-[#16A34A] mt-1">
                  ✓ Koordinat GPS HP aktif ({gpsCoords.lat}, {gpsCoords.lng})
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="input-initial-note"
                className="block text-sm font-bold text-[#151419] mb-1.5 lg:mt-3"
              >
                Catatan Keluarga untuk Rumah Ini (Opsional, Rahasia Keluarga)
              </label>
              <input
                id="input-initial-note"
                type="text"
                value={initialFamilyNote}
                onChange={(e) => setInitialFamilyNote(e.target.value)}
                placeholder="Misal: Kursi roda lipat disimpan di dekat pintu teras..."
                className="w-full min-h-[48px] text-base px-4 py-2.5 rounded-xl border border-[#262626] bg-[#FBFBFB] text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
              />
            </div>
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
        {/* LAYER 2 & LAYER 4: KEAMANAN KODE RUMAH (PIN 4 ANGKA & KELUARKAN HP)   */}
        {/* ===================================================================== */}
        <section
          aria-labelledby="security-card-heading"
          className="bg-white rounded-2xl border border-[#262626] p-6 sm:p-8 space-y-5"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E4E4E7] pb-4">
            <div className="flex items-start gap-3">
              <span className="w-11 h-11 rounded-xl bg-[#151419] text-white flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" strokeWidth={1.75} />
              </span>
              <div>
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#F56E0F]">
                  Perlindungan Privasi Keluarga (Opsional)
                </span>
                <h2
                  id="security-card-heading"
                  className="text-xl font-black text-[#151419]"
                >
                  Amankan Catatan Rumah dengan PIN 4 Angka
                </h2>
                <p className="text-base text-[#6A7678]">
                  HP utama ini tidak pernah diminta login. PIN 4 angka hanya
                  diminta ketika anggota keluarga lain membuka Kode Rumah{" "}
                  <strong className="font-mono text-[#151419]">
                    {familyCode}
                  </strong>{" "}
                  di perangkat baru.
                </p>
              </div>
            </div>

            {/* Layer 4b: Tombol Keluarkan Semua Perangkat Lain */}
            <button
              type="button"
              disabled={revokingDevices}
              onClick={handleRevokeOtherDevices}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#DC2626] bg-[#FEF2F2] hover:bg-[#DC2626] text-[#991B1B] hover:text-white text-sm font-bold transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.75} />
              <span>
                {revokingDevices
                  ? "Mengeluarkan..."
                  : "Keluarkan Semua Perangkat Lain"}
              </span>
            </button>
          </div>

          <form
            onSubmit={handleSetFamilyPin}
            className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4"
          >
            <div className="text-base text-[#151419] font-medium">
              Status Keamanan Saat Ini:{" "}
              {hasPin ? (
                <strong className="text-[#16A34A]">
                  ✓ Dilindungi PIN 4 Angka (Sesi Aktif v{sessionVersion})
                </strong>
              ) : (
                <strong className="text-[#6A7678]">
                  Belum memakai PIN (Sesi Aktif v{sessionVersion})
                </strong>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={newPinValue}
                onChange={(e) =>
                  setNewPinValue(e.target.value.replace(/\D/g, ""))
                }
                placeholder="Ketik 4 Angka PIN"
                aria-label="Ketik 4 Angka PIN Keluarga"
                className="min-h-[48px] w-44 px-4 py-2.5 rounded-xl border border-[#262626] bg-[#FBFBFB] font-mono text-base font-bold text-[#151419] focus:outline-none focus:ring-2 focus:ring-[#F56E0F]"
              />
              <button
                type="submit"
                disabled={savingPin}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#151419] hover:bg-neutral-800 text-white text-sm font-bold transition-colors cursor-pointer"
              >
                {savingPin
                  ? "Menyimpan..."
                  : hasPin
                  ? "Ubah PIN 4 Angka"
                  : "Pasang PIN 4 Angka"}
              </button>
            </div>
          </form>

          {pinSetupMessage && (
            <div className="p-3.5 rounded-xl border border-[#16A34A] bg-[#F0FDF4] text-[#151419] text-base font-bold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#16A34A]" />
              <span>{pinSetupMessage}</span>
            </div>
          )}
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
                  <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#16A34A]">
                    Penasihat Keselamatan Keluarga &bull; Mengingat Progres Rumah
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

            <div className="p-5 sm:p-6 rounded-xl bg-white border border-[#262626]">
              <p className="text-[18px] sm:text-[20px] text-[#151419] leading-[1.65] font-medium">
                {personalAdvisory.personalMessage}
              </p>
            </div>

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
                  Nilai Risiko Saat Ini: {triageResult.scores.finalScore} / 100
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
                            <strong className="block text-sm uppercase tracking-wider text-[#16A34A]">
                              Cara Merapikan (Estimasi{" "}
                              {catalog?.quick_fix_time_estimate || "15 menit"}):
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
                <FileText
                  className="w-6 h-6 text-[#151419]"
                  strokeWidth={1.75}
                />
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

                    <div className="p-4 rounded-xl bg-white border border-[#262626]/20">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#6A7678] block mb-1">
                        Ringkasan Kondisi Ruangan:
                      </span>
                      <p className="text-[18px] text-[#151419] leading-relaxed font-medium">
                        {note.aiObservationNote}
                      </p>
                    </div>

                    <div className="pt-1">
                      <label
                        htmlFor={`user-note-${note.id}`}
                        className="block text-sm font-bold text-[#151419] mb-1.5"
                      >
                        Catatan Tambahan Keluarga (Hanya Terlihat oleh Keluarga,
                        Tidak Dikirim ke RT/BPBD):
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
