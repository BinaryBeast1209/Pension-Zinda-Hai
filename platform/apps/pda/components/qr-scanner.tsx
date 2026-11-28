"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Link2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}
type BarcodeDetectorCtor = new (opts?: { formats?: string[] }) => BarcodeDetectorLike;

function getDetectorCtor(): BarcodeDetectorCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { BarcodeDetector?: BarcodeDetectorCtor };
  return w.BarcodeDetector ?? null;
}

export function QrScanner({
  open,
  onClose,
  onResult,
}: {
  open: boolean;
  onClose: () => void;
  onResult: (payload: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [camError, setCamError] = useState<string | null>(null);
  const [paste, setPaste] = useState("");

  useEffect(() => {
    if (!open) return;
    setPaste("");
    setCamError(null);
    const Ctor = getDetectorCtor();
    const hasCamera = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
    if (!Ctor || !hasCamera) {
      setSupported(false);
      return;
    }
    setSupported(true);
    let cancelled = false;
    const detector = new Ctor({ formats: ["qr_code"] });

    const stop = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
      .then(async (stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const v = videoRef.current;
        if (!v) return;
        v.srcObject = stream;
        await v.play().catch(() => undefined);
        const tick = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            if (videoRef.current.readyState >= 2) {
              const codes = await detector.detect(videoRef.current);
              const hit = codes.find((c) => c.rawValue);
              if (hit) {
                stop();
                onResult(hit.rawValue);
                return;
              }
            }
          } catch {
            /* keep scanning */
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      })
      .catch((e: unknown) => {
        setCamError(e instanceof Error && e.name === "NotAllowedError" ? "Camera permission was denied." : "Couldn’t start the camera.");
      });

    return () => {
      cancelled = true;
      stop();
    };
  }, [open, onResult]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      icon={<Camera className="h-5 w-5" />}
      title="Scan certificate QR"
      description="Point the camera at the QR code printed on the pensioner’s life certificate."
      footer={
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      }
    >
      {supported && !camError ? (
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-slate-950">
          <video ref={videoRef} className="h-full w-full object-cover" playsInline muted />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative h-[62%] aspect-square">
              {["left-0 top-0 border-l-[3px] border-t-[3px] rounded-tl-2xl", "right-0 top-0 border-r-[3px] border-t-[3px] rounded-tr-2xl", "left-0 bottom-0 border-l-[3px] border-b-[3px] rounded-bl-2xl", "right-0 bottom-0 border-r-[3px] border-b-[3px] rounded-br-2xl"].map((c) => (
                <span key={c} className={`absolute h-8 w-8 border-emerald-400 ${c}`} />
              ))}
              <span className="absolute inset-x-2 top-0 h-[2px] animate-scan bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_2px_rgba(52,211,153,0.7)]" />
            </div>
          </div>
          <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-[12px] font-medium text-white/90 backdrop-blur">
            Looking for a QR code…
          </span>
        </div>
      ) : (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-slate-50/70 px-6 py-8 text-center">
          <CameraOff className="h-6 w-6 text-ink-faint" />
          <p className="mt-2 text-sm font-semibold text-ink">
            {camError ?? (supported === false ? "QR scanning isn’t supported in this browser" : "Preparing camera…")}
          </p>
          <p className="mt-1 max-w-sm text-[12.5px] text-ink-muted">
            Paste the verification link from the QR code instead (any phone camera app can read it).
          </p>
        </div>
      )}

      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (paste.trim()) onResult(paste.trim());
        }}
      >
        <Input
          className="flex-1"
          icon={<Link2 className="h-4 w-4" />}
          placeholder="https://…/verify/PZH-TN-2026-000123?sig=…"
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
        />
        <Button type="submit" disabled={!paste.trim()}>
          Use link
        </Button>
      </form>
    </Modal>
  );
}
