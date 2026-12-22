import { describe, expect, it } from 'vitest';
import { createNoteDrafts } from '../frontend/src/note-drafts';
import type { Trip } from '../frontend/src/types';

const DATE = '2026-10-10';
const trip = (notes: Record<string, string>, id = 'trip') =>
  ({
    id,
    title: '',
    transportMode: 'WALK',
    days: [
      {
        id: 'day',
        date: DATE,
        revision: 0,
        items: Object.entries(notes).map(([placeId, note]) => ({ id: placeId, note })),
      },
    ],
  }) as unknown as Trip;
const notes = (t: Trip) => t.days[0]!.items.map((p) => p.note);

describe('작성 중인 메모 유지', () => {
  it('저장하지 않은 메모만 새 일정으로 옮긴다', () => {
    const drafts = createNoteDrafts();
    const shown = trip({ a: '저장됨', b: '저장됨' });
    drafts.carryOver(null, shown);
    shown.days[0]!.items[0]!.note = '작성 중';
    const next = trip({ a: '저장됨', b: '동행자 변경' });
    drafts.carryOver(shown, next);
    expect(notes(next)).toEqual(['작성 중', '동행자 변경']);
    expect(drafts.savedNote(DATE, 'a')).toBe('저장됨');
    expect(drafts.clash(DATE, 'a')).toBeUndefined();
  });

  it('같은 메모가 서버에서도 바뀌면 저장된 값을 알리고, 저장하면 알림을 지운다', () => {
    const drafts = createNoteDrafts();
    let shown = trip({ a: '' });
    drafts.carryOver(null, shown);
    shown.days[0]!.items[0]!.note = '내 메모';
    for (let i = 0; i < 2; i++) {
      const next = trip({ a: '동행자 메모' });
      drafts.carryOver(shown, next);
      expect(notes(next)).toEqual(['내 메모']);
      expect(drafts.clash(DATE, 'a')).toBe('동행자 메모');
      shown = next;
    }
    drafts.markSaved(DATE, 'a', '내 메모');
    expect(drafts.clash(DATE, 'a')).toBeUndefined();
  });

  it('지운 메모도 작성 중인 변경으로 본다', () => {
    const drafts = createNoteDrafts();
    const shown = trip({ a: '저장됨' });
    drafts.carryOver(null, shown);
    shown.days[0]!.items[0]!.note = '';
    const next = trip({ a: '저장됨' });
    drafts.carryOver(shown, next);
    expect(notes(next)).toEqual(['']);
  });

  it('삭제된 장소와 다른 여행에는 메모를 옮기지 않는다', () => {
    const drafts = createNoteDrafts();
    const shown = trip({ a: '', b: '' });
    drafts.carryOver(null, shown);
    shown.days[0]!.items[0]!.note = '작성 중';
    const removed = trip({ b: '' });
    drafts.carryOver(shown, removed);
    expect(notes(removed)).toEqual(['']);
    const other = trip({ a: '' }, 'other');
    drafts.carryOver(shown, other);
    expect(notes(other)).toEqual(['']);
  });
});
