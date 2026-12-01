# DESIGN.md - Sistem Desain & Blueprint UI/UX: SIKAWAL
## Inklusivitas Ramah Lansia & Keluarga (WCAG 2.1 AA) x Kesiapsiagaan Lingkungan RT

**Proyek:** SIKAWAL - Sistem Kesiapsiagaan Warga Rentan & Evakuasi Lokal (PWA)  
**Target Pengguna Utama:** Keluarga, warga lansia, penyandang disabilitas, relawan/pengurus RT, dan petugas BPBD  
**Stack Target:** Next.js 16 (App Router), TypeScript, Tailwind CSS v4  
**Tipografi & Ikon Referensi:** `Atkinson Hyperlegible Next` + `Material Symbols Outlined` (Google Fonts)

---

## 1. Filosofi Desain & Guardrails Visual (WAJIB DIPATUHI)

Dokumen ini adalah *Single Source of Truth* (SSOT) arsitektur visual, palet warna, tipografi, dan tata letak **SIKAWAL**. Seluruh antarmuka mengutamakan **keterbacaan tinggi, ketenangan visual (100% Light Mode), dan kemudahan sentuh** bagi lansia maupun pengguna yang tidak terbiasa teknologi:

1. **100% Light Mode yang Hangat & Bersih:**
   - Latar utama halaman menggunakan `#FBFBFB` dengan selang-seling section putih bersih `#FFFFFF` dan footer tint lavender lembut `#F1EEFF`.
   - Tidak ada kanvas gelap (`dark mode` paksa), tidak ada `backdrop-filter: blur()` pada navbar, dan tidak ada *glassmorphism* pada kartu UI.
2. **Hierarki Warna Fungsional & Terbatas:**
   - **Ungu Tua (`#4330AB`) & Ungu Utama (`#5B4BC4`):** Identitas brand SIKAWAL, slab langkah pakai, banner ajakan, aksen kata kunci judul (`<em>`), serta kartu ringkasan skor di dalam mockup HP.
   - **Magenta Kontras Tinggi (`#A21CAD`):** Khusus tombol aksi utama (*Primary CTA* berbentuk pill) dan indikator `:focus-visible` keyboard (`3px solid #A21CAD`) agar langsung terlihat jelas oleh mata lansia.
   - **Hijau Privasi & Aman (`#166534` di atas `#ECF7EE`):** Status aman/tuntas, jaminan penghapusan foto (*Zero-Retention*), dan indikator relawan siaga.
   - **Gradien Terbatas & Bertujuan:** Hanya diizinkan pada transisi lembut atas Hero (`linear-gradient(#ECE8FF, #FBFBFB 70%)`), rangka realistis mockup `.phone`, dan blok `.ph` placeholder foto (`linear-gradient(135deg, #DDD6FF, #F6D6F8)`). Dilarang menggunakan *mesh gradient* atau neon glow liar.
3. **Aturan Isi & Kejujuran Informasi:**
   - Dilarang mengulang pesan, tombol, atau fakta yang sama di banyak section.
   - Dilarang menampilkan klaim tanpa bukti nyata (jumlah pengguna fiktif, bintang rating palsu, strip logo generik, atau tabel harga).
   - Kartu melayang (*floating cards*) dan mockup HP dilarang menutupi judul maupun paragraf teks.

---

## 2. Design Tokens & Palet Warna Resmi SIKAWAL

### A. Palet Warna Utama (Core CSS Tokens)

