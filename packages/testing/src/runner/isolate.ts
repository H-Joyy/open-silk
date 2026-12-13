// @bizcity-layer T testing
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-13 02:19 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 ATR-02 — cách ly CSDL: mỗi mẻ một CSDL mang dấu riêng của lượt; chỉ xoá thứ mang đúng dấu đó; không bao giờ lùi về DATABASE_URL
import pg from 'pg';

const LOCAL = ['localhost', '127.0.0.1', '::1', '[::1]'];
const MAX_NAME = 38; // test của app còn nối đuôi vào tên CSDL của mẻ (…_ctl, …_kp_<giờ>); PostgreSQL cắt ở 63

/**
 * Check the admin URL the runner may create and drop databases on. Only `TEST_DATABASE_URL`, only local or allow-listed hosts.
 * @bizcity-role TST SEC
 * @bizcity-use Khi cần chặn chạy test nhầm vào cơ sở dữ liệu sản xuất (production database guard).
 */
export function adminUrl(env: NodeJS.ProcessEnv, allowHosts: string[]): string {
  const raw = env.TEST_DATABASE_URL;
  if (!raw) throw new Error('isolation: TEST_DATABASE_URL is not set (DATABASE_URL is never used)');
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error('isolation: TEST_DATABASE_URL is not a URL'); }
  if (!/^postgres(ql)?:$/.test(url.protocol)) throw new Error('isolation: TEST_DATABASE_URL must be a postgres URL');
  // host / hostaddr trong query ghi đè host của URL khi nối ⇒ không nhận
  if (url.searchParams.has('host') || url.searchParams.has('hostaddr')) throw new Error('isolation: host in the query string is not accepted');
  if (![...LOCAL, ...allowHosts].includes(url.hostname)) throw new Error(`isolation: host "${url.hostname}" is not local and not in database.allowHosts`);
  return raw;
}

/** Run-and-batch token that marks every database this batch owns. */
export const batchToken = (runId: string, batch: number): string => `r${runId.slice(-6)}b${batch}`;

/**
 * Database name of a batch: `<prefix>_<token>`, containing "test" and short enough for app suffixes.
 * @bizcity-role TST
 */
export function batchDbName(prefix: string, token: string): string {
  const name = `${prefix}_${token}`;
  if (!name.includes('test') || name.length > MAX_NAME || !/^[a-z][a-z0-9_]*$/.test(name)) {
    throw new Error(`isolation: database name "${name}" must contain "test" and be at most ${MAX_NAME} characters`);
  }
  return name;
}

/**
 * Whether a database carries the batch token between underscores, so it was made for this batch.
 * @bizcity-role TST
 */
export const ownedBy = (datname: string, token: string): boolean => new RegExp(`(^|_)${token}(_|$)`).test(datname);

/** URL of another database on the same server. */
export function urlFor(admin: string, name: string): string {
  const u = new URL(admin); u.pathname = `/${name}`;
  return u.toString();
}

async function withClient<T>(url: string, fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try { return await fn(c); } finally { await c.end(); }
}

const names = async (c: pg.Client, token: string): Promise<string[]> =>
  (await c.query<{ datname: string }>('SELECT datname FROM pg_database WHERE NOT datistemplate')).rows.map((r) => r.datname).filter((n) => ownedBy(n, token));

// CREATE / DROP DATABASE không nhận tham số: tên được trích dẫn ở phía PostgreSQL bằng format(%I)
async function ddl(c: pg.Client, template: string, name: string): Promise<void> {
  const q = await c.query<{ q: string }>('SELECT format($1, $2::text) AS q', [template, name]);
  await c.query(q.rows[0]!.q);
}

async function createWithRetry(c: pg.Client, name: string): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try { await ddl(c, 'CREATE DATABASE %I', name); return; } catch (e) {
      if ((e as { code?: string }).code !== '55006' || attempt >= 20) throw e; // template1 đang bận
      await new Promise((ok) => setTimeout(ok, Math.min(1500, 100 * attempt)));
    }
  }
}

/**
 * Create the database of one batch. Refuses when anything with its token already exists.
 * @bizcity-role TST
 */
export async function createBatchDb(admin: string, name: string, token: string): Promise<void> {
  await withClient(admin, async (c) => {
    const taken = await names(c, token);
    if (taken.length) throw new Error(`isolation: ${taken.join(', ')} already exists; the runner will not reuse or drop it`);
    await createWithRetry(c, name);
  });
}

/**
 * Drop the databases that carry the batch token (the batch database and what its tests derived from it).
 * @bizcity-role TST
 * @bizcity-use Khi cần dọn cơ sở dữ liệu test (cleanup) của đúng một mẻ, không đụng của lượt khác.
 */
export async function dropOwned(admin: string, token: string): Promise<{ dropped: string[]; left: string[] }> {
  return withClient(admin, async (c) => {
    const dropped: string[] = [];
    for (const n of await names(c, token)) {
      try { await ddl(c, 'DROP DATABASE IF EXISTS %I WITH (FORCE)', n); dropped.push(n); } catch { /* còn lại sẽ nằm trong `left` */ }
    }
    return { dropped, left: await names(c, token) };
  });
}

// [2026-12-13 07:09 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 ATR-02 — dọn CSDL mồ côi của một lượt bị giết cứng; không đụng CSDL đang có kết nối
/**
 * Drop the databases a killed run left behind. Databases that still have connections are kept and reported.
 * @bizcity-role TST
 * @bizcity-use Khi cần dọn cơ sở dữ liệu test mồ côi (orphan databases) sau khi bộ chạy bị tắt ngang.
 */
export async function dropRun(admin: string, runId: string): Promise<{ dropped: string[]; busy: string[] }> {
  const token = `r${runId.slice(-6)}b[0-9]+`;
  if (!/^[0-9a-f]{6}$/.test(runId.slice(-6))) throw new Error(`clean: "${runId}" is not a run id`);
  return withClient(admin, async (c) => {
    const dropped: string[] = []; const busy: string[] = [];
    for (const n of await names(c, token)) {
      // không FORCE: còn ai đang nối ⇒ PostgreSQL từ chối (55006) ⇒ giữ nguyên
      try { await ddl(c, 'DROP DATABASE IF EXISTS %I', n); dropped.push(n); } catch (e) {
        if ((e as { code?: string }).code !== '55006') throw e;
        busy.push(n);
      }
    }
    return { dropped, busy };
  });
}

/** Connections still free on the test server, keeping a reserve for people and provisioning. */
export async function freeConnections(admin: string): Promise<number> {
  return withClient(admin, async (c) => {
    const r = await c.query<{ free: string }>("SELECT current_setting('max_connections')::int - (SELECT count(*) FROM pg_stat_activity)::int - 10 AS free");
    return Number(r.rows[0]!.free);
  });
}

/**
 * Hold a server-wide advisory lock while `fn` runs, so two runs never execute their serial batches at once on one server.
 * @bizcity-role TST
 */
export async function withServerLock<T>(admin: string, fn: () => Promise<T>): Promise<T> {
  return withClient(admin, async (c) => {
    await c.query("SELECT pg_advisory_lock(hashtext('bizcity-test:exclusive'))");
    return fn(); // đóng kết nối là nhả khoá
  });
}
