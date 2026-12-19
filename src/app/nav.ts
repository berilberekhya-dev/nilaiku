import {
  GraduationCap,
  House,
  ListChecks,
  Settings,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { t } from '@/copy/id';
import type { ColorKey } from '@/lib/colors';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  color: ColorKey;
  end?: boolean;
}

export const NAV: NavItem[] = [
  { to: '/', label: t.nav.home, icon: House, color: 'sunshine', end: true },
  { to: '/nilai', label: t.nav.grades, icon: GraduationCap, color: 'mint' },
  { to: '/tugas', label: t.nav.tasks, icon: ListChecks, color: 'sky' },
  { to: '/santai', label: t.nav.play, icon: Sparkles, color: 'bubblegum' },
  { to: '/pengaturan', label: t.nav.settings, icon: Settings, color: 'grape' },
];
