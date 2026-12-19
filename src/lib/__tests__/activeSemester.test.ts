import { describe, expect, it } from 'vitest';
import { course, semester } from '@/lib/grading/__tests__/fixtures';
import { pickActiveSemester } from '../activeSemester';

describe('pickActiveSemester', () => {
  it('is null without semesters', () => {
    expect(pickActiveSemester([])).toBeNull();
  });

  it('is the latest semester that still has a running course', () => {
    const s1 = semester('S1', [course({ status: 'berjalan' })]);
    const s2 = semester('S2', [course({ status: 'berjalan' })]);
    const s3 = semester('S3', [course({ status: 'selesai' })]);
    expect(pickActiveSemester([s1, s2, s3])?.name).toBe('S2');
  });

  it('falls back to the latest semester when everything is finished', () => {
    const s1 = semester('S1', [course({ status: 'selesai' })]);
    const s2 = semester('S2', [course({ status: 'selesai' })]);
    expect(pickActiveSemester([s1, s2])?.name).toBe('S2');
  });

  it('counts a new semester without courses as active when nothing else is running', () => {
    const s1 = semester('S1', [course({ status: 'selesai' })]);
    const s2 = semester('S2', []);
    expect(pickActiveSemester([s1, s2])?.name).toBe('S2');
  });
});
