import type { CSSProperties } from "react";

interface CelebrationBurstProps {
  active: boolean;
}

const PARTICLES = [
  { tx: "-48px", ty: "-44px", rot: "-24deg", color: "var(--accent-saffron)", delay: "0ms" },
  { tx: "-22px", ty: "-58px", rot: "18deg", color: "var(--accent-mint)", delay: "35ms" },
  { tx: "0px", ty: "-64px", rot: "8deg", color: "var(--accent-violet)", delay: "20ms" },
  { tx: "26px", ty: "-56px", rot: "-15deg", color: "var(--accent-saffron)", delay: "45ms" },
  { tx: "50px", ty: "-42px", rot: "28deg", color: "var(--accent-mint)", delay: "15ms" },
  { tx: "-36px", ty: "-26px", rot: "-40deg", color: "var(--accent-coral)", delay: "55ms" },
  { tx: "38px", ty: "-28px", rot: "36deg", color: "var(--accent-violet)", delay: "40ms" },
];

export function CelebrationBurst({ active }: CelebrationBurstProps) {
  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-2 flex justify-center overflow-visible"
    >
      <div className="relative h-2 w-2">
        {PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="confetti-particle absolute left-0 top-0 h-2.5 w-2.5 rounded-sm"
            style={
              {
                backgroundColor: p.color,
                animationDelay: p.delay,
                "--tx": p.tx,
                "--ty": p.ty,
                "--rot": p.rot,
              } as CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}
