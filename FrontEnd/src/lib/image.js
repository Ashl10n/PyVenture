/* Mengecilkan gambar di browser sebelum diunggah: dipotong (cover, di tengah) ke ukuran
   tujuan lalu dikodekan WebP (JPEG bila browser tidak mendukung WebP). Server hanya
   menerima PNG/JPEG/WebP maks 300 KB (avatar) / 1 MB (banner). */

export const IMAGE_SPECS = {
  avatar: { width: 256, height: 256, maxBytes: 300 * 1024 },
  banner: { width: 1500, height: 500, maxBytes: 1024 * 1024 },
};

const ACCEPTED = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/bmp", "image/avif"];

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Gambar tidak bisa dibaca. Coba file PNG atau JPG lain."));
    };
    img.src = url;
  });
}

const toBlob = (canvas, type, quality) =>
  new Promise((resolve) => canvas.toBlob(resolve, type, quality));

// focusY: 0 (atas) .. 1 (bawah), bagian gambar yang dipertahankan saat dipotong.
export async function prepareImage(file, kind, focusY = 0.5) {
  const spec = IMAGE_SPECS[kind];
  if (!file || !ACCEPTED.includes(file.type)) {
    throw new Error("Pilih file gambar (PNG, JPG, atau WebP).");
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error("Gambar terlalu besar (maks 15 MB sebelum dikecilkan).");
  }
  const img = await loadImage(file);

  const scale = Math.max(spec.width / img.naturalWidth, spec.height / img.naturalHeight);
  const sw = spec.width / scale;
  const sh = spec.height / scale;
  const sx = (img.naturalWidth - sw) / 2;
  const sy = (img.naturalHeight - sh) * focusY;

  const canvas = document.createElement("canvas");
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, spec.width, spec.height);

  for (const quality of [0.86, 0.74, 0.6, 0.45]) {
    let blob = await toBlob(canvas, "image/webp", quality);
    if (!blob || blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg", quality);
    if (blob && blob.size <= spec.maxBytes) return blob;
  }
  throw new Error("Gambar terlalu rumit untuk dikecilkan. Coba gambar lain.");
}
