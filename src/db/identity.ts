import type { ID } from './types';

/** Rows written before anyone signs in belong to the guest; sign-in re-owns them (M4). */
export const GUEST_ID = 'guest';

let current: ID = GUEST_ID;

export const getUserId = (): ID => current;
export const setUserId = (id: ID): void => {
  current = id;
};
