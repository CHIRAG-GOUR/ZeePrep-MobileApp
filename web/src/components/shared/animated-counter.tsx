"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";
import gsap from "gsap";

interface AnimatedCounterProps {
  value: number;
  duration?: number;
  className?: string;
  prefix?: string;
  suffix?: string;
}

export function AnimatedCounter({ value, duration = 1.5, className, prefix = "", suffix = "" }: AnimatedCounterProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true });
  const reduceMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (!isInView) return;
    if (reduceMotion) { setDisplayValue(value); return; }
    const state = { n: 0 };
    const tween = gsap.to(state, {
      n: value,
      duration,
      ease: "power3.out",
      onUpdate: () => setDisplayValue(Math.round(state.n)),
    });
    return () => { tween.kill(); };
  }, [value, duration, isInView, reduceMotion]);

  return (
    <span ref={ref} className={className} aria-label={`${prefix}${value.toLocaleString()}${suffix}`}>
      <span aria-hidden="true">{prefix}{displayValue.toLocaleString()}{suffix}</span>
    </span>
  );
}
