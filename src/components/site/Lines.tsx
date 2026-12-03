/*
 * The field of thin flowing lines (MOTION.txt M3): deterministic cubic curves sweeping from bottom left to top right, a few
 * of them carrying a travelling pulse. Pure SVG from the server; the sway and the pulse are CSS and stop under reduced motion.
 */
/** A small seeded generator, so the same seed always draws the same field (server and browser agree). */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export function LineField({ n = 42, w = 1400, h = 900, seed = 7, pulses = 3, className = "" }: { n?: number; w?: number; h?: number; seed?: number; pulses?: number; className?: string }) {
  const rnd = seeded(seed);
  const paths = Array.from({ length: n }, (_, i) => {
    const k = i / n;
    const y0 = h * (1.02 - 0.12 * k);
    const y1 = h * (0.06 + 0.55 * k + 0.05 * rnd());
    const c1 = `${(w * 0.32).toFixed(0)} ${(y0 - 8).toFixed(0)}`;
    const c2 = `${(w * 0.56).toFixed(0)} ${(y1 + 70).toFixed(0)}`;
    const d = `M0 ${y0.toFixed(0)} C ${c1}, ${c2}, ${w} ${y1.toFixed(0)}`;
    const op = 0.12 + 0.55 * (1 - Math.abs(k - 0.5) * 2);
    return { d, op, white: i % 6 === 0 };
  });
  const pulseIdx = Array.from({ length: pulses }, (_, i) => Math.floor(((i + 1) * n) / (pulses + 1)));
  return (
    <svg className={className} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`lf-${seed}`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#00c805" stopOpacity="0.2" />
          <stop offset="0.55" stopColor="#ccff00" stopOpacity="1" />
          <stop offset="1" stopColor="#ccff00" stopOpacity="0.5" />
        </linearGradient>
      </defs>
      {paths.map((p, i) => (
        <path key={i} d={p.d} stroke={p.white ? "#ffffff" : `url(#lf-${seed})`} strokeOpacity={p.white ? p.op * 0.5 : p.op} strokeWidth="1" fill="none" />
      ))}
      {pulseIdx.map((i, j) => (
        <path key={`p${i}`} className="pulse" d={paths[i].d} stroke="#ccff00" strokeWidth="2" fill="none" strokeLinecap="round" style={{ animationDelay: `${j * 1.7}s` }} />
      ))}
    </svg>
  );
}
