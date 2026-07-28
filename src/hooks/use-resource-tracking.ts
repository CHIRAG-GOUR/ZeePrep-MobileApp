"use client";

import { useEffect, useRef, useCallback } from "react";
import { useResourceTrackingStore } from "@/stores/resource-tracking-store";

export function useResourceTracking(resourceId: string | null) {
  const { trackView, trackClick, markCompleted, updateDuration, setActiveResource } = useResourceTrackingStore();
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!resourceId) return;
    trackView(resourceId);
    setActiveResource(resourceId);

    intervalRef.current = setInterval(() => {
      updateDuration(resourceId, 5);
    }, 5000);

    return () => {
      setActiveResource(null);
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [resourceId, trackView, setActiveResource, updateDuration]);

  const handleClick = useCallback(() => {
    if (resourceId) trackClick(resourceId);
  }, [resourceId, trackClick]);

  const handleComplete = useCallback(() => {
    if (resourceId) markCompleted(resourceId);
  }, [resourceId, markCompleted]);

  return { handleClick, handleComplete };
}