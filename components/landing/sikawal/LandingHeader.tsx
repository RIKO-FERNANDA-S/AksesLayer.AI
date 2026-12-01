"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { SikawalLogo } from "@/components/ui/SikawalLogo";
import { Icon } from "./Icon";

export const SECTION_LINKS = [
  { href: "#cara-pakai", label: "Cara Pakai" },
  { href: "#untuk-siapa", label: "Untuk Siapa" },
  { href: "#privasi", label: "Privasi" },
  { href: "#panduan", label: "Panduan" },
];

export function LandingHeader() {
  const menuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const menu = menuRef.current;
      if (event.key === "Escape" && menu?.open) {
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }
    };
    const onClickOutside = (event: MouseEvent) => {
      const menu = menuRef.current;
      if (menu?.open && !menu.contains(event.target as Node)) menu.open = false;
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClickOutside);
    };
  }, []);

  const closeMenu = () => {
    if (menuRef.current) menuRef.current.open = false;
  };

  return (
    <>
      <a className="skip" href="#konten-utama">
        Langsung ke konten utama
      </a>
      <header>
        <div className="w hd">
          <nav className="nv" aria-label="Utama">
            {SECTION_LINKS.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>

          <Link className="lo" href="/">
            <SikawalLogo variant="horizontal" showSubtitle={false} />
          </Link>

          <div className="ac">
            <details className="mm" ref={menuRef}>
              <summary>
                <Icon name="menu" />
                Menu
              </summary>
              <nav aria-label="Menu ponsel">
                {SECTION_LINKS.map((link) => (
                  <a key={link.href} href={link.href} onClick={closeMenu}>
                    {link.label}
                  </a>
                ))}
                <Link href="/login" onClick={closeMenu}>
                  Masuk
                </Link>
              </nav>
            </details>
            <Link className="btn bo" href="/login">
              Masuk
            </Link>
            <Link className="btn bm" href="/register">
              Daftar Gratis
            </Link>
          </div>
        </div>
      </header>
    </>
  );
}
