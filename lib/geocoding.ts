// lib/geocoding.ts
// Geocoder OpenStreetMap Nominatim terlingkup wilayah administratif RT/Kelurahan
// dengan fallback deterministik ke titik pusat RT (Kelurahan Ketintang, Surabaya) jika gang kecil belum terindeks.

export const RT05_KETINTANG_CENTER = {
  latitude: -7.3135,
  longitude: 112.7285,
  administrativeScope: "Ketintang, Gayungan, Surabaya, Indonesia",
};

/**
 * Menghasilkan micro-offset deterministik (±0.0004 hingga ±0.0018 derajat, sekitar 45-180 meter)
 * agar pin antar-rumah di gang yang belum terindeks tidak menumpuk di satu titik yang sama.
 */
export function computeDeterministicCoordinateFallback(seedKey: string): {
  latitude: number;
  longitude: number;
} {
  let hash = 0;
  for (let i = 0; i < seedKey.length; i++) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) | 0;
  }
  const latOffset = (((hash % 180) - 90) / 90) * 0.0014;
  const lngOffset = ((((hash >> 8) % 180) - 90) / 90) * 0.0014;

  return {
    latitude: Number((RT05_KETINTANG_CENTER.latitude + latOffset).toFixed(6)),
    longitude: Number((RT05_KETINTANG_CENTER.longitude + lngOffset).toFixed(6)),
  };
}

/**
 * Geocode alamat jalan warga dengan lingkup administratif Kelurahan Ketintang, Gayungan, Surabaya.
 * Jika koordinat GPS HP sudah dikirim oleh warga dan valid, prioritaskan koordinat GPS tersebut.
 */
export async function resolveHouseholdCoordinates(params: {
  streetAddress: string;
  seedKey: string;
  explicitLat?: number | null;
  explicitLng?: number | null;
}): Promise<{ latitude: number; longitude: number; source: "GPS" | "NOMINATIM" | "RT_FALLBACK" }> {
  if (
    typeof params.explicitLat === "number" &&
    typeof params.explicitLng === "number" &&
    Number.isFinite(params.explicitLat) &&
    Number.isFinite(params.explicitLng)
  ) {
    return {
      latitude: Number(params.explicitLat.toFixed(6)),
      longitude: Number(params.explicitLng.toFixed(6)),
      source: "GPS",
    };
  }

  const cleanStreet = params.streetAddress.trim();
  if (cleanStreet.length >= 4) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    try {
      const scopedQuery = `${cleanStreet}, ${RT05_KETINTANG_CENTER.administrativeScope}`;
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=id&q=${encodeURIComponent(
        scopedQuery
      )}`;

      const res = await fetch(url, {
        headers: {
          "User-Agent": "SIKAWAL-Inclusive-Evacuation-PWA/1.0 (Surabaya)",
          "Accept-Language": "id",
        },
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (res.ok) {
        const results = await res.json();
        if (Array.isArray(results) && results.length > 0) {
          const lat = parseFloat(results[0].lat);
          const lon = parseFloat(results[0].lon);
          if (Number.isFinite(lat) && Number.isFinite(lon)) {
            return {
              latitude: Number(lat.toFixed(6)),
              longitude: Number(lon.toFixed(6)),
              source: "NOMINATIM",
            };
          }
        }
      }
    } catch {
      clearTimeout(timer);
    }
  }

  const fallback = computeDeterministicCoordinateFallback(
    `${cleanStreet}::${params.seedKey}`
  );
  return {
    ...fallback,
    source: "RT_FALLBACK",
  };
}