| Token CSS | Hex / Nilai | Peran & Penggunaan di SIKAWAL |
| :--- | :--- | :--- |
| `--bg-canvas` (`body`) | `#FBFBFB` | Kanvas utama halaman (Hero bawah, Privasi, Banner wrapper, Cerita Warga, Mode Warga). |
| `--bg-surface` | `#FFFFFF` | Latar section selang-seling (`Untuk Siapa`, `Panduan`), kartu artikel, layar HP, tombol sekunder. |
| `--p` (Brand Deep Indigo) | `#4330AB` | Logo SIKAWAL, teks aksen, tombol outline sekunder, angka besar privasi, pin peta utama, tautan petugas. |
| `--pc` (Brand Primary Purple) | `#5B4BC4` | Latar slab 3 langkah (`#cara-pakai`), latar Banner CTA (`.bn`), teks `<em>` di judul terang, kartu skor HP (`.sc`). |
| `--m` (Primary CTA Magenta) | `#A21CAD` | Tombol aksi utama (`.bm`) teks putih `#FFFFFF` (hover: `#7E008A`), outline `:focus-visible`, pin aksen peta. |
| `--t` (Primary Ink) | `#1C1A27` | Teks utama judul dan isi paragraf (kontras tinggi > 14:1 di atas `#FBFBFB` / `#FFFFFF`). |
| `--mu` (Muted Text) | `#474553` | Teks sekunder dan subteks (dilarang lebih terang dari `#474553` demi keterbacaan presbiopia). |
| `--l` (Soft Lavender Tint) | `#F1EEFF` | Latar kontainer kartu privasi (`.pb`), kotak ikon kutip (`.q`), dan latar `footer`. |
| `--l-accent` (Chip/Icon Tint) | `#E4DFFF` | Lingkaran ikon `.ic` (`48x48px`) dan badge kategori artikel `.tag`. |
| `--b` (Hairline Border) | `#E4E2F2` | Garis batas `1px solid` pada header, pill, kartu artikel, pembatas angka privasi, dan atas footer (`#D8D2EE` untuk garis bawah footer). |
| `--g` (Privacy & Safe Green) | `#166534` | Ikon terverifikasi, chip status aman/dihapus, centang daftar periksa, titik hijau statis relawan aktif. |
| `--gl` (Safe Green Surface) | `#ECF7EE` | Latar chip hijau (`.chip` dengan border `#B7E0C0`), kotak ikon privasi (`.ic.g`), dan badge status tuntas. |

### B. Token Tambahan Status Operasional (Mode Warga & Dashboard RT/BPBD)

| Token Semantik | Hex / Nilai | Penggunaan pada Peta & Tabel Triase |
| :--- | :--- | :--- |
| `--status-safe` | `#166534` (latar `#ECF7EE`) | Rumah aman / rintangan selesai dirapikan. |
| `--status-warning` | `#B45309` / `#D97706` (latar `#FEF3C7`) | Risiko sedang / perlu pendampingan atau perbaikan ringan. |
| `--status-danger` | `#DC2626` (latar `#FEE2E2`) | Prioritas kritis evakuasi / hambatan akses kursi roda belum tertangani. |

### C. Definisi Variabel CSS (`:root`)

```css
:root {
  --p: #4330ab;
  --pc: #5b4bc4;
  --m: #a21cad;
  --m-hover: #7e008a;
  --t: #1c1a27;
  --mu: #474553;
  --l: #f1eeff;
  --b: #e4e2f2;
  --g: #166534;
  --gl: #ecf7ee;
  --bg-page: #fbfbfb;
  --bg-white: #ffffff;
  color-scheme: light;
}
```

---

## 3. Tipografi, Ikonografi & Skala Spasi

### A. Font & Ikon
- **Font Utama:** `Atkinson Hyperlegible Next` (bobot `400`, `600`, `700`), fallback `system-ui, sans-serif`. Dirancang khusus oleh Braille Institute untuk membedakan bentuk huruf/angka secara tegas bagi lansia dan low-vision.
- **Ikon:** `Material Symbols Outlined` (`font-weight: 400`, ukuran dasar `24px`, `line-height: 1`). Di komponen aplikasi internal yang sudah memakai `lucide-react`, pastikan ketebalan garis jelas dan selalu disertai label teks.

### B. Skala Tipografi
- **Body Text:** `18px` (`font-weight: 400`, `line-height: 1.6`). Tidak boleh lebih kecil dari `18px` untuk konten bacaan utama.
- **Hero H1:** `clamp(36px, 5vw, 56px)`, `line-height: 1.12`, `font-weight: 700`, `letter-spacing: -0.02em`. Kata kunci baris kedua dibungkus `<em>` (`font-style: normal; color: #5B4BC4`).
- **Section H2:** `clamp(28px, 3.4vw, 40px)`, `line-height: 1.2`, `font-weight: 700`, `letter-spacing: -0.01em` (pada Banner ungu `.bn`, `<em>` berwarna kuning hangat `#FFD66B`).
- **Card / Row H3:** `20px`, `font-weight: 700`, `line-height: 1.3`.
- **Kutipan Warga (`blockquote`):** `clamp(24px, 2.6vw, 32px)`, `line-height: 1.35`, `font-weight: 600`.
- **Teks di Dalam Mockup HP (`.scr`):** Minimal `12px-13px` (`line-height: 1.4`) agar tetap tajam dan tidak pecah.

