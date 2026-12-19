import { z } from 'zod';

// What a row must look like, checked wherever data comes from outside: pulled from the server
// now, imported backups later. Optional fields accept null (that is how Postgres says "empty").
const opt = <T extends z.ZodType>(schema: T) => schema.nullish().transform((v) => v ?? undefined);

const sync = {
  userId: z.string(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable(),
};

export const gradeScaleSchema = z.object({
  presetId: z.string(),
  rounding: z.enum(['none', 'decimals2', 'integer']),
  bands: z.array(z.object({ letter: z.string(), min: z.number(), points: z.number() })).min(1),
});

export const schemas = {
  semesters: z.object({
    ...sync,
    id: z.string(),
    name: z.string(),
    order: z.number(),
    academicYear: opt(z.string()),
    term: opt(z.enum(['ganjil', 'genap', 'pendek'])),
    targetIps: opt(z.number()),
    color: z.string(),
  }),
  courses: z.object({
    ...sync,
    id: z.string(),
    semesterId: z.string(),
    name: z.string(),
    code: opt(z.string()),
    sks: z.number(),
    lecturer: opt(z.string()),
    color: z.string(),
    emoji: z.string(),
    scale: gradeScaleSchema,
    targetGrade: opt(z.string()),
    finalLetterOverride: opt(z.string()),
    isRetakeOf: opt(z.string()),
    status: z.enum(['berjalan', 'selesai']),
    order: z.number(),
  }),
  components: z.object({
    ...sync,
    id: z.string(),
    courseId: z.string(),
    name: z.string(),
    kind: z.enum(['kuis', 'tugas', 'uts', 'uas', 'praktikum', 'proyek', 'kehadiran', 'lainnya']),
    weight: z.number(),
    itemWeighting: z.enum(['equal', 'custom']),
    dropLowest: z.number(),
    order: z.number(),
  }),
  items: z.object({
    ...sync,
    id: z.string(),
    componentId: z.string(),
    name: z.string(),
    maxScore: z.number(),
    score: z.number().nullable(),
    customWeight: opt(z.number()),
    dueDate: opt(z.string()),
    order: z.number(),
  }),
  tasks: z.object({
    ...sync,
    id: z.string(),
    title: z.string(),
    status: z.enum(['todo', 'doing', 'done']),
    priority: z.enum(['rendah', 'sedang', 'tinggi']),
    dueDate: opt(z.string()),
    courseId: opt(z.string()),
    itemId: opt(z.string()),
    tags: z.array(z.string()),
    notes: z.string(),
    subtasks: z.array(z.object({ id: z.string(), title: z.string(), done: z.boolean() })),
    progressMode: z.enum(['auto', 'manual']),
    progress: z.number(),
    order: z.number(),
    completedAt: opt(z.string()),
  }),
  profiles: z.object({
    ...sync,
    id: z.string(),
    nickname: z.string(),
    university: z.string(),
    faculty: opt(z.string()),
    major: opt(z.string()),
    defaultScale: gradeScaleSchema,
    defaultPace: z.number(),
    realisticMargin: z.number(),
    effortMargin: z.number(),
    mascotName: z.string(),
    onboarded: z.boolean(),
  }),
};
