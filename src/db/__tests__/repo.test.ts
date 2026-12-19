import { beforeEach, describe, expect, it } from 'vitest';
import { PRESET_ITB } from '@/lib/grading';
import { db } from '../db';
import {
  addItem,
  addItems,
  applyScaleToSemester,
  completeOnboarding,
  createComponent,
  createCourse,
  createSemester,
  deleteComponent,
  deleteCourse,
  deleteItem,
  deleteSemester,
  getProfile,
  reorderCourses,
  restore,
  saveProfile,
  setScore,
  undoScales,
  updateComponent,
  updateCourse,
  updateItem,
  updateSemester,
} from '../repo';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

const outboxCount = () => db.outbox.count();
const live = async (table: 'semesters' | 'courses' | 'components' | 'items') =>
  (await db.table(table).toArray()).filter((r) => r.deletedAt === null);

async function standardCourse() {
  const semester = await createSemester({ name: 'Semester 1' });
  const course = await createCourse({
    semesterId: semester.id,
    name: 'Kimia Dasar',
    sks: 3,
    color: 'mint',
    emoji: '🧪',
    template: 'standar',
  });
  const components = await db.components.where('courseId').equals(course.id).sortBy('order');
  return { semester, course, components };
}

describe('semesters', () => {
  it('creates a semester for the guest and queues it for sync', async () => {
    const s = await createSemester({ name: 'Semester 1', academicYear: '2026/2027' });
    expect(await db.semesters.get(s.id)).toMatchObject({
      name: 'Semester 1',
      academicYear: '2026/2027',
      userId: 'guest',
      deletedAt: null,
      order: 0,
    });
    expect(await db.outbox.toArray()).toEqual([
      expect.objectContaining({ table: 'semesters', rowId: s.id, op: 'upsert' }),
    ]);
  });

  it('puts each new semester after the last one', async () => {
    await createSemester({ name: 'Semester 1' });
    const second = await createSemester({ name: 'Semester 2' });
    expect(second.order).toBe(1);
  });

  it('updating a semester bumps updatedAt and queues another entry', async () => {
    const s = await createSemester({ name: 'Semester 1' });
    const before = await outboxCount();
    await new Promise((r) => setTimeout(r, 5));
    await updateSemester(s.id, { name: 'Semester Satu' });
    const row = await db.semesters.get(s.id);
    expect(row!.name).toBe('Semester Satu');
    expect(row!.updatedAt > s.updatedAt).toBe(true);
    expect(await outboxCount()).toBe(before + 1);
  });

  it('deleting a semester hides it with its courses, components and items, and undo brings them back', async () => {
    const { semester, components } = await standardCourse();
    await addItems(components[0]!.id, 4);
    const before = await outboxCount();

    const deleted = await deleteSemester(semester.id);
    expect(await live('semesters')).toHaveLength(0);
    expect(await live('courses')).toHaveLength(0);
    expect(await live('components')).toHaveLength(0);
    expect(await live('items')).toHaveLength(0);
    // 1 semester + 1 course + 5 components + 4 items, each queued
    expect(await outboxCount()).toBe(before + 11);
    expect(deleted.length).toBe(11);

    await restore(deleted);
    expect(await live('semesters')).toHaveLength(1);
    expect(await live('courses')).toHaveLength(1);
    expect(await live('components')).toHaveLength(5);
    expect(await live('items')).toHaveLength(4);
    expect(await outboxCount()).toBe(before + 22);
  });

  it('does not bring back rows that were already deleted before', async () => {
    const { semester, components } = await standardCourse();
    const [kuis] = await addItems(components[0]!.id, 2);
    await deleteItem(kuis!.id);
    const deleted = await deleteSemester(semester.id);
    await restore(deleted);
    expect(await live('items')).toHaveLength(1);
  });
});

