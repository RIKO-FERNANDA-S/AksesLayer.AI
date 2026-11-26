// lib/seed-data.ts
import { VulnerableCategory, PriorityCategory } from "./contracts";

export interface InterventionItem {
  id: string;
  type: "RAMP_PORTABLE" | "L_BRACKET" | "ANTI_SLIP" | "DRAIN_COVER" | "EMERGENCY_BAG";
  label: string;
  estimated_cost_idr: number;
  is_fulfilled: boolean;
  sponsor?: string;
}

export interface HouseholdRecord {
  id: string;
  resident_name: string;
  address_rt: string;
  vulnerable_category: VulnerableCategory;
  category_label: string;
  healthy_helpers_count: number;
  initial_score: number; // Skor sebelum perbaikan fisik
  current_score: number; // Skor real-time setelah perbaikan
  priority_category: PriorityCategory;
  active_hazards_count: number;
  resolved_hazards_count: number;
  public_dispatch_note: string;
  interventions: InterventionItem[];
  scanned_at: string;
  is_live_scan?: boolean;
}

export const INITIAL_SEED_HOUSEHOLDS: HouseholdRecord[] = [
  {
    id: "HH-001",
    resident_name: "Bpk. Sutrisno (72 th)",
    address_rt: "RT 04 / RW 02 - No. 14A",
    vulnerable_category: "FULL_WHEELCHAIR_OR_BLIND",
    category_label: "Pengguna Kursi Roda Permanen",
    healthy_helpers_count: 0,
    initial_score: 86.0,
    current_score: 86.0,
    priority_category: "CRITICAL_PRIORITY",
    active_hazards_count: 3,
    resolved_hazards_count: 0,
    public_dispatch_note:
      "Penghuni kursi roda sendirian di rumah saat jam kerja. Butuh 2 relawan lingkungan terlatih untuk evakuasi cepat melewati undakan teras 20 cm.",
    interventions: [
      {
        id: "INT-101",
        type: "RAMP_PORTABLE",
        label: "Papan Ramp Portabel Kayu/Plat 120x90 cm",
        estimated_cost_idr: 350000,
        is_fulfilled: false,
      },
      {
        id: "INT-102",
        type: "L_BRACKET",
        label: "Siku Plat Besi L-Bracket Lemari Pakaian",
        estimated_cost_idr: 45000,
        is_fulfilled: false,
      },
      {
        id: "INT-103",
        type: "EMERGENCY_BAG",
        label: "Tas Siaga Khusus Lansia & Pompa Kursi Roda",
        estimated_cost_idr: 200000,
        is_fulfilled: true,
        sponsor: "CSR BRI Peduli",
      },
    ],
    scanned_at: "2026-11-20 10:15 WIB",
  },
  {
    id: "HH-002",
    resident_name: "Ibu Aminah (68 th)",
    address_rt: "RT 04 / RW 02 - Gang Melati No. 03",
    vulnerable_category: "FULL_WHEELCHAIR_OR_BLIND",
    category_label: "Disabilitas Tunanetra Total",
    healthy_helpers_count: 1,
    initial_score: 75.5,
    current_score: 75.5,
    priority_category: "CRITICAL_PRIORITY",
    active_hazards_count: 2,
    resolved_hazards_count: 0,
    public_dispatch_note:
      "Tunanetra total dengan 1 pendamping perempuan. Jalur keluar terhalang saluran got terbuka tanpa penutup di depan pintu pagar.",
    interventions: [
      {
        id: "INT-104",
        type: "DRAIN_COVER",
        label: "Plat Besi Penutup Saluran Got Depan Rumah",
        estimated_cost_idr: 250000,
        is_fulfilled: false,
      },
      {
        id: "INT-105",
        type: "ANTI_SLIP",
        label: "Strip Tekstur Pemandu Taktil Anti-Slip",
        estimated_cost_idr: 85000,
        is_fulfilled: false,
      },
    ],
    scanned_at: "2026-11-20 14:30 WIB",
  },
  {
    id: "HH-003",
    resident_name: "Kakek Warsito (81 th)",
    address_rt: "RT 04 / RW 02 - No. 28",
    vulnerable_category: "ELDERLY_CANE_OR_DEAF",
    category_label: "Lansia Tongkat Walker",
    healthy_helpers_count: 2,
    initial_score: 54.5,
    current_score: 37.5, // Sudah diperbaiki mandiri oleh keluarga
    priority_category: "MODERATE",
    active_hazards_count: 0,
    resolved_hazards_count: 2,
    public_dispatch_note:
      "Sudah dilakukan penataan mandiri oleh keluarga (lemari sudah diangkur dan karpet licin dilepas). Kapasitas 2 pendamping sehat mencukupi.",
    interventions: [
      {
        id: "INT-106",
        type: "L_BRACKET",
        label: "Pengait Dinding Lemari Bufet",
        estimated_cost_idr: 45000,
        is_fulfilled: true,
        sponsor: "Swadaya Warga RT",
      },
    ],
    scanned_at: "2026-11-19 09:00 WIB",
  },
  {
    id: "HH-004",
    resident_name: "Ibu Nurhayati (32 th - Hamil 8 Bln)",
    address_rt: "RT 04 / RW 02 - No. 07B",
    vulnerable_category: "MODERATE_VULNERABLE",
    category_label: "Ibu Hamil Trimester Akhir + Balita",
    healthy_helpers_count: 1,
    initial_score: 48.0,
    current_score: 48.0,
    priority_category: "MODERATE",
    active_hazards_count: 1,
    resolved_hazards_count: 0,
    public_dispatch_note:
      "Ibu hamil trimester akhir bersama 1 balita. Memerlukan prioritas kendaraan evakuasi menuju posko pengungsian ramah anak.",
    interventions: [
      {
        id: "INT-107",
        type: "ANTI_SLIP",
        label: "Karpet Karet Anti-Slip Teras Depan",
        estimated_cost_idr: 120000,
        is_fulfilled: true,
        sponsor: "CSR Telkom Peduli",
      },
    ],
    scanned_at: "2026-11-21 08:20 WIB",
  },
];
