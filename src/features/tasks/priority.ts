import type { Task } from '@/db/types';
import type { ColorKey } from '@/lib/colors';

export const PRIORITY_COLOR: Record<Task['priority'], ColorKey> = {
  rendah: 'mint',
  sedang: 'sunshine',
  tinggi: 'coral',
};