### C. Grid, Jarak & Border Radius
- **Lebar Kontainer (`.w`):** `max-width: 1200px`, `margin: 0 auto`, `padding: 0 24px`.
- **Jarak Vertikal Section:** `88px` atas-bawah di desktop (`64px` pada layar `<= 960px`), sistem grid kelipatan `8px`, `scroll-padding-top: 88px`.
- **Sistem Radius Sudut:**
  - **Tombol (`.btn`), Pill Badge (`.pill`, `.chip`, `.tag`), Input Newsletter:** `99px` (bentuk pill).
  - **Foto (`.im`, `.ph`) & Kartu (`.card`, `.art`):** `20px` (kartu melayang `.fc`: `18px`, kontainer privasi `.pb`: `28px`, bingkai cerita warga `.cb`: `40px` luar / `30px` foto dalam).
  - **Slab 3 Langkah (`.slab`) & Banner CTA (`.bn`):** `32px`.
  - **Kotak Logo Perisai:** `40x40px`, `border-radius: 12px`, latar `#4330AB`, teks/ikon putih.
- **Elevasi Kartu Melayang:** Bayangan ungu lembut terukur (`0 16px 36px rgba(60, 40, 160, 0.18)` untuk `.fc` dan menu mobile; `0 16px 36px rgba(60, 40, 160, 0.14)` untuk `.card`), bukan bayangan hitam pekat di semua elemen.

---

## 4. Komponen Kunci & Spesifikasi Mockup HP (`.phone`)

### A. Tombol Aksi (`.btn`)
- **Standar Tinggi:** Minimal `48px` (`padding: 0 28px`, `font-size: 18px`, `font-weight: 700`, `border-radius: 99px`).
- **Ukuran Besar Hero & Banner (`.btn.lg`):** Minimal `56px` (`padding: 0 32px`).
- **Primary Button (`.bm`):** Latar `#A21CAD`, teks `#FFFFFF`, hover `#7E008A` + `transform: translateY(-2px)`.
- **Secondary Outlined Button (`.bo`):** Latar `#FFFFFF`, teks `#4330AB`, border `2px solid #4330AB`, hover `transform: translateY(-2px)`.

### B. Komponen Mockup HP Realistis (`.phone`)
Komponen CSS reusable yang diatur lebarnya melalui variabel `--w`:
- **Proporsi & Rangka:** `aspect-ratio: 9 / 19.3`, `padding: 11px`, `border-radius: 50px`, rangka grafit gelap (`linear-gradient(145deg, #34343d, #0b0b0f 60%, #2a2a32)`) dengan highlight bezel dalam dan bayangan `0 40px 70px -20px rgba(40,30,120,0.5), 0 12px 24px rgba(40,30,120,0.2)`.
- **Tombol Fisik Samping:** Dua tombol volume di sisi kiri (`::before`) dan satu tombol power di sisi kanan (`::after`).
- **Layar Dalam (`.scr`):** `border-radius: 40px`, latar `#FFFFFF`, `overflow: hidden`, `padding: 46px 14px 20px`.
  - **Dynamic Island (`::before`):** Posisi `absolute` tepat di tengah atas (`top: 10px; left: 50%; transform: translateX(-50%); width: 30%; height: 22px; border-radius: 99px; background: #000`).
  - **Status Bar (`.sb`):** Jam `09.41` di kiri; ikon sinyal, Wi-Fi, dan baterai di kanan.
  - **Home Indicator (`::after`):** Garis pil bawah (`width: 34%; height: 5px; background: #1c1a27`) + pantulan kaca tipis diagonal (`.gl`).
- **Varian Posisi:**
  - **Hero:** Tegak lurus (`--w: 290px`) di depan lingkaran lembut `#DDD6FF` (`440x440px`, `blur(40px)`, `opacity: 0.7`).
  - **Banner CTA (`.bn`):** Miring statis `transform: rotate(-7deg)` (`--w: 250px`) menembus tepi atas banner (`margin: -110px auto -48px`; `-90px auto 0` di mobile), tanpa efek putar saat hover.

---

## 5. Blueprint Arsitektur Halaman

### 5.1 Landing Page (`/`) - 8 Bagian Berurutan (Tanpa Duplikasi)

Urutan section bersifat tetap dan setiap bagian hanya muncul satu kali:

