import { test, expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

// 플래너의 메모·예상 비용·방문 시간·날짜 추가 저장이 응답을 잃거나 충돌했을 때,
// 화면이 DB와 어긋나지 않고 작성 중인 메모를 잃지 않는지 확인한다.
// after: 서버는 저장했지만 응답이 유실됨 / before: 요청이 서버에 닿기 전에 실패함
type Fault = 'none' | 'before' | 'after';
const DAY = '2026-10-10';
const NAMES = ['복구 검증 A', '복구 검증 B'] as const;

const plannerTest = test.extend<{ planner: Planner }>({
  planner: async ({ page }, use) => {
    const planner = await Planner.open(page);
    await use(planner);
    await planner.close();
  },
});

class Planner {
  fault: Fault = 'none';
  readonly errors: string[] = [];
  private constructor(
    readonly page: Page,
    private readonly db: pg.Pool,
    private readonly email: string,
    readonly ids: string[],
    readonly trip: string,
  ) {}

  static async open(page: Page) {
    const db = new pg.Pool({
      connectionString:
        process.env.DATABASE_URL ||
        'postgresql://kita_plan:kita_plan_local@127.0.0.1:5433/kita_plan',
    });
    const email = randomUUID() + '@example.test';
    const ids = NAMES.map(() => randomUUID());
    for (const [i, id] of ids.entries())
      await db.query(
        `INSERT INTO geo_data.place(id,region_id,category,name_ja,name_ko,normalized_name,latitude,longitude,location,region_distance_km,osm_tags) VALUES($1,'sapporo','ATTRACTION',$2,$2,$1,$3,141.35,ST_SetSRID(ST_MakePoint(141.35,$3),4326)::geography,0,'{"tourism":"museum"}')`,
        [id, NAMES[i], 43.06 + i * 0.001],
      );
    await page.request.post('/api/auth/register', {
      data: { email, name: 'write-recovery', password: 'recovery-password' },
    });
    const created = await page.request.post('/api/trips', {
      data: { title: '저장 복구', startDate: DAY, days: 1, transportMode: 'WALK' },
    });
    const trip = (await created.json()).data.id;
    const planner = new Planner(page, db, email, ids, trip);
    await planner.request('PUT', '/items', { placeIds: ids });

    page.on('pageerror', (e) => planner.errors.push(e.message));
    await page.route('https://maps.googleapis.com/**', (r) => r.abort());
    await page.route('**/api/weather?*', (r) => r.fulfill({ json: { available: false } }));
    await page.route('**/routes', (r) => r.fulfill({ json: { segments: [] } }));
    await page.route(`**/api/trips/${trip}/days**`, async (r) => {
      if (r.request().method() === 'GET' || planner.fault === 'none') return r.fallback();
      if (planner.fault === 'after') expect((await r.fetch()).ok()).toBe(true);
      return r.abort('failed');
    });
    await page.goto('/trips/' + trip);
    await expect(planner.note(0)).toBeAttached();
    return planner;
  }

  // 화면을 거치지 않고 저장한다(다른 화면에서 바꾼 상황에도 쓴다)
  async request(method: 'PUT' | 'PATCH', path: string, data: object) {
    const { revision } = await this.day();
    const response = await this.page.request.fetch(`/api/trips/${this.trip}/days/${DAY}${path}`, {
      method,
      data: { ...data, expectedRevision: revision },
    });
    expect(response.status()).toBe(200);
  }

  async days() {
    return (await (await this.page.request.get('/api/trips/' + this.trip)).json()).data.days;
  }
  async day(date = DAY) {
    return (await this.days()).find((d: any) => d.date === date);
  }
  async saved(index: number, field: string) {
    return (await this.day()).items.find((p: any) => p.id === this.ids[index])?.[field];
  }

  note = (i: number) => this.page.getByLabel(NAMES[i] + ' 메모', { exact: true });
  cost = (i: number) => this.page.getByLabel(NAMES[i] + ' 예상 비용', { exact: true });
  visit = (i: number, time: string) =>
    this.page.getByRole('button', { name: `${NAMES[i]} ${time} 일정 수정` });
  status = () => this.page.getByRole('status');
  alert = () => this.page.locator('.planner-page p[role="alert"]').first();

  async openPanels(i: number) {
    const stop = this.page
      .locator('article, li')
      .filter({ has: this.note(i) })
      .last();
    for (const panel of await stop.locator('details').all())
      if (!(await panel.evaluate((d: HTMLDetailsElement) => d.open)))
        await panel.locator('summary').click();
    return stop;
  }
  async saveNote(i: number, text: string) {
    const stop = await this.openPanels(i);
    await this.note(i).fill(text);
    await stop.getByRole('button', { name: '메모 저장' }).click();
  }
  async close() {
    await this.db.query('DELETE FROM planner.app_user WHERE email=$1', [this.email]);
    await this.db.query('DELETE FROM geo_data.place WHERE id=ANY($1::text[])', [this.ids]);
    await this.db.end();
    expect(this.errors).toEqual([]);
  }
}

plannerTest('저장하지 않은 메모는 다른 저장 뒤에도 남는다', async ({ planner }) => {
  await planner.openPanels(0);
  await planner.note(0).fill('아직 저장하지 않은 메모');
  await planner.openPanels(1);
  await planner.cost(1).fill('1200');
  await planner.cost(1).press('Tab');
  await expect.poll(() => planner.saved(1, 'estimatedCost')).toBe(1200);
  await expect(planner.status()).toContainText('예상 비용');
  await expect(planner.note(0)).toHaveValue('아직 저장하지 않은 메모');
  expect(await planner.saved(0, 'note')).toBe('');
});

plannerTest(
  '메모 저장 응답이 끊겨도 저장 결과를 확인하고 이어서 저장할 수 있다',
  async ({ planner }) => {
    planner.fault = 'after';
    await planner.saveNote(0, '예약 14시');
    await expect(planner.status()).toContainText('다시 확인해 보니 변경이 저장됐어요');
    await expect(planner.alert()).toHaveCount(0);
    expect(await planner.saved(0, 'note')).toBe('예약 14시');

    // 저장 버전을 다시 읽었으므로 다음 저장이 충돌로 막히지 않는다
    planner.fault = 'none';
    await planner.saveNote(0, '예약 15시');
    await expect.poll(() => planner.saved(0, 'note')).toBe('예약 15시');

    planner.fault = 'before';
    await planner.saveNote(0, '예약 16시');
    await expect(planner.alert()).toContainText('반영되지 않았어요');
    await expect(planner.note(0)).toHaveValue('예약 16시');
    expect(await planner.saved(0, 'note')).toBe('예약 15시');
  },
);

plannerTest(
  '다른 화면과 충돌하면 최신 일정을 불러오고 작성한 메모를 남긴다',
  async ({ planner }) => {
    await planner.request('PATCH', `/items/${planner.ids[1]}/note`, { note: '동행자가 남긴 메모' });
    await planner.saveNote(0, '내가 쓴 메모');
    await expect(planner.alert()).toContainText('다시 저장해주세요');
    await expect(planner.note(0)).toHaveValue('내가 쓴 메모');
    await expect(planner.note(1)).toHaveValue('동행자가 남긴 메모');

    await planner.saveNote(0, '내가 쓴 메모');
    await expect.poll(() => planner.saved(0, 'note')).toBe('내가 쓴 메모');
    await expect(planner.alert()).toHaveCount(0);
    expect(await planner.saved(1, 'note')).toBe('동행자가 남긴 메모');
  },
);

plannerTest('같은 메모를 다른 화면에서 먼저 바꾸면 덮어쓰기 전에 알린다', async ({ planner }) => {
  await planner.request('PATCH', `/items/${planner.ids[0]}/note`, { note: '동행자 메모' });
  await planner.saveNote(0, '내 메모');
  const clash = planner.page.locator('.note-clash');
  await expect(clash).toContainText('“동행자 메모”');
  expect(await planner.saved(0, 'note')).toBe('동행자 메모');

  await planner.saveNote(0, '동행자 메모 + 내 메모');
  await expect.poll(() => planner.saved(0, 'note')).toBe('동행자 메모 + 내 메모');
  await expect(clash).toHaveCount(0);
});

plannerTest('예상 비용 저장 응답이 끊기면 결과를 확인해 알린다', async ({ planner }) => {
  await planner.openPanels(0);
  planner.fault = 'after';
  await planner.cost(0).fill('3000');
  await planner.cost(0).press('Tab');
  await expect(planner.status()).toContainText('다시 확인해 보니 변경이 저장됐어요');
  expect(await planner.saved(0, 'estimatedCost')).toBe(3000);
  await expect(planner.cost(0)).toHaveValue('3000');

  planner.fault = 'before';
  await planner.cost(0).fill('9000');
  await planner.cost(0).press('Tab');
  await expect(planner.alert()).toContainText('반영되지 않았어요');
  await expect(planner.cost(0)).toHaveValue('3000');
});

plannerTest(
  '방문 시간 저장 응답이 끊기면 시간표가 저장된 시간을 보여 준다',
  async ({ planner }) => {
    await planner.request('PATCH', `/items/${planner.ids[0]}/schedule`, {
      startMinute: 600,
      endMinute: 660,
    });
    await planner.page.reload();
    await expect(planner.visit(0, '10:00–11:00')).toBeVisible();

    planner.fault = 'after';
    await planner.page.getByRole('button', { name: NAMES[0] + ' 일정 메뉴' }).click();
    await planner.page.getByRole('button', { name: /30분 늦추기/ }).click();
    await expect(planner.visit(0, '10:30–11:30')).toBeVisible();
    await expect(planner.status()).toContainText('다시 확인해 보니 변경이 저장됐어요');

    await planner.visit(0, '10:30–11:30').click();
    const dialog = planner.page.getByRole('dialog', { name: '일정 수정' });
    await dialog.getByLabel('시작 시간').fill('12:00');
    await dialog.getByLabel('종료 시간').fill('13:00');
    await dialog.getByRole('button', { name: '시간 저장' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(planner.visit(0, '12:00–13:00')).toBeVisible();

    planner.fault = 'before';
    await planner.visit(0, '12:00–13:00').click();
    await dialog.getByLabel('종료 시간').fill('14:00');
    await dialog.getByRole('button', { name: '시간 저장' }).click();
    await expect(dialog.getByRole('alert')).toContainText('반영되지 않았어요');
    expect(await planner.saved(0, 'endMinute')).toBe(780);
  },
);

plannerTest('날짜 추가 응답이 끊겨도 같은 날짜를 두 번 추가하지 않는다', async ({ planner }) => {
  planner.fault = 'after';
  await planner.page.getByRole('button', { name: '날짜 추가' }).click();
  await expect(planner.page.locator('.day-tabs')).toContainText('10.11');
  await expect(planner.status()).toContainText('다시 확인해 보니 변경이 저장됐어요');
  expect((await planner.days()).map((d: any) => d.date)).toEqual([DAY, '2026-10-11']);
});
