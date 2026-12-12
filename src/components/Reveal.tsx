import React from "react";
import Animated, { FadeInDown, ReduceMotion } from "react-native-reanimated";
import { motion } from "../constants/tokens";

/**
 * Fades and lifts each child in, one after another (motion spec: base duration, 12 px rise).
 * Wrap a screen's top-level sections once; follows the phone's "reduce motion" setting.
 */
export function Reveal({ children, step = motion.stagger }: { children: React.ReactNode; step?: number }) {
  return (
    <>
      {React.Children.toArray(children).map((child, i) => (
        <Animated.View
          key={(React.isValidElement(child) && child.key) || i}
          entering={FadeInDown.duration(motion.duration.base)
            .delay(Math.min(i, 8) * step)
            .withInitialValues({ opacity: 0, transform: [{ translateY: motion.distance.enter }] })
            .reduceMotion(ReduceMotion.System)}
        >
          {child}
        </Animated.View>
      ))}
    </>
  );
}
