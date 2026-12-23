import { reactive } from 'vue';
import type { Trip } from './types';

const key = (date: string, placeId: string) => `${date}|${placeId}`;

// 메모 입력란은 일정 항목에 바로 묶여 있어, 최신 일정을 다시 읽으면 작성 중이던 메모가 덮인다.
// 마지막으로 서버에서 읽은 값과 다른 메모만 새 일정으로 옮긴다.
export function createNoteDrafts() {
  const saved = new Map<string, string>();
  // 작성 중인 메모와 별개로 서버의 메모도 바뀐 항목. 값은 서버에 저장된 메모다
  const clashes = reactive(new Map<string, string>());
  return {
    // next를 화면에 반영하기 전에 부른다. next는 서버에서 막 읽은 일정이어야 한다.
    carryOver(current: Trip | null, next: Trip) {
      const drafts = new Map<string, string>();
      if (current?.id === next.id)
        for (const day of current.days)
          for (const item of day.items) {
            const id = key(day.date, item.id);
            if ((item.note || '') !== (saved.get(id) ?? '')) drafts.set(id, item.note || '');
          }
      const previous = new Map(saved);
      saved.clear();
      const open = new Set<string>();
      for (const day of next.days)
        for (const item of day.items) {
          const id = key(day.date, item.id),
            stored = item.note || '',
            draft = drafts.get(id);
          saved.set(id, stored);
          if (draft === undefined || draft === stored) continue;
          item.note = draft;
          if (clashes.has(id) || (previous.get(id) ?? '') !== stored) {
            clashes.set(id, stored);
            open.add(id);
          }
        }
      for (const id of [...clashes.keys()]) if (!open.has(id)) clashes.delete(id);
    },
    markSaved(date: string, placeId: string, note: string) {
      saved.set(key(date, placeId), note);
      clashes.delete(key(date, placeId));
    },
    savedNote: (date: string, placeId: string) => saved.get(key(date, placeId)),
    clash: (date: string, placeId: string) => clashes.get(key(date, placeId)),
  };
}
