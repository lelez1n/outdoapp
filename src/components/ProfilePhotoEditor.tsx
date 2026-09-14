import { useRef, useState } from "react";
import { Camera, Check, X } from "lucide-react";
import { useStored } from "@/lib/store";

export function ProfilePhotoEditor({ name }: { name: string }) {
  const [photo, setPhoto] = useStored<string>("profilePhoto", "");
  const [draft, setDraft] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [posX, setPosX] = useState(50);
  const [posY, setPosY] = useState(50);
  const inputRef = useRef<HTMLInputElement>(null);

  const onFile = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setDraft(String(reader.result ?? ""));
      setZoom(1);
      setPosX(50);
      setPosY(50);
    };
    reader.readAsDataURL(file);
  };

  const saveCrop = async () => {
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
      const extraX = Math.max(0, drawW - size);
      const extraY = Math.max(0, drawH - size);
      const x = -(extraX * (posX / 100));
      const y = -(extraY * (posY / 100));

      ctx.drawImage(image, x, y, drawW, drawH);
      setPhoto(canvas.toDataURL("image/jpeg", 0.82));
      setDraft(null);
    };
    image.src = draft;
  };

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="relative grid h-24 w-24 place-items-center overflow-hidden rounded-[26px] border border-primary/25 bg-primary/10 font-display text-2xl font-bold text-primary"
        aria-label="Alterar foto de perfil"
      >
        {photo ? (
          <img src={photo} alt="Foto de perfil" className="h-full w-full object-cover" />
        ) : (
          <span>{name.slice(0, 2).toUpperCase()}</span>
        )}
        <span className="absolute right-1 bottom-1 grid h-8 w-8 place-items-center rounded-[10px] border border-border bg-card text-foreground shadow-lg">
          <Camera className="h-4 w-4" />
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => onFile(event.target.files?.[0])}
      />

      {draft ? (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center">
          <div className="w-full max-w-md rounded-[26px] border border-border bg-card p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="outdo-eyebrow">PERFIL / CROP</p>
                <h2 className="mt-1 font-display text-xl font-extrabold">Ajuste sua foto</h2>
              </div>
              <button type="button" onClick={() => setDraft(null)} className="grid h-9 w-9 place-items-center rounded-xl bg-secondary text-muted-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mx-auto mt-5 h-64 w-64 overflow-hidden rounded-[34px] border border-primary/25 bg-background">
              <img
                src={draft}
                alt="Prévia da foto"
                className="h-full w-full object-cover"
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: `${posX}% ${posY}%`,
                  objectPosition: `${posX}% ${posY}%`,
                }}
              />
            </div>

            <div className="mt-5 space-y-3">
              <label className="block text-xs text-muted-foreground">Zoom
                <input className="mt-2 w-full accent-current" type="range" min="1" max="2.4" step="0.05" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
              </label>
              <label className="block text-xs text-muted-foreground">Horizontal
                <input className="mt-2 w-full accent-current" type="range" min="0" max="100" value={posX} onChange={(e) => setPosX(Number(e.target.value))} />
              </label>
              <label className="block text-xs text-muted-foreground">Vertical
                <input className="mt-2 w-full accent-current" type="range" min="0" max="100" value={posY} onChange={(e) => setPosY(Number(e.target.value))} />
              </label>
            </div>

            <button type="button" onClick={saveCrop} className="outdo-primary-button mt-5 flex w-full items-center justify-center gap-2 py-3.5">
              <Check className="h-4 w-4" /> Salvar foto
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
