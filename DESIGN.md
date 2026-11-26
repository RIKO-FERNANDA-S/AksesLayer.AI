# DESIGN.md — Sistem Desain & Blueprint UI/UX: KAWAL.AI
## Adaptasi Editorial Precision (weflash.studio) × Inklusivitas Ekstrem (WCAG 2.1 AA)
**Proyek:** KAWAL.AI — Aplikasi Mitigasi Bencana Inklusif (PWA)  
**Kompetisi:** Arkavidia 11.0 (Hackvidia) — *Human-Centered Engineering in the AI Era*  
**Stack Target:** Next.js (App Router), Tailwind CSS v4, Lucide React  
**Situs Referensi Desain:** [WEFLASH Studio (weflash.studio)](https://www.weflash.studio/)  

---

## 1. Filosofi Desain & Aturan Anti-AI-Slop (WAJIB DIPATUHI)

Dokumen ini adalah *single source of truth* (SSOT) arsitektur visual dan pengalaman pengguna KAWAL.AI. Desain mengadopsi **Editorial Precision & Brutalist Craftsmanship dari WEFLASH Studio**, namun dipadukan dengan **etika aksesibilitas ketat untuk lansia dan penyandang disabilitas**:

1. **DILARANG Keras Menggunakan Elemen *AI Slop*:**
   - ❌ **NO** gradasi ungu, biru neon, *cyan*, atau *mesh gradient* di latar belakang.
   - ❌ **NO** *glassmorphism* berlebihan (`backdrop-blur` tebal), kartu tembus pandang, *glowing orbs*, atau *ambient blur* ungu/biru.
   - ❌ **NO** bayangan berat (`shadow-xl`, `shadow-2xl`). Gunakan permukaan datar (*flat surfaces*) dengan garis batas tegas `1px solid hairline`.
   - ❌ **NO** ikon *sparkle* (✨), tongkat sihir, otak bercahaya, atau ilustrasi 3D generik kartun. Gunakan ikon garis monokrom yang konsisten (`lucide-react`, `strokeWidth={1.75}`).
2. **Pemisahan Konteks Visual Berbasis Pengguna (Context-Aware Theming):**
   - **Landing Page (`/`):** Mengadopsi ritme editorial WEFLASH (kanvas gelap `#0b0f10` berpadu *Warm Editorial Paper* `#f1f0eb`, tipografi besar bertingkat, grid 12 kolom presisi, border `1px`, serta transisi tirai bertingkat *stepped curtain*). Hero dirancang *PWA-First*, lugas, dan ramah orang tua.
   - **Mode Warga (`/warga` atau Mode Warga di `/sandbox`):** **Wajib 100% *Light Mode*** (`#fbfbfb` / `#ffffff`), kontras tinggi, bebas animasi berulang yang memicu pusing/disorientasi, *mobile-first*, dan **maksimal 1 fokus aksi per layar**.
   - **Dashboard Admin RT & BPBD/CSR:** Tata letak *Operational Command Center* (sidebar navigasi minimalis, kartu metrik KPI di baris atas, tabel antrean prioritas evakuasi, dan dasbor analitik Before-After).

---

## 2. Design Tokens & Palet Warna (Diambil dari weflash.studio)

Berdasarkan audit teknis mendalam terhadap *CSS tokens* `weflash.studio`, palet warna mengombinasikan dualitas kanvas *Deep Dark* dan *Warm Editorial Paper*, diperkaya dengan warna semantik mitigasi bencana:

### A. Palet Warna Utama (Core Tokens)

| Token Name | Hex Code / RGBA | Peran & Penggunaan di KAWAL.AI |
| :--- | :--- | :--- |
| `--bg-dark` (HUD Ink / Deep Dark) | `#0b0f10` | Kanvas utama Landing Page (Hero & Footer), teks utama saat di atas kertas terang, dan header bar. |
| `--surface-dark-1` (Deep Slate) | `#101617` | Latar kartu sekunder di mode gelap & backdrop dialog modal. |
| `--surface-dark-2` (Elevated Card) | `#192124` | Permukaan kartu fitur, bento box, dan card layanan di mode gelap. |
| `--surface-dark-3` (Interactive) | `#26312f` | Status hover dan card aktif di mode gelap. |
| `--bg-light-paper` (Warm Editorial Paper) | `#f1f0eb` | Kanvas transisi terang editorial (`--_theme---page-bg`), case study, dan accordion SOP. |
| `--bg-light-hud` (Clean Off-White) | `#f3f4f1` | Latar menu overlay fullscreen, kontainer kartu terang, dan teks kontras di atas kanvas gelap. |
| `--surface-light` (Pure White) | `#ffffff` | Kartu Mode Warga, tombol primary dark-mode, dan badge kontras tinggi. |
| `--text-dark-primary` | `#0b0f10` / `#232e30` | Teks utama pada kanvas terang (kontras ratio > 12:1, ramah presbiopi). |
| `--text-dark-muted` | `#6a7678` / `rgba(35,46,48,0.72)` | Teks sekunder, label pendukung, dan deskripsi di kanvas terang. |
| `--text-light-primary` | `#f3f4f1` / `#ffffff` | Teks judul dan heading di atas kanvas gelap. |
| `--text-light-muted` | `#ffffffb3` / `rgba(255,255,255,0.70)` | Paragraf dan teks penjelas di atas kanvas gelap. |

### B. Garis Batas / Hairline Dividers (1px Signature WEFLASH)

| Token Name | Nilai RGBA | Penerapan |
| :--- | :--- | :--- |
| `--line-dark` | `rgba(255, 255, 255, 0.12)` (`#ffffff1f`) | Garis pemisah 1px, border kartu bento, dan divider di kanvas gelap. |
| `--line-dark-active` | `rgba(255, 255, 255, 0.32)` | Border tombol pill, input focus, dan card hover di kanvas gelap. |
| `--line-light` | `rgba(35, 46, 48, 0.14)` | Garis pemisah 1px antar section pada kanvas terang `#f1f0eb`. |
| `--line-light-strong` | `rgba(35, 46, 48, 0.35)` | Border tombol outlined dan circle icon di kanvas terang. |

### C. Aksen Brand & Status Semantik Kebencanaan

| Token Name | Hex Code | Makna & Penggunaan |
| :--- | :--- | :--- |
| `--brand-emerald` (Signature WEFLASH) | `#1a8750` | Aksen brand utama: stamp badge `TERKAWAL.`, titik denyut aktif (*pulse dot*), active nav marker, dan status **Aman / Selesai Diperbaiki**. |
| `--brand-emerald-bright` | `#3fb877` | Hover glow dan highlight border aktif (`rgba(63, 184, 119, 0.25)`). |
| `--status-warning` (Safety Amber) | `#f56e0f` | Tombol CTA aksi utama (*Call-to-Action*), status **Risiko Sedang (Kuning/Waspada)**, dan peringatan darurat. |
| `--status-danger` (Emergency Coral) | `#dc2626` / `#ff7a6b` | Status **Prioritas Kritis (Merah)**, bahaya belum diperbaiki, dan indikator defisit evakuasi. |

### D. CSS Variables (`app/globals.css`)

```css
:root {
  /* Canvas & Surfaces */
  --bg-dark: #0b0f10;
  --surface-dark-1: #101617;
  --surface-dark-2: #192124;
  --bg-light-paper: #f1f0eb;
  --bg-light-hud: #f3f4f1;
  --surface-light: #ffffff;

  /* Typography Colors */
  --text-dark-primary: #0b0f10;
  --text-dark-muted: #6a7678;
  --text-light-primary: #f3f4f1;
  --text-light-muted: rgba(255, 255, 255, 0.70);

  /* Lines & Hairlines */
  --line-dark: rgba(255, 255, 255, 0.12);
  --line-dark-hover: rgba(255, 255, 255, 0.32);
  --line-light: rgba(35, 46, 48, 0.14);
  --line-light-strong: rgba(35, 46, 48, 0.35);

  /* Brand Accents & Semantics */
  --brand-emerald: #1a8750;
  --brand-emerald-bright: #3fb877;
  --brand-action: #f56e0f;
  --status-danger: #dc2626;
  --status-danger-coral: #ff7a6b;
  --status-safe: #1a8750;

  /* Easing & Shapes */
  --ease-expo: cubic-bezier(0.16, 1, 0.3, 1);
}
```

---

## 3. Tipografi & Hierarki Teks (Gaya Geometris WEFLASH)

### A. Font Family
- **Font Utama:** `Poppins` atau `Plus Jakarta Sans` (Google Fonts via `next/font/google`).
- Karakter geometris modern, humanist sans-serif dengan *x-height* besar sehingga mudah dibaca oleh mata orang tua.

### B. Fluid Root Scaling (Formula WEFLASH)
Gunakan rumus penskalaan responsif:
```css
html {
  font-size: clamp(15px, calc(100vw / 90), 19.2px);
}
```

### C. Hierarki Tipografi & Tracking
- **Hero Display H1 (Staggered Layout):** `clamp(3rem, 5.5vw, 6rem)`, `tracking-[-0.04em]`, `leading-[0.98]`.
- **Mega Wordmark (Footer KAWAL.AI):** `font-size: 8.4vw`, `font-weight: 800`, `tracking-[-0.03em]`, `leading-none`.
- **Section Headings (H2):** `clamp(2rem, 3.8vw, 3.5rem)`, `tracking-[-0.03em]`, `leading-[1.08]`.
- **Card Titles & Bento Headings (H3):** `1.25rem` – `1.75rem`, `font-bold`, `tracking-[-0.02em]`.
- **Body Text:** `1rem` (`16px`) di desktop, minimal `16px–18px` di Mode Warga dengan `leading-[1.55]`.
- **Uppercase Micro-Labels / Tags:** `0.6875rem` – `0.8125rem` (`11px–13px`), `font-bold`, tracking lebar `0.14em` (`tracking-[0.14em]`).

---

## 4. Bentuk Sudut (*Squircle*) & Interaksi Khas WEFLASH

1. **Squircle Corners (`superellipse`):**  
   Tombol pill dan chip navigasi menggunakan kurva squircle khas WEFLASH:
   ```css
   .pill-squircle {
     border-radius: 9999px;
   }
   @supports (corner-shape: superellipse(1.15)) {
     .pill-squircle {
       corner-shape: superellipse(1.15);
     }
   }
   ```
2. **Signature Snappy Easing (`--ease-expo`):**  
   Semua interaksi hover, transisi accordion, dan pembukaan drawer wajib menggunakan:
   `transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1)`.
3. **Blitztour Conic Rotating Light-Thread (Tombol Tour 20 Detik):**  
   Tombol sekunder hero dilengkapi border animasi benang cahaya berputar:
   ```css
   @keyframes tour-thread {
     from { --tour-a: 0deg; }
     to { --tour-a: 360deg; }
   }
   ```
4. **Stamp Badge `TERKAWAL.` / `GEFLASHT.`:**  
   Badge persegi panjang kecil bersudut tajam (`rounded-sm`), latar hijau `#1a8750`, teks putih tebal uppercase tracking `0.1em`, diletakkan sedikit miring (`rotate: -2deg`) di sudut kartu status aman.

---

## 5. Blueprint Halaman & Arsitektur Komponen

### 5.1 Landing Page (`/` — Editorial Scroll WEFLASH × PWA-First)

Landing page dirancang untuk memukau juri dan *stakeholder* dengan estetika agensi desain top dunia, sekaligus langsung memberikan akses instalasi 1-klik bagi warga:

#### 1. Minimal HUD Header (Sticky & Transparan Adaptif)
- **Kiri:** Logo mark melingkar `KAWAL` dengan ikon tameng/petir inklusif (`42px × 42px`).
- **Kanan:**
  - Dynamic Floating Emergency Badge / WhatsApp RT (muncul setelah scroll melewati hero).
  - Tombol pill squircle **`Menu =`** (`border 1px`, latar blur adaptif).
  - Tombol CTA cepat: **`Pasang Aplikasi`** (latar oranye `#f56e0f` teks putih tebal).

#### 2. Hero Section (Staggered 3-Baris + Video/Tilt Frame)
- **Baris 1 (Rata Kiri):**  
  `KAWAL EVAKUASI`
- **Baris 2 (Tengah-Kiri + Media Tilt Preview):**  
  `WARGA` berdampingan dengan frame miring 3D (`rotate-[-3deg]`) yang menampilkan simulasi visual ranjang dan kursi roda berlabel sensor AI.
- **Baris 3 (Rata Kanan):**  
  `LANSIA & DIFABEL.`
- **Bottom Action Row:**
  - Kiri: Teks narasi 3 baris (*"Pengecekan rintangan fisik kamar & gang secara instan dengan sensor AI zero-hallucination. Menghitung jalur evakuasi aman sebelum bencana terjadi."*).
  - Kanan: Dua tombol pill squircle tinggi `48px`:
    1. **Primary CTA:** Solid White / Orange `#f56e0f` **`Mulai Cek Rumah Sekarang →`** (ink-hover effect).
    2. **Secondary Blitztour CTA:** Dark pill dengan *conic light-thread* **`▶ Tur Cepat 20 Detik`** (membuka modal video demo 3 langkah).

#### 3. Trust Ticker Marquee (Gaya WEFLASH `.section_reel`)
- Teks monokromatik berjalan perlahan di antara garis 1px:  
  `STANDAR EVAKUASI BNPB · AKSES KURSI RODA 90 CM (PUPR) · AI SENSOR CLOSED-VOCABULARY · PRIVASI TANPA DATA MEDIS · 100% GRATIS UNTUK WARGA & RT · BISA OFFLINE`

#### 4. Stepped Curtain Transition (`.home_curtain`)
- Transisi dari Hero gelap (`#0b0f10`) ke konten berikutnya tidak lurus kaku, melainkan menggunakan tirai blok horizontal bertingkat dengan warna *Warm Paper* `#f1f0eb` dan kemiringan tipis (`rotate: 1.1deg` / `-0.9deg`).

#### 5. Bento Grid KAWAL Ecosystem (4 Pilar Fitur)
- Mengadopsi struktur bento grid WEFLASH:
  - **Box 1 (Dual-Zone Vision):** Visualisasi kamar tidur & jalan gang dengan badge deteksi 1px.
  - **Box 2 (Human-in-the-Loop):** Kartu verifikasi interaktif (warga bisa uncheck temuan).
  - **Box 3 (Deterministic Judge):** Rumus matematika $S_{priority} = 0.45V + 0.35H + 0.20C$ dengan angka `tabular-nums` yang hidup.
  - **Box 4 (Multi-Role Dispatch):** Peta distribusi RT & alokasi bantuan CSR (Ramp portabel, L-bracket).

#### 6. Interactive Process Accordion (`DARI FOTO KE EVAKUASI`)
- 3 langkah horizontal bergaris pembatas 1px:
  1. `01 / AMBIL FOTO KAMAR & GANG`
  2. `02 / VALIDASI TEMUAN WARGA (HITL)`
  3. `03 / PANDUAN AMAN & SINKRON RT`
- Menggunakan toggle accordion dengan ikon `+` dalam lingkaran yang berotasi `45deg` menjadi `×`.

#### 7. Pre-Footer & Giant Wordmark Footer
- Pre-footer CTA gelap: *"Siap Lindungi Keluarga Anda Hari Ini?"* dengan tombol besar `Buka Aplikasi Warga →`.
- Wordmark raksasa `KAWAL.AI` membentang penuh di bagian paling bawah (`font-size: 8.4vw`, solid off-white `#f3f4f1`).

---

### 5.2 Mode Warga (`/warga` — Mobile-First, Strict Light Mode)

Mode warga adalah antarmuka operasional yang **wajib mengutamakan ketenangan, kejelasan, dan keramahan bagi orang tua/lansia**:

- **Kanvas 100% Light Mode:** Menggunakan latar `#fbfbfb` dengan kartu `#ffffff` ber-border `#e4e4e7` (kontras teks hitam pekat `#0b0f10`, rasio kontras > 12:1).
- **Stepping 3 Langkah yang Gamblang:**
  1. **Langkah 1 (Foto & Profil):** Dua kartu besar kamera (Kamar & Gang) dengan tombol 3-in-1: *📸 Kamera HP (Live)*, *📱 Kamera Bawaan*, dan *🖼️ Galeri*. Pemilihan kondisi fisik menggunakan kartu radio berikon ramah (Kursi Roda, Tongkat Jalan, Bantuan Penuh).
  2. **Langkah 2 (Cek Ulang / HITL):** AI menyajikan temuan dalam kartu ber-checkbox besar (`24×24px`). Banner ramah: *"Periksa apakah benda-benda ini memang ada di ruangan Anda. Hapus centang jika keliru."*
  3. **Langkah 3 (Panduan Aman Before-After):** Kartu skor risiko numerik besar dengan tombol aksi hijau **"Tandai Sudah Diperbaiki"** yang seketika menurunkan skor risiko di depan mata warga.

---

### 5.3 Mode Admin RT & BPBD/CSR (Operational SaaS)

- **Dasbor Admin RT:**
  - Header filter wilayah (`RT 04 / RW 02`).
  - 4 Kartu KPI Ringkas (Total Rumah, Prioritas Kritis Merah, Butuh Pendamping >1, Rumah Sudah Aman).
  - Tabel antrean prioritas evakuasi terurut dari skor tertinggi, dilengkapi kolom *Public Dispatch Note* humanis (misal: *"Butuh 2 relawan & papan ramp portabel untuk menuruni undakan 20 cm"*).
- **Dasbor BPBD & Mitra CSR:**
  - Analitik agregat Before-After wilayah (persentase penurunan risiko lingkungan).
  - Tabel alokasi intervensi barang logistik dengan estimasi biaya IDR dan status pendanaan CSR (Ramp Kayu/Plat, Siku L-Bracket Lemari, Plat Penutup Got).

---

## 6. Kamus UX Microcopy (Warga-able Translation)

Seluruh teks di antarmuka warga **wajib diterjemahkan** ke Bahasa Indonesia sehari-hari:

| ❌ DILARANG (Istilah Developer/AI) | ✅ WAJIB Digunakan di UI Warga |
| :--- | :--- |
| `Confidence Score: 0.92` | *(Sembunyikan dari warga, gunakan sebagai filter internal >= 0.75)* |
| `Human-in-the-Loop Validation` | **"Cek Ulang Temuan AI"** / **"Apakah benda ini benar ada di kamar?"** |
| `Deterministic Triage Engine` | **"Perhitungan Jalur Aman Resmi BNPB"** |
| `S_priority: 75.5 (CRITICAL)` | **"Prioritas Utama Evakuasi (Merah - Nilai 75.5/100)"** |
| `HAZ_OUT_STEP_NO_RAMP` | **"Undakan Tangga Teras Tanpa Papan Miring (Ramp)"** |
| `BED_UNDER_GLASS_WINDOW` | **"Kasur Menempel Jendela Kaca Lebar (Rawan Pecah)"** |
| `Before vs After Mitigation Delta` | **"Penurunan Risiko Setelah Rumah Dirapikan"** |
| `Fallback Mode Active` | **"Koneksi sedang padat. Menampilkan panduan standar BNPB."** |

---

## 7. Standar Aksesibilitas Lansia & Inklusivitas (WCAG 2.1 AA Checklist)

1. **Touch Targets:** Seluruh tombol dan area klik minimal **`48px × 48px`** (ideal `52px` untuk jempol lansia).
2. **Kontras Teks:** Teks `#0b0f10` di atas kanvas terang `#fbfbfb` atau `#f1f0eb` menghasilkan rasio kontras **13.5:1** (jauh melampaui standar minimum 4.5:1).
3. **Pencegahan Disorientasi (Vestibular Disorders):**
   - Mendukung penuh `@media (prefers-reduced-motion: reduce)`.
   - Tidak ada efek goyang (*shake*), *scroll-jacking*, atau video autoplay yang bising.
4. **Kejelasan Pembaca Layar (*Screen Readers*):**
   - Setiap elemen interaktif memiliki atribut `aria-label` yang bermakna.
   - Status Before-After menggunakan `aria-live="polite"` agar perubahan skor terbaca oleh penyandang tunanetra.
