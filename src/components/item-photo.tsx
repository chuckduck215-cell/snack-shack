// Square item photo with a placeholder when there's no picture yet.
export function ItemPhoto({
  src,
  alt,
  className = "",
}: {
  src: string | null;
  alt: string;
  className?: string;
}) {
  if (!src) {
    return (
      <div
        className={`flex aspect-square items-center justify-center bg-amber-100 text-3xl font-bold text-amber-400 ${className}`}
      >
        {alt.charAt(0).toUpperCase()}
      </div>
    );
  }
  return (
    // Photos are already resized on upload, so a plain <img> is fine.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={`aspect-square object-cover ${className}`}
      loading="lazy"
    />
  );
}
