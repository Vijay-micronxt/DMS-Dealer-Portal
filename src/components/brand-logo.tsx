/**
 * The company mark beside the portal's name: the same file the browser tab shows
 * (public/favicon.ico), and the same one the staff app uses.
 */
export function BrandLogo({
  className = "size-7 rounded-md",
}: {
  className?: string;
}) {
  return (
    <img
      src="/favicon.ico"
      // The name is written next to it, so a screen reader needs nothing more.
      alt=""
      className={`shrink-0 bg-white object-contain ${className}`}
    />
  );
}
