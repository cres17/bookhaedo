import { ApiError } from './api';

// saved       서버가 저장했다고 답함
// recovered   응답은 잃었지만 다시 읽어 보니 저장돼 있음
// missing     응답을 잃었고 다시 읽어 보니 저장돼 있지 않음
// unconfirmed 응답도 최신 일정도 읽지 못해 결과를 알 수 없음
// conflict    다른 화면이 먼저 저장해 최신 일정을 다시 읽음
// rejected    서버가 요청을 거절함
export type WriteOutcome<T> =
  | { state: 'saved'; result: T }
  | { state: 'recovered' | 'missing' | 'unconfirmed'; message: string }
  | { state: 'conflict' | 'rejected'; message: string };

// 응답을 받지 못했거나 서버 오류로 끝난 쓰기는 저장됐는지 알 수 없다
const outcomeUnknown = (e: unknown) => !(e instanceof ApiError) || e.status >= 500;

// 쓰기를 보내고, 결과가 불확실하면 최신 상태를 다시 읽어(reload) 반영됐는지(landed) 판정한다.
// 같은 요청을 자동으로 다시 보내지는 않는다.
export async function writeWithRecovery<T>(write: {
  send: () => Promise<T>;
  reload: () => Promise<boolean>;
  landed: () => boolean;
}): Promise<WriteOutcome<T>> {
  try {
    return { state: 'saved', result: await write.send() };
  } catch (e) {
    if (!outcomeUnknown(e)) {
      const { status, message } = e as ApiError;
      // 최신 일정을 읽지 못했으면 불러왔다고 알리지 않고 서버의 안내만 전한다
      const reloaded = status === 409 && (await write.reload());
      return { state: reloaded ? 'conflict' : 'rejected', message };
    }
    if (!(await write.reload()))
      return {
        state: 'unconfirmed',
        message: '저장 결과를 확인하지 못했어요. 새로고침해 변경이 반영됐는지 확인해주세요.',
      };
    return write.landed()
      ? {
          state: 'recovered',
          message: '저장 응답이 끊겼지만 다시 확인해 보니 변경이 저장됐어요.',
        }
      : {
          state: 'missing',
          message:
            '저장 응답을 받지 못했고, 최신 일정을 확인해 보니 변경이 반영되지 않았어요. 다시 시도해주세요.',
        };
  }
}
