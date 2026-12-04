# Catatan Perubahan (Changelog) SIKAWAL

Dokumen ini mencatat seluruh perubahan dan peningkatan fitur SIKAWAL yang sudah berhasil diimplementasikan, diverifikasi (`tsc --noEmit`, ESLint, `npm run build`), dan didorong ke branch `main`.

---

## Ringkasan Pencapaian Terbaru

### 1. Pengaturan Keluarga, Ganti Sandi/PIN, & Sinkronisasi Sesi (`c8c2df2`, `05078cd`)
- Menambahkan halaman dan panel pengaturan warga di `/warga/pengaturan` (`app/warga/pengaturan/page.tsx`, `components/warga/WargaSettingsPanel.tsx`) serta endpoint `GET`/`PATCH /api/household/settings` (`app/api/household/settings/route.ts`).
- Mendukung pembaruan nama keluarga, kategori kerentanan (`LANSIA`, `KURSI_RODA`, `TUNANETRA`, `TUNARUNGU`), jumlah pendamping, alamat/GPS, serta pembuatan, pengubahan, dan penonaktifan Kata Sandi / PIN Keluarga.
- Memperbaiki sinkronisasi status `hasPin` klien vs server (`GET /api/household/settings` dan penanganan `requiresCurrentPassword`), menambahkan fallback lookup keluarga via `familyCode` di API settings, serta mencegah auto-init menimpa akun keluarga ber-PIN di `app/warga/WargaHomeClient.tsx`.

### 2. Share Akses Keluarga via WhatsApp (Magic Link) (`bcf5bb5`)
- Membuat `components/warga/ShareFamilyAccessCard.tsx` dan helper PIN hint lokal di `lib/local-session.ts`.
- Menghasilkan URL otomatis `${origin}/login?kode=...&pin=...` dengan tombol **Bagikan Akses ke Keluarga (WhatsApp)** (`https://wa.me/?text=...`) dan tombol **Salin Link** (`Tersalin!`), terpasang di layar hasil audit (`/warga/periksa`), ringkasan profil warga (`/warga`), riwayat (`/warga/riwayat`), dan pengaturan (`/warga/pengaturan`).
- Menambahkan pembaca query `kode` dan `pin` berbasis `useSearchParams()` di dalam `<Suspense>` pada `app/login/LoginClient.tsx` dan `app/login/page.tsx` untuk auto-fill, auto-login (termasuk fallback luring), pembersihan URL langsung (`window.history.replaceState({}, "", "/login")`), serta banner *"Kode keluarga terdeteksi dari tautan undangan. Sedang masuk..."*.

### 3. PWA Offline-First, Offline Queue, Soft-Prompt Notifikasi, & Fallback SMS (`385e6e4`, `4df95b2`)
- **PWA Native & Cache Luring:** Mengonfigurasi `public/manifest.json` (`start_url: "/login"`, `display: "standalone"`), Service Worker `public/sw.js` (*Network-First with Cache Fallback*, `PRECACHE_URLS` untuk semua tab Warga/RT/BPBD, fallback utama `caches.match(event.request, { ignoreSearch: true })`), dan `components/pwa/PwaRegistrar.tsx` + pemanasan rute tab peran aktif.
- **Sesi Lokal & Navigasi Tab Luring:** Menambahkan `lib/local-session.ts` untuk auto-masuk dari `/login` saat offline dan navigasi langsung cache HTML di `components/dashboard/DashboardLayout.tsx` saat `!isOnline` agar perpindahan tab tidak gagal atau ter-redirect ke `/`.
- **Deteksi Koneksi & Antrean Aksi Luring:** Membuat hook `hooks/useNetworkStatus.ts`, banner tenang `components/pwa/OfflineStatusBanner.tsx`, persistensi lokal data warga (`kawal_ai_household_offline_cache_v2`) dan daftar rumah prioritas RT (`sikawal_rt_households_cache_v1`), serta `lib/offline-queue.ts` (`offline_action_queue`) yang menyinkronkan check-in darurat maupun progres perbaikan otomatis saat kembali online.
- **Fallback SMS & Soft-Prompt Notifikasi 2 Langkah:** Menyediakan tombol **Kirim SMS Darurat (Cadangan Tanpa Internet)** (`sms:?body=...`) di `components/warga/EmergencyActiveBanner.tsx`, serta kartu `components/warga/NotificationSoftPromptCard.tsx` & helper `lib/notifications.ts` yang hanya meminta izin notifikasi saat diklik eksplisit dan memicu notifikasi sistem browser saat peringatan darurat RT/BMKG aktif.

