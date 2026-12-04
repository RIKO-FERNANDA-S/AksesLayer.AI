// components/dashboard/DashboardLayout.tsx
"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SikawalLogo } from "@/components/ui/SikawalLogo";
import { warmPwaRoutesForPath } from "@/components/pwa/PwaRegistrar";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";
import { MaterialIcon } from "./MaterialIcon";

export interface DashboardNavItem {
  id: string;
  label: string;
  icon: string;
  href?: string;
  active?: boolean;
  onClick?: () => void;
}

interface DashboardLayoutProps {
  navItems: DashboardNavItem[];
  userName: string;
  userRoleLabel: string;
  userInitials: string;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  statusPill?: React.ReactNode;
  topBanner?: React.ReactNode;
  accessibilityBar?: React.ReactNode;
  onLogout: () => void;
  loggingOut?: boolean;
  settingsHref?: string;
  settingsLabel?: string;
  children: React.ReactNode;
}

export function DashboardLayout({
  navItems,
  userName,
  userRoleLabel,
  userInitials,
  searchPlaceholder = "Cari informasi...",
  searchValue,
  onSearchChange,
  statusPill,
  topBanner,
  accessibilityBar,
  onLogout,
  loggingOut = false,
  settingsHref,
  settingsLabel = "Pengaturan Keluarga",
  children,
}: DashboardLayoutProps) {
  const { isOnline } = useNetworkStatus();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOnline || typeof window === "undefined") return;
    void warmPwaRoutesForPath(window.location.pathname || "/");
  }, [isOnline]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileDrawerOpen(false);
        setProfileOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("click", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("click", onClickOutside);
    };
  }, []);

  const renderNavItem = (item: DashboardNavItem, isIconOnly: boolean) => {
    const baseClass = `w-full min-h-[48px] px-3.5 rounded-[14px] flex items-center gap-3 font-bold text-[16px] transition-colors cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px] ${
      item.active
        ? "bg-[#4330AB] text-white"
        : "text-[#474553] hover:bg-[#F1EEFF] hover:text-[#4330AB]"
    } ${isIconOnly ? "justify-center px-0" : ""}`;

    const content = (
      <>
        <MaterialIcon name={item.icon} className="text-[22px] shrink-0" />
        {!isIconOnly && <span className="truncate">{item.label}</span>}
      </>
    );

    if (item.href && !item.onClick) {
      const isHash = item.href.startsWith("#");
      if (isHash) {
        return (
          <a
            key={item.id}
            href={item.href}
            title={isIconOnly ? item.label : undefined}
            onClick={() => setMobileDrawerOpen(false)}
            className={baseClass}
          >
            {content}
          </a>
        );
      }
      return (
        <Link
          key={item.id}
          href={item.href}
          title={isIconOnly ? item.label : undefined}
          onClick={(e) => {
            setMobileDrawerOpen(false);
            if (!isOnline && item.href) {
              e.preventDefault();
              window.location.assign(item.href);
            }
          }}
          className={baseClass}
        >
          {content}
        </Link>
      );
    }

    return (
      <button
        key={item.id}
        type="button"
        title={isIconOnly ? item.label : undefined}
        onClick={() => {
          item.onClick?.();
          setMobileDrawerOpen(false);
        }}
        className={baseClass}
      >
        {content}
      </button>
    );
  };

  return (
    <div
      className={`min-h-screen flex bg-[#FBFBFB] text-[#1C1A27] text-[17px] leading-[1.55] ${
        accessibilityBar ? "warga-accessible-shell" : ""
      }`}
      style={{ fontFamily: 'var(--font-atkinson), system-ui, sans-serif' }}
    >
      {/* Desktop / Tablet Vertical Sidebar */}
      <aside
        aria-label="Navigasi Dasbor"
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen bg-white border-r border-[#E4E2F2] transition-[width] duration-200 z-30 ${
          collapsed ? "w-[84px]" : "w-[248px]"
        }`}
      >
        <div
          className={`h-[76px] border-b border-[#E4E2F2] flex items-center ${
            collapsed ? "justify-center px-2" : "justify-between px-5"
          }`}
        >
          <Link
            href="/"
            className="inline-flex items-center min-h-[48px] rounded-xl focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
          >
            {collapsed ? (
              <SikawalLogo variant="compact" />
            ) : (
              <SikawalLogo variant="horizontal" showSubtitle={false} />
            )}
          </Link>
        </div>

        <nav className="flex-1 p-3.5 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => renderNavItem(item, collapsed))}
        </nav>

        <div className="p-3.5 border-t border-[#E4E2F2] space-y-2">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            className={`w-full min-h-[48px] px-3.5 rounded-[14px] border border-[#E4E2F2] bg-[#FBFBFB] hover:bg-[#F1EEFF] text-[#4330AB] font-bold text-[15px] flex items-center gap-2.5 cursor-pointer transition-colors ${
              collapsed ? "justify-center px-0" : ""
            }`}
          >
            <MaterialIcon
              name={collapsed ? "chevron_right" : "chevron_left"}
              className="text-[22px]"
            />
            {!collapsed && <span>Ciutkan Menu</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1C1A27]/50"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Menu Navigasi"
            className="relative w-[280px] max-w-[85vw] bg-white h-full border-r border-[#E4E2F2] flex flex-col z-10"
          >
            <div className="h-[72px] px-4 border-b border-[#E4E2F2] flex items-center justify-between gap-2">
              <Link
                href="/"
                onClick={() => setMobileDrawerOpen(false)}
                className="inline-flex items-center min-h-[48px]"
              >
                <SikawalLogo variant="horizontal" showSubtitle={false} />
              </Link>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Tutup menu"
                className="w-12 h-12 rounded-full hover:bg-[#F1EEFF] text-[#4330AB] grid place-items-center cursor-pointer"
              >
                <MaterialIcon name="close" className="text-[24px]" />
              </button>
            </div>

            <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
              {navItems.map((item) => renderNavItem(item, false))}
            </nav>

            <div className="p-4 border-t border-[#E4E2F2]">
              <button
                type="button"
                onClick={onLogout}
                disabled={loggingOut}
                className="w-full min-h-[48px] px-4 rounded-full border border-[#DC2626] text-[#991B1B] bg-white hover:bg-[#FEE2E2] font-bold text-[16px] flex items-center justify-center gap-2 cursor-pointer"
              >
                <MaterialIcon name="logout" className="text-[20px]" />
                <span>{loggingOut ? "Keluar..." : "Keluar Akun"}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Right Side: Topbar + Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white border-b border-[#E4E2F2]">
          <div className="h-[76px] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
            {/* Left: Mobile menu button + Search bar */}
            <div className="flex items-center gap-3 flex-1 min-w-0 max-w-[460px]">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Buka menu navigasi"
                className="lg:hidden min-h-[48px] px-3 rounded-[14px] border border-[#E4E2F2] bg-[#FBFBFB] text-[#4330AB] font-bold text-[15px] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <MaterialIcon name="menu" className="text-[22px]" />
                <span className="hidden sm:inline">Menu</span>
              </button>

              {onSearchChange ? (
                <div className="relative flex-1 min-w-0">
                  <label htmlFor="dashboard-topbar-search" className="sr-only">
                    {searchPlaceholder}
                  </label>
                  <MaterialIcon
                    name="search"
                    className="text-[20px] text-[#474553] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                  <input
                    id="dashboard-topbar-search"
                    type="search"
                    value={searchValue ?? ""}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full h-12 pl-10 pr-4 rounded-full border border-[#E4E2F2] bg-[#FBFBFB] text-[15px] sm:text-[16px] text-[#1C1A27] placeholder:text-[#6A6778] focus:bg-white focus:border-[#4330AB] focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                  />
                </div>
              ) : (
                <div className="lg:hidden">
                  <SikawalLogo variant="horizontal" showSubtitle={false} />
                </div>
              )}
            </div>

            {/* Right: Status pill + User Profile Dropdown */}
            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
              {statusPill && (
                <div className="hidden md:block">{statusPill}</div>
              )}

              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileOpen((o) => !o)}
                  aria-expanded={profileOpen}
                  aria-haspopup="menu"
                  className="min-h-[48px] pl-1.5 pr-3 py-1 rounded-full border border-[#E4E2F2] bg-[#FBFBFB] hover:border-[#4330AB] flex items-center gap-2.5 cursor-pointer transition-colors focus-visible:outline-[3px] focus-visible:outline-[#A21CAD] focus-visible:outline-offset-[2px]"
                >
                  <span className="w-9 h-9 rounded-full bg-[#4330AB] text-white font-bold text-[14px] grid place-items-center shrink-0">
                    {userInitials}
                  </span>
                  <span className="hidden sm:flex flex-col items-start text-left leading-tight max-w-[160px]">
                    <span className="text-[14px] font-bold text-[#1C1A27] truncate w-full">
                      {userName}
                    </span>
                    <span className="text-[12px] font-semibold text-[#474553] truncate w-full">
                      {userRoleLabel}
                    </span>
                  </span>
                  <MaterialIcon
                    name="expand_more"
                    className="text-[20px] text-[#474553]"
                  />
                </button>

                {profileOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-[240px] bg-white rounded-[18px] border border-[#E4E2F2] shadow-[0_16px_36px_rgba(60,40,160,0.16)] p-2 z-50 space-y-1"
                  >
                    <div className="px-3 py-2 border-b border-[#E4E2F2]">
                      <p className="text-[15px] font-bold text-[#1C1A27] truncate">
                        {userName}
                      </p>
                      <p className="text-[13px] text-[#474553] truncate">
                        {userRoleLabel}
                      </p>
                    </div>
                    <Link
                      href="/"
                      role="menuitem"
                      onClick={() => setProfileOpen(false)}
                      className="min-h-[44px] px-3 rounded-[12px] hover:bg-[#F1EEFF] text-[#1C1A27] font-semibold text-[15px] flex items-center gap-2"
                    >
                      <MaterialIcon name="home" className="text-[20px] text-[#4330AB]" />
                      <span>Beranda SIKAWAL</span>
                    </Link>
                    {settingsHref && (
                      <Link
                        href={settingsHref}
                        role="menuitem"
                        onClick={(e) => {
                          setProfileOpen(false);
                          if (!isOnline) {
                            e.preventDefault();
                            window.location.assign(settingsHref);
                          }
                        }}
                        className="min-h-[44px] px-3 rounded-[12px] hover:bg-[#F1EEFF] text-[#1C1A27] font-semibold text-[15px] flex items-center gap-2"
                      >
                        <MaterialIcon name="settings" className="text-[20px] text-[#4330AB]" />
                        <span>{settingsLabel}</span>
                      </Link>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={onLogout}
                      disabled={loggingOut}
                      className="w-full min-h-[44px] px-3 rounded-[12px] hover:bg-[#FEE2E2] text-[#991B1B] font-bold text-[15px] flex items-center gap-2 cursor-pointer"
                    >
                      <MaterialIcon name="logout" className="text-[20px]" />
                      <span>{loggingOut ? "Keluar..." : "Keluar Akun"}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {accessibilityBar}
          {topBanner}
        </header>

        <main
          className={`flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6 ${
            accessibilityBar ? "warga-accessible-content" : ""
          }`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
