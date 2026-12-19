export type ID = string; // crypto.randomUUID()

export interface SyncFields {
  userId: ID; // auth.uid(); set from session on create
  updatedAt: string; // ISO; server sets on write, local copy for display/order
  deletedAt: string | null; // soft delete
}

export interface Semester extends SyncFields {
  id: ID;
  name: string; // "Semester 1"
  order: number;
  academicYear?: string; // "2026/2027"
  term?: 'ganjil' | 'genap' | 'pendek';
  targetIps?: number;
  color: string; // theme token key, e.g. 'mint'
}

export interface GradeBand {
  letter: string;
  min: number;
  points: number;
}
export interface GradeScale {
  presetId: string; // 'itb' | 'ugm' | 'custom'
  bands: GradeBand[]; // sorted by min desc; lowest band min = 0
  rounding: 'none' | 'decimals2' | 'integer';
}

export interface Course extends SyncFields {
  // mata kuliah
  id: ID;
  semesterId: ID;
  name: string; // "Kimia Dasar"
  code?: string; // "KI1101"
  sks: number; // 1-6
  lecturer?: string;
  color: string;
  emoji: string;
  scale: GradeScale; // PER COURSE cut-offs, copied from profile.defaultScale on create
  targetGrade?: string; // e.g. 'AB'
  finalLetterOverride?: string; // official grade once published
  isRetakeOf?: ID;
  status: 'berjalan' | 'selesai';
  order: number;
}

export interface Component extends SyncFields {
  // komponen penilaian
  id: ID;
  courseId: ID;
  name: string; // "Kuis", "Tugas Harian", "UTS", "UAS", "Praktikum"
  kind: 'kuis' | 'tugas' | 'uts' | 'uas' | 'praktikum' | 'proyek' | 'kehadiran' | 'lainnya';
  weight: number; // percent of course
  itemWeighting: 'equal' | 'custom';
  dropLowest: number;
  order: number;
}

export interface Item extends SyncFields {
  // Kuis 1, UTS Tulis, ...
  id: ID;
  componentId: ID;
  name: string;
  maxScore: number; // default 100
  score: number | null; // null = not graded
  customWeight?: number; // percent within component when 'custom'
  dueDate?: string; // ISO date
  plannedScore?: number; // what-if value, device-only (not synced)
  order: number;
}

export interface Task extends SyncFields {
  id: ID;
  title: string;
  status: 'todo' | 'doing' | 'done';
  priority: 'rendah' | 'sedang' | 'tinggi';
  dueDate?: string;
  courseId?: ID;
  itemId?: ID;
  tags: string[];
  notes: string;
  subtasks: { id: ID; title: string; done: boolean }[];
  progressMode: 'auto' | 'manual';
  progress: number;
  order: number;
  completedAt?: string;
}

export interface Profile extends SyncFields {
  // one row per user, id = userId
  id: ID;
  nickname: string;
  university: string; // 'ITB' preset by default
  faculty?: string; // 'SITH'
  major?: string; // 'Teknologi Hayati' (free text)
  defaultScale: GradeScale; // template for new courses
  defaultPace: number; // 75
  realisticMargin: number; // 5
  effortMargin: number; // 15
  mascotName: string; // "Selly"
  onboarded: boolean;
}

// Device-only preferences (not synced): theme, sound, reduceMotion, lastPulledAt per table.
