import "server-only";
import { Pool, type PoolClient } from "pg";
import { databaseTls } from "@/lib/local-auth/core";

/**
 * Database-level company isolation (ADR 0003).
 *
 * Request traffic for the tables in an enabled group runs as the Postgres role `vardren_app`, which cannot bypass row level
 * security, with `app.organization_id` set to the caller's company for that one transaction. The policies added by
 * 20261216020000_tenant_isolation_suite.sql then hide and refuse every other company's rows, even if a query in the code
 * forgets its organisation filter. Tables outside the enabled groups keep using the service-role client exactly as before.
 *
 * The client below speaks the same query-builder language the server already uses (from/select/eq/insert/…), so no
 * handler changes. It translates each call to one parameterised SQL statement and returns rows as Postgres' own JSON,
 * which is the same format the Supabase Data API returns.
 *
 * Switched on per group with VARDREN_DB_ISOLATION (for example "suite"); off by default, so deploying this changes nothing
 * until the migration has been applied and the variable is set. Unsetting the variable is the rollback.
 */

export const tableGroups = {
  suite: ["suite_records", "suite_record_history", "suite_counters", "employees", "employee_private"],
  evidence: ["evidence_items", "evidence_custody_events", "evidence_shares"],
} as const satisfies Record<string, readonly string[]>;
const functions: Record<string, { group: keyof typeof tableGroups; args: string[] }> = {
  suite_next_reference: { group: "suite", args: ["p_organization_id", "p_collection", "p_prefix"] },
};
export const ISOLATION_ROLE = "vardren_app";

export function enabledGroups(env: Record<string, string | undefined> = process.env): Set<keyof typeof tableGroups> {
  const asked = (env.VARDREN_DB_ISOLATION ?? "").split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
  return new Set(asked.filter((item): item is keyof typeof tableGroups => item in tableGroups));
}

type Result = { data: unknown; error: { message: string; code?: string } | null; count?: number | null };
type Runner = (sql: string, params: unknown[]) => Promise<{ rows: { r?: unknown; n?: string | number }[] }>;

const IDENT = /^[a-z_][a-z0-9_]*$/;
const ident = (name: string) => { if (!IDENT.test(name)) throw new Error(`Unsupported column name: ${name}`); return `"${name}"`; };
/** A column, or a JSON text path such as data->>dueAt as the server uses for JSON fields. */
function column(expression: string) {
  const json = expression.match(/^([a-z_][a-z0-9_]*)->>([A-Za-z0-9_]+)$/);
  if (json) return `${ident(json[1])}->>'${json[2]}'`;
  return ident(expression);
}
const columnsOf = (list: string) => list.split(",").map((item) => item.trim()).filter(Boolean);
function project(row: Record<string, unknown>, columns: string) {
  if (columns.trim() === "*") return row;
  return Object.fromEntries(columnsOf(columns).map((name) => { ident(name); return [name, row[name]]; }));
}

class TenantQuery implements PromiseLike<Result> {
  private where: string[] = [];
  private params: unknown[] = [];
  private action: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private payload: Record<string, unknown> | Record<string, unknown>[] | undefined;
  private columns = "*";
  private returning: string | null = null;
  private head = false;
  private counting = false;
  private orders: string[] = [];
  private max?: number;
  private skip?: number;
  private mode: "many" | "single" | "maybe" = "many";
  private conflict?: string;
  private ignoreDuplicates = false;

  constructor(private readonly table: string, private readonly run: Runner) { ident(table); }

  private param(value: unknown) {
    if (value !== null && typeof value === "object" && !Array.isArray(value)) throw new Error("Filtering on JSON objects is not supported here.");
    this.params.push(value);
    return `$${this.params.length}`;
  }

  select(columns = "*", options: { count?: "exact"; head?: boolean } = {}) {
    if (this.action === "select") { this.columns = columns; this.head = !!options.head; this.counting = !!options.count; }
    else this.returning = columns;
    return this;
  }
  insert(values: Record<string, unknown> | Record<string, unknown>[]) { this.action = "insert"; this.payload = values; return this; }
  update(values: Record<string, unknown>) { this.action = "update"; this.payload = values; return this; }
  upsert(values: Record<string, unknown> | Record<string, unknown>[], options: { onConflict?: string; ignoreDuplicates?: boolean } = {}) {
    this.action = "upsert"; this.payload = values; this.conflict = options.onConflict; this.ignoreDuplicates = !!options.ignoreDuplicates; return this;
  }
  delete() { this.action = "delete"; return this; }

