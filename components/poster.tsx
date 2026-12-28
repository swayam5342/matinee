import Image from "next/image";

export const tmdbImage = (path: string, size: string) => `https://image.tmdb.org/t/p/${size}${path}`;

/** The title is written next to every poster, so the image itself is decorative. */
export function Poster({ path, title, size = 342 }: { path: string | null; title: string; size?: 92 | 342 | 500 }) {
  if (!path) {
    return (
      <div
        aria-hidden
        className="flex aspect-2/3 w-full items-center justify-center overflow-hidden bg-raised p-3 text-center text-sm font-semibold text-muted"
      >
        {size > 92 && title}
      </div>
    );
  }
  return (
    <Image
      unoptimized
      src={tmdbImage(path, `w${size}`)}
      alt=""
      width={size}
      height={size * 1.5}
      className="aspect-2/3 w-full bg-raised object-cover"
    />
  );
}

/** The name is written next to every photo, so the image itself is decorative. */
export function Avatar({ path, name }: { path: string | null; name: string }) {
  return path ? (
    <Image
      unoptimized
      src={tmdbImage(path, "w185")}
      alt=""
      width={56}
      height={56}
      className="size-14 shrink-0 rounded-full bg-raised object-cover"
    />
  ) : (
    <span aria-hidden className="flex size-14 shrink-0 items-center justify-center rounded-full bg-raised font-semibold text-muted">
      {name[0]}
    </span>
  );
}

/** A film still that fades into the page. The parent sets the size and must be positioned. */
export function Backdrop({ path }: { path: string | null }) {
  if (!path) return null;
  return (
    <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
      <Image unoptimized fill priority src={tmdbImage(path, "w1280")} alt="" sizes="100vw" className="object-cover object-top" />
      <div className="absolute inset-0 bg-linear-to-t from-bg via-bg/50 to-bg/5" />
      <div className="absolute inset-0 bg-linear-to-r from-bg/80 via-bg/30 to-transparent" />
    </div>
  );
}
