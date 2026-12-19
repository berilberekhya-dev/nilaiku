import { db } from '@/db/db';
import * as repo from '@/db/repo';
import * as seed from '@/db/seed';

// Dev-only handle used by the browser tests to set up data quickly. main.tsx only loads this
// file when import.meta.env.DEV is true, so it never reaches a production build.
export const nilaiku = { db, ...repo, ...seed };
export type Nilaiku = typeof nilaiku;
Object.assign(window, { nilaiku });
