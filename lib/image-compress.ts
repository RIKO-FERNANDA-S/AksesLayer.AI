// lib/image-compress.ts
/**
 * Utilitas kompresi gambar client-side menggunakan HTML5 Canvas
 * Spesifikasi:
 * - Resize proporsional dengan lebar maksimal 1024px
 * - Konversi ke format image/jpeg dengan kualitas 0.7
 * - Target ukuran file: ~100-250 KB per gambar
 */

export interface CompressionResult {
  base64: string;
  sizeKb: number;
  originalWidth: number;
  originalHeight: number;
  compressedWidth: number;
  compressedHeight: number;
}

export async function compressImageToCanvas(
  file: File,
  maxWidth = 1024,
  quality = 0.7
): Promise<CompressionResult> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("File yang diunggah harus berupa gambar (JPEG/PNG/WEBP)."));
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const originalWidth = img.naturalWidth || img.width;
        const originalHeight = img.naturalHeight || img.height;

        // Resize proporsional dengan lebar maksimal 1024px
        let width = originalWidth;
        let height = originalHeight;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Gagal menginisialisasi HTML5 Canvas 2D context."));
          return;
        }

        // Kualitas rendering canvas maksimal
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, width, height);

        // Konversi ke format image/jpeg dengan kualitas 0.7
        const base64 = canvas.toDataURL("image/jpeg", quality);
        const sizeKb = Math.round((base64.length * 3) / 4 / 1024);

        resolve({
          base64,
          sizeKb,
          originalWidth,
          originalHeight,
          compressedWidth: width,
          compressedHeight: height,
        });
      };

      img.onerror = () => reject(new Error("Gagal memuat visual gambar ke canvas."));
      img.src = event.target?.result as string;
    };

    reader.onerror = () => reject(new Error("Gagal membaca file gambar dari perangkat."));
    reader.readAsDataURL(file);
  });
}

/**
 * Utilitas kompresi frame video dari kamera langsung (webcam / phone camera)
 * Mengambil frame aktif dari elemen <video> dan mengompresnya ke JPEG 0.7 max 1024px.
 */
export function compressVideoFrameToCanvas(
  video: HTMLVideoElement,
  maxWidth = 1024,
  quality = 0.7
): CompressionResult {
  const originalWidth = video.videoWidth || 640;
  const originalHeight = video.videoHeight || 480;

  let width = originalWidth;
  let height = originalHeight;

  if (width > maxWidth) {
    height = Math.round((height * maxWidth) / width);
    width = maxWidth;
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Gagal menginisialisasi HTML5 Canvas 2D context untuk kamera.");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(video, 0, 0, width, height);

  const base64 = canvas.toDataURL("image/jpeg", quality);
  const sizeKb = Math.round((base64.length * 3) / 4 / 1024);

  return {
    base64,
    sizeKb,
    originalWidth,
    originalHeight,
    compressedWidth: width,
    compressedHeight: height,
  };
}
