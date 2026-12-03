// §5 Result & handoff (WS-D). URL builder covered in review-generation.test.ts;
// these cover the result screen behaviour + DB side-effects.
import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

describe("Result & handoff", () => {
  test.todo("AC-OUT-1: editable textarea pre-filled; edits update final_text, generated_text preserved", () => {});
  test.todo("AC-OUT-2: suggested stars == Q1 rating, advisory copy only", () => {});
  test.todo("AC-OUT-3: CTA copies current textarea text + opens writereview?placeid=<resolved id>", () => {});
  test("the handoff migration preserves previously attempted and untouched reviews", () => {
    const db = new Database(":memory:");
    try {
      const migration = (file: string) => readFileSync(new URL("../drizzle/" + file, import.meta.url), "utf8");
      db.exec(migration("0000_even_smasher.sql"));
      db.run("INSERT INTO businesses (place_id, name) VALUES ('demo', 'Demo')");
      const insert = db.prepare("INSERT INTO reviews (id, place_id, rating, answers, generated_text, final_text, posted) VALUES (?, 'demo', 5, '[]', 'text', 'text', ?)");
      insert.run("attempted", 1);
      insert.run("untouched", 0);
      db.exec(migration("0001_review_handoff.sql"));
      expect(db.query("SELECT id, handoff_attempted FROM reviews ORDER BY id").values()).toEqual([
        ["attempted", 1], ["untouched", 0],
      ]);
    } finally {
      db.close();
    }
  });
  test.todo("AC-OUT-5: clipboard-unsupported fallback message shown, link still available", () => {});
  test.todo("AC-OUT-6: refine chips adjust draft within bounds; Reset restores original", () => {});
});
