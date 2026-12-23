import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../frontend/src/api';
import { writeWithRecovery } from '../frontend/src/write-recovery';

const fails = (error: unknown) => () => Promise.reject(error);

describe('플래너 쓰기 결과 판정', () => {
  it('성공하면 결과를 그대로 돌려주고 다시 읽지 않는다', async () => {
    const reload = vi.fn(async () => true);
    const outcome = await writeWithRecovery({ send: async () => 7, reload, landed: () => false });
    expect(outcome).toEqual({ state: 'saved', result: 7 });
    expect(reload).not.toHaveBeenCalled();
  });

  it.each([
    ['연결 실패', new TypeError('Failed to fetch')],
    ['서버 오류', new ApiError('서버 오류', 500)],
    ['읽을 수 없는 성공 응답', new ApiError('응답을 읽지 못했습니다.', 502)],
  ])('%s: 다시 읽은 일정으로 저장 여부를 정하고 재전송하지 않는다', async (_, error) => {
    for (const [reloaded, landed, state] of [
      [true, true, 'recovered'],
      [true, false, 'missing'],
      [false, true, 'unconfirmed'],
    ] as const) {
      const send = vi.fn(fails(error));
      const outcome = await writeWithRecovery({
        send,
        reload: async () => reloaded,
        landed: () => landed,
      });
      expect(outcome.state).toBe(state);
      expect(send).toHaveBeenCalledTimes(1);
    }
  });

  it('충돌이면 최신 일정을 다시 읽는다', async () => {
    const reload = vi.fn(async () => true);
    const outcome = await writeWithRecovery({
      send: fails(new ApiError('다른 화면에서 변경됨', 409)),
      reload,
      landed: () => true,
    });
    expect(outcome).toEqual({ state: 'conflict', message: '다른 화면에서 변경됨' });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('충돌 뒤 최신 일정을 읽지 못하면 불러왔다고 하지 않는다', async () => {
    const outcome = await writeWithRecovery({
      send: fails(new ApiError('다른 화면에서 변경됨', 409)),
      reload: async () => false,
      landed: () => true,
    });
    expect(outcome).toEqual({ state: 'rejected', message: '다른 화면에서 변경됨' });
  });

  it('거절된 요청은 서버 안내를 그대로 전하고 다시 읽지 않는다', async () => {
    const reload = vi.fn(async () => true);
    const outcome = await writeWithRecovery({
      send: fails(new ApiError('하루에 최대 30곳', 400)),
      reload,
      landed: () => true,
    });
    expect(outcome).toEqual({ state: 'rejected', message: '하루에 최대 30곳' });
    expect(reload).not.toHaveBeenCalled();
  });
});
