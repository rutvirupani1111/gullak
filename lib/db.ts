// Neon Postgres access. Every shop-scoped read or write goes through withShop(), which opens a
// transaction and sets app.shop_id first, so row level security hides every other shop's rows.
// admin() is the narrow cross-shop path (owner auth, wallet across shops, demo clone, rollup, purge).
import "server-only";
import { Pool } from "@neondatabase/serverless";

export type Row = Record<string, any>;
export interface Q {
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  one<T = Row>(sql: string, params?: unknown[]): Promise<T | undefined>;
}

const g = globalThis as unknown as { __gkPool?: Pool; __gkSide?: Pool };
function makePool(max: number) {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  // a connection that waits more than 10 s for a free slot gives up with an error the page can retry, instead of hanging
  const p = new Pool({ connectionString: process.env.DATABASE_URL, max, connectionTimeoutMillis: 10_000 });
  // an idle connection dropped by the database (it sleeps when nobody plays) must not crash the whole server process
  p.on("error", (e: Error) => console.error("db: idle connection closed", e.message));
  return p;
}
function pool() {
  return (g.__gkPool ??= makePool(6));
}
/** A second, small pool for one-statement bookkeeping (rate limits, the abuse log) that runs while a shop
 *  transaction is open. Taking that second connection from the main pool could deadlock: six requests each
 *  holding one connection and all waiting for a seventh. */
function sidePool() {
  return (g.__gkSide ??= makePool(4));
}

async function run<T>(setup: (c: Q) => Promise<void>, fn: (q: Q) => Promise<T>, from: () => Pool = pool): Promise<T> {
  const c = await from().connect();
  let broken: Error | undefined;
  const q: Q = {
    async query<R>(sql: string, params: unknown[] = []) {
      return (await c.query(sql, params as unknown[])).rows as R[];
    },
    async one<R>(sql: string, params: unknown[] = []) {
      return (await c.query(sql, params as unknown[])).rows[0] as R | undefined;
    },
  };
  try {
    await c.query("begin");
    await setup(q);
    const out = await fn(q);
    await c.query("commit");
    return out;
  } catch (e) {
    // a connection that cannot even roll back is dead: it is thrown away rather than handed to the next request
    await c.query("rollback").catch((re) => {
      broken = re instanceof Error ? re : new Error(String(re));
    });
    throw e;
  } finally {
    // pg-pool destroys a client released with an error instead of reusing it
    (c as unknown as { release(err?: Error): void }).release(broken);
  }
}

export function withShop<T>(shopId: string, fn: (q: Q) => Promise<T>) {
  return run(async (q) => {
    await q.query("select set_config('app.shop_id', $1, true)", [shopId]);
  }, fn);
}

export function admin<T>(fn: (q: Q) => Promise<T>) {
  return run(async (q) => {
    await q.query("select set_config('app.bypass', 'on', true)");
  }, fn);
}

/** admin() on the side pool: for rate limits and logging that may run inside an open shop transaction. */
export function side<T>(fn: (q: Q) => Promise<T>) {
  return run(
    async (q) => {
      await q.query("select set_config('app.bypass', 'on', true)");
    },
    fn,
    sidePool,
  );
}

/** An id from an address is checked before it reaches SQL: "abc" as a uuid would be a 500, not the 404 it should be. */
export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    public hi: string,
    public en: string,
    public extra: Row = {},
  ) {
    super(code);
  }
}
