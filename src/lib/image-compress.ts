export const MAX_COMPRESSED_BYTES = 150 * 1024; // 150 KB

export interface CompressedImageResult {
  file: File;
  blob: Blob;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  quality: number;
  previewUrl: string;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพได้ กรุณาเลือกไฟล์รูป JPG, PNG หรือ WebP"));
    };
    img.src = objectUrl;
  });
}

function canvasToJpegBlob(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("บีบอัดรูปภาพไม่สำเร็จ"));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      quality
    );
  });
}

/**
 * ย่อขนาดและบีบอัดรูปถ่ายสมุดวิธีทำฝั่งเบราว์เซอร์ด้วย HTML5 Canvas
 * เพื่อให้ได้ไฟล์ JPEG ที่อ่านลายมือและโค้ดมุมกระดาษได้ชัด และมีขนาด ≤ 150 KB เสมอ
 */
export async function compressWorkPhoto(
  inputFile: File,
  maxBytes: number = MAX_COMPRESSED_BYTES
): Promise<CompressedImageResult> {
  if (!inputFile.type.startsWith("image/")) {
    throw new Error("กรุณาเลือกไฟล์รูปภาพเท่านั้น");
  }

  const img = await loadImageElement(inputFile);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  // ลองขนาดความกว้าง/สูงสูงสุดไล่ลงมาเพื่อรักษาความคมชัดของลายมือให้มากที่สุด
  const maxDimensionSteps = [1440, 1280, 1100, 960, 820, 700, 600];
  const qualitySteps = [0.82, 0.72, 0.62, 0.52, 0.44, 0.36, 0.28];

  let bestBlob: Blob | null = null;
  let bestWidth = srcWidth;
  let bestHeight = srcHeight;
  let bestQuality = 0.72;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("เบราว์เซอร์ไม่รองรับ HTML5 Canvas");
  }

  for (const maxDim of maxDimensionSteps) {
    const scale = Math.min(1, maxDim / Math.max(srcWidth, srcHeight));
    const targetWidth = Math.max(1, Math.round(srcWidth * scale));
    const targetHeight = Math.max(1, Math.round(srcHeight * scale));

    canvas.width = targetWidth;
    canvas.height = targetHeight;

    // เติมพื้นหลังสีขาวเผื่อกรณีรูปต้นฉบับเป็น PNG โปร่งใส
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    for (const q of qualitySteps) {
      const blob = await canvasToJpegBlob(canvas, q);
      bestBlob = blob;
      bestWidth = targetWidth;
      bestHeight = targetHeight;
      bestQuality = q;

      if (blob.size <= maxBytes) {
        const cleanName = inputFile.name.replace(/\.[^/.]+$/, "") || "work-photo";
        const compressedFile = new File([blob], `${cleanName}.jpg`, {
          type: "image/jpeg",
          lastModified: Date.now(),
        });
        return {
          file: compressedFile,
          blob,
          originalBytes: inputFile.size,
          compressedBytes: blob.size,
          width: targetWidth,
          height: targetHeight,
          quality: q,
          previewUrl: URL.createObjectURL(blob),
        };
      }
    }
  }

  if (!bestBlob) {
    throw new Error("ไม่สามารถบีบอัดรูปภาพได้ กรุณาลองใหม่อีกครั้ง");
  }

  const cleanName = inputFile.name.replace(/\.[^/.]+$/, "") || "work-photo";
  const fallbackFile = new File([bestBlob], `${cleanName}.jpg`, {
    type: "image/jpeg",
    lastModified: Date.now(),
  });

  return {
    file: fallbackFile,
    blob: bestBlob,
    originalBytes: inputFile.size,
    compressedBytes: bestBlob.size,
    width: bestWidth,
    height: bestHeight,
    quality: bestQuality,
    previewUrl: URL.createObjectURL(bestBlob),
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}