  eq(name: string, value: unknown) { this.where.push(value === null ? `${column(name)} is null` : `${column(name)} = ${this.param(value)}`); return this; }
  neq(name: string, value: unknown) { this.where.push(`${column(name)} is distinct from ${this.param(value)}`); return this; }
  gt(name: string, value: unknown) { this.where.push(`${column(name)} > ${this.param(value)}`); return this; }
  gte(name: string, value: unknown) { this.where.push(`${column(name)} >= ${this.param(value)}`); return this; }
  lt(name: string, value: unknown) { this.where.push(`${column(name)} < ${this.param(value)}`); return this; }
  lte(name: string, value: unknown) { this.where.push(`${column(name)} <= ${this.param(value)}`); return this; }
  like(name: string, value: string) { this.where.push(`${column(name)} like ${this.param(value)}`); return this; }
  ilike(name: string, value: string) { this.where.push(`${column(name)} ilike ${this.param(value)}`); return this; }
  in(name: string, values: readonly unknown[]) { this.where.push(values.length ? `${column(name)} = any(${this.param([...values])})` : "false"); return this; }
  is(name: string, value: null | boolean) {
    if (value === null) this.where.push(`${column(name)} is null`);
    else this.where.push(`${column(name)} is ${value ? "true" : "false"}`);
    return this;
  }
  not(name: string, operator: string, value: unknown) {
    if (operator === "is" && value === null) this.where.push(`${column(name)} is not null`);
    else if (operator === "eq") this.where.push(`${column(name)} is distinct from ${this.param(value)}`);
    else throw new Error(`Unsupported not() operator: ${operator}`);
    return this;
  }
  /** The forms the server uses: "col.eq.value,col.ilike.%x%,col.is.null". */
  or(expression: string) {
    const parts = expression.split(",").map((part) => {
      const [name, operator, ...rest] = part.split(".");
      const value = rest.join(".");
      if (operator === "eq") return `${column(name)} = ${this.param(value)}`;
      if (operator === "ilike") return `${column(name)} ilike ${this.param(value)}`;
      if (operator === "is" && value === "null") return `${column(name)} is null`;
      throw new Error(`Unsupported or() clause: ${part}`);
    });
    this.where.push(`(${parts.join(" or ")})`);
    return this;
  }
  match(values: Record<string, unknown>) { for (const [name, value] of Object.entries(values)) this.eq(name, value); return this; }
  order(name: string, options: { ascending?: boolean; nullsFirst?: boolean } = {}) {
    const direction = options.ascending === false ? "desc" : "asc";
    const nulls = options.nullsFirst === undefined ? "" : options.nullsFirst ? " nulls first" : " nulls last";
    this.orders.push(`${column(name)} ${direction}${nulls}`);
    return this;
  }
  limit(count: number) { this.max = Math.max(0, Math.floor(count)); return this; }
  range(from: number, to: number) { this.skip = from; this.max = to - from + 1; return this; }
  single() { this.mode = "single"; return this; }
  maybeSingle() { this.mode = "maybe"; return this; }

  private filters() { return this.where.length ? ` where ${this.where.join(" and ")}` : ""; }

  private statement(): string {
    const table = `public.${ident(this.table)}`;
    if (this.action === "select") {
      if (this.head) return `select count(*) as n from ${table} t${this.filters()}`;
      const order = this.orders.length ? ` order by ${this.orders.join(", ")}` : "";
      const window = `${this.max !== undefined ? ` limit ${this.max}` : ""}${this.skip ? ` offset ${this.skip}` : ""}`;
      return `select to_jsonb(t) as r${this.counting ? ", count(*) over () as n" : ""} from ${table} t${this.filters()}${order}${window}`;
    }
    if (this.action === "delete") return `delete from ${table} t${this.filters()} returning to_jsonb(t) as r`;
    const rows = Array.isArray(this.payload) ? this.payload : [this.payload ?? {}];
    const keys = [...new Set(rows.flatMap((row) => Object.keys(row)))];
    if (!keys.length) throw new Error("Nothing to write.");
    const list = keys.map(ident).join(", ");
    // Postgres converts the JSON values to each column's type, as the Data API does. Columns left out keep their defaults.
    const source = `$${this.params.length + 1}::jsonb`;
    if (this.action === "update") {
      if (!this.where.length) throw new Error("Refusing to update without a filter.");
      return `update ${table} t set (${list}) = (select ${list} from jsonb_populate_record(null::${table}, ${source}))${this.filters()} returning to_jsonb(t) as r`;
    }
    const insert = `insert into ${table} as t (${list}) select ${list} from jsonb_populate_recordset(null::${table}, ${source})`;
    if (this.action === "insert") return `${insert} returning to_jsonb(t) as r`;
    const target = columnsOf(this.conflict ?? "id").map(ident).join(", ");
    const update = keys.filter((key) => !columnsOf(this.conflict ?? "id").includes(key)).map((key) => `${ident(key)} = excluded.${ident(key)}`).join(", ");
    return `${insert} on conflict (${target}) do ${this.ignoreDuplicates || !update ? "nothing" : `update set ${update}`} returning to_jsonb(t) as r`;
  }

