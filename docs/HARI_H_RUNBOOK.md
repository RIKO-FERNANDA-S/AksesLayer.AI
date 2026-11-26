# HARI-H RUNBOOK & TACTICAL SPRINT GUIDE: KAWAL.AI
## Panduan Eksekusi Cepat, Anti-Panik, & Live Demo di Bawah Tekanan Waktu
**Event:** Arkavidia 11.0 — Hackvidia (Babak Final / Hacking Sprint)  
**Aplikasi:** KAWAL.AI (Mitigasi Bencana Inklusif — Dual-Zone Spatial Audit & Deterministic Triage)  
**Target URL Demo:** `http://localhost:3000/sandbox`  

---

## 1. Quick-Start & Darurat Environment (Setup < 3 Menit)

### 1.1 Perintah Persis Menjalankan Aplikasi
Buka terminal PowerShell / Bash di direktori root `sandbox-kawal-ai`:

```bash
# 1. Install dependensi (jika baru clone / fresh machine)
npm install

# 2. Cek integritas tipe data TypeScript (wajib 0 error sebelum demo)
npx tsc --noEmit

# 3. Jalankan development server
npm run dev
```
Aplikasi langsung dapat diakses di browser: **`http://localhost:3000/sandbox`**.

Untuk verifikasi performa produksi sebelum juri menilai:
```bash
npm run build && npm run start
```

---

### 1.2 Konfigurasi `.env.local` & Prosedur Rotasi Cepat API Key
File `.env.local` wajib berada di root project dengan isi:

```env
GEMINI_API_KEY="AIzaSy..."
GEMINI_MODEL="gemini-3.5-flash-lite"
```

> [!WARNING]
> **PROSEDUR DARURAT JIKA KUOTA HABIS / ERROR 429 RATE LIMIT:**
> 1. Siapkan **2 sampai 3 API Key cadangan** dari Google AI Studio (gunakan akun Google berbeda).
> 2. Jika saat testing muncul error `RESOURCE_EXHAUSTED` (429) atau `503 UNAVAILABLE`:
>    - Buka file `.env.local`.
>    - Ganti nilai `GEMINI_API_KEY` dengan kunci cadangan.
>    - **WAJIB RESTART DEV SERVER:** Tekan `Ctrl + C` di terminal, lalu ketik `npm run dev`. *(Next.js membaca environment variable hanya pada saat proses dimulai)*.

---

### 1.3 Perintah Cepat Cek Status & Model Aktif Gemini API
Jalankan perintah ini di terminal untuk memastikan API Key aktif dan memiliki kuota:

**PowerShell (Windows):**
```powershell
curl.exe -s "https://generativelanguage.googleapis.com/v1beta/models?key=$((Get-Content .env.local | Select-String 'GEMINI_API_KEY').ToString().Split('=')[1].Trim('\"'))" | Select-String "name.*gemini-3"
```

**Bash / Git Bash / Mac / Linux:**
```bash
curl -s "https://generativelanguage.googleapis.com/v1beta/models?key=$(grep GEMINI_API_KEY .env.local | cut -d '=' -f2 | tr -d '\"')" | grep -E "gemini-3"
```
*Jika respons memuat `gemini-3.5-flash-lite` dan `gemini-3.8-flash`, API siap tempur 100%.*

---

## 2. Kunci Scope MVP & Pembagian 4 Track Sprint

### 2.1 Satu Critical Path Utama (Wajib Jalan 100%)
Jangan biarkan tim terdistraksi. Seluruh tim harus fokus pada **1 rantai nilai utama** berikut:

```
[Dual-Zone Upload (<150KB Canvas)]
       │
       ▼
[AI Closed-Vocabulary Sensor (Gemini)]
       │
       ▼
[Human-in-the-Loop Confirmation (Uncheck False Positive)]
       │
       ▼
[Deterministic Triage Engine (Hitung S_priority)]
       │
       ▼
[Aksi Before-After: "Tandai Sudah Diperbaiki" (Skor Turun)]
       │
       ▼
[Sinkronisasi Multi-Role: Dashboard Admin RT & BPBD/CSR]
```

