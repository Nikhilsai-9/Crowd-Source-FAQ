// SQLite is no longer used - these are no-op stubs for backwards compatibility
// All database operations now use MongoDB exclusively

let db = null;

function getSQLiteDb() {
  return {
    all: async () => [],
    get: async () => null,
    run: async () => ({ lastID: null, changes: 0 }),
    exec: async () => {}
  };
}

function connectSQLite() {
  return Promise.resolve();
}

function closeSQLite() {
  return Promise.resolve();
}

module.exports = {
  getSQLiteDb,
  connectSQLite,
  closeSQLite
};