  private async execute(): Promise<Result> {
    try {
      const sql = this.statement();
      const params = this.action === "insert" || this.action === "upsert" || this.action === "update"
        ? [...this.params, JSON.stringify(this.action === "update" ? this.payload : Array.isArray(this.payload) ? this.payload : [this.payload])]
        : this.params;
      const { rows } = await this.run(sql, params);
      if (this.head) return { data: null, error: null, count: Number(rows[0]?.n ?? 0) };
      const count = this.counting ? Number(rows[0]?.n ?? 0) : null;
      const shape = this.action === "select" ? this.columns : this.returning;
      const data = rows.map((row) => project(row.r as Record<string, unknown>, shape ?? "*"));
      if (this.mode === "single") return data.length === 1 ? { data: data[0], error: null, count } : { data: null, error: { message: data.length ? "More than one row returned" : "No rows returned", code: "PGRST116" }, count };
      if (this.mode === "maybe") return data.length > 1 ? { data: null, error: { message: "More than one row returned", code: "PGRST116" }, count } : { data: data[0] ?? null, error: null, count };
      return { data: this.action === "select" || this.returning !== null ? data : null, error: null, count };
    } catch (error) {
      const failure = error as { message?: string; code?: string };
      return { data: null, error: { message: failure.message ?? "Database error", code: failure.code } };
    }
  }

  then<A = Result, B = never>(resolve?: ((value: Result) => A | PromiseLike<A>) | null, reject?: ((reason: unknown) => B | PromiseLike<B>) | null) {
    return this.execute().then(resolve, reject);
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Runs one statement in its own transaction, as vardren_app, scoped to one company. */
export function tenantRunner(pool: Pick<Pool, "connect">, organizationId: string): Runner {
  if (!UUID.test(organizationId)) throw new Error("A company id is required for database isolation.");
  return async (sql, params) => {
    const client: PoolClient = await pool.connect();
    try {
      await client.query(`begin; set local role ${ISOLATION_ROLE}; select set_config('app.organization_id', '${organizationId}', true)`);
      const result = await client.query(sql, params);
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  };
}

export function tenantClient(run: Runner) {
  return {
    from: (table: string) => new TenantQuery(table, run),
    rpc: async (name: string, args: Record<string, unknown>): Promise<Result> => {
      const known = functions[name];
      if (!known) return { data: null, error: { message: `Function ${name} is not available here.` } };
      try {
        const { rows } = await run(`select to_jsonb(public.${ident(name)}(${known.args.map((_, i) => `$${i + 1}`).join(", ")})) as r`, known.args.map((key) => args[key]));
        return { data: rows[0]?.r ?? null, error: null };
      } catch (error) {
        const failure = error as { message?: string; code?: string };
        return { data: null, error: { message: failure.message ?? "Database error", code: failure.code } };
      }
    },
  };
}

/**
 * The client a request uses: tables in enabled groups go through the company-scoped connection, everything else through
 * the service-role client. With no groups enabled it returns the service-role client itself.
 */
export function scopedDatabase<T extends object>(service: T, organizationId: string, options: { groups?: Set<keyof typeof tableGroups>; pool?: Pick<Pool, "connect"> } = {}): T {
  const groups = options.groups ?? enabledGroups();
  if (!groups.size) return service;
  const pool = options.pool ?? isolationPool();
  if (!pool) return service;
  const tables = new Set<string>([...groups].flatMap((group) => [...tableGroups[group]]));
  const scoped = tenantClient(tenantRunner(pool, organizationId));
  const base = service as unknown as { from(table: string): unknown; rpc(name: string, args: Record<string, unknown>): unknown };
  return new Proxy(service, {
    get(target, property, receiver) {
      if (property === "from") return (table: string) => tables.has(table) ? scoped.from(table) : base.from(table);
      if (property === "rpc") return (name: string, args: Record<string, unknown>) => functions[name] && groups.has(functions[name].group) ? scoped.rpc(name, args) : base.rpc(name, args);
      return Reflect.get(target, property, receiver);
    },
  });
}

const cache = globalThis as typeof globalThis & { vardrenIsolationPool?: Pool | null };
/** One small pool for company-scoped work, on the same database as DATABASE_URL. */
export function isolationPool(): Pool | null {
  if (cache.vardrenIsolationPool !== undefined) return cache.vardrenIsolationPool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) { console.error("[isolation] VARDREN_DB_ISOLATION is set but DATABASE_URL is missing, so isolation is off."); return (cache.vardrenIsolationPool = null); }
  const url = new URL(connectionString);
  url.searchParams.delete("sslmode");
  const local = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  cache.vardrenIsolationPool = new Pool({ connectionString: url.toString(), max: Number(process.env.VARDREN_ISOLATION_POOL_SIZE ?? 5), idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000, ssl: local ? false : databaseTls(process.env.DATABASE_CA_CERT) });
  return cache.vardrenIsolationPool;
}

/** Start-up check: can this server act as vardren_app? Logs what to fix if not. */
export async function checkIsolation(pool: Pick<Pool, "connect"> | null = isolationPool()) {
  const groups = enabledGroups();
  if (!groups.size || !pool) return { enabled: false as const };
  try {
    const run = tenantRunner(pool, "00000000-0000-4000-8000-000000000000");
    const { rows } = await run("select current_user as r", []);
    if (rows[0]?.r !== ISOLATION_ROLE) throw new Error(`connected as ${String(rows[0]?.r)}`);
    return { enabled: true as const, groups: [...groups] };
  } catch (error) {
    return { enabled: false as const, problem: error instanceof Error ? error.message : String(error) };
  }
}
