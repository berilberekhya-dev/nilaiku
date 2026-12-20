import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Runs the real migrations in an in-process Postgres (PGlite) with a stand-in for Supabase's
// auth schema, and proves one student can never see or change another student's rows.
// supabase/tests/rls.test.sql holds the same checks as pgTAP for `supabase test db`.

const migration = (name: string) =>
  readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8');

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const ids = {
  semester: 'aaaaaaaa-0000-4000-8000-000000000001',
  course: 'aaaaaaaa-0000-4000-8000-000000000002',
  component: 'aaaaaaaa-0000-4000-8000-000000000003',
  item: 'aaaaaaaa-0000-4000-8000-000000000004',
  task: 'aaaaaaaa-0000-4000-8000-000000000005',
};

const SCALE = `'{"presetId":"itb","rounding":"decimals2","bands":[{"letter":"A","min":80,"points":4},{"letter":"E","min":0,"points":0}]}'::jsonb`;

let pg: PGlite;

beforeAll(async () => {
  pg = new PGlite();
  await pg.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  `);
  await pg.exec(migration('0001_init.sql'));
  await pg.exec(migration('0002_delete_account.sql'));
}, 60_000); // starting Postgres in WebAssembly is slow when other test files are busy

beforeEach(async () => {
  await pg.exec('reset role');
  await pg.exec('delete from auth.users');
  await pg.exec(
    `insert into auth.users (id, email) values ('${A}', 'a@example.com'), ('${B}', 'b@example.com')`,
  );
});

/** Runs SQL as a signed-in student (or anon when id is null). */
async function as<T>(id: string | null, run: () => Promise<T>): Promise<T> {
  await pg.exec(id ? 'set role authenticated' : 'set role anon');
  await pg.query("select set_config('request.jwt.claim.sub', $1, false)", [id ?? '']);
  try {
    return await run();
  } finally {
    await pg.exec('reset role');
  }
}
const count = async (table: string) =>
  Number(
    (await pg.query<{ n: number }>(`select count(*)::int as n from public.${table}`)).rows[0]!.n,
  );

/** One row in every table, owned by whoever is signed in. */
async function seedAs(id: string) {
  await as(id, async () => {
    await pg.exec(`
      insert into public.semesters (id, name, "order", color) values ('${ids.semester}', 'Semester 1', 0, 'sky');
      insert into public.courses (id, semester_id, name, sks, color, emoji, scale)
        values ('${ids.course}', '${ids.semester}', 'Kimia', 3, 'mint', 'x', ${SCALE});
      insert into public.components (id, course_id, name, kind, weight)
        values ('${ids.component}', '${ids.course}', 'Kuis', 'kuis', 20);
      insert into public.items (id, component_id, name) values ('${ids.item}', '${ids.component}', 'Kuis 1');
      insert into public.tasks (id, title) values ('${ids.task}', 'Laporan');
    `);
  });
}

const TABLES = ['semesters', 'courses', 'components', 'items', 'tasks'];

describe('row level security', () => {
  it('a student sees and keeps their own rows in every table', async () => {
    await seedAs(A);
    await as(A, async () => {
      for (const t of TABLES) expect(await count(t), t).toBe(1);
    });
  });

  it('another student sees none of them', async () => {
    await seedAs(A);
    await as(B, async () => {
      for (const t of TABLES) expect(await count(t), t).toBe(0);
    });
  });

  it('anonymous visitors see nothing', async () => {
    await seedAs(A);
    await as(null, async () => {
      for (const t of TABLES) expect(await count(t), t).toBe(0);
    });
  });

  it('another student cannot update or delete them', async () => {
    await seedAs(A);
    await as(B, async () => {
      const upd = await pg.query("update public.semesters set name = 'Dibajak' where id = $1", [
        ids.semester,
      ]);
      const del = await pg.query('delete from public.items where id = $1', [ids.item]);
      expect(upd.affectedRows).toBe(0);
      expect(del.affectedRows).toBe(0);
    });
    await as(A, async () => {
      const r = await pg.query<{ name: string }>('select name from public.semesters');
      expect(r.rows[0]!.name).toBe('Semester 1');
      expect(await count('items')).toBe(1);
    });
  });

  it("a student cannot create rows in someone else's name", async () => {
    await as(B, async () => {
      await expect(
        pg.exec(`insert into public.semesters (id, user_id, name, "order", color)
                 values ('${ids.semester}', '${A}', 'Palsu', 0, 'sky')`),
      ).rejects.toThrow(/row-level security/i);
    });
  });

  it('a student cannot hand their own row over to someone else', async () => {
    await seedAs(A);
    await as(A, async () => {
      await expect(
        pg.query('update public.semesters set user_id = $1 where id = $2', [B, ids.semester]),
      ).rejects.toThrow(/row-level security/i);
    });
  });

  it('user_id defaults to the signed-in student', async () => {
    await seedAs(A);
    const r = await pg.query<{ user_id: string }>('select user_id from public.semesters');
    expect(r.rows[0]!.user_id).toBe(A);
  });

  it('the server sets updated_at, whatever the device clock says', async () => {
    await as(A, async () => {
      await pg.exec(`insert into public.semesters (id, name, "order", color, updated_at)
                     values ('${ids.semester}', 'S', 0, 'sky', '2000-01-01T00:00:00Z')`);
      const r = await pg.query<{ old: boolean }>(
        "select updated_at < '2020-01-01' as old from public.semesters",
      );
      expect(r.rows[0]!.old).toBe(false);
    });
  });
});

describe('accounts', () => {
  it('a new account gets a profile row automatically', async () => {
    const r = await pg.query<{ n: number }>(
      `select count(*)::int as n from public.profiles where id = '${A}' and onboarded = false`,
    );
    expect(r.rows[0]!.n).toBe(1);
  });

  it('delete_my_account removes every row of the caller and nothing of anyone else', async () => {
    await seedAs(A);
    await as(B, async () => {
      await pg.exec(`insert into public.semesters (id, name, "order", color)
                     values ('bbbbbbbb-0000-4000-8000-000000000001', 'Milik B', 0, 'sky')`);
    });
    await as(A, async () => {
      await pg.exec('select public.delete_my_account()');
    });
    const gone = await pg.query<{ n: number }>(
      `select count(*)::int as n from auth.users where id = '${A}'`,
    );
    expect(gone.rows[0]!.n).toBe(0);
    for (const t of [...TABLES, 'profiles']) {
      const r = await pg.query<{ n: number }>(
        `select count(*)::int as n from public.${t} where user_id = '${A}'`,
      );
      expect(r.rows[0]!.n, t).toBe(0);
    }
    await as(B, async () => expect(await count('semesters')).toBe(1));
  });

  it('anonymous visitors cannot delete accounts', async () => {
    await as(null, async () => {
      await expect(pg.exec('select public.delete_my_account()')).rejects.toThrow(
        /permission denied/i,
      );
    });
  });
});
