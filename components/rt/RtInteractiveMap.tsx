// components/rt/RtInteractiveMap.tsx
"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { SanitizedRtHouseholdItem } from "@/lib/prisma";

interface RtInteractiveMapProps {
  households: SanitizedRtHouseholdItem[];
  selectedHouseholdId: string | null;
  onSelectHousehold: (id: string) => void;
  onPinMoved: (id: string, newLat: number, newLng: number) => void;
}

function getPinColor(riskLevel: "Tinggi" | "Sedang" | "Aman"): string {
  if (riskLevel === "Tinggi") return "#DC2626";
  if (riskLevel === "Sedang") return "#F56E0F";
  return "#16A34A";
}

function buildMarkerIcon(
  item: SanitizedRtHouseholdItem,
  isSelected: boolean
): L.DivIcon {
  const color = getPinColor(item.riskLevel);
  const size = isSelected ? 42 : 34;
  const borderWidth = isSelected ? 3 : 2;

  const html = `
    <div style="
      width: ${size}px;
      height: ${size}px;
      background-color: ${color};
      color: #FFFFFF;
      border: ${borderWidth}px solid #151419;
      border-radius: 9999px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-weight: 900;
      font-size: 12px;
      box-shadow: 0 2px 6px rgba(0,0,0,0.35);
      cursor: grab;
    ">
      ${item.latestScore}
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
 * Peta Interaktif Wilayah RT berbasis Leaflet + OpenStreetMap:
 * - Menampilkan pin berwarna (#DC2626 Tinggi, #F56E0F Sedang, #16A34A Aman)
 * - Sinkron dua arah dengan tabel antrean prioritas RT
 * - Mendukung geser-lepas (drag-and-drop) pin oleh Pengurus RT untuk akurasi gang
 * - Privasi Ketat: hanya menampilkan familyCode, streetAddress, latestScore, & publicLogisticsLabel
 */
export default function RtInteractiveMap({
  households,
  selectedHouseholdId,
  onSelectHousehold,
  onPinMoved,
}: RtInteractiveMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());

  // Inisialisasi Peta Leaflet sekali
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const defaultCenter: [number, number] =
      households.length > 0
        ? [households[0].latitude, households[0].longitude]
        : [-7.3135, 112.7285];

    const map = L.map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: 17,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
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

  // Sinkronisasi Marker ketika daftar households atau selectedHouseholdId berubah
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const currentIds = new Set(households.map((h) => h.id));

    // Hapus marker yang sudah tidak ada di filter
    for (const [id, marker] of markersRef.current.entries()) {
      if (!currentIds.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
      }
    }

    for (const item of households) {
      const isSelected = item.id === selectedHouseholdId;
      const existingMarker = markersRef.current.get(item.id);

      const popupHtml = `
        <div style="font-family: system-ui, sans-serif; color: #151419; min-width: 210px; line-height: 1.45;">
          <div style="font-family: monospace; font-weight: 900; font-size: 14px; margin-bottom: 2px;">
            ${escapeHtml(item.familyCode)} &bull; Skor ${item.latestScore}/100
          </div>
          <div style="font-size: 14px; font-weight: 700; margin-bottom: 6px;">
            📍 ${escapeHtml(item.streetAddress)}
          </div>
          <div style="padding: 6px 8px; background: #FBFBFB; border: 1px solid #262626; border-radius: 8px; font-size: 13px; font-weight: 700;">
            ${escapeHtml(item.publicLogisticsLabel)}
          </div>
          <div style="font-size: 11px; color: #6A7678; margin-top: 6px;">
            Geser pin ini untuk menyesuaikan titik tepat rumah di gang.
          </div>
        </div>
      `;

      if (existingMarker) {
        existingMarker.setLatLng([item.latitude, item.longitude]);
        existingMarker.setIcon(buildMarkerIcon(item, isSelected));
        existingMarker.setPopupContent(popupHtml);
      } else {
        const marker = L.marker([item.latitude, item.longitude], {
          draggable: true,
          icon: buildMarkerIcon(item, isSelected),
          title: `${item.familyCode} - ${item.streetAddress}`,
        }).addTo(map);

        marker.bindPopup(popupHtml);

        marker.on("click", () => {
          onSelectHousehold(item.id);
        });

        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          onSelectHousehold(item.id);
          onPinMoved(item.id, pos.lat, pos.lng);
        });

        markersRef.current.set(item.id, marker);
      }
    }
  }, [households, selectedHouseholdId, onSelectHousehold, onPinMoved]);

  // Pan & buka popup saat baris di tabel dipilih
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selectedHouseholdId) return;

    const marker = markersRef.current.get(selectedHouseholdId);
    if (marker) {
      const latLng = marker.getLatLng();
      map.panTo(latLng, { animate: true });
      marker.openPopup();
    }
  }, [selectedHouseholdId]);

  return (
    <div className="relative w-full h-[380px] sm:h-[440px] rounded-2xl overflow-hidden border border-[#262626] bg-[#FBFBFB] z-0">
      <div ref={mapContainerRef} className="w-full h-full z-0" />
    </div>
  );
}
