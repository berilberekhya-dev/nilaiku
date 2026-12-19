import { TABLES } from './mapping';
import type { RealtimeClient } from './types';

/** Calls `onChange` whenever one of the student's own rows changes on any device. */
export function subscribeToOwnRows(
  client: RealtimeClient,
  userId: string,
  onChange: () => void,
): () => void {
  let channel = client.channel(`own-rows-${userId}`);
  for (const table of TABLES) {
    channel = channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table, filter: `user_id=eq.${userId}` },
      onChange,
    );
  }
  const subscribed = channel.subscribe();
  return () => void client.removeChannel(subscribed);
}
