import { existsSync, symlinkSync } from "node:fs";
import { resolve } from "node:path";
import nextEnv from "@next/env";

if (!existsSync(".next/standalone/server.js")) {
  throw new Error("Run `bun run build` before `bun run start`.");
}

// Next leaves these assets out of the standalone build. Reuse the local files.
for (const assets of ["public", ".next/static"]) {
  const target = `.next/standalone/${assets}`;
  if (!existsSync(target)) symlinkSync(resolve(assets), target, "junction");
}

// The generated server changes its working directory before opening SQLite.
process.env.NODE_ENV = "production";
nextEnv.loadEnvConfig(process.cwd());
const database = (process.env.DATABASE_URL ?? "file:./data/app.db").replace(/^file:/, "");
if (database && database !== ":memory:") process.env.DATABASE_URL = "file:" + resolve(database);

await import("../.next/standalone/server.js");
