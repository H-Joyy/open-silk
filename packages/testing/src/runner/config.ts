// @bizcity-layer T testing
// Copyright (c) 2026 Johnny Chu (Chu Hoàng Anh) / BizCity. GPL-2.0-or-later. See LICENSE.
// [2026-12-13 02:18 PM Johnny Chu - Chu Hoàng Anh] PHASE-007 ATR-01 — cấu hình khai báo của app (bizcity.test.json): chỉ dữ liệu, không hook mã; thiếu / sai ⇒ dừng
import { readFileSync } from 'node:fs';
import path from 'node:path';

/** A test file left out on purpose, with the reason. Exclusions are recorded in the plan, never silent. */
export interface Excluded { file: string; reason: string }
/** Skipped or todo cases the app accepts in one file, and why. Anything not listed blocks a full PASS. */
export interface AllowedSkip { file: string; max: number; reason: string }
// [2026-12-18 01:49 PM Johnny Chu - Chu Hoàng Anh] ONE-SILK ATM-3 — đường dẫn khai báo không thể làm hỏng test (tài liệu), kèm lý do; chỉ dùng cho đề xuất chọn bóng
/** A path whose change cannot break a test (documentation), with the reason. Used only by the shadow proposal. */
export interface ShadowIgnore { path: string; reason: string }
/** How each batch gets its own test database. */
export interface DatabaseConfig {
  /** Environment variable that receives the batch database URL. */
  env: string;
  /** Database name prefix; must contain "test". */
  prefix: string;
  /** Hosts, besides local ones, where the runner may create and drop databases. */
  allowHosts: string[];
  connectionsPerWorker: number;
}

/**
 * App adapter configuration of the test runner (`bizcity.test.json`).
 * @bizcity-role TST CTR
 */
export interface RunnerConfig {
  repo: string;
  runner: 'vitest' | 'node-test';
  /** Folder the runner command runs in, relative to the config file. */
  dir: string;
  roots: string[];
  suffix: string[];
  exclude: Excluded[];
  /** Path prefixes (relative to `dir`) that run one at a time, after everything else. */
  serial: string[];
  batchSize: number;
  /** Run the first batch alone so migrations create cluster-wide roles before workers fan out. */
  warmup: boolean;
  command: string[];
  env: Record<string, string>;
  database?: DatabaseConfig;
  timeoutMs: number;
  totalTimeoutMs: number;
  memoryMbPerWorker: number;
  allowSkips: AllowedSkip[];
  /** Repo-relative paths (\`dir/\` prefix, \`*.ext\` suffix or exact file) that \`--shadow-since\` may treat as not affecting tests. */
  shadowIgnore: ShadowIgnore[];
}

const DEFAULT_COMMAND: Record<RunnerConfig['runner'], string[]> = { vitest: ['npx', '--no-install', 'vitest'], 'node-test': ['node', '--test'] };
const fail = (message: string): never => { throw new Error(`bizcity.test.json: ${message}`); };
const inside = (value: string): boolean => !path.isAbsolute(value) && !value.split(/[\\/]/).includes('..');

function checkDatabase(db: Partial<DatabaseConfig> | undefined): DatabaseConfig | undefined {
  if (!db) return undefined;
  if (!db.env || !/^[A-Z][A-Z0-9_]*$/.test(db.env)) fail('database.env must be an environment variable name');
  if (!db.prefix || !/^[a-z][a-z0-9_]*$/.test(db.prefix) || !db.prefix.includes('test')) fail('database.prefix must be lowercase and contain "test"');
  return { env: db.env!, prefix: db.prefix!, allowHosts: db.allowHosts ?? [], connectionsPerWorker: db.connectionsPerWorker ?? 20 };
}

// mã, cấu hình gói, khoá phụ thuộc, migration và Silk luôn có thể đổi kết quả test: không được khai là "không ảnh hưởng"
const RISKY = /(\.(m?[jt]sx?|c[jt]s|sql|json|lock|ya?ml|toml|sh|ps1)$)|(^|\/)(package\.json|pnpm-lock\.yaml|package-lock\.json|yarn\.lock)$/;
const patternOk = (p: string): boolean => (p.startsWith('*') ? /^\*\.[A-Za-z0-9]+$/.test(p) && !RISKY.test(`x${p.slice(1)}`) : !RISKY.test(p));

function ignoreOk(i: ShadowIgnore, roots: string[]): boolean {
  if (!i?.path || !i.reason || !inside(i.path)) return false;
  const p = i.path.replace(/\\/g, '/');
  if (!patternOk(p)) return false;
  if (p === '/' || p.startsWith('docs/silk/')) return false; // Silk đổi luôn được xét trước tệp bị bỏ qua
  return !roots.some((r) => p.startsWith(`${r.replace(/\/+$/, '')}/`));
}

const sizeOk = (n: number): boolean => Number.isInteger(n) && n >= 1 && n <= 200;

function checkShape(c: RunnerConfig): void {
  const rules: [boolean, string][] = [
    [/^[a-z][a-z0-9-]{1,49}$/.test(c.repo), 'repo must be a slug'],
    [c.runner in DEFAULT_COMMAND, 'runner must be "vitest" or "node-test"'],
    [c.roots.length > 0 && [c.dir, ...c.roots].every(inside), 'dir and roots must be relative paths inside the app'],
    [c.exclude.every((e) => !!e.file && !!e.reason), 'every exclude needs a file and a reason'],
    [c.allowSkips.every((s) => !!s.file && !!s.reason && s.max > 0), 'every allowSkips entry needs a file, max and reason'],
    [sizeOk(c.batchSize), 'batchSize must be 1…200'],
    [c.shadowIgnore.every((i) => ignoreOk(i, c.roots)), 'every shadowIgnore entry needs a path and a reason; code, package files, lockfiles, the Silk folder and test roots cannot be ignored'],
  ];
  const broken = rules.find(([holds]) => !holds);
  if (broken) fail(broken[1]);
}

const DEFAULTS = {
  repo: '', runner: 'node-test' as RunnerConfig['runner'], dir: '.', roots: ['test'], suffix: ['.test.ts', '.test.mjs', '.test.js'],
  exclude: [] as Excluded[], serial: [] as string[], batchSize: 40, warmup: false, env: {} as Record<string, string>,
  timeoutMs: 45 * 60_000, totalTimeoutMs: 6 * 60 * 60_000, memoryMbPerWorker: 1024, allowSkips: [] as AllowedSkip[], shadowIgnore: [] as ShadowIgnore[],
};

/**
 * Read `bizcity.test.json` and fill defaults; throws on anything the runner cannot run safely.
 * @bizcity-role TST
 * @bizcity-use Khi cần nạp cấu hình bộ chạy test (bizcity.test.json) của một app trước khi lập kế hoạch.
 */
export function loadConfig(file: string): RunnerConfig {
  const raw = JSON.parse(readFileSync(file, 'utf8')) as Partial<RunnerConfig>;
  const merged = { ...DEFAULTS, ...raw };
  const config: RunnerConfig = {
    ...merged,
    // node:test chạy mỗi tệp một mẻ: danh tính từng tệp lấy được từ chính lượt của nó, không cần reporter riêng
    batchSize: merged.runner === 'node-test' ? 1 : merged.batchSize,
    command: raw.command ?? DEFAULT_COMMAND[merged.runner] ?? [],
  };
  delete config.database;
  const database = checkDatabase(raw.database);
  checkShape(config);
  return database ? { ...config, database } : config;
}
