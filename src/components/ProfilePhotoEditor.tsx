import { useRef, useState } from "react";
import { Camera, Check, RotateCcw, X } from "lucide-react";
import { useStored } from "@/lib/store";

const CROP_SIZE = 256;

type ImageMeta = { width: number; height: number };

export function ProfilePhotoEditor({ name }: { name: string }) {
  const [photo, setPhoto] = useStored<string>("profilePhoto", "");
  const [draft, setDraft] = useState<string | null>(null);
  const [draftMeta, setDraftMeta] = useState<ImageMeta | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const inputRef = useRef<HTMLInputElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ distance: number; zoom: number } | null>(null);

  const basePreviewScale = draftMeta
    ? Math.max(CROP_SIZE / draftMeta.width, CROP_SIZE / draftMeta.height)
    : 1;
  const previewWidth = draftMeta ? draftMeta.width * basePreviewScale : CROP_SIZE;
  const previewHeight = draftMeta ? draftMeta.height * basePreviewScale : CROP_SIZE;

  const clampOffset = (value: { x: number; y: number }, targetZoom = zoom) => {
    const maxX = Math.max(0, (previewWidth * targetZoom - CROP_SIZE) / 2);
    const maxY = Math.max(0, (previewHeight * targetZoom - CROP_SIZE) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, value.x)),
      y: Math.max(-maxY, Math.min(maxY, value.y)),
    };
  };

  const resetCrop = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    pointers.current.clear();
    gesture.current = null;
  };

  const closeEditor = () => {
    setDraft(null);
    setDraftMeta(null);
    resetCrop();
  };

  const onFile = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const source = String(reader.result ?? "");
      const image = new Image();
      image.onload = () => {
        resetCrop();
        setDraftMeta({ width: image.naturalWidth, height: image.naturalHeight });
        setDraft(source);
      };
      image.src = source;
    };
    reader.readAsDataURL(file);
  };

  const saveCrop = () => {
    if (!draft) return;
    const image = new Image();
    image.onload = () => {
      const size = 320;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const baseScale = Math.max(size / image.width, size / image.height);
      const scale = baseScale * zoom;
      const drawW = image.width * scale;
      const drawH = image.height * scale;
      const previewRatio = size / CROP_SIZE;
      const x = (size - drawW) / 2 + offset.x * previewRatio;
      const y = (size - drawH) / 2 + offset.y * previewRatio;

      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(image, x, y, drawW, drawH);
      setPhoto(canvas.toDataURL("image/jpeg", 0.84));
      closeEditor();
    };
    image.src = draft;
  };

  const pointerDistance = () => {
    const values = [...pointers.current.values()];
    if (values.length < 2) return 0;
    const [a, b] = values;
    if (!a || !b) return 0;
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="relative grid h-24 w-24 place-items-center overflow-hidden rounded-[26px] border border-primary/25 bg-primary/10 font-display text-2xl font-bold text-primary"
        aria-label="Alterar foto de perfil"
      >
        {photo ? <img src={photo} alt="Foto de perfil" className="h-full w-full object-cover" /> : <span>{name.slice(0, 2).toUpperCase()}</span>}
        <span className="absolute right-1 bottom-1 grid h-8 w-8 place-items-center rounded-[10px] border border-border bg-card text-foreground shadow-lg"><Camera className="h-4 w-4" /></span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          onFile(event.target.files?.[0]);
          event.currentTarget.value = "";
        }}
      />

      {draft && draftMeta ? (
        <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/84 px-3 pb-6 pt-[max(12px,env(safe-area-inset-top))] overscroll-contain sm:items-center sm:p-4">
          <div className="w-full max-w-sm rounded-[24px] border border-border bg-card p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-extrabold tracking-[-0.04em]">Enquadre do seu jeito</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Arraste a foto. Use dois dedos para aproximar ou afastar.</p>
              </div>
              <button type="button" onClick={closeEditor} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground" aria-label="Fechar editor"><X className="h-4 w-4" /></button>
            </div>

            <div
              className="relative mx-auto mt-4 touch-none overflow-hidden rounded-[30px] border border-primary/30 bg-background select-none"
              style={{ width: CROP_SIZE, height: CROP_SIZE }}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
                if (pointers.current.size === 2) gesture.current = { distance: pointerDistance(), zoom };
              }}
              onPointerMove={(event) => {
                const previous = pointers.current.get(event.pointerId);
                if (!previous) return;
                const next = { x: event.clientX, y: event.clientY };
                pointers.current.set(event.pointerId, next);

                if (pointers.current.size >= 2) {
                  const distance = pointerDistance();
                  if (!gesture.current) gesture.current = { distance, zoom };
                  if (gesture.current.distance > 0) {
                    const nextZoom = Math.max(1, Math.min(4, gesture.current.zoom * (distance / gesture.current.distance)));
                    setZoom(nextZoom);
                    setOffset((current) => clampOffset(current, nextZoom));
                  }
                  return;
                }

                const dx = next.x - previous.x;
                const dy = next.y - previous.y;
                setOffset((current) => clampOffset({ x: current.x + dx, y: current.y + dy }));
              }}
              onPointerUp={(event) => {
                pointers.current.delete(event.pointerId);
                if (pointers.current.size < 2) gesture.current = null;
              }}
              onPointerCancel={(event) => {
                pointers.current.delete(event.pointerId);
                gesture.current = null;
              }}
            >
              <img
                src={draft}
                alt="Prévia da foto"
                draggable={false}
                className="pointer-events-none absolute left-1/2 top-1/2 max-w-none select-none will-change-transform"
                style={{
                  width: previewWidth,
                  height: previewHeight,
                  transform: `translate(-50%, -50%) translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
                  transformOrigin: "center center",
                }}
              />
              <div className="pointer-events-none absolute inset-0 rounded-[30px] ring-1 ring-inset ring-white/20" />
              <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-white/10" />
              <div className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-white/10" />
            </div>

            <div className="mt-4 flex items-center justify-end">
              <button type="button" onClick={resetCrop} className="flex items-center gap-1.5 rounded-xl border border-border bg-secondary px-3 py-2 text-[10px] font-semibold text-muted-foreground"><RotateCcw className="h-3.5 w-3.5" /> Resetar</button>
            </div>

            <button type="button" onClick={saveCrop} className="outdo-primary-button mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-3.5"><Check className="h-4 w-4" /> Usar esta foto</button>
          </div>
        </div>
      ) : null}
    </>
  );
}
