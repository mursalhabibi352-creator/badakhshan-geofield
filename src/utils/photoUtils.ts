export interface CompressedPhotoResult {
  dataUrl: string;
  width: number;
  height: number;
  bytes: number;
}

/**
 * Compresses an uploaded/captured outcrop image file on-device using an offscreen canvas
 * so multi-megabyte phone photos cache reliably inside IndexedDB for offline expeditions.
 */
export async function compressImageToDataUrl(
  file: File,
  maxEdgePx = 1280,
  quality = 0.78
): Promise<CompressedPhotoResult> {
  const looksLikeImage =
    file.type.startsWith('image/') ||
    (!file.type && /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name));
  if (!looksLikeImage) {
    throw new Error('Selected file is not an image.');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      const timer = window.setTimeout(() => {
        el.src = '';
        reject(new Error('Image decoding timed out.'));
      }, 15_000);
      el.onload = () => {
        window.clearTimeout(timer);
        resolve(el);
      };
      el.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error('Could not decode image file.'));
      };
      el.decoding = 'async';
      el.src = objectUrl;
    });

    const ratio = Math.min(1, maxEdgePx / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || maxEdgePx) * ratio));
    const height = Math.max(1, Math.round((img.naturalHeight || maxEdgePx) * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const approxBytes = Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);
    return { dataUrl, width, height, bytes: Math.max(0, approxBytes) };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function estimateDataUrlBytes(dataUrl: string | null | undefined): number {
  if (!dataUrl) return 0;
  const comma = dataUrl.indexOf(',');
  if (comma === -1) return 0;
  return Math.max(0, Math.round(((dataUrl.length - comma - 1) * 3) / 4));
}
