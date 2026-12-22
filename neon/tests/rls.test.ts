import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Runs the real neon/schema.sql in an in-process Postgres (PGlite) with stand-ins for what Neon's
// Data API provides (the roles and auth.user_id()), and proves one student can never see or
// change another student's rows.

const schema = readFileSync(new URL('../schema.sql', import.meta.url), 'utf8');

const A = 'user-aaaa-1111';
const B = 'user-bbbb-2222'; // user ids are plain text: Neon Auth may hand out any form
const ids = {
  semester: 'aaaaaaaa-0000-4000-8000-000000000001',
  course: 'aaaaaaaa-0000-4000-8000-000000000002',
  component: 'aaaaaaaa-0000-4000-8000-000000000003',
  item: 'aaaaaaaa-0000-4000-8000-000000000004',
  task: 'aaaaaaaa-0000-4000-8000-000000000005',
};

const SCALE = `'{"presetId":"itb","rounding":"decimals2","bands":[{"letter":"A","min":80,"points":4},{"letter":"E","min":0,"points":0}]}'::jsonb`;

const NEON_AUTH_STAND_IN = `
  create schema neon_auth;
  create table neon_auth."user" (id uuid primary key, email text);
`;
// a text id for the sign-in record is not needed: the function compares ids as text
const AUTH_USER_A = '11111111-1111-4111-8111-111111111111';

let pg: PGlite;

beforeAll(async () => {
  pg = new PGlite();
  await pg.exec(`
    create role authenticated nologin;
    create role anonymous nologin;
    create schema auth;
    create function auth.user_id() returns text language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '') $$;
    grant usage on schema auth to authenticated, anonymous;
    grant usage on schema public to anonymous;
    ${NEON_AUTH_STAND_IN}
  `);
  await pg.exec(schema);
}, 60_000); // starting Postgres in WebAssembly is slow when other test files are busy

beforeEach(async () => {
  await pg.exec('reset role');
  for (const t of ['tasks', 'items', 'components', 'courses', 'semesters', 'profiles']) {
    await pg.exec(`delete from public.${t}`);
  }
  await pg.exec('delete from neon_auth."user"');
});

/** Runs SQL as a signed-in student (or as a visitor who is not signed in when id is null). */
async function as<T>(id: string | null, run: () => Promise<T>): Promise<T> {
  await pg.exec(id ? 'set role authenticated' : 'set role anonymous');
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
      insert into public.profiles (id, default_scale) values ('${id}', ${SCALE});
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
      for (const t of [...TABLES, 'profiles']) expect(await count(t), t).toBe(1);
    });
  });

  it('another student sees none of them', async () => {
    await seedAs(A);
    await as(B, async () => {
      for (const t of [...TABLES, 'profiles']) expect(await count(t), t).toBe(0);
    });
  });

  it('visitors who are not signed in cannot read anything', async () => {
    await seedAs(A);
    await as(null, async () => {
      for (const t of [...TABLES, 'profiles']) {
        await expect(count(t), t).rejects.toThrow(/permission denied/i);
      }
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

  it("a profile row is the student's own: its id is their user id", async () => {
    await as(B, async () => {
      await expect(
        pg.exec(`insert into public.profiles (id, user_id, default_scale)
                 values ('${A}', '${A}', ${SCALE})`),
      ).rejects.toThrow(/row-level security/i);
      await expect(
        pg.exec(`insert into public.profiles (id, user_id, default_scale)
                 values ('${A}', '${B}', ${SCALE})`),
      ).rejects.toThrow(/check constraint/i);
      await pg.exec(`insert into public.profiles (id, default_scale) values ('${B}', ${SCALE})`);
      expect(await count('profiles')).toBe(1);
    });
  });
});

describe('delete_my_account', () => {
  async function ownedBy(id: string) {
    const out: Record<string, number> = {};
    for (const t of [...TABLES, 'profiles']) {
      const r = await pg.query<{ n: number }>(
        `select count(*)::int as n from public.${t} where user_id = $1`,
        [id],
      );
      out[t] = r.rows[0]!.n;
    }
    return out;
  }

  it('removes every row of the caller and nothing of anyone else', async () => {
    await seedAs(A);
    await as(B, async () => {
      await pg.exec(`insert into public.semesters (id, name, "order", color)
                     values ('bbbbbbbb-0000-4000-8000-000000000001', 'Milik B', 0, 'sky')`);
    });
    await as(A, async () => {
      await pg.exec('select public.delete_my_account()');
    });
    expect(await ownedBy(A)).toEqual({
      semesters: 0,
      courses: 0,
      components: 0,
      items: 0,
      tasks: 0,
      profiles: 0,
    });
    expect((await ownedBy(B)).semesters).toBe(1);
  });

  it('also removes the sign-in record when the database allows it', async () => {
    await pg.exec(`insert into neon_auth."user" (id, email) values
      ('${AUTH_USER_A}', 'a@example.com'), ('22222222-2222-4222-8222-222222222222', 'b@example.com')`);
    await as(AUTH_USER_A, async () => {
      await pg.exec('select public.delete_my_account()');
    });
    const left = await pg.query<{ email: string }>('select email from neon_auth."user"');
    expect(left.rows.map((r) => r.email)).toEqual(['b@example.com']);
  });

  it('still removes the data when the sign-in table cannot be reached', async () => {
    await seedAs(A);
    await pg.exec('drop schema neon_auth cascade');
    try {
      await as(A, async () => {
        await pg.exec('select public.delete_my_account()');
      });
      expect((await ownedBy(A)).semesters).toBe(0);
    } finally {
      await pg.exec(NEON_AUTH_STAND_IN);
    }
  });

  it('refuses a caller who is not signed in', async () => {
    await as(null, async () => {
      await expect(pg.exec('select public.delete_my_account()')).rejects.toThrow(
        /permission denied/i,
      );
    });
    await pg.exec('set role authenticated');
    await pg.query("select set_config('request.jwt.claim.sub', '', false)");
    try {
      await expect(pg.exec('select public.delete_my_account()')).rejects.toThrow(/not signed in/i);
    } finally {
      await pg.exec('reset role');
    }
  });
});

describe('the file', () => {
  it('can be run again without harm', async () => {
    await seedAs(A);
    await pg.exec(schema);
    await as(A, async () => expect(await count('semesters')).toBe(1));
  });

  it('says what to do first when the Data API is not on yet', async () => {
    const fresh = new PGlite();
    await expect(fresh.exec(schema)).rejects.toThrow(/Turn on the Data API/);
    await fresh.close();
  });
});
