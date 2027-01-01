import { describe, expect, it } from 'vitest';
import { applyRows, emptyData, live, mergeRows, type Written } from './data';
import { isTicked, setTick } from './habits';
import { fromRemote, readCode, toRemote, type RemoteRow } from './remote';
import { habit, task } from './testing';
import { TABLES, type Data, type Row, type Rows } from './types';

const DAY = '2027-03-18';

it('comes back from the account as it went', () => {
  const row = { ...task({ repeat: [0, 3] }), updatedAt: 7 };
  expect(fromRemote([toRemote('tasks', row)])).toEqual({ tasks: [row] });
  const gone = { ...row, deleted: true };
  expect(fromRemote([toRemote('tasks', gone)])).toEqual({ tasks: [gone] });
});

it('leaves out rows it does not understand', () => {
  const good = toRemote('tasks', { ...task(), updatedAt: 7 });
  const odd: RemoteRow[] = [{ ...good, kind: 'planets' }, { ...good, id: 'x', body: { title: 5 } }, { ...good, id: 'y', kind: 'constructor' }];
  expect(fromRemote([...odd, good]).tasks!.map((row) => row.id)).toEqual(['t']);
});

/** An account that keeps the latest of each row, as supabase/schema.sql does, and a device that syncs with it. */
class Account {
  rows = new Map<string, RemoteRow & { seq: number }>();
  seq = 0;
  take(row: RemoteRow) {
    const key = `${row.kind}/${row.id}`;
    if (row.updated_at > (this.rows.get(key)?.updated_at ?? -1)) this.rows.set(key, { ...row, seq: ++this.seq });
  }
}
class Device {
  data: Data = emptyData();
  unsent: Written[] = [];
  seen = 0;
  constructor(public account: Account) {}
  save(rows: Rows, at: number) {
    const step = applyRows(this.data, rows, at);
    this.data = step.data;
    this.unsent.push(step.written);
  }
  sync() {
    for (const rows of this.unsent) for (const name of TABLES) for (const row of (rows[name] ?? []) as Row[]) this.account.take(toRemote(name, row));
    this.unsent = [];
    const changes = [...this.account.rows.values()].filter((row) => row.seq > this.seen).sort((a, b) => a.seq - b.seq);
    this.data = mergeRows(this.data, fromRemote(changes));
    this.seen = this.account.seq;
  }
  has = (id: string) => isTicked(this.data, this.data.habits.get(id)!, DAY);
}
const pair = () => {
  const account = new Account();
  const phone = new Device(account);
  const laptop = new Device(account);
  phone.save({ habits: [habit({ id: 'a' }), habit({ id: 'b' })], tasks: [task()] }, 1);
  phone.sync();
  laptop.sync();
  return { phone, laptop };
};
const tickOf = (id: string, done = true) => ({ ticks: [setTick({ ...habit({ id }), updatedAt: 0 }, DAY, done)] });
const plain = (data: Data) => TABLES.map((name) => live<Row>(data[name]).sort((a, b) => a.id.localeCompare(b.id)));

describe('two devices', () => {
  it('keep each other’s ticks when both were offline', () => {
    const { phone, laptop } = pair();
    phone.save(tickOf('a'), 10);
    laptop.save(tickOf('b'), 11);
    phone.sync();
    laptop.sync();
    phone.sync();
    for (const device of [phone, laptop]) expect([device.has('a'), device.has('b')]).toEqual([true, true]);
  });

  it('agree on the latest edit, whichever comes back online first', () => {
    for (const first of ['phone', 'laptop'] as const) {
      const both = pair();
      both.phone.save({ tasks: [task({ title: 'Typed at ten' })] }, 10);
      both.laptop.save({ tasks: [task({ title: 'Typed at eleven' })] }, 11);
      both[first].sync();
      both.phone.sync();
      both.laptop.sync();
      both.phone.sync();
      expect([both.phone, both.laptop].map((d) => d.data.tasks.get('t')!.title)).toEqual(['Typed at eleven', 'Typed at eleven']);
    }
  });

  it('pass on a delete, and an edit made after it', () => {
    const { phone, laptop } = pair();
    phone.save({ tasks: [{ ...task(), deleted: true }] }, 10);
    phone.sync();
    laptop.sync();
    expect(live(laptop.data.tasks)).toEqual([]);
    laptop.save({ tasks: [task({ title: 'Back again' })] }, 12);
    laptop.sync();
    phone.sync();
    expect(live(phone.data.tasks)[0]!.title).toBe('Back again');
  });

  it('end up the same after any mix of edits and syncs', () => {
    let seed = 11;
    const random = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    for (let round = 0; round < 200; round++) {
      const { phone, laptop } = pair();
      for (let i = 0; i < 30; i++) {
        const device = random(2) ? phone : laptop;
        const at = 10 + random(12); // often the same moment, and not in order
        const edit = random(4);
        if (edit === 0) device.sync();
        else if (edit === 1) device.save(tickOf(random(2) ? 'a' : 'b', !!random(2)), at);
        else if (edit === 2) device.save({ tasks: [task({ title: `Edit ${i}`, deleted: !random(4) })] }, at);
        else device.save({ tasks: [task({ id: `new${i}`, title: `New ${i}` })] }, at);
      }
      for (const device of [phone, laptop, phone, laptop]) device.sync();
      expect(plain(phone.data)).toEqual(plain(laptop.data));
    }
  });
});

it.each([
  ['123456', { token: '123456' }],
  [' 123 456 ', { token: '123456' }],
  ['12345678', { token: '12345678' }],
  ['https://x.supabase.co/auth/v1/verify?token=ab12cd&type=signup&redirect_to=http://localhost:3000', { token_hash: 'ab12cd', type: 'signup' }],
  ['https://x.supabase.co/auth/v1/verify?token=pkce_ab-12&type=magiclink', { token_hash: 'pkce_ab-12', type: 'magiclink' }],
  ['https://www.google.com/url?q=https%3A%2F%2Fx.supabase.co%2Fauth%2Fv1%2Fverify%3Ftoken%3Dab12%26type%3Demail', { token_hash: 'ab12', type: 'email' }],
  ['https://example.com', null], ['12345', null], ['hello', null], ['100%', null],
])('reads "%s"', (text, found) => expect(readCode(text)).toEqual(found));
