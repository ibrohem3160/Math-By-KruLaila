"use client";

import { useRef, useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Upload,
} from "lucide-react";
import { compressWorkPhoto, formatBytes } from "@/lib/image-compress";

interface PhotoWorkUploaderProps {
  sessionId: string;
  attemptId: string;
  questionId: string;
  paperCode: string | null;
  initialPhotoUrl: string | null;
  initialStoragePath: string | null;
  onUploaded: (storagePath: string, signedUrl: string | null) => void;
}

export function PhotoWorkUploader({
  sessionId,
  attemptId,
  questionId,
  paperCode,
  initialPhotoUrl,
  initialStoragePath,
  onUploaded,
}: PhotoWorkUploaderProps) {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(initialPhotoUrl);
  const [storagePath, setStoragePath] = useState<string | null>(
    initialStoragePath
  );
  const [status, setStatus] = useState<
    "idle" | "compressing" | "uploading" | "uploaded" | "error"
  >(initialStoragePath ? "uploaded" : "idle");
  const [sizeInfo, setSizeInfo] = useState<{
    original: number;
    compressed: number;
    width: number;
    height: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const rawFile = event.target.files?.[0];
    event.target.value = "";
    if (!rawFile) return;

    setErrorMsg(null);
    setStatus("compressing");

    try {
      // บีบอัดและย่อขนาดรูปฝั่งเบราว์เซอร์ด้วย HTML5 Canvas ให้ ≤ 150 KB (JPEG)
      const compressed = await compressWorkPhoto(rawFile);
      setSizeInfo({
        original: compressed.originalBytes,
        compressed: compressed.compressedBytes,
        width: compressed.width,
        height: compressed.height,
      });
      setPreviewUrl(compressed.previewUrl);

      setStatus("uploading");
      const formData = new FormData();
      formData.append("attempt_id", attemptId);
      formData.append("question_id", questionId);
      formData.append("file", compressed.file);

      const res = await fetch(
        `/api/student/exams/${sessionId}/upload-photo`,
        {
          method: "POST",
          body: formData,
        }
      );

      const data = (await res.json()) as {
        ok?: boolean;
        photo_storage_path?: string;
        photo_signed_url?: string | null;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.photo_storage_path) {
        setStatus("error");
        setErrorMsg(data.error ?? "อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        return;
      }

      setStoragePath(data.photo_storage_path);
      if (data.photo_signed_url) {
        setPreviewUrl(data.photo_signed_url);
      }
      setStatus("uploaded");
      onUploaded(data.photo_storage_path, data.photo_signed_url ?? compressed.previewUrl);
    } catch (err) {
      setStatus("error");
      setErrorMsg(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการเตรียมรูปภาพ"
      );
    }
  }

  return (
    <div className="space-y-4">
      {/* Random Paper Code Banner (ขนาดใหญ่ชัดเจนสำหรับเขียนมุมกระดาษ) */}
      <div className="rounded-2xl border-2 border-dashed border-amber-500/60 bg-amber-500/10 p-4 text-center sm:p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-amber-900 dark:text-amber-200">
          ขั้นตอนสำคัญก่อนถ่ายรูป: เขียนโค้ดนี้ไว้มุมขวาบนของกระดาษแสดงวิธีทำ
        </p>
        <p className="mt-2 font-mono text-4xl font-extrabold tracking-[0.18em] text-amber-950 select-text dark:text-amber-100 sm:text-5xl">
          {paperCode || "#MX-000"}
        </p>
        <p className="mt-2 text-xs text-amber-800 dark:text-amber-300">
          ระบบและ AI ผู้ช่วยตรวจจะตรวจสอบโค้ดนี้บนภาพถ่ายเพื่อป้องกันการส่งงานซ้ำหรือยืมรูปเพื่อน
        </p>
      </div>

      {/* Upload Controls */}
      <div className="rounded-2xl border border-border bg-background p-4 sm:p-5">
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFileSelected}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileSelected}
        />

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={status === "compressing" || status === "uploading"}
            onClick={() => cameraInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            ถ่ายรูปสมุดวิธีทำ
          </button>

          <button
            type="button"
            disabled={status === "compressing" || status === "uploading"}
            onClick={() => galleryInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted disabled:opacity-60 cursor-pointer"
          >
            <ImagePlus className="h-4 w-4 text-accent" aria-hidden="true" />
            เลือกจากคลังภาพ
          </button>
        </div>

        <p className="mt-3 text-center text-xs text-muted">
          ระบบจะย่อขนาดและบีบอัดเป็น JPEG อัตโนมัติ (≤ 150 KB) ก่อนอัปโหลด เพื่อประหยัดพื้นที่และส่งไวแม้เน็ตโรงเรียนช้า
        </p>

        {/* Status Feedback */}
        {status === "compressing" ? (
          <div className="mt-4 flex items-center justify-center gap-2 text-sm font-medium text-accent">
            <Loader2 className="h-4 w-4 animate-spin" />
            กำลังย่อและบีบอัดรูปภาพให้ ≤ 150 KB...
          </div>
        ) : null}

        {status === "uploading" ? (
          <div className="mt-4 flex items-center justify-center gap-2 text-sm font-medium text-accent">
            <Upload className="h-4 w-4 animate-bounce" />
            กำลังอัปโหลดรูปวิธีทำขึ้นระบบ...
          </div>
        ) : null}

        {errorMsg ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {status === "uploaded" && storagePath ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              อัปโหลดรูปวิธีทำเรียบร้อยแล้ว (สามารถถ่ายใหม่ทับได้หากภาพไม่ชัด)
            </span>
            {sizeInfo ? (
              <span className="font-mono">
                {formatBytes(sizeInfo.original)} →{" "}
                <strong>{formatBytes(sizeInfo.compressed)}</strong> (
                {sizeInfo.width}×{sizeInfo.height}px)
              </span>
            ) : null}
          </div>
        ) : null}

        {/* Preview */}
        {previewUrl ? (
          <div className="mt-4 overflow-hidden rounded-xl border border-border bg-surface p-2 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="ตัวอย่างรูปถ่ายสมุดแสดงวิธีทำ"
              className="mx-auto max-h-96 rounded-lg object-contain"
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
