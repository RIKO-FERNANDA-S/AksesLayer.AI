// prisma/seed.ts
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { hashSecret } from "../lib/auth-security";

async function main() {
  console.info(
    "🌱 Memulai seeding database SIKAWAL (Sistem Kesiapsiagaan Warga Rentan & Evakuasi Lokal)..."
  );

  // 1. Seed 2 Official Accounts (RT05-RW02 & BPBD-SBY)
  await (prisma as any).officialAccount.upsert({
    where: { officialId: "RT05-RW02" },
    update: {
      name: "Pengurus RT 05 / RW 02 Kel. Ketintang",
      role: "RT",
      areaCode: "RT05-RW02",
      kelurahanCode: "KEL-KETINTANG",
      passwordHash: hashSecret("rt05aman"),
    },
    create: {
      officialId: "RT05-RW02",
      name: "Pengurus RT 05 / RW 02 Kel. Ketintang",
      role: "RT",
      areaCode: "RT05-RW02",
      kelurahanCode: "KEL-KETINTANG",
      passwordHash: hashSecret("rt05aman"),
    },
  });

  await (prisma as any).officialAccount.upsert({
    where: { officialId: "BPBD-SBY" },
    update: {
      name: "BPBD Kota Surabaya",
      role: "BPBD",
      areaCode: "KOTA-SBY",
      kelurahanCode: "KEL-KETINTANG",
      passwordHash: hashSecret("bpbdsby2026"),
    },
    create: {
      officialId: "BPBD-SBY",
      name: "BPBD Kota Surabaya",
      role: "BPBD",
      areaCode: "KOTA-SBY",
      kelurahanCode: "KEL-KETINTANG",
      passwordHash: hashSecret("bpbdsby2026"),
    },
  });

  // 2. Seed 4 Realistic Sample Households in RT05-RW02 (Kelurahan Ketintang, Surabaya)
  const sampleHouseholds = [
    {
      familyCode: "KWL-8X9P2",
      rtCode: "RT05-RW02",
      kelurahanCode: "KEL-KETINTANG",
      streetAddress: "Jl. Ketintang Baru Gang II No. 14",
      latitude: -7.3132,
      longitude: 112.7281,
      vulnerabilityType: "KURSI_RODA",
      companionCount: 0,
      latestScore: 86,
      publicLogisticsLabel: "Wajib 2 Relawan + 1 Kursi Roda & Papan Ramp",
      zone: "KAMAR",
      verifiedHazards: ["HAZ_IN_WARDROBE_UNANCHORED", "HAZ_OUT_STEP_NO_RAMP"],
      aiObservationNote:
        "Lemari pakaian tinggi di dekat tempat tidur belum memiliki pengait dinding, dan pintu teras memiliki undakan 20 cm tanpa papan miring.",
      userNote: "Kursi roda lipat disimpan di sebelah pintu kamar depan.",
      scoreBefore: 86,
      scoreAfter: null,
      isResolved: false,
      personalMessage:
        "Fokus utama saat ini adalah memastikan jalur kursi roda dari samping tempat tidur ke pintu teras bebas dari lemari yang belum dipaku dan undakan teras.",
      priorityActions: [
        "Pasang siku besi L-bracket pada lemari pakaian tinggi di samping kasur agar tidak roboh saat guncangan gempa.",
        "Siapkan papan miring (ramp kayu/besi) di undakan teras depan agar kursi roda bisa langsung didorong keluar.",
        "Simpan Tas Siaga berisi obat rutin 7 hari dan peluit tepat di dekat pintu keluar utama.",
      ],
    },
    {
      familyCode: "KWL-4M7K9",
      rtCode: "RT05-RW02",
      kelurahanCode: "KEL-KETINTANG",
      streetAddress: "Jl. Ketintang Madya Gang III No. 07",
      latitude: -7.3141,
      longitude: 112.7292,
      vulnerabilityType: "GANGGUAN_PENGLIHATAN",
      companionCount: 1,
      latestScore: 74,
      publicLogisticsLabel: "Wajib 2 Relawan + Penutup Saluran Got Depan",
      zone: "GANG",
      verifiedHazards: ["HAZ_OUT_OPEN_DRAINAGE", "HAZ_IN_FLOOR_CLUTTER"],
      aiObservationNote:
        "Saluran got di depan pintu keluar belum tertutup penuh dan ada tumpukan barang di dekat jalur langkah.",
      userNote: "Tongkat putih diletakkan di gantungan dekat pintu utama.",
      scoreBefore: 74,
      scoreAfter: null,
      isResolved: false,
      personalMessage:
        "Dengan 1 pendamping di rumah, pastikan jalur langkah menuju pintu pagar bebas dari barang di lantai dan saluran air depan tertutup rapat.",
      priorityActions: [
        "Tutup saluran got terbuka di depan pintu dengan papan kayu tebal atau plat besi.",
        "Rapikan barang di lantai kamar agar jalur langkah lurus menuju pintu keluar.",
        "Pasang penanda tekstur atau keset karet anti-selip di dekat ambang pintu.",
      ],
    },
    {
      familyCode: "KWL-3N6R5",
      rtCode: "RT05-RW02",
      kelurahanCode: "KEL-KETINTANG",
      streetAddress: "Jl. Ketintang Selatan Gang I No. 22",
      latitude: -7.3128,
      longitude: 112.7296,
      vulnerabilityType: "BEDRIDDEN",
      companionCount: 1,
      latestScore: 58,
      publicLogisticsLabel: "Butuh 2 Relawan + 1 Tandu Evakuasi",
      zone: "KAMAR",
      verifiedHazards: ["BED_UNDER_GLASS_WINDOW"],
      aiObservationNote:
        "Tempat tidur berada tepat di bawah jendela kaca lebar. Sebaiknya dipasang tirai tebal untuk menahan pecahan kaca.",
      userNote: "Tirai tebal sudah dipasang, tinggal menggeser meja samping.",
      scoreBefore: 78,
      scoreAfter: 58,
      isResolved: true,
      personalMessage:
        "Terima kasih sudah memasang tirai tebal pelindung kaca jendela di kamar! Risiko pecahan kaca kini jauh berkurang.",
      priorityActions: [
        "Pastikan jalur masuk tandu relawan RT ke pintu kamar memiliki lebar minimal 90 cm.",
        "Siapkan selimut tebal dan bantal pelindung kepala di dekat tempat tidur.",
        "Catat nomor telepon koordinator relawan RT 05 di dekat pintu kamar.",
      ],
    },
    {
      familyCode: "KWL-9W2H4",
      rtCode: "RT05-RW02",
      kelurahanCode: "KEL-KETINTANG",
      streetAddress: "Jl. Ketintang Baru IV No. 09",
      latitude: -7.3145,
      longitude: 112.7277,
      vulnerabilityType: "LANSIA_MANDIRI",
      companionCount: 2,
      latestScore: 32,
      publicLogisticsLabel: "Sudah Dirapikan Mandiri (1 Relawan Pemandu)",
      zone: "KAMAR",
      verifiedHazards: ["HAZ_IN_SLIPPERY_CARPET"],
      aiObservationNote:
        "Jalur lantai kamar sudah bersih dan lemari sudah dipasangi pengait dinding yang kuat.",
      userNote: "Semua karpet licin sudah diganti alas karet anti-selip.",
      scoreBefore: 62,
      scoreAfter: 32,
      isResolved: true,
      personalMessage:
        "Terima kasih sudah merapikan lemari kamar dan melepas karpet licin di jalur jalan orang tua! Nilai risiko rumah kini sudah turun ke kategori Aman.",
      priorityActions: [
        "Pertahankan jalur jalan dari kasur ke pintu depan tetap bersih dari kabel dan barang.",
        "Periksa baterai senter kepala dan tanggal kedaluwarsa obat di Tas Siaga setiap 3 bulan.",
        "Latih langkah keluar kamar bersama 2 pendamping di rumah.",
      ],
    },
  ];

  for (const item of sampleHouseholds) {
    const hh = await (prisma as any).household.upsert({
      where: { familyCode: item.familyCode },
      update: {
        rtCode: item.rtCode,
        kelurahanCode: item.kelurahanCode,
        streetAddress: item.streetAddress,
        latitude: item.latitude,
        longitude: item.longitude,
        vulnerabilityType: item.vulnerabilityType,
        companionCount: item.companionCount,
        latestScore: item.latestScore,
        publicLogisticsLabel: item.publicLogisticsLabel,
      },
      create: {
        familyCode: item.familyCode,
        rtCode: item.rtCode,
        kelurahanCode: item.kelurahanCode,
        streetAddress: item.streetAddress,
        latitude: item.latitude,
        longitude: item.longitude,
        vulnerabilityType: item.vulnerabilityType,
        companionCount: item.companionCount,
        latestScore: item.latestScore,
        publicLogisticsLabel: item.publicLogisticsLabel,
      },
    });

    const existingNotes = await (prisma as any).captureNote.count({
      where: { householdId: hh.id },
    });

    if (existingNotes === 0) {
      await (prisma as any).captureNote.create({
        data: {
          householdId: hh.id,
          zone: item.zone,
          verifiedHazards: item.verifiedHazards,
          aiObservationNote: item.aiObservationNote,
          userNote: item.userNote,
          scoreBefore: item.scoreBefore,
          scoreAfter: item.scoreAfter,
          isResolved: item.isResolved,
          advisory: {
            create: {
              householdId: hh.id,
              personalMessage: item.personalMessage,
              priorityActions: item.priorityActions,
            },
          },
        },
      });
    }
  }

  console.info("✅ Seeding database SIKAWAL selesai!");
}

main()
  .catch((e) => {
    console.error("❌ Gagal menjalankan seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
