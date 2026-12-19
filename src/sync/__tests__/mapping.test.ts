import { describe, expect, it } from 'vitest';
import { PRESET_ITB } from '@/lib/grading';
import { fromRow, toRow, TABLES } from '../mapping';

const base = { userId: 'u1', updatedAt: '2026-01-01T00:00:00.000Z', deletedAt: null };

// One realistic row per table, in the shape Dexie holds.
const rows = {
  semesters: {
    ...base,
    id: 's1',
    name: 'Semester 1',
    order: 0,
    academicYear: '2026/2027',
    term: 'ganjil',
    targetIps: 3.5,
    color: 'sky',
  },
  courses: {
    ...base,
    id: 'c1',
    semesterId: 's1',
    name: 'Kimia Dasar',
    code: 'K1',
    sks: 3,
    color: 'mint',
    emoji: '🧪',
    scale: PRESET_ITB,
    targetGrade: 'AB',
    status: 'berjalan',
    order: 2,
  },
  components: {
    ...base,
    id: 'k1',
    courseId: 'c1',
    name: 'Kuis',
    kind: 'kuis',
    weight: 20,
    itemWeighting: 'equal',
    dropLowest: 1,
    order: 0,
  },
  items: {
    ...base,
    id: 'i1',
    componentId: 'k1',
    name: 'Kuis 1',
    maxScore: 20,
    score: 18,
    customWeight: 70,
    dueDate: '2026-10-20',
    order: 0,
  },
  tasks: {
    ...base,
    id: 't1',
    title: 'Laporan',
    status: 'todo',
    priority: 'tinggi',
    dueDate: '2026-10-21',
    courseId: 'c1',
    tags: ['lab'],
    notes: '',
    subtasks: [{ id: 'x', title: 'Tulis', done: false }],
    progressMode: 'auto',
    progress: 0,
    order: 0,
  },
  profiles: {
    ...base,
    id: 'u1',
    nickname: 'Tes',
    university: 'ITB',
    defaultScale: PRESET_ITB,
    defaultPace: 75,
    realisticMargin: 5,
    effortMargin: 15,
    mascotName: 'Selly',
    onboarded: true,
  },
} as const;

describe('sync mapping', () => {
  it('knows every table, parents before children', () => {
    expect(TABLES).toEqual(['semesters', 'courses', 'components', 'items', 'tasks', 'profiles']);
  });

  it.each(TABLES)('%s survives a round trip through the server shape', (table) => {
    expect(fromRow(table, toRow(table, rows[table]))).toEqual(rows[table]);
  });

  it('writes snake_case columns', () => {
    const row = toRow('items', rows.items);
    expect(row).toMatchObject({
      component_id: 'k1',
      max_score: 20,
      custom_weight: 70,
      due_date: '2026-10-20',
      user_id: 'u1',
      updated_at: '2026-01-01T00:00:00.000Z',
      deleted_at: null,
    });
    expect(row).not.toHaveProperty('componentId');
  });

  it('sends null for cleared optional fields so the server clears them too', () => {
    const row = toRow('courses', { ...rows.courses, code: undefined, targetGrade: undefined });
    expect(row.code).toBeNull();
    expect(row.target_grade).toBeNull();
    expect(row.lecturer).toBeNull();
  });

  it('keeps a null score (not graded) and never sends the device-only plannedScore', () => {
    const row = toRow('items', { ...rows.items, score: null, plannedScore: 77 });
    expect(row.score).toBeNull();
    expect(row).not.toHaveProperty('planned_score');
  });

  it('reads null optional columns back as missing, but keeps null score and deletedAt', () => {
    const item = fromRow('items', {
      ...toRow('items', rows.items),
      custom_weight: null,
      score: null,
    });
    expect(item.customWeight).toBeUndefined();
    expect(item.score).toBeNull();
    expect(item.deletedAt).toBeNull();
  });

  it('refuses a row that does not look right', () => {
    const bad = { ...toRow('courses', rows.courses), sks: 'tiga' };
    expect(() => fromRow('courses', bad)).toThrow();
    expect(() => fromRow('semesters', { id: 's1' })).toThrow();
  });
});
