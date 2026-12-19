import { create } from 'zustand';
import { t } from '@/copy/id';

export interface ToastItem {
  id: number;
  message: string;
  action?: { label: string; run: () => void };
}

export const useToasts = create<{ toasts: ToastItem[] }>(() => ({ toasts: [] }));
let nextId = 1;

export const dismiss = (id: number) =>
  useToasts.setState((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) }));

/** Undo window after every delete. */
export const UNDO_MS = 5000;

export function toast(message: string, action?: ToastItem['action'], ms = UNDO_MS) {
  const id = nextId++;
  useToasts.setState((s) => ({ toasts: [...s.toasts, { id, message, action }] }));
  setTimeout(() => dismiss(id), ms);
}

/** "Dihapus" with an Undo button for 5 seconds. */
export const undoToast = (message: string, undo: () => void | Promise<void>) =>
  toast(message, { label: t.common.undo, run: undo });
