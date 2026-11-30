import { create } from "zustand";

export interface ResourceEngagement {
  resourceId: string;
  viewDuration: number;
  clicks: number;
  completed: boolean;
  lastAccessed: number;
}

interface ResourceTrackingState {
  engagements: Record<string, ResourceEngagement>;
  activeResourceId: string | null;
  trackView: (resourceId: string) => void;
  trackClick: (resourceId: string) => void;
  markCompleted: (resourceId: string) => void;
  setActiveResource: (resourceId: string | null) => void;
  updateDuration: (resourceId: string, seconds: number) => void;
}

export const useResourceTrackingStore = create<ResourceTrackingState>((set) => ({
  engagements: {},
  activeResourceId: null,
  trackView: (resourceId) =>
    set((state) => ({
      engagements: {
        ...state.engagements,
        [resourceId]: state.engagements[resourceId] || {
          resourceId,
          viewDuration: 0,
          clicks: 0,
          completed: false,
          lastAccessed: Date.now(),
        },
      },
    })),
  trackClick: (resourceId) =>
    set((state) => ({
      engagements: {
        ...state.engagements,
        [resourceId]: {
          ...state.engagements[resourceId],
          resourceId,
          clicks: (state.engagements[resourceId]?.clicks || 0) + 1,
          lastAccessed: Date.now(),
          viewDuration: state.engagements[resourceId]?.viewDuration || 0,
          completed: state.engagements[resourceId]?.completed || false,
        },
      },
    })),
  markCompleted: (resourceId) =>
    set((state) => ({
      engagements: {
        ...state.engagements,
        [resourceId]: {
          ...state.engagements[resourceId],
          resourceId,
          completed: true,
          lastAccessed: Date.now(),
          clicks: state.engagements[resourceId]?.clicks || 0,
          viewDuration: state.engagements[resourceId]?.viewDuration || 0,
        },
      },
    })),
  setActiveResource: (resourceId) => set({ activeResourceId: resourceId }),
  updateDuration: (resourceId, seconds) =>
    set((state) => ({
      engagements: {
        ...state.engagements,
        [resourceId]: {
          ...state.engagements[resourceId],
          resourceId,
          viewDuration: (state.engagements[resourceId]?.viewDuration || 0) + seconds,
          lastAccessed: Date.now(),
          clicks: state.engagements[resourceId]?.clicks || 0,
          completed: state.engagements[resourceId]?.completed || false,
        },
      },
    })),
}));