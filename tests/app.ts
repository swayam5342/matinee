/** Starts the built app (npm run build first) with a throwaway database and a fake TMDB. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import mongoose from "mongoose";
import { startFakeTmdb } from "./fake-tmdb";

const MONGO = process.env.TEST_MONGO ?? "mongodb://127.0.0.1:27018";

export async function startApp(port: number, tmdbPort: number) {
  const base = `http://localhost:${port}`;
  const dbName = `matinee_test_${process.pid}`;
  const env = {
    ...process.env,
    SITE_URL: base,
    MONGODB_URI: `${MONGO}/${dbName}`,
    TMDB_API_KEY: "test",
    TMDB_API_URL: `http://127.0.0.1:${tmdbPort}`,
    COUNTRY: "IN",
  };
  let tmdb = await startFakeTmdb(tmdbPort);
  const db = await mongoose.createConnection(env.MONGODB_URI).asPromise();
  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], { env, stdio: "inherit" });
  for (let i = 0; ; i++) {
    if (await fetch(`${base}/robots.txt`).then((r) => r.ok, () => false)) break;
    assert.ok(i < 100, "the app did not start");
    await new Promise((r) => setTimeout(r, 200));
  }

  return {
    base,
    db,
    env,
    mongo: MONGO,
    dbName,
    async call(path: string, method = "GET", data?: unknown, headers: Record<string, string> = {}) {
      const res = await fetch(`${base}/api${path}`, {
        method,
        headers: { ...headers, ...(data !== undefined && { "Content-Type": "application/json" }) },
        body: data === undefined ? undefined : JSON.stringify(data),
      });
      return { status: res.status, json: await res.json() };
    },
    async withoutTmdb(work: () => Promise<void>) {
      await new Promise((r) => (tmdb.closeAllConnections(), tmdb.close(r)));
      try {
        await work();
      } finally {
        tmdb = await startFakeTmdb(tmdbPort);
      }
    },
    async stop() {
      app.kill();
      tmdb.close();
      await db.dropDatabase();
      await db.close();
    },
  };
}
