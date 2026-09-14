import { useRef, useState } from "react";
import { Camera, Check, RotateCcw, X } from "lucide-react";
import { useStored } from "@/lib/store";

const CROP_SIZE = 288;

export function ProfilePhotoEditor({ name }: { name: string }) {
  const [photo, setPhoto] = useStored<string>("profilePhoto", "");
  const [draft, setDraft] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const inputRef = useRef<HTMLInputElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ distance: number; zoom: number } | null>(null);

  const resetCrop = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    pointers.current.clear();
    gesture.current = null;
  };

  const onFile = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setDraft(String(reader.result ?? ""));
      resetCrop();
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
      setDraft(null);
      resetCrop();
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
      <button type="button" onClick={() => inputRef.current?.click()} className="relative grid h-24 w-24 place-items-center overflow-hidden rounded-[26px] border border-primary/25 bg-primary/10 font-display text-2xl font-bold text-primary" aria-label="Alterar foto de perfil">
        {photo ? <img src={photo} alt="Foto de perfil" className="h-full w-full object-cover" /> : <span>{name.slice(0, 2).toUpperCase()}</span>}
        <span className="absolute right-1 bottom-1 grid h-8 w-8 place-items-center rounded-[10px] border border-border bg-card text-foreground shadow-lg"><Camera className="h-4 w-4" /></span>
      </button>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(event) => onFile(event.target.files?.[0])} />

      {draft ? (
        <div className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-black/82 p-4 overscroll-contain">
          <div className="my-auto w-full max-w-md rounded-[5px_24px_24px_24px] border border-border bg-card p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div><p className="outdo-eyebrow">PROFILE / CROP</p><h2 className="mt-1 font-display text-xl font-extrabold">Enquadre do seu jeito</h2><p className="mt-1 text-xs text-muted-foreground">Arraste com um dedo. Use dois dedos para aproximar ou afastar.</p></div>
              <button type="button" onClick={() => setDraft(null)} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground"><X className="h-4 w-4" /></button>
            </div>

            <div
              className="relative mx-auto mt-5 h-72 w-72 touch-none overflow-hidden rounded-[34px] border border-primary/30 bg-background select-none"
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
                    const nextZoom = Math.max(1, Math.min(3, gesture.current.zoom * (distance / gesture.current.distance)));
                    setZoom(nextZoom);
                  }
                  return;
                }

                const dx = next.x - previous.x;
                const dy = next.y - previous.y;
                setOffset((current) => ({
                  x: Math.max(-140, Math.min(140, current.x + dx)),
                  y: Math.max(-140, Math.min(140, current.y + dy)),
                }));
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
                className="pointer-events-none h-full w-full object-cover will-change-transform"
                style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})` }}
              />
              <div className="pointer-events-none absolute inset-0 rounded-[34px] ring-1 ring-inset ring-white/20" />
              <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-white/10" />
              <div className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-white/10" />
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="font-mono text-[8px] tracking-[0.08em] text-muted-foreground uppercase">PINCH TO ZOOM / DRAG TO MOVE</p>
              <button type="button" onClick={resetCrop} className="flex items-center gap-1.5 rounded-xl border border-border bg-secondary px-3 py-2 text-[10px] font-semibold text-muted-foreground"><RotateCcw className="h-3.5 w-3.5" /> Resetar</button>
            </div>

            <button type="button" onClick={saveCrop} className="outdo-primary-button mt-4 flex w-full items-center justify-center gap-2 py-3.5"><Check className="h-4 w-4" /> Usar esta foto</button>
          </div>
        </div>
      ) : null}
    </>
  );
}
