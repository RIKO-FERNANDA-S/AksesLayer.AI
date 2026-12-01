---
name: awwwards-accessible-landing
description: Design and build high-craft, family-friendly, WCAG AA accessible landing pages (SIKAWAL reference standard) using Atkinson Hyperlegible Next, Material Symbols Outlined, realistic CSS phone mockups, and calm IntersectionObserver reveals for elderly and disabled users.
---
# Accessible Family-First Landing Page (SIKAWAL Standard)

Build warm, trustworthy, high-readability landing pages tailored for elderly users, families, and people with disabilities, combining clean editorial hierarchy, realistic reusable CSS phone mockups, and strict WCAG 2.1 AA ergonomics without disorienting motion.

## 1. Visual Tokens & Color System (100% Light Mode)

Always apply this exact light-mode palette (`color-scheme: light`):
- **Page Canvas (`body`):** `#FBFBFB`, alternating white sections `#FFFFFF`, footer surface `#F1EEFF`.
- **Hero Top Wash:** `linear-gradient(#ECE8FF, #FBFBFB 70%)` (no other background gradients, zero navbar blur, zero glassmorphism).
- **Primary Brand Purple:**
  - `--p: #4330AB`: Deep indigo for logo mark & wordmark, accent text, secondary button text/border, big privacy stats, map pins, and staff links.
  - `--pc: #5B4BC4`: Primary purple for the 3-step `#cara-pakai` slab, `.bn` CTA banner, inline `<em>` headline highlights (`#FFD66B` inside purple `.bn`), and phone readiness card (`.sc`).
  - Soft lavender tints: `#F1EEFF` (`.pb` privacy wrapper, `.q` quote badge, `footer`), `#E4DFFF` (`.ic` circle icons, `.tag` article pills), `#F7F1FF` (phone checklist rows), `#EBE5F8` (mini-map & progress track).
- **Primary CTA Magenta (`--m`):** `#A21CAD` with `#FFFFFF` text (`hover: #7E008A`), pill radius `99px`. Also used for `:focus-visible` (`3px solid #A21CAD`, `outline-offset: 3px`).
- **Privacy & Safe Green:** `--g: #166534` on `--gl: #ECF7EE` (border `#B7E0C0`) for verified badges, "Dihapus" chips, checklist checkmarks, and static active dots.
- **Typography Colors:** `--t: #1C1A27` primary text; `--mu: #474553` secondary text (never lighter than `#474553`).
- **Borders & Radii:** `1px solid #E4E2F2` (`--b`) dividers and card borders (`#D8D2EE` footer bottom divider, `#C9C4D5` form input border). Radii: `99px` buttons/pills/inputs, `20px` photos & cards, `32px` purple slab & CTA banner, `12px` `40x40px` shield logo box.
- **Spacing:** Container `max-width: 1200px` (`padding: 0 24px`), vertical section padding `88px 0` (`64px 0` at `<= 960px`), 8px spacing scale, responsive from `360px` to `1440px` with zero horizontal overflow.

## 2. Typography & Iconography

- **Font:** `Atkinson Hyperlegible Next` (`400`, `600`, `700` via Google Fonts), fallback `system-ui, sans-serif`.
- **Icons:** `Material Symbols Outlined` (`400`, `24px`, `line-height: 1`). Every interactive control must include a visible text label (never icon-only buttons).
- **Scale:**
  - Body: `18px` minimum, `line-height: 1.6`.
  - `h1`: `clamp(36px, 5vw, 56px)`, `line-height: 1.12`, `font-weight: 700`, `letter-spacing: -0.02em`.
  - `h2`: `clamp(28px, 3.4vw, 40px)`, `line-height: 1.2`, `font-weight: 700`, `letter-spacing: -0.01em`.
  - `h3`: `20px`, `font-weight: 700`, `line-height: 1.3`.
  - `blockquote`: `clamp(24px, 2.6vw, 32px)`, `line-height: 1.35`, `font-weight: 600`.

## 3. Reusable Realistic CSS Phone Mockup (`.phone`)

Build `.phone` as a pure CSS component sized via `--w`:
- `aspect-ratio: 9 / 19.3`, `padding: 11px`, `border-radius: 50px`, dark graphite metallic chassis (`linear-gradient(145deg, #34343d, #0b0b0f 60%, #2a2a32)`), subtle inner bezel highlights, side volume (`::before`) and power (`::after`) hardware buttons, and soft indigo shadow (`0 40px 70px -20px rgba(40,30,120,.5), 0 12px 24px rgba(40,30,120,.2)`).
- Inner screen `.scr`: `border-radius: 40px`, `#FFFFFF`, `overflow: hidden`, `padding: 46px 14px 20px`, minimum `12px-13px` text, centered `absolute` Dynamic Island pill (`::before`), status bar (`09.41`, signal, Wi-Fi, battery), bottom home bar (`::after`), and diagonal glass sheen (`.gl`).
- **Hero Phone:** Upright (`--w: 290px`) over a `440x440px` blurred `#DDD6FF` stage circle, accompanied by floating cards `.fc` that never overlap headings or body copy.
- **Banner Phone:** Static tilt `transform: rotate(-7deg)` (`--w: 250px`) protruding above `.bn` (`margin: -110px auto -48px`; `-90px auto 0` on mobile), with no hover rotation.

