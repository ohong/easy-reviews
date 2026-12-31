// Check the actual downloads, including the rendered PDF page. Requires Poppler
// and ZBar. Pass the link copied from the studio and one or more pairs of files.
import { $ } from "bun";
import { resolve } from "node:path";
import { strictEqual } from "node:assert";

const [expected, ...files] = process.argv.slice(2);
if (!expected || !files.some((f) => f.endsWith(".png")) || !files.some((f) => f.endsWith(".pdf"))) {
  throw new Error("Usage: bun run smoke:sign '<review link>' <sign.png> <sign.pdf> […]");
}
for (const file of files) {
  const path = resolve(file);
  const scan = file.endsWith(".pdf")
    ? $`pdftoppm -r 300 -singlefile -png ${path} | zbarimg -q --raw --nodbus -`
    : $`zbarimg -q --raw --nodbus ${path}`;
  const result = await scan.nothrow().quiet();
  if (result.exitCode !== 0) throw new Error(`Could not decode ${file}\n${result.stderr}`);
  strictEqual(result.text().trimEnd(), expected, `Unexpected QR destination in ${file}`);
  console.log(`✓ ${file}`);
}