1. **Navbar Sticky (`header`):**
   - Menempel di atas (`position: sticky; top: 0; z-index: 50`), latar `rgba(251, 251, 251, 0.94)` (tanpa blur), garis bawah `1px solid #E4E2F2`, tinggi `76px`.
   - **Desktop (`> 960px`):** Grid 3 kolom (`1fr auto 1fr`):
     - Kiri (`.nv`): Tautan anchor `Cara Pakai` (`#cara-pakai`), `Untuk Siapa` (`#untuk-siapa`), `Privasi` (`#privasi`), `Panduan` (`#panduan`).
     - Tengah (`.lo`): Ikon perisai (`shield`) dalam kotak `#4330AB` + wordmark **SIKAWAL**.
     - Kanan (`.ac`): Tombol outline `Masuk` (`/login`) dan pill magenta `Daftar Gratis` (`/register`).
   - **Mobile (`<= 960px`):** Grid 2 kolom (`auto 1fr`): Logo di kiri, menu dropdown berlabel teks **`Menu`** (bukan ikon burger tanpa teks) berisi tautan navigasi + `Masuk`, berdampingan dengan tombol `Daftar Gratis`.

2. **Hero & Slab 3 Langkah (`section.hero` + `#cara-pakai`):**
   - Latar `linear-gradient(#ECE8FF, #FBFBFB 70%)`.
   - **Kolom Kiri:** Pill `"Gratis untuk semua keluarga"` (ikon `favorite`), H1 `"Siapkan Rumah Aman"` + `"Sebelum Bencana Datang"` (`<em>` ungu `#5B4BC4`), subteks lugas (`20px`, `#474553`), 2 tombol `56px`:
     1. Primary `.bm.lg`: **`Langsung Cek Rumah di Sini`** (`/register`).
     2. Secondary `.bo.lg`: **`Pasang Aplikasi di HP (Gratis)`** (memicu `beforeinstallprompt`; menampilkan panduan instalasi manual untuk iPhone/Android jika prompt native tidak tersedia).
     - Teks bantu bawah: ikon hijau `verified` + *"Tidak perlu toko aplikasi. Cukup satu ketukan."*
   - **Kolom Kanan (`.stage`):** Mockup `.phone` tegak menampilkan sapaan *"Halo, Bu Sari"* (`Rumah Siaga RT 04`, inisial `BS`), kartu ungu `Skor Kesiapan Rumah 85%` (cincin `conic-gradient`), serta 3 baris ceklis (`Kamar tidur - Tuntas`, `Pintu keluar - Bebas`, `Jalur evakuasi - Jelas`). Didampingi 2 kartu melayang yang tidak menutupi teks: **`Daftar Periksa`** (kiri atas) dan pil **`Relawan RT terdekat: 2`** dengan titik hijau statis (kanan bawah).
   - **Slab 3 Langkah (`#cara-pakai`):** Kontainer lebar `#5B4BC4` (`border-radius: 32px`, `padding: 44px`, `margin-top: 48px`), 3 kolom (`LANGKAH 1 / 2 / 3` warna `#FFD7FB`):
     1. `photo_camera` - **Foto Kamar & Pintu** (*"Ambil foto dari HP, tidak disimpan di server."*)
     2. `checklist` - **Cek & Rapikan** (*"Ikuti panduan bahasa sehari-hari."*)
     3. `diversity_3` - **Terhubung dengan Relawan RT** (*"Bantuan cepat saat darurat."*)

3. **Jaminan Privasi (`section#privasi`, latar `#FBFBFB`):**
   - Grid 2 kolom (`5fr 7fr`, `gap: 56px`).
   - **Kiri (`.pb`, latar `#F1EEFF`, radius `28px`):** Kartu putih `Foto Kamar` (ikon `lock`) + chip hijau `"Dihapus"` (`check_circle`), foto kamar rapi (`height: 170px`), dan teks *"Diproses di HP Anda, lalu langsung hilang."*
   - **Kanan:** Pill `"Jaminan Privasi"` (`verified_user`), H2 `"Foto Kamar Anda Langsung Dihapus"`, 2 metrik besar berdampingan (`0 foto disimpan di server` dan `0 NIK tidak pernah diminta`, dibatasi garis `#E4E2F2`), diikuti 3 baris berikon hijau (`.ic.g`): **Dihapus Otomatis**, **Tanpa NIK/KTP**, dan **Tidak Dibagikan**.

