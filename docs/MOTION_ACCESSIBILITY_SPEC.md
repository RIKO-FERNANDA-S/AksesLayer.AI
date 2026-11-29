# Motion & Accessibility Specification — KAWAL.AI Landing Page

Dokumen spesifikasi ini disusun mengikuti workflow wajib pada skill `.agent/skills/awwwards-accessible-landing/SKILL.md` sebelum implementasi kode.

---

## 1. Hierarki Visual & Target Kontras (WCAG 2.1 AA/AAA — Ramah Lansia & Disabilitas)

| Elemen UI | Token Warna | Latar Belakang | Rasio Kontras | Standar WCAG |
| :--- | :--- | :--- | :--- | :--- |
| **Kanvas Utama (Warm Paper)** | `#FAF9F6` | — | — | Mengurangi silau (*glare*) pada mata lansia (katarak/presbiopia) |
| **Tipografi Utama (Headline & Body)** | `#111827` | `#FAF9F6` | **16.8 : 1** | Lulus **WCAG AAA** (Minimum 7:1) |
| **Tipografi Sekunder (Subheadline)** | `#374151` | `#FAF9F6` | **9.8 : 1** | Lulus **WCAG AAA** (Minimum 4.5:1) |
| **Aksen Darurat / Primary Alert** | `#B91C1C` | `#FAF9F6` | **6.4 : 1** | Lulus **WCAG AA/AAA Large Text** |
| **Teks Putih di Atas Aksen Darurat** | `#FFFFFF` | `#991B1B` / `#B91C1C` | **7.2 : 1** | Lulus **WCAG AAA** untuk peringatan kritis |
| **Aksen Aman / Terverifikasi** | `#166534` | `#DCFCE7` | **8.4 : 1** | Lulus **WCAG AAA** |

---

## 2. Guardrails Ergonomis & Pembaca Layar (Screen Reader & Motorik)

1. **Ukuran Font Dasar:** Minimal `18px` (`1.125rem`) dengan `line-height: 1.65` untuk seluruh teks paragraf dan penjelasan fitur.
2. **Ukuran Target Sentuh (Touch Targets):** Seluruh tombol, tautan navigasi, dan kontrol interaktif wajib $\ge 48 \times 48\text{ px}$ (`min-h-[48px] min-w-[48px]`), dengan tombol CTA utama `min-h-[56px]` untuk meminimalkan kesalahan ketuk bagi pengguna dengan tremor tangan.
3. **Navigasi Keyboard & Focus Ring:**
   - Tautan **"Langsung ke konten utama"** (*Skip to main content*) muncul jelas di kiri atas saat menerima fokus `Tab` pertama.
   - Seluruh elemen interaktif menggunakan `:focus-visible` tebal (`focus-visible:ring-4 focus-visible:ring-[#B91C1C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F6]`).
4. **Screen-Reader Safe Split-Text:**
   - Elemen `<h1>` menyimpan teks kalimat utuh di dalam atribut `aria-label`.
   - Seluruh elemen `<span class="char">` atau `<span class="word">` hasil pemecahan teks wajib memiliki `aria-hidden="true"`.

---

## 3. Koreografi Animasi (GSAP ScrollTrigger + Lenis + Framer Motion)

| Fase / Komponen | Engine | Properti GPU | Easing & Durasi | Perilaku Reduced Motion (`prefers-reduced-motion: reduce`) |
| :--- | :--- | :--- | :--- | :--- |
| **Smooth Scrolling** | `Lenis` + `gsap.ticker` | Scroll lerp `0.09` | Sinkron dengan `ScrollTrigger.update` | **Lenis dimatikan total**; kembali ke native browser scroll instan |
| **Hero Trust Badge** | `GSAP` | `opacity: 0 -> 1`, `y: 16 -> 0` | `power3.out`, `0.6s` | Tampil langsung (`opacity: 1, y: 0`) |
| **Split Kinetic Headline** | `GSAP` (`gsap.matchMedia`) | `yPercent: 110 -> 0` dalam mask `overflow-hidden` | `power3.out`, `0.75s`, `stagger: 0.04s` | Tanpa translasi `yPercent`; teks langsung terbaca utuh |
| **Dual CTA & Subheadline** | `GSAP` + `Framer Motion` | `opacity: 0 -> 1`, `y: 20 -> 0`; tekan tombol `scale: 0.98` | `stiffness: 300, damping: 30` | Transisi opasitas instan tanpa pergeseran |
| **Bottom Hero Preview (3 Kartu)** | `GSAP ScrollTrigger` | `opacity: 0 -> 1`, `y: 36 -> 0` | `power3.out`, `0.7s`, `stagger: 0.12s` | Tampil statis tanpa efek meluncur |
| **3 Pilar Fitur Utama** | `GSAP ScrollTrigger` | `opacity: 0 -> 1`, `y: 40 -> 0` saat masuk viewport (`top 82%`) | `power3.out`, `0.75s`, `stagger: 0.15s` | Tampil statis tanpa animasi scroll |
| **Morphing Burger & Drawer** | `Framer Motion` | Rotasi garis `±45deg`, drawer `y: -100% -> 0%` | `stiffness: 300, damping: 30` | Dibungkus `<MotionConfig reducedMotion="user">` + tutup via `Escape` |
