/*
 * Comvex mark (public/brand/mark.webp, written by referensi/tools/make-assets.mjs, later by apply-owner-assets.mjs) drawn as a
 * CSS mask filled with the site green, so it stays one crisp colour on every dark surface. The ?v= is the file's sha256 prefix.
 */
const MARK_URL = "url(/brand/mark.webp?v=27c9e740)";

export function MarkGlyph({ size = 24 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      data-testid="brand-mark"
      style={{
        display: "inline-block",
        flex: "none",
        width: size,
        height: size,
        backgroundColor: "var(--g)",
        WebkitMaskImage: MARK_URL,
        maskImage: MARK_URL,
        WebkitMaskSize: "contain",
        maskSize: "contain",
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        maskPosition: "center",
      }}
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
