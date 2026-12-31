// Result and handoff behavior run against SQLite in tests/launch.mjs.
import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

describe("Result & handoff", () => {
  test("existing reviews retain their handoff status and start at revision zero", () => {
    const db = new Database(":memory:");
    try {
      const migration = (file: string) => readFileSync(new URL("../drizzle/" + file, import.meta.url), "utf8");
      db.exec(migration("0000_even_smasher.sql"));
      db.run("INSERT INTO businesses (place_id, name) VALUES ('demo', 'Demo')");
      const insert = db.prepare("INSERT INTO reviews (id, place_id, rating, answers, generated_text, final_text, posted) VALUES (?, 'demo', 5, '[]', 'text', 'text', ?)");
      insert.run("attempted", 1);
      insert.run("untouched", 0);
      db.exec(migration("0001_review_handoff.sql"));
      db.exec(migration("0002_review_idempotency.sql"));
      db.exec(migration("0003_review_text_revision.sql"));
      const rows = db.query("SELECT id, handoff_attempted, text_revision, final_text FROM reviews ORDER BY id");
      expect(rows.values()).toEqual([
        ["attempted", 1, 0, "text"],
        ["untouched", 0, 0, "text"],
      ]);
    } finally {
      db.close();
    }
  });
});
