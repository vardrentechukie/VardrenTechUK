// Better Auth, replaced by an empty private auth store: no accounts, no temporary passwords, no devices.
const database = { all: async () => [], get: async (sql, params) => globalThis.__vardrenAuthGet?.(sql, params), run: async () => 0, transaction: async (work) => work(database) };
export async function getLocalAuth() { return { auth: { api: { getSession: async () => globalThis.__vardrenTestSession ?? null } }, database }; }