describe('courses', () => {
  it('creates a course with the Standar template components adding up to 100', async () => {
    const { course, components } = await standardCourse();
    expect(course).toMatchObject({ name: 'Kimia Dasar', sks: 3, status: 'berjalan', order: 0 });
    expect(components.map((c) => [c.name, c.kind, c.weight])).toEqual([
      ['Kuis', 'kuis', 20],
      ['Tugas Harian', 'tugas', 15],
      ['UTS', 'uts', 25],
      ['UAS', 'uas', 25],
      ['Praktikum', 'praktikum', 15],
    ]);
    expect(components.every((c) => c.itemWeighting === 'equal' && c.dropLowest === 0)).toBe(true);
  });

  it('knows the other templates', async () => {
    const semester = await createSemester({ name: 'S' });
    const make = (template: 'tanpaPraktikum' | 'kosong') =>
      createCourse({
        semesterId: semester.id,
        name: 'X',
        sks: 2,
        color: 'sky',
        emoji: '🔬',
        template,
      });
    const tanpa = await make('tanpaPraktikum');
    const kosong = await make('kosong');
    const weights = async (id: string) =>
      (await db.components.where('courseId').equals(id).sortBy('order')).map((c) => c.weight);
    expect(await weights(tanpa.id)).toEqual([20, 20, 30, 30]);
    expect(await weights(kosong.id)).toEqual([]);
    expect(kosong.order).toBe(1);
  });

  it('copies the ITB scale into the course, as its own copy', async () => {
    const { course } = await standardCourse();
    expect(course.scale).toEqual(PRESET_ITB);
    course.scale.bands[0]!.min = 99;
    expect(PRESET_ITB.bands[0]!.min).toBe(80);
  });

  it('copies the profile default scale instead when the profile has one', async () => {
    await completeOnboarding({ nickname: 'Tes', university: 'ITB' });
    const custom = structuredClone(PRESET_ITB);
    custom.presetId = 'custom';
    custom.bands[0]!.min = 85;
    await saveProfile({ defaultScale: custom });
    const { course } = await standardCourse();
    expect(course.scale.bands[0]!.min).toBe(85);
    // editing the default later never changes existing courses
    custom.bands[0]!.min = 90;
    await saveProfile({ defaultScale: custom });
    expect((await db.courses.get(course.id))!.scale.bands[0]!.min).toBe(85);
  });

  it('queues the course and every template component', async () => {
    await standardCourse();
    expect(await db.outbox.where('table').equals('courses').count()).toBe(1);
    expect(await db.outbox.where('table').equals('components').count()).toBe(5);
  });

  it('updates and deletes a course, with undo', async () => {
    const { course } = await standardCourse();
    await updateCourse(course.id, { name: 'Kimia Dasar I', sks: 4, targetGrade: 'AB' });
    expect(await db.courses.get(course.id)).toMatchObject({
      name: 'Kimia Dasar I',
      sks: 4,
      targetGrade: 'AB',
    });
    const deleted = await deleteCourse(course.id);
    expect(await live('courses')).toHaveLength(0);
    expect(await live('components')).toHaveLength(0);
    await restore(deleted);
    expect(await live('courses')).toHaveLength(1);
    expect(await live('components')).toHaveLength(5);
  });
});

describe('components', () => {
  it('adds a component at the end', async () => {
    const { course } = await standardCourse();
    const extra = await createComponent(course.id, { name: 'Proyek', kind: 'proyek', weight: 10 });
    expect(extra).toMatchObject({ order: 5, itemWeighting: 'equal', dropLowest: 0, weight: 10 });
  });

  it('updates settings and deletes with its items, with undo', async () => {
    const { components } = await standardCourse();
    const kuis = components[0]!;
    await updateComponent(kuis.id, { weight: 30, itemWeighting: 'custom', dropLowest: 1 });
    expect(await db.components.get(kuis.id)).toMatchObject({
      weight: 30,
      itemWeighting: 'custom',
      dropLowest: 1,
    });
    await addItems(kuis.id, 3);
    const deleted = await deleteComponent(kuis.id);
    expect(await live('items')).toHaveLength(0);
    await restore(deleted);
    expect(await live('items')).toHaveLength(3);
    expect((await live('components')).length).toBe(5);
  });
});

describe('items', () => {
  it('adds the next numbered item', async () => {
    const { components } = await standardCourse();
    const kuis = components[0]!;
    await addItems(kuis.id, 4);
    const fifth = await addItem(kuis.id);
    expect(fifth).toMatchObject({ name: 'Kuis 5', maxScore: 100, score: null, order: 4 });
  });

  it('"isi cepat" creates N numbered items in one go, each queued', async () => {
    const { components } = await standardCourse();
    const before = await outboxCount();
    const items = await addItems(components[1]!.id, 4);
    expect(items.map((i) => i.name)).toEqual([
      'Tugas Harian 1',
      'Tugas Harian 2',
      'Tugas Harian 3',
      'Tugas Harian 4',
    ]);
    expect(await outboxCount()).toBe(before + 4);
  });

  it('skips a number that is already taken', async () => {
    const { components } = await standardCourse();
    const uts = components[2]!;
    const [first] = await addItems(uts.id, 2);
    await updateItem(first!.id, { name: 'UTS 3' });
    const next = await addItem(uts.id);
    expect(next.name).toBe('UTS 4');
  });

  it('saves a score, including a decimal one, and clears it again', async () => {
    const { components } = await standardCourse();
    const [kuis1] = await addItems(components[0]!.id, 1);
    const before = await outboxCount();
    await setScore(kuis1!.id, 85.5);
    expect((await db.items.get(kuis1!.id))!.score).toBe(85.5);
    await setScore(kuis1!.id, null);
    expect((await db.items.get(kuis1!.id))!.score).toBeNull();
    expect(await outboxCount()).toBe(before + 2);
  });

  it('updates name, max score, custom weight and due date', async () => {
    const { components } = await standardCourse();
    const [it] = await addItems(components[2]!.id, 1);
    await updateItem(it!.id, {
      name: 'UTS Tulis',
      maxScore: 50,
      customWeight: 70,
      dueDate: '2026-10-20',
    });
    expect(await db.items.get(it!.id)).toMatchObject({
      name: 'UTS Tulis',
      maxScore: 50,
      customWeight: 70,
      dueDate: '2026-10-20',
    });
  });

  it('deletes an item with undo', async () => {
    const { components } = await standardCourse();
    const [it] = await addItems(components[0]!.id, 1);
    const deleted = await deleteItem(it!.id);
    expect(await live('items')).toHaveLength(0);
    await restore(deleted);
    expect(await live('items')).toHaveLength(1);
  });
});

