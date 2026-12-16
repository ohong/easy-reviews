import { expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { reserve } from "../cloudflare/search/worker";

test("autocomplete stops at 5,000 upstream calls and reopens in a new month", async () => {
  const db = new Database(":memory:");
  try {
    db.run(await Bun.file(new URL("../cloudflare/search/schema.sql", import.meta.url)).text());
    const attempt = db.query(reserve);
    expect(attempt.get("2026-12")).toEqual({ requests: 1 });
    db.run("UPDATE autocomplete_usage SET requests = 4999");
    expect(attempt.get("2026-12")).toEqual({ requests: 5000 });
    expect(attempt.get("2026-12")).toBeNull();
    expect(attempt.get("2027-01")).toEqual({ requests: 1 });
    expect(attempt.get("2026-12")).toBeNull();
  } finally {
    db.close();
  }
});
