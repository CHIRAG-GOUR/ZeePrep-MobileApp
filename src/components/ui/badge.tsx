import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "bg-ink-mid/10 text-ink-mid",
        secondary: "bg-champagne-deep/50 text-text-on-light",
        success: "bg-emerald-100 text-emerald-700",
        warning: "bg-accent-gold/20 text-text-on-light",
        destructive: "bg-accent-coral/20 text-accent-coral",
        outline: "border border-ink-mid/20 text-text-on-light-muted",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };