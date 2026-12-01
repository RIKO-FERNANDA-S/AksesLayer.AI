"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { PhoneMockup } from "./PhoneMockup";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const MANUAL_INSTALL_HINT =
  "Di iPhone: ketuk tombol Bagikan, lalu pilih “Tambah ke Layar Utama”. Di Android: buka menu browser, lalu pilih “Pasang aplikasi”.";

const STEPS = [
  { n: 1, icon: "photo_camera", title: "Foto Kamar & Pintu", text: "Ambil foto dari HP, tidak disimpan di server." },
  { n: 2, icon: "checklist", title: "Cek & Rapikan", text: "Ikuti panduan bahasa sehari-hari." },
  { n: 3, icon: "diversity_3", title: "Terhubung dengan Relawan RT", text: "Bantuan cepat saat darurat." },
];

const PHONE_CHECKS = [
  { label: "Kamar tidur", status: "Tuntas" },
  { label: "Pintu keluar", status: "Bebas" },
  { label: "Jalur evakuasi", status: "Jelas" },
];

export function LandingHero() {
  const installEvent = useRef<InstallPromptEvent | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      installEvent.current = event as InstallPromptEvent;
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const handleInstall = async () => {
    const event = installEvent.current;
    if (!event) {
      setHint(MANUAL_INSTALL_HINT);
      return;
    }
    await event.prompt();
    const choice = await event.userChoice;
    installEvent.current = null;
    setHint(
      choice.outcome === "accepted"
        ? "Aplikasi SIKAWAL sedang dipasang di HP Anda."
        : "Pemasangan dibatalkan. Anda bisa mencobanya lagi kapan saja."
    );
  };

  return (
    <section className="hero" aria-labelledby="judul-hero">
      <div className="w">
        <div className="hg">
          <div className="rv">
            <span className="pill">
              <Icon name="favorite" size={18} />
              Gratis untuk semua keluarga
            </span>
            <h1 id="judul-hero">
              Siapkan Rumah Aman <em>Sebelum Bencana Datang</em>
            </h1>
            <p className="s">
              Foto kamar dan pintu rumah Anda, dapatkan panduan sederhana, dan terhubung dengan relawan RT saat
              darurat. Gratis dan tanpa ribet.
            </p>
            <div className="cta">
              <Link className="btn bm lg" href="/register">
                Langsung Cek Rumah di Sini
              </Link>
              <button className="btn bo lg" type="button" onClick={handleInstall}>
                <Icon name="download_for_offline" />
                Pasang Aplikasi di HP (Gratis)
              </button>
            </div>
            <div role="status" aria-live="polite">
              {hint && <p className="hint">{hint}</p>}
            </div>
            <p className="hp">
              <Icon name="verified" size={18} color="var(--g)" />
              Tidak perlu toko aplikasi. Cukup satu ketukan.
            </p>
          </div>

          <div className="stage rv">
            <PhoneMockup
              label="Contoh layar SIKAWAL: skor kesiapan rumah Bu Sari 85 persen, kamar tidur tuntas, pintu keluar bebas, jalur evakuasi jelas."
              statusIcons={["signal_cellular_4_bar", "wifi", "battery_full"]}
            >
              <div className="ph-top">
                <div>
                  <small>Rumah Siaga RT 04</small>
                  <br />
                  <b>Halo, Bu Sari</b>
                </div>
                <span className="ic sm">BS</span>
              </div>
              <div className="sc">
                <div className="ring">
                  <b>85%</b>
                </div>
                <div>
                  <b>Skor Kesiapan Rumah</b>
                  <br />
                  <small>Status: Aman &amp; terdata</small>
                </div>
              </div>
              {PHONE_CHECKS.map((item) => (
                <div className="ck" key={item.label}>
                  <span>
                    <Icon name="check_circle" />
                    {item.label}
                  </span>
                  <small>{item.status}</small>
                </div>
              ))}
            </PhoneMockup>

            <div className="fc a">
              <Icon name="fact_check" size={20} color="var(--p)" /> Daftar Periksa
              <ul>
                <li>
                  <Icon name="check" />
                  Jalur pintu bebas
                </li>
                <li>
                  <Icon name="check" />
                  Lemari terkunci rapat
                </li>
                <li>
                  <Icon name="check" />
                  Senter siap pakai
                </li>
              </ul>
            </div>
            <div className="fc b">
              <span className="dot" aria-hidden="true" />
              <span>
                Relawan RT terdekat: <span style={{ color: "var(--p)" }}>2</span>
              </span>
            </div>
          </div>
        </div>

        <div className="slab rv" id="cara-pakai">
          {STEPS.map((step) => (
            <div className="st" key={step.n}>
              <span className="stn">LANGKAH {step.n}</span>
              <Icon name={step.icon} />
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