### 4. Aksesibilitas Inklusif, Panduan Suara (TTS), & Mode Evakuasi 2 Jalur (`848aa09`, `3a5415c`, `59a5cbe`, `68840cd`)
- **AccessibilityBar & Preferensi Lokal (`lib/accessibility-prefs.ts`, `components/warga/AccessibilityBar.tsx`):** Skala teks (`A-` / `A+`), Mode Kontras Tinggi, dan Text-to-Speech (`lib/speech.ts`, `id-ID`) untuk Mode Warga dan Dasbor RT/RW; khusus Dasbor BPBD dibatasi hanya pada pengaturan skala teks.
- **Panduan Suara Interaktif (`components/warga/VoiceGuideController.tsx`):** Membacakan penjelasan bagian yang diklik, deskripsi tombol aksi, serta penjelasan tab secara otomatis saat berpindah tab ketika mode suara aktif.
- **Profil Kerentanan, SOP Adaptif, & Verifikasi Ramah Warga:** Mendukung kategori `LANSIA`, `KURSI_RODA`, `TUNANETRA`, `TUNARUNGU` di `lib/disability-profile.ts`, `lib/hazard-catalog.ts`, dan `lib/triage-engine.ts` (`adaptive_sop` warga dan `public_dispatch_note` relawan RT tanpa data medis sensitif), serta kartu temuan besar `[Benar Ada]` / `[Tidak Ada]` tanpa istilah teknis di layar warga.
- **Mode Evakuasi Darurat 2 Jalur (`contexts/EmergencyContext.tsx`, `RtDashboardClient.tsx`, `EmergencyActiveBanner.tsx`):** Kontrol Siaga Darurat di Admin RT (simulasi BMKG otomatis paralel, pesan darurat manual RT, matikan mode darurat, prioritas status `BUTUH_BANTUAN`) serta banner darurat kontras tinggi ramah epilepsi, getaran aman, pembacaan TTS darurat, 3 langkah SOP adaptif, dan check-in `Saya Butuh Bantuan` / `Saya Sudah Aman`.

---

## Riwayat Commit Terbaru (`main`)
- `05078cd` — `fix(settings): perbaiki sinkronisasi status PIN, lookup sesi, dan ganti sandi warga`
- `bcf5bb5` — `feat(auth): tambah fitur share akses keluarga via WhatsApp magic link`
- `4df95b2` — `fix(pwa): atur start_url ke /login dengan sesi lokal dan precache penuh semua tab luring`
- `385e6e4` — `feat(pwa): tambah mode offline-first, offline queue, soft-prompt notifikasi, dan fallback SMS`
- `68840cd` — `chore(bpbd): batasi fitur aksesibilitas dasbor BPBD hanya untuk besar kecil teks`
- `59a5cbe` — `feat(rt): tambah fitur aksesibilitas lengkap (skala teks, kontras tinggi, dan TTS) di dasbor RT/RW`
- `3a5415c` — `feat(tts): tambah panduan suara interaktif saat klik bagian, tombol, dan pindah tab`
- `848aa09` — `feat(inklusi-darurat): tambah aksesibilitas difabel, SOP adaptif, dan mode evakuasi 2 jalur`
- `c8c2df2` — `feat(warga): tambah halaman pengaturan keluarga, ubah sandi/PIN, dan set ulang profil rumah`
