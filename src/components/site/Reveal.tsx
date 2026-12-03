/* Scroll reveal driven by components/site/Motion.tsx (M9). Without JavaScript or with reduced motion everything is simply visible. */
import type { CSSProperties, ElementType, ReactNode } from "react";

export function Reveal({ children, className = "", d = 0, as: Tag = "div", style, id }: { children: ReactNode; className?: string; d?: number; as?: ElementType; style?: CSSProperties; id?: string }) {
  return (
    <Tag id={id} data-reveal="" className={className} style={{ ...(d ? { "--d": d } : {}), ...style } as CSSProperties}>
      {children}
    </Tag>
  );
}
