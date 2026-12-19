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
  // Device-only preferences, never synced.
  theme: 'pagi' | 'senja';
  setTheme: (t: 'pagi' | 'senja') => void;
  reduceMotion: 'system' | 'on' | 'off';
  setReduceMotion: (m: 'system' | 'on' | 'off') => void;
  /** Pops and chimes: off until she turns them on. */
  sound: boolean;
  setSound: (on: boolean) => void;
  /** She waved off the "install the app" nudge on Beranda. */
  installHidden: boolean;
  hideInstall: () => void;
  /** Ruang Santai stats: bubbles popped so far, and minutes spent there per day (yyyy-MM-dd). */
  bubblesPopped: number;
  addBubbles: (n: number) => void;
  relaxMinutes: Record<string, number>;
  addRelaxMinutes: (day: string, minutes: number) => void;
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
      theme: 'pagi',
      setTheme: (theme) => set({ theme }),
      reduceMotion: 'system',
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
      sound: false,
      setSound: (sound) => set({ sound }),
      installHidden: false,
      hideInstall: () => set({ installHidden: true }),
      bubblesPopped: 0,
      addBubbles: (n) => set((s) => ({ bubblesPopped: s.bubblesPopped + n })),
      relaxMinutes: {},
      addRelaxMinutes: (day, minutes) =>
        set((s) => ({
          relaxMinutes: { ...s.relaxMinutes, [day]: (s.relaxMinutes[day] ?? 0) + minutes },
        })),
    }),
    {
      name: 'nilaiku-ui',
      partialize: (s) => ({
        sidebarCollapsed: s.sidebarCollapsed,
        distribution: s.distribution,
        tasksView: s.tasksView,
        theme: s.theme,
        reduceMotion: s.reduceMotion,
        sound: s.sound,
        installHidden: s.installHidden,
        bubblesPopped: s.bubblesPopped,
        relaxMinutes: s.relaxMinutes,
      }),
    },
  ),
);
