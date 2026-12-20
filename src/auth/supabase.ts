import { createClient } from '@supabase/supabase-js';
import type { RealtimeClient, SyncClient } from '@/sync/types';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
// Supabase now calls it the publishable key (the old name is the anon key); either variable works.
const anonKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

/** Only the public anon key is ever here. Without settings the app runs as a local-only guest app. */
export const supabase = url && anonKey ? createClient(url, anonKey) : null;

/** The same client seen through the few calls the sync code needs (the one cast, at the boundary). */
export const syncClient = supabase as unknown as (SyncClient & RealtimeClient) | null;
