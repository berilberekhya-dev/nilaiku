import { create } from 'zustand';
import { cheer } from '@/components/mascot/sellyStore';
import { db } from '@/db/db';
import { moveTask, updateTask } from '@/db/repo';
import type { Task } from '@/db/types';
import { celebrate } from '@/lib/celebrate';

/** The item whose score we are asking for after a linked task was finished, if any. */
export const useScorePrompt = create<{ itemId: string | null }>(() => ({ itemId: null }));

/**
 * Changes a task's status. Finishing a task that is linked to a grade item with no score yet
 * asks "Sudah dapat nilainya?". With `index` the task is dropped into that board position.
 */
export async function changeStatus(task: Task, status: Task['status'], index?: number) {
  if (index === undefined) await updateTask(task.id, { status });
  else await moveTask(task.id, status, index);
  if (status === 'done' && task.status !== 'done') {
    celebrate(`task:${task.id}`, 'mint');
    cheer('task-done');
  }
  if (status === 'done' && task.status !== 'done' && task.itemId) {
    const item = await db.items.get(task.itemId);
    if (item && item.deletedAt === null && item.score === null) {
      useScorePrompt.setState({ itemId: item.id });
    }
  }
}