### 2.2 Out of Scope Eksplisit (DILARANG KERAS Dikerjakan di Hari-H)
Agar tidak kehabisan waktu di babak final, **coret fitur-fitur berikut dari to-do list**:
- ❌ **Sistem Auth / Login Kompleks (NextAuth, OAuth, JWT, Cookies):** Ganti dengan tombol **Role Switcher** instan `[Mode Warga | Mode RT | Mode BPBD]` di header.
- ❌ **Integrasi Database Server Eksternal (Supabase/PostgreSQL/MongoDB):** Gunakan *in-memory reactive state* yang diinisialisasi dari `lib/seed-data.ts`.
- ❌ **Webcam/Native Camera Hardware Stream:** Gunakan `<input type="file" accept="image/*">` standar HTML5 dengan kompresi Canvas.
- ❌ **Payment Gateway Real-Money CSR:** Cukup tampilkan alokasi status *is_fulfilled* dan nama sponsor.
- ❌ **Websocket / Server-Sent Events (SSE):** Sinkronisasi state lokal antar tab sudah lebih dari cukup untuk demo.

---

### 2.3 Micro-Task Breakdown (20–60 Menit per Tugas)

| ID | Track | Micro-Task & Deskripsi | Time Box | Berkas Deliverable | Cara Verifikasi Cepat |
|:---:|:---:|---|:---:|---|---|
| **A1** | **Track A (Contracts)** | Periksa enum katalog bahaya BNPB, bobot poin (30/15/5), dan Zod Schema. | 25 mnt | [`lib/hazard-catalog.ts`](file:///d:/KREATIFITAS%20MANDIRI/KREASI%20WEB/BELUM%20JADI/KAWAL.AI/sandbox-kawal-ai/lib/hazard-catalog.ts)<br>[`lib/contracts.ts`](file:///d:/KREATIFITAS%20MANDIRI/KREASI%20WEB/BELUM%20JADI/KAWAL.AI/sandbox-kawal-ai/lib/contracts.ts) | Jalankan `npx tsx lib/verify-slice1.ts` (Harus pass semua assertion). |
| **A2** | **Track A (Data)** | Pastikan seed data memuat variasi profil (kursi roda, tunanetra, lansia, bumil) lengkap dengan koordinat RT. | 20 mnt | [`lib/seed-data.ts`](file:///d:/KREATIFITAS%20MANDIRI/KREASI%20WEB/BELUM%20JADI/KAWAL.AI/sandbox-kawal-ai/lib/seed-data.ts) | Buka Mode Admin RT di UI; data 4 rumah awal wajib muncul lengkap. |
| **B1** | **Track B (Logic)** | Verifikasi rumus $S_{priority} = 0.45V + 0.35H + 0.20C$ dan filter keyakinan $\ge 0.75$. | 30 mnt | [`lib/triage-engine.ts`](file:///d:/KREATIFITAS%20MANDIRI/KREASI%20WEB/BELUM%20JADI/KAWAL.AI/sandbox-kawal-ai/lib/triage-engine.ts) | Jalankan `npx tsx lib/verify-ai-sensor-filter.ts`. |
| **B2** | **Track B (API)** | Tes Model Fallback Chain (`3.5-flash-lite` $\rightarrow$ `3.8-flash` $\rightarrow$ `3.5-flash`), timeout 12s, dan realistic fallback mock. | 40 mnt | [`app/api/audit/route.ts`](file:///d:/KREATIFITAS%20MANDIRI/KREASI%20WEB/BELUM%20JADI/KAWAL.AI/sandbox-kawal-ai/app/api/audit/route.ts) | Jalankan `npx tsx lib/verify-slice2.ts` dan `npx tsx lib/verify-fallback-chain.ts`. |
| **C1** | **Track C (UI Warga)** | Upload 2 foto dengan Canvas compression (<150KB), tombol interaktif "Tandai Sudah Diperbaiki", dan SOP resmi. | 50 mnt | [`app/sandbox/page.tsx`](file:///d:/KREATIFITAS%20MANDIRI/KREASI%20WEB/BELUM%20JADI/KAWAL.AI/sandbox-kawal-ai/app/sandbox/page.tsx) | Upload foto di Mode Warga; badge ukuran file harus menunjukkan `< 150 KB`. |
| **C2** | **Track C (UI Admin)** | Role Switcher di header: Tab RT (urut prioritas merah/kuning) dan Tab BPBD/CSR (statistik agregat & alokasi bantuan). | 45 mnt | [`app/sandbox/page.tsx`](file:///d:/KREATIFITAS%20MANDIRI/KREASI%20WEB/BELUM%20JADI/KAWAL.AI/sandbox-kawal-ai/app/sandbox/page.tsx) | Klik tab [Mode Admin RT] & [Mode Admin BPBD/CSR]; data sinkron tanpa refresh. |
| **D1** | **Track D (Polish)** | Banner indikator mode fallback aktif, tombol preset demo 1-klik, dan loading spinner interaktif. | 35 mnt | [`app/sandbox/page.tsx`](file:///d:/KREATIFITAS%20MANDIRI/KREASI%20WEB/BELUM%20JADI/KAWAL.AI/sandbox-kawal-ai/app/sandbox/page.tsx) | Klik "Muat Contoh Demo"; form langsung terisi otomatis tanpa upload manual. |
| **D2** | **Track D (Rehearsal)**| Latihan klik demo 5 menit tanpa jeda dan rekaman video cadangan (backup MP4). | 40 mnt | Rekaman Layar (OBS / Clipchamp) | Pastikan video selesai direkam dan tersimpan di folder Desktop/Flashdisk. |

---

## 3. Aturan Anti-Panik di Hari-H (Guardrails)

### 3.1 Aturan 15 Menit (15-Minute Blocker Rule)
> [!IMPORTANT]
> **HENTIKAN DEBUGGING JIKA SUDAH MELEBIHI 15 MENIT!**  
> Jika sebuah integrasi API, tipe TypeScript, atau error styling macet lebih dari 15 menit:
> 1. Segera tinggalkan pemanggilan live eksternal, alihkan fungsi tersebut ke **Mock Payload / Realistic Fallback**.
> 2. Pastikan respons mock memiliki bentuk schema Zod yang valid (`AiSensorResponseSchema`).
> 3. Juri kompetisi hackathon menilai **arsitektur sistem, validitas logika, dampak inklusif, dan user experience**, bukan apakah token API Google Anda sedang lancar atau kena limit jaringan hotel/kampus.

### 3.2 Feature Freeze Buffer (15–20% Waktu Terakhir)
Jika alokasi hacking sprint tersisa **60–90 menit** sebelum submisi/penjurian:
1. **Lakukan Hard Commit Git:**
   ```bash
   git add .
   git commit -m "chore: feature freeze for final demo"
   ```
2. **DILARANG menambah baris fitur baru.**
3. Alokasikan sisa waktu 100% untuk:
   - Menghapus console log kotor.
   - Menguji alur demo dengan tombol preset 1-klik.
   - Membersihkan teks Bahasa Inggris yang bocor ke UI.
   - Memastikan slide deck presentasi sinkron dengan apa yang tampil di layar aplikasi.

---

## 4. Skenario Klik Live Demo & Rekaman Video 5 Menit

Gunakan skenario teruji berikut di depan dewan juri (total durasi: 4–5 menit):

### Step 1: Pembukaan & Konteks Inklusif (00:00 - 00:45)
- Buka antarmuka `http://localhost:3000/sandbox` pada **[Mode Warga]**.
- Jelaskan masalah: *"Dalam bencana gempa, lansia dan disabilitas di pemukiman padat sering terperangkap bukan karena runtuhnya gedung utama, melainkan akibat rintangan perabot kamar dan undakan teras yang menghalangi kursi roda."*
- Klik tombol **"Muat Contoh Demo (Bpk. Sutrisno - Kursi Roda)"** untuk mengisi input demografi (Kursi Roda, 0 Pendamping Sehat, RT 04 / RW 02 Petamburan) secara instan.

### Step 2: Dual-Zone Input & Kompresi Klien (00:45 - 01:30)
- Tunjukkan 2 zona foto uji:
  * **Foto 1 (Kamar Tidur):** Foto kamar bersih/lapang tanpa rintangan samping kasur.
  * **Foto 2 (Teras/Gang):** Foto teras depan dengan undakan curam tanpa ramp.
- Tunjukkan badge kompresi: *"Foto kamera berukuran 6 MB berhasil dikompresi oleh HTML5 Canvas menjadi hanya ~42 KB tanpa membebani kuota warga di jaringan darurat."*
- Klik tombol **"Jalankan Audit Spasial (Dual-Zone)"**.

### Step 3: Pembuktian Zero-Hallucination & HITL (01:30 - 02:30)
- Begitu hasil audit muncul, pamerkan keunggulan arsitektur:
  1. **Zero-Hallucination:** Pada Foto 1 (Kamar Bersih), AI Sensor mengembalikan `[]` (array kosong). AI tidak mengada-ada atau memaksakan kode transfer sempit (*anti forced-mapping*).
  2. **Deteksi Presisi:** Pada Foto 2 (Teras), terdeteksi `HIGH_STEP_NO_RAMP` dengan confidence $0.92$ dan bukti visual: *"Undakan tangga teras setinggi 20 cm tanpa ramp bidang miring"*.
  3. **Human-in-the-Loop:** Tunjukkan bahwa warga memegang kendali penuh melalui *checkbox*. Warga dapat menghapus centang (*uncheck*) jika ada deteksi yang tidak sesuai.

### Step 4: Hakim Deterministik & Before-After Real-Time (02:30 - 03:30)
- Tunjukkan skor awal: $S_{priority} = \mathbf{75.5}$ (Badge Merah — **PRIORITAS KRITIS**).
- Jelaskan rumus: $0.45 \times 100 \text{ (Kursi Roda)} + 0.35 \times 30 \text{ (Undakan)} + 0.20 \times 100 \text{ (0 Pendamping)} = 45.0 + 10.5 + 20.0 = 75.5$.
- Buka kartu SOP Mitigasi Resmi BNPB: *"Sediakan papan ramp portabel kemiringan 1:12"*.
- **Klik Tombol "Tandai Sudah Diperbaiki":**  
  *Pamerkan efek instan:* Skor langsung **turun seketika dari 75.5 menjadi 65.0** (Kuning / Prioritas Tinggi).  
  Jelaskan: *"Sistem memberikan reward psikologis instan bagi keluarga yang melakukan mitigasi mandiri sebelum gempa terjadi."*

### Step 5: Dampak Multi-Role: Admin RT & BPBD/CSR (03:30 - 04:30)
- Ganti peran menggunakan Role Switcher di header:
  1. Klik **[Mode Admin RT]**: Tunjukkan rumah Bpk. Sutrisno langsung tersinkronisasi di urutan prioritas evakuasi rukun tetangga, lengkap dengan *Public Dispatch Note* ramah privasi bagi relawan.
  2. Klik **[Mode Admin BPBD / CSR]**: Tunjukkan dasbor analitik Before-After wilayah (penurunan risiko lingkungan) serta daftar alokasi intervensi logistik (misal pengadaan Papan Ramp Portabel Rp 350.000 bersponsor CSR).

### Step 6: Penutup (04:30 - 05:00)
- Tekankan kesimpulan: *"KAWAL.AI mendemokratisasi audit keselamatan bencana inklusif dengan AI yang beretika, zero-hallucination, dan berorientasi pada keselamatan nyata manusia."*

---

## 5. Pre-Demo Smoke Test (Checklist 3 Poin Wajib Sebelum Tampil)

Lakukan verifikasi ini **10 menit sebelum giliran presentasi**:

- [ ] **1. Uji Jalur Kritis di Jendela Incognito / Bersih**
  * Buka Google Chrome dalam mode *Incognito* (`Ctrl + Shift + N`).
  * Buka `http://localhost:3000/sandbox`.
  * Pastikan font, ikon Tailwind CSS, dan warna badge (Merah/Kuning/Hijau) tampil sempurna tanpa ada styling yang patah.
  * Klik *"Muat Contoh Demo"* $\rightarrow$ Klik *"Jalankan Audit Spasial"* $\rightarrow$ Pastikan kalkulasi selesai dalam waktu $< 4$ detik.

- [ ] **2. Uji Resiliensi Simulasi Offline (Fail-Safe Check)**
  * Untuk menguji apakah aplikasi anti-crash: buka tab baru, uji endpoint tanpa API key atau putuskan koneksi internet sebentar.
  * Jalankan audit; pastikan aplikasi **tidak crash/blank putih**, melainkan menampilkan banner kuning elegan: *"Mode Fallback Standar BNPB Aktif"*.
  * Pastikan seluruh alur perhitungan skor tetap berjalan normal 100%.

- [ ] **3. Inspeksi DevTools Console & Bahasa**
  * Tekan `F12` $\rightarrow$ periksa tab **Console**.
  * Pastikan **tidak ada error merah fatal** (*Uncaught TypeError* atau *Hydration Mismatch*).
  * Pastikan seluruh istilah di layar menggunakan Bahasa Indonesia ramah warga (tidak ada istilah bahasa Inggris teknis seperti `undefined`, `NaN`, atau teks bawaan template).
