// components/rt/RtInteractiveMap.tsx
"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { SanitizedRtHouseholdItem } from "@/lib/prisma";

interface RtInteractiveMapProps {
  households: SanitizedRtHouseholdItem[];
  selectedHouseholdId: string | null;
  focusNonce: number;
  estimatedIds: Set<string>;
  pendingMove: { id: string; lat: number; lng: number } | null;
  onSelectHousehold: (id: string) => void;
  onPinDragged: (id: string, newLat: number, newLng: number) => void;
}

function getPinColor(riskLevel: "Tinggi" | "Sedang" | "Aman"): string {
  if (riskLevel === "Tinggi") return "#DC2626";
  if (riskLevel === "Sedang") return "#D97706";
  return "#166534";
}

function buildMarkerIcon(
  item: SanitizedRtHouseholdItem,
  isSelected: boolean,
  isEstimated: boolean,
  isPending: boolean
): L.DivIcon {
  const color = getPinColor(item.riskLevel);
  const size = isSelected ? 44 : 36;
  const borderStyle = isEstimated && !isPending ? "dashed" : "solid";
  const borderColor = isPending
    ? "#A21CAD"
    : isSelected
    ? "#4330AB"
    : "#FFFFFF";
  const borderWidth = isSelected || isPending ? 3 : 2.5;

  const badgeHtml =
    isEstimated && !isPending
      ? `<span style="
          position: absolute;
          top: -5px;
          right: -5px;
          width: 16px;
          height: 16px;
          border-radius: 9999px;
          background: #FEF3C7;
          color: #92400E;
          border: 1.5px solid #D97706;
          font-size: 10px;
          font-weight: 900;
          display: flex;
          align-items: center;
          justify-content: center;
        ">?</span>`
      : "";

  const html = `
    <div style="
      position: relative;
      width: ${size}px;
      height: ${size}px;
      background-color: ${color};
      color: #FFFFFF;
      border: ${borderWidth}px ${borderStyle} ${borderColor};
      border-radius: 9999px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-weight: 900;
      font-size: 13px;
      box-shadow: 0 4px 10px rgba(28,26,39,0.32);
      cursor: grab;
    ">
      ${item.latestScore}
      ${badgeHtml}
    </div>
  `;

  return L.divIcon({
    className: "sikawal-custom-pin",
    html,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Peta Interaktif Wilayah RT (Leaflet + OpenStreetMap, Client-Side Only):
 * - Pin warna risiko (Merah / Oranye / Hijau) + penanda khusus jika masih Perkiraan RT
 * - Draggable marker memicu pratinjau konfirmasi "Simpan Titik Rumah"
 * - Fly-to otomatis + buka popup saat tombol "Lihat di Peta" ditekan
 * - Privasi ketat: hanya Kode Rumah, Alamat Jalan, Skor Risiko, dan Instruksi Logistik
 */
export default function RtInteractiveMap({
  households,
  selectedHouseholdId,
  focusNonce,
  estimatedIds,
  pendingMove,
  onSelectHousehold,
  onPinDragged,
}: RtInteractiveMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());

  // Inisialisasi Leaflet sekali
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const defaultCenter: [number, number] =
      households.length > 0
        ? [households[0].latitude, households[0].longitude]
        : [-7.3135, 112.7285];

    const map = L.map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: 17,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sinkronisasi marker
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const currentIds = new Set(households.map((h) => h.id));
    for (const [id, marker] of markersRef.current.entries()) {
      if (!currentIds.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
      }
    }

    for (const item of households) {
      const isSelected = item.id === selectedHouseholdId;
      const isEstimated = estimatedIds.has(item.id);
      const isPending = pendingMove?.id === item.id;
      const lat = isPending ? pendingMove.lat : item.latitude;
      const lng = isPending ? pendingMove.lng : item.longitude;

      const statusNote = isEstimated
        ? `<div style="margin-top: 6px; padding: 3px 8px; border-radius: 9999px; background: #FEF3C7; color: #92400E; font-size: 11px; font-weight: 700; display: inline-block;">Perkiraan RT — geser pin untuk kalibrasi</div>`
        : `<div style="margin-top: 6px; font-size: 11px; color: #474553;">Geser pin jika ingin menyesuaikan posisi rumah.</div>`;

      const popupHtml = `
        <div style="font-family: system-ui, sans-serif; color: #1C1A27; min-width: 220px; line-height: 1.45;">
          <div style="font-family: monospace; font-weight: 800; font-size: 13px; color: #4330AB; margin-bottom: 2px;">
            ${escapeHtml(item.familyCode)} &bull; Skor Risiko ${item.latestScore}/100
          </div>
          <div style="font-size: 15px; font-weight: 800; margin-bottom: 6px;">
            ${escapeHtml(item.streetAddress)}
          </div>
          <div style="padding: 7px 9px; background: #F1EEFF; border: 1px solid #E4E2F2; border-radius: 10px; font-size: 13px; font-weight: 700; color: #1C1A27;">
            ${escapeHtml(item.publicLogisticsLabel)}
          </div>
          ${statusNote}
        </div>
      `;

      const existingMarker = markersRef.current.get(item.id);
      if (existingMarker) {
        existingMarker.setLatLng([lat, lng]);
        existingMarker.setIcon(
          buildMarkerIcon(item, isSelected, isEstimated, isPending)
        );
        existingMarker.setPopupContent(popupHtml);
      } else {
        const marker = L.marker([lat, lng], {
          draggable: true,
          icon: buildMarkerIcon(item, isSelected, isEstimated, isPending),
          title: `${item.familyCode} - ${item.streetAddress}`,
        }).addTo(map);

        marker.bindPopup(popupHtml);

        marker.on("click", () => {
          onSelectHousehold(item.id);
        });

        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          onSelectHousehold(item.id);
          onPinDragged(item.id, pos.lat, pos.lng);
        });

        markersRef.current.set(item.id, marker);
      }
    }
  }, [
    households,
    selectedHouseholdId,
    estimatedIds,
    pendingMove,
    onSelectHousehold,
    onPinDragged,
  ]);

  // Fly-to & buka popup saat "Lihat di Peta" ditekan
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selectedHouseholdId || focusNonce === 0) return;

    const marker = markersRef.current.get(selectedHouseholdId);
    if (marker) {
      const latLng = marker.getLatLng();
      map.flyTo(latLng, 18, { animate: true, duration: 0.55 });
      marker.openPopup();
    }
  }, [selectedHouseholdId, focusNonce]);

  return (
    <div className="relative w-full h-[360px] sm:h-[420px] lg:h-[520px] rounded-[20px] overflow-hidden border border-[#E4E2F2] bg-[#F1EEFF] z-0">
      <div ref={mapContainerRef} className="w-full h-full z-0" />
    </div>
  );
}