describe('profile and onboarding', () => {
  it('starts without a profile', async () => {
    expect(await getProfile()).toBeUndefined();
  });

  it('completing onboarding creates the profile with the ITB defaults', async () => {
    await completeOnboarding({
      nickname: 'Tes',
      university: 'ITB',
      faculty: 'SITH',
      major: 'Teknologi Hayati',
    });
    expect(await getProfile()).toMatchObject({
      id: 'guest',
      nickname: 'Tes',
      university: 'ITB',
      faculty: 'SITH',
      major: 'Teknologi Hayati',
      defaultPace: 75,
      realisticMargin: 5,
      effortMargin: 15,
      mascotName: 'Selly',
      onboarded: true,
      defaultScale: PRESET_ITB,
    });
    expect(await db.outbox.where('table').equals('profiles').count()).toBe(1);
  });

  it('saving the profile again keeps one row and queues the change', async () => {
    await completeOnboarding({ nickname: 'Tes', university: 'ITB' });
    await saveProfile({ nickname: 'Baru', mascotName: 'Sel' });
    expect(await db.profiles.count()).toBe(1);
    expect(await getProfile()).toMatchObject({ nickname: 'Baru', mascotName: 'Sel' });
    expect(await db.outbox.where('table').equals('profiles').count()).toBe(2);
  });

  it('another university gets the ITB numbers as an editable custom scale', async () => {
    await completeOnboarding({ nickname: 'Tes', university: 'Universitas Lain' });
    const p = (await getProfile())!;
    expect(p.university).toBe('Universitas Lain');
    expect(p.defaultScale.presetId).toBe('custom');
    expect(p.defaultScale.bands).toEqual(PRESET_ITB.bands);
  });
});

describe('applying a scale to a semester', () => {
  const custom = () => {
    const scale = structuredClone(PRESET_ITB);
    scale.bands[0]!.min = 85;
    return scale;
  };
  const makeCourse = (semesterId: string, name: string) =>
    createCourse({ semesterId, name, sks: 2, color: 'sky', emoji: '🔬', template: 'kosong' });

  it('gives every course of that semester its own copy of the scale', async () => {
    const s1 = await createSemester({ name: 'S1' });
    const s2 = await createSemester({ name: 'S2' });
    const a = await makeCourse(s1.id, 'A');
    const b = await makeCourse(s1.id, 'B');
    const other = await makeCourse(s2.id, 'Lain');
    const before = await outboxCount();

    await applyScaleToSemester(s1.id, custom());

    expect((await db.courses.get(a.id))!.scale.bands[0]!.min).toBe(85);
    expect((await db.courses.get(b.id))!.scale.bands[0]!.min).toBe(85);
    expect((await db.courses.get(other.id))!.scale.bands[0]!.min).toBe(80);
    expect(await outboxCount()).toBe(before + 2);
    const copyA = (await db.courses.get(a.id))!.scale;
    const copyB = (await db.courses.get(b.id))!.scale;
    copyA.bands[0]!.min = 99;
    expect(copyB.bands[0]!.min).toBe(85);
  });

  it('skips deleted courses and can be undone', async () => {
    const s1 = await createSemester({ name: 'S1' });
    const a = await makeCourse(s1.id, 'A');
    const gone = await makeCourse(s1.id, 'Hilang');
    await deleteCourse(gone.id);

    const undo = await applyScaleToSemester(s1.id, custom());
    expect((await db.courses.get(gone.id))!.scale.bands[0]!.min).toBe(80);

    await undoScales(undo);
    expect((await db.courses.get(a.id))!.scale.bands[0]!.min).toBe(80);
  });
});

describe('reorderCourses', () => {
  it('numbers the courses in the given order and queues only the ones that moved', async () => {
    const s = await createSemester({ name: 'S' });
    const make = (name: string) =>
      createCourse({
        semesterId: s.id,
        name,
        sks: 2,
        color: 'sky',
        emoji: '🔬',
        template: 'kosong',
      });
    const [a, b, c] = [await make('A'), await make('B'), await make('C')];
    const before = await db.outbox.count();
    await reorderCourses([b!.id, a!.id, c!.id]);
    const order = async (id: string) => (await db.courses.get(id))!.order;
    expect([await order(b!.id), await order(a!.id), await order(c!.id)]).toEqual([0, 1, 2]);
    expect(await db.outbox.count()).toBe(before + 2); // C did not move
  });
});
