"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { SikawalLogo } from "@/components/ui/SikawalLogo";
import { Icon } from "./Icon";
import { SECTION_LINKS } from "./LandingHeader";

export function LandingFooter() {
  const [message, setMessage] = useState("");

  const handleSubscribe = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // TODO(post-mvp): connect to a real newsletter endpoint. Until then the email is not sent or stored.
    setMessage("Buletin Kabar Siaga belum dibuka. Email Anda tidak kami simpan, kabar terbaru tetap disampaikan lewat Pengurus RT.");
    event.currentTarget.reset();
  };

  return (
    <footer>
      <div className="w">
        <div className="fg">
          <div>
            <Link className="lo" href="/">
              <SikawalLogo variant="horizontal" showSubtitle={true} />
            </Link>
            <p className="f-desc">Aplikasi kesiapsiagaan rumah dan relawan RT yang ramah keluarga.</p>
          </div>

          <div>
            <h4>Navigasi</h4>
            <ul>
              {SECTION_LINKS.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4>Untuk Petugas</h4>
            <ul>
              <li>
                <Link className="staff" href="/petugas/login">
                  <Icon name="badge" /> Masuk Pengurus RT
                </Link>
              </li>
              <li>
                <Link className="staff" href="/petugas/login">
                  <Icon name="emergency" /> Masuk BPBD
                </Link>
              </li>
            </ul>
            <p className="f-note">Panduan mengacu pada standar BNPB dan Kementerian PUPR.</p>
          </div>

          <div>
            <h4>Kabar Siaga</h4>
            <p className="f-small">Buletin kesiapsiagaan bulanan.</p>
            <form className="nl" onSubmit={handleSubscribe}>
              <input type="email" name="email" required placeholder="Alamat email Anda" aria-label="Alamat email" />
              <button className="btn bm" type="submit">
                Berlangganan
              </button>
            </form>
            <div role="status" aria-live="polite">
              {message && <p className="nl-msg">{message}</p>}
            </div>
          </div>
        </div>

        <div className="fb">
          <span>
            <a href="#privasi">Kebijakan Privasi</a>
          </span>
          <span>© 2026 SIKAWAL. Hak cipta dilindungi.</span>
        </div>
      </div>
    </footer>
  );
}
