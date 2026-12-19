import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UiState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  /** How the needed score is split over the open items: the same on each, or by her strengths. */
  distribution: 'rata' | 'kekuatan';
  setDistribution: (d: 'rata' | 'kekuatan') => void;
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      distribution: 'rata',
      setDistribution: (distribution) => set({ distribution }),
    }),
    { name: 'nilaiku-ui' },
  ),
);
