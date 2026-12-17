import type { ReactNode } from "react";
import { AnimatedGlassBackground } from "@/components/AnimatedGlassBackground";
import { cn } from "@/lib/utils";

type Props = {
  children: ReactNode;
  className?: string;
};

/** Pitch-black viewport + animated ribbons; children sit above the glass backdrop. */
export function LiquidGlassShell({ children, className }: Props) {
  return (
    <div
      className={cn(
        "relative flex h-dvh w-full items-center justify-center overflow-hidden bg-[#000000] px-4",
        className,
      )}
    >
      <AnimatedGlassBackground />
      <div className="relative z-10 w-full max-w-[400px]">{children}</div>
    </div>
  );
}
