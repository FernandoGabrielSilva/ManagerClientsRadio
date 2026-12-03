"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

type AnimationContextValue = {
  /** User setting: animations enabled in app settings */
  enabled: boolean;
  /** OS preference: user prefers reduced motion */
  prefersReducedMotion: boolean;
  /** Effective: animations should play */
  canAnimate: boolean;
};

const AnimationContext = createContext<AnimationContextValue>({
  enabled: true,
  prefersReducedMotion: false,
  canAnimate: true,
});

export function useAnimationConfig() {
  return useContext(AnimationContext);
}

export function useCanAnimate() {
  return useContext(AnimationContext).canAnimate;
}

function getPrefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function AnimationProvider({
  enabled = true,
  children,
}: {
  enabled?: boolean;
  children: React.ReactNode;
}) {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(getPrefersReducedMotion);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync with media query on mount
    setPrefersReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const canAnimate = enabled && !prefersReducedMotion;
    const root = document.documentElement;
    root.dataset.animations = canAnimate ? "enabled" : "disabled";
    root.dataset.animationsUser = enabled ? "enabled" : "disabled";
    root.style.setProperty("--motion-duration-multiplier", canAnimate ? "1" : "0");
  }, [enabled, prefersReducedMotion]);

  const value = useMemo<AnimationContextValue>(
    () => ({
      enabled,
      prefersReducedMotion,
      canAnimate: enabled && !prefersReducedMotion,
    }),
    [enabled, prefersReducedMotion],
  );

  return <AnimationContext.Provider value={value}>{children}</AnimationContext.Provider>;
}
