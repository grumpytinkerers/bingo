import type { ReactNode } from "react";
import { MeshGradientBackground } from "@/components/MeshGradientBackground";
import {
  ENTRY_MESH_COLORS,
  ENTRY_MESH_SPEED,
  ENTRY_MESH_STYLE,
} from "@/lib/mesh-gradient";
import { cn } from "@/lib/utils";

type Props = {
  children: ReactNode;
  className?: string;
};

/** Pitch-black viewport + lightweight WebGL mesh; children sit above the glass card. */
export function LiquidGlassShell({ children, className }: Props) {
  return (
    <div
      className={cn(
        "relative flex h-dvh w-full items-center justify-center overflow-hidden bg-[#000000] px-4",
        className,
      )}
    >
      <MeshGradientBackground
        colors={[...ENTRY_MESH_COLORS]}
        speed={ENTRY_MESH_SPEED}
        meshStyle={ENTRY_MESH_STYLE}
      />
      <div className="relative z-10 w-full max-w-[400px]">{children}</div>
    </div>
  );
}
