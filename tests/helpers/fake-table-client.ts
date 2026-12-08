// In-memory stand-in for the Supabase query builder: tables of plain rows, the filters the folder and chat code uses
// (eq, is, in), order, range, insert, update, select, single/maybeSingle and rpc. Filters really filter, so a test
// asserts on the rows a route returns or writes instead of on the calls it made.

export type Row = Record<string, unknown>;

export interface FakeTables {
  tables: Record<string, Row[]>;
  rpcCalls: Array<{ name: string; args: Row }>;
  rpcResult: (_name: string, _args: Row) => { data: unknown; error: unknown };
  queries: Array<{ table: string; ops: Array<[string, ...unknown[]]> }>;
}

export function createFakeTables(tables: Record<string, Row[]> = {}): FakeTables {
  return {
    tables,
    rpcCalls: [],
    rpcResult: () => ({ data: 0, error: null }),
    queries: [],
  };
}

let nextId = 1;

export function fakeClient(state: FakeTables, user: { id: string } | null) {
  return {
    auth: { getUser: async () => ({ data: { user }, error: null }) },
    rpc: async (name: string, args: Row) => {
      state.rpcCalls.push({ name, args });
      return state.rpcResult(name, args);
    },
    from(table: string) {
      return tableQuery(state, table);
    },
  };
}

function tableQuery(state: FakeTables, table: string) {
  const ops: Array<[string, ...unknown[]]> = [];
  state.queries.push({ table, ops });
  const filters: Array<(_row: Row) => boolean> = [];
  let mode: 'select' | 'insert' | 'update' = 'select';
  let payload: Row[] = [];
  let patch: Row = {};
  let orderBy: { column: string; ascending: boolean } | null = null;
  let window: [number, number] | null = null;

  const rows = () => (state.tables[table] ??= []);

  const run = (): { data: Row[]; error: null; count: number } => {
    if (mode === 'insert') {
      const inserted = payload.map((r) => ({ id: `row-${nextId++}`, ...r }));
      rows().push(...inserted);
      return { data: inserted, error: null, count: inserted.length };
    }
    let matched = rows().filter((r) => filters.every((f) => f(r)));
    if (mode === 'update') {
      matched.forEach((r) => Object.assign(r, patch));
      return { data: matched.map((r) => ({ ...r })), error: null, count: matched.length };
    }
    if (orderBy) {
      const { column, ascending } = orderBy;
      matched = [...matched].sort((a, b) => String(a[column]).localeCompare(String(b[column])) * (ascending ? 1 : -1));
    }
    const total = matched.length;
    if (window) matched = matched.slice(window[0], window[1] + 1);
    return { data: matched.map((r) => ({ ...r })), error: null, count: total };
  };

  const chain = {
    select(columns?: string, options?: { count?: string }) {
      ops.push(['select', columns, options]);
      return chain;
    },
    insert(values: Row[] | Row) {
      ops.push(['insert', values]);
      mode = 'insert';
      payload = Array.isArray(values) ? values : [values];
      return chain;
    },
    update(values: Row) {
      ops.push(['update', values]);
      mode = 'update';
      patch = values;
      return chain;
    },
    eq(column: string, value: unknown) {
      ops.push(['eq', column, value]);
      filters.push((r) => r[column] === value);
      return chain;
    },
    is(column: string, value: null) {
      ops.push(['is', column, value]);
      filters.push((r) => (r[column] ?? null) === value);
      return chain;
    },
    in(column: string, values: unknown[]) {
      ops.push(['in', column, values]);
      filters.push((r) => values.includes(r[column]));
      return chain;
    },
    order(column: string, options?: { ascending?: boolean }) {
      ops.push(['order', column, options]);
      orderBy = { column, ascending: options?.ascending ?? true };
      return chain;
    },
    range(from: number, to: number) {
      ops.push(['range', from, to]);
      window = [from, to];
      return chain;
    },
    single() {
      ops.push(['single']);
      const { data } = run();
      return Promise.resolve(
        data.length === 1 ? { data: data[0], error: null } : { data: null, error: { code: 'PGRST116', message: 'no rows' } },
      );
    },
    maybeSingle() {
      ops.push(['maybeSingle']);
      const { data } = run();
      return Promise.resolve({ data: data[0] ?? null, error: null });
    },
    then<T>(resolve: (_value: { data: Row[]; error: null; count: number }) => T, reject?: (_reason: unknown) => T) {
      return Promise.resolve().then(run).then(resolve, reject);
    },
  };
  return chain;
}
