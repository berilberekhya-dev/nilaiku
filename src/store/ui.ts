import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UiState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  /** How the needed score is split over the open items: the same on each, or by her strengths. */
  distribution: 'rata' | 'kekuatan';
  setDistribution: (d: 'rata' | 'kekuatan') => void;
  /** The Tugas page remembers which of its three views she last used. */
  tasksView: 'papan' | 'daftar' | 'kalender';
  setTasksView: (v: 'papan' | 'daftar' | 'kalender') => void;
  /** The center + button of the phone tab bar opens the quick add dialog. */
  quickAddOpen: boolean;
  setQuickAddOpen: (open: boolean) => void;
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      distribution: 'rata',
      setDistribution: (distribution) => set({ distribution }),
      tasksView: 'papan',
      setTasksView: (tasksView) => set({ tasksView }),
      quickAddOpen: false,
      setQuickAddOpen: (quickAddOpen) => set({ quickAddOpen }),
    }),
    {
      name: 'nilaiku-ui',
      partialize: ({ sidebarCollapsed, distribution, tasksView }) => ({
        sidebarCollapsed,
        distribution,
        tasksView,
      }),
    },
  ),
);
