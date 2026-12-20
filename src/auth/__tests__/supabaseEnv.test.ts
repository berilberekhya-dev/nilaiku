import { afterEach, describe, expect, it, vi } from 'vitest';

// Supabase renamed the anon key to "publishable key": the app reads either variable.
describe('the Supabase settings', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const load = async () => (await import('../supabase')).supabase;

  it('are read from the publishable key variable', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'http://supabase.test');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_x');
    expect(await load()).not.toBeNull();
  });

  it('are read from the old anon key variable', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'http://supabase.test');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'eyJ.anon.key');
    expect(await load()).not.toBeNull();
  });

  it('leave the app a local-only guest app when a value is missing', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'http://supabase.test');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    expect(await load()).toBeNull();
  });
});