## 4. Fixed 8-Section Page Architecture (No Duplicates)

Keep this exact sequence, with each message/CTA/fact appearing once:
1. **Sticky Header (`header`, height `76px`, `rgba(251,251,251,.94)`, `1px solid #E4E2F2`):**
   - Desktop `1fr auto 1fr` grid: Left anchor nav (`Cara Pakai`, `Untuk Siapa`, `Privasi`, `Panduan`), Center shield logo + `SIKAWAL`, Right outlined `Masuk` (`/login`) + magenta `Daftar Gratis` (`/register`).
   - Mobile (`<= 960px`): Logo left, text-labeled `Menu` disclosure (`<details class="mm">` or accessible menu button with `Escape` support) + `Daftar Gratis` right.
2. **Hero + 3-Step Slab (`section.hero` & `#cara-pakai`):**
   - Left copy (pill `"Gratis untuk semua keluarga"`, H1, 20px subtext, `56px` dual CTAs including `beforeinstallprompt` PWA install button with iOS/Android fallback guide, verified helper line) + Right `.phone` (`Halo, Bu Sari`, `85%` readiness ring, 3 checklist rows, 2 floating cards).
   - Bottom `#5B4BC4` `32px`-radius `.slab#cara-pakai` with `LANGKAH 1 / 2 / 3` (`Foto Kamar & Pintu`, `Cek & Rapikan`, `Terhubung dengan Relawan RT`).
3. **Privasi (`#privasi`, `#FBFBFB`, `5fr 7fr`):** Left `#F1EEFF` container with `Foto Kamar` card + green `"Dihapus"` chip; Right `"Jaminan Privasi"` pill, H2, `0 foto` & `0 NIK` big metrics, and 3 green-icon rows (`Dihapus Otomatis`, `Tanpa NIK/KTP`, `Tidak Dibagikan`).
4. **Untuk Siapa (`#untuk-siapa`, `#FFFFFF`, `6fr 6fr`):** Left H2 + 3 plain icon rows (`Warga`, `Pengurus RT`, `BPBD`, no card borders or buttons); Right documentary community photo (`460px`) + floating `Peta Relawan RT` mini-map and `Kesiapan Lingkungan 80%` card.
5. **Banner CTA (`.bn`, `#5B4BC4`, `32px` radius, `5fr 7fr`):** Left tilted `-7deg` chat `.phone` (`Bantuan Relawan RT`); Right H2 + 1 sentence + single `56px` `Daftar Gratis` CTA.
6. **Cerita Warga (`#cerita-warga`, `#FBFBFB`, `5fr 7fr`):** Left documentary elder portrait in `#F6D6F8AA` rounded frame (`40px`/`30px`); Right quote icon badge, `blockquote`, `Bu Lastri` (`Warga RT 05, 68 tahun`), zero star ratings.
7. **Panduan Siaga (`#panduan`, `#FFFFFF`, `4fr 8fr`):** Left H2 + intro + `Lihat Semua Panduan` outlined button; Right 2 clickable `.art` cards (`Cara Mengamankan Lemari di Kamar Tidur`, `Menyiapkan Tas Siaga untuk Keluarga`).
8. **Footer (`footer`, `#F1EEFF`, `4fr 2fr 3fr 3fr`):** Brand summary, `Navigasi`, `Untuk Petugas` (prominent `#4330AB` links for RT & BPBD + BNPB/PUPR standard note), `Kabar Siaga` email form, and bottom legal bar.

## 5. Motion, Accessibility & Content Guardrails

- **Calm Scroll Reveal Only:** Never use blinking, pulsing, spinning borders, split-character kinetic text, or smooth-scroll hijacking (no Lenis). Use native `scroll-behavior: smooth; scroll-padding-top: 88px` and a single-fire `IntersectionObserver` (`threshold: 0.12`) adding `.on` to `.rv` (`opacity: 0; transform: translateY(18px)` -> `opacity: 1; transform: none` in `0.5s ease-out`), plus subtle `-2px`/`-4px` hover lift.
- **Reduced Motion:** Under `@media (prefers-reduced-motion: reduce)`, force `transition: none !important; scroll-behavior: auto !important` and `.rv { opacity: 1; transform: none }`.
- **Touch & Keyboard:** All buttons/controls `>= 48px` tall (`56px` hero/banner CTAs, `>= 44px` footer links), bold `:focus-visible` outline (`3px solid #A21CAD`), descriptive Indonesian `alt` text on every image (or `.ph` `#DDD6FF -> #F6D6F8` placeholder block labeled clearly when real photography is pending), and zero unverified claims.
