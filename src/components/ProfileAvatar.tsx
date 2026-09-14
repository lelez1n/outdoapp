import { useStored } from "@/lib/store";

export function ProfileAvatar({ name, size = 42 }: { name: string; size?: number }) {
  const [photo] = useStored<string>("profilePhoto", "");
  return (
    <div
      className="grid shrink-0 place-items-center overflow-hidden rounded-[14px] border border-primary/20 bg-primary/10 font-display font-extrabold text-primary"
      style={{ width: size, height: size }}
    >
      {photo ? (
        <img src={photo} alt="Foto de perfil" className="h-full w-full object-cover" />
      ) : (
        <span className="text-xs">{name.slice(0, 2).toUpperCase()}</span>
      )}
    </div>
  );
}
