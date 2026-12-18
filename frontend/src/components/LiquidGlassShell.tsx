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

/** Transparent viewport over WebGL mesh; frosted liquid-glass card floats at z-10. */
export function LiquidGlassShell({ children, className }: Props) {
  return (
    <div
      className={cn(
        "relative z-10 flex h-dvh w-full items-center justify-center overflow-hidden px-4",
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