4. **Untuk Siapa (`section#untuk-siapa`, latar `#FFFFFF`):**
   - Grid 2 kolom (`6fr 6fr`, `gap: 56px`).
   - **Kiri:** H2 `"Satu Aplikasi untuk Seluruh Warga"` (`Seluruh Warga` dalam `<em>` `#5B4BC4`), deskripsi singkat, dan 3 baris polos berikon lingkaran `#E4DFFF` (`48x48px`, tanpa bingkai kartu dan tanpa tombol): **Warga** (`home`), **Pengurus RT** (`groups`), **BPBD** (`corporate_fare`).
   - **Kanan (`.pw`):** Foto dokumenter warga & relawan RT (`height: 460px`, radius `20px`) dengan 2 kartu melayang: **`Peta Relawan RT`** (peta mini pola titik `#4330AB33` di atas `#EBE5F8` dengan 3 pin lokasi) dan **`Kesiapan Lingkungan 80%`** (progress bar `#4330AB` + label `RT 04 / RW 08`).

5. **Banner CTA (`section` -> `.bn`, latar luar `#FBFBFB`, slab `#5B4BC4` radius `32px`):**
   - Grid `5fr 7fr`, `padding: 48px 56px`.
   - **Kiri:** Mockup `.phone` miring `-7deg` menembus tepi atas banner, menampilkan layar chat **`Bantuan Relawan RT`** (`● Siaga aktif`), percakapan singkat warga-relawan, dan kolom `"Ketik pesan darurat…"`.
   - **Kanan:** H2 `"Siap? Mulai Siapkan Rumah Aman Bersama SIKAWAL"` (`SIKAWAL` warna `#FFD66B`), 1 kalimat ajakan tenang, dan **satu** tombol `.bm.lg` **`Daftar Gratis`** (`/register`).

6. **Cerita Warga (`section#cerita-warga`, latar `#FBFBFB`, `padding-top: 24px`):**
   - Grid `5fr 7fr`, `gap: 56px`.
   - **Kiri (`.cb`):** Foto dokumenter warga lansia di atas bingkai pink-lavender (`#F6D6F8AA`, `border-radius: 40px`, `padding: 16px`, foto dalam `border-radius: 30px`).
   - **Kanan:** Kotak ikon kutip `64x64px` (`#F1EEFF`), `<blockquote>` *“Dulu saya bingung harus mulai dari mana. Sekarang saya tahu mana yang perlu dirapikan di rumah.”*, identitas **Bu Lastri** (`Warga RT 05, 68 tahun`), tanpa bintang rating.

7. **Panduan Siaga (`section#panduan`, latar `#FFFFFF`):**
   - Grid `4fr 8fr` (`gap: 40px`).
   - **Kiri:** H2 `"Panduan Siaga Terbaru"`, 1 paragraf pengantar, dan tombol outline **`Lihat Semua Panduan`**.
   - **Kanan (`.cs`):** 2 kartu artikel utuh yang dapat diklik (`.art`, `#FFFFFF`, border `1px solid #E4E2F2`, radius `20px`, foto `180px`, badge `.tag` `#E4DFFF`, tanggal, dan judul H3):
     1. `Panduan` · **Cara Mengamankan Lemari di Kamar Tidur**
     2. `Tips` · **Menyiapkan Tas Siaga untuk Keluarga**

8. **Footer (`footer`, latar `#F1EEFF`, border atas `1px solid #E4E2F2`):**
   - Grid 4 kolom (`4fr 2fr 3fr 3fr`, `gap: 32px`):
     - **Kolom 1:** Logo **SIKAWAL** + deskripsi satu kalimat (*"Aplikasi kesiapsiagaan rumah dan relawan RT yang ramah keluarga."*).
     - **Kolom 2 (`Navigasi`):** `Cara Pakai`, `Untuk Siapa`, `Privasi`, `Panduan` (`min-height: 44px`).
     - **Kolom 3 (`Untuk Petugas`):** Tautan tebal `#4330AB` berikon untuk **`Masuk Pengurus RT`** dan **`Masuk BPBD`**, disertai catatan *"Panduan mengacu pada standar BNPB dan Kementerian PUPR."*
     - **Kolom 4 (`Kabar Siaga`):** Form buletin bulanan (input email pill `48px` + tombol `.bm` `Berlangganan` `48px`).
   - **Baris Bawah (`.fb`, border atas `1px solid #D8D2EE`):** `Kebijakan Privasi`, `Syarat & Ketentuan`, dan hak cipta `© 2026 SIKAWAL. Hak cipta dilindungi.`

---

