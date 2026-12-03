/*
 * Comvex mark: the owner's two-colour logo (public/brand/mark.webp, written by referensi/tools/apply-owner-assets.mjs), drawn as
 * a plain image so both greens keep their own colour on the dark surfaces. The ?v= is the file's sha256 prefix.
 */
const MARK_SRC = "/brand/mark.webp?v=96926c54";

export function MarkGlyph({ size = 24 }: { size?: number }) {
  return (
    <img
      src={MARK_SRC}
      alt=""
      aria-hidden="true"
      data-testid="brand-mark"
      width={size}
      height={size}
      decoding="async"
      style={{ display: "inline-block", flex: "none", width: size, height: size, objectFit: "contain" }}
    />
  );
}

export function Mark({ size = 24, word = true }: { size?: number; word?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <MarkGlyph size={size} />
      {word ? <span style={{ fontWeight: 600, fontSize: 18, letterSpacing: "-0.02em" }}>Comvex</span> : null}
    </span>
  );
}