### 5.2 Mode Warga (`/warga`, `/register`, `/login`) - Mobile-First, Strict Light Mode
- Menggunakan kanvas `#FBFBFB`, kartu `#FFFFFF` ber-border `#E4E2F2`, teks utama `#1C1A27` (`>= 18px`), tombol utama pill magenta `#A21CAD` (`>= 48px`), dan aksen sekunder `#4330AB`.
- **Maksimal 1 fokus aksi utama per langkah:**
  1. **Foto & Alamat Rumah:** Input alamat gang + tombol opsional *"Pakai Lokasi HP Sekarang"*, serta pengambilan foto kamar & jalur keluar yang langsung diproses tanpa disimpan di server (*Zero-Retention*).
  2. **Cek Ulang Temuan:** Warga memvalidasi daftar temuan dengan bahasa sehari-hari.
  3. **Saran Pribadi Rumahku & Progres Sebelum-Sesudah:** Checklist perbaikan rumah yang menurunkan skor risiko dan menyimpan catatan teks ke cache offline PWA.

### 5.3 Dashboard Pengurus RT (`/dashboard/rt`), Laporan Kelurahan (`/laporan/kelurahan/[token]`) & BPBD (`/dashboard/bpbd`)
- Menggunakan permukaan bersih `#FBFBFB` / `#FFFFFF`, border `#E4E2F2`, header identitas `#4330AB`, dan indikator risiko semantik (`#DC2626` kritis, `#D97706` sedang, `#166534` aman).
- **Privasi Ketat (*Privacy-by-Design*):** Peta jalan Leaflet RT, tabel antrean evakuasi, dan tautan laporan WhatsApp Kelurahan **hanya** menampilkan `Kode Rumah`, `Alamat Jalan`, `Skor Kesiapan`, dan `Kebutuhan Alat Evakuasi` (kursi roda, tandu, papan ramp, jumlah relawan), serta tidak pernah menampilkan foto mentah maupun catatan pribadi dalam kamar warga.

---

## 6. Kamus UX Microcopy (Bahasa Sehari-hari / Warga-able)

| Istilah Teknis / Developer (DILARANG di UI Warga) | Terjemahan Ramah Warga (WAJIB Digunakan) |
| :--- | :--- |
| `Confidence Score: 0.92` | *(Disembunyikan dari warga, hanya filter internal)* |
| `Human-in-the-Loop Validation` | **"Cek Ulang Temuan"** / **"Apakah benda ini benar ada di kamar?"** |
| `Zero-Retention Image Processing` | **"Foto diproses di HP Anda, lalu langsung dihapus"** |
| `S_priority: 85 (SAFE)` | **"Skor Kesiapan Rumah: 85% (Aman & terdata)"** |
| `HAZ_OUT_STEP_NO_RAMP` | **"Undakan Tangga Teras Tanpa Papan Miring (Ramp)"** |
| `BED_UNDER_GLASS_WINDOW` | **"Kasur Dekat Jendela Kaca Lebar (Rawan Pecah)"** |
| `Fallback Mode Active` | **"Koneksi sedang padat. Menampilkan panduan standar BNPB."** |

---

## 7. Standar Aksesibilitas & Gerak (WCAG 2.1 AA Checklist)

1. **Ukuran Teks & Keterbacaan:** Font `Atkinson Hyperlegible Next`, teks isi minimal `18px` dengan `line-height: 1.6`.
2. **Target Sentuh (Tap Targets):** Seluruh tombol, menu mobile, dan kontrol input minimal **`48px`** tinggi (CTA Hero & Banner `56px`, tautan daftar footer minimal `44px`), selalu berlabel teks jelas.
3. **Fokus Keyboard:** Wajib terlihat tegas menggunakan `:focus-visible { outline: 3px solid #A21CAD; outline-offset: 3px }`.
4. **Animasi Tenang & Ramah Lansia:**
   - **Dilarang** memakai animasi berkedip, berdenyut (*pulse*), berputar terus-menerus, atau *scroll-jacking*.
   - Animasi masuk halaman dibatasi hanya *fade-up* lembut satu kali saat elemen masuk layar (`opacity: 0 -> 1`, `translateY(18px -> 0)`, durasi maksimal `500ms ease-out` via `IntersectionObserver` threshold `0.12`).
   - Wajib mematikan seluruh transisi dan pergeseran ketika `@media (prefers-reduced-motion: reduce)` aktif (`transition: none !important; scroll-behavior: auto !important`).
5. **Gambar & Alternatif Visual:** Seluruh foto dokumenter wajib memiliki atribut `alt` deskriptif Bahasa Indonesia. Jika foto asli belum tersedia, gunakan blok `.ph` bergradien `#DDD6FF` ke `#F6D6F8` dengan label jelas.
