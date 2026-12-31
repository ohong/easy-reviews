// Opt-in production browser checks. No live providers or system clipboard.
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { urls, WRITE_REVIEW_BASE } from "./support/fixtures";

const playwright =
  process.env.PLAYWRIGHT_MODULE ?? Bun.resolveSync("playwright-core", import.meta.dir);
const { chromium } = await import(playwright);
const dir = mkdtempSync(".next/launch-");
const dbPath = dir + "/reviews.db";
const host = "127.0.0.1";
const listener = Bun.listen({ hostname: host, port: 0, socket: { data() {} } });
const origin = `http://${host}:${listener.port}`;
listener.stop();
const server = Bun.spawn(
  ["node", "--import", "./tests/support/launch-providers.mjs", "scripts/start.mjs"],
  {
    env: {
      PATH: process.env.PATH,
      HOSTNAME: host,
      PORT: String(listener.port),
      DATABASE_URL: "file:" + dbPath,
      GOOGLE_API_KEY: "fixture",
      ANTHROPIC_API_KEY: "fixture",
      NEXT_TELEMETRY_DISABLED: "1",
    },
    stdout: "inherit",
    stderr: "inherit",
  },
);
let browser, page, db;

async function until(condition) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await condition()) return;
    await Bun.sleep(50);
  }
  throw new Error("Timed out waiting for " + condition);
}

beforeAll(async () => {
  await until(() =>
    fetch(origin + "/health").then(
      (r) => r.ok,
      () => false,
    ),
  );
  db = new Database(dbPath, { readwrite: true, create: false });
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
  db?.close();
  server.kill();
  await server.exited;
  rmSync(dir, { recursive: true });
});

beforeEach(async () => {
  page = await browser.newPage({ baseURL: origin, viewport: { width: 375, height: 812 } });
  page.setDefaultTimeout(5000);
  await page.context().route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith(origin + "/")) return route.continue();
    if (url.startsWith(WRITE_REVIEW_BASE)) return route.fulfill({ body: "Google review dialog" });
    return route.abort();
  });
  await page.addInitScript(() => {
    navigator.clipboard.writeText = async (text) => {
      window.copied = text;
    };
  });
});

afterEach(() => page?.close());

const button = (name) => page.getByRole("button", { name, exact: true });
const editor = () => page.getByRole("textbox", { name: "Your review" });
const row = (id) => db.query("SELECT * FROM reviews WHERE place_id = ?").get(id);

async function interview() {
  await button("5 stars, Excellent").click();
  await button("Latte").click();
  await button("Coffee").click();
  await button("Service").click();
  await button("Next").click();
  await page
    .getByRole("textbox", { name: "Anything else worth mentioning?" })
    .fill("The patio was quiet.");
  await button("See my draft").click();
  await page.getByRole("img", { name: "5 out of 5 stars" }).waitFor();
  const draft = await editor().inputValue();
  expect(draft).toContain("quiet");
  expect(draft.split(/\s+/).length).toBeWithin(40, 81);
  await page.getByText(/set your stars on Google/).waitFor();
  return draft;
}

async function handoff(id) {
  const popup = page.context().waitForEvent("page", { timeout: 5000 });
  await button("Copy & open Google Maps").click();
  const tab = await popup;
  expect(tab.url()).toBe(WRITE_REVIEW_BASE + id);
  await tab.close();
  await until(() => row(id)?.handoff_attempted === 1);
}

test("AC-E2E-1: pasted Maps link, confirmation, edited draft and Google handoff", async () => {
  const id = "ChIJBlueBottleCoffee-East";
  await page.goto("/");
  await page.getByRole("combobox").fill(urls.longPlace);
  await button("Continue").click();
  await page.getByText("1 East Street").waitFor();
  await button("Review this place").click();
  const draft = await interview();
  const edit = "I enjoyed my latte on the quiet patio.";
  await editor().fill(edit);
  await editor().press("Tab");
  await until(() => row(id).final_text === edit);
  await handoff(id);
  expect(await page.evaluate(() => window.copied)).toBe(edit);
  expect(row(id)).toMatchObject({ generated_text: draft, final_text: edit, rating: 5 });
  expect(JSON.parse(row(id).answers).at(-1).value).toBe("The patio was quiet.");

  expect(await button(/Shorter|Longer|More casual/).count()).toBe(0);
  await button("Rephrase").click();
  await button("Undo").waitFor();
  expect(await editor().inputValue()).not.toBe(edit);
  await button("Undo").click();
  expect(await editor().inputValue()).toBe(edit);
  await editor().fill("An edit after undoing a rewrite");
  await button("Reset").click();
  expect(await editor().inputValue()).toBe(draft);
  await until(() => row(id).final_text === draft);
  // One edit, one rephrase, Undo and Reset. Copying must not duplicate a save.
  expect(row(id).text_revision).toBe(4);
});

test("AC-E2E-2: QR skips confirmation, clipboard denial and save failure still allow handoff", async () => {
  const id = "ChIJBlueBottleCoffee-West";
  await page.goto("/review?placeId=" + id);
  await page.getByText("2 West Street").waitFor();
  expect(await button("Review this place").count()).toBe(0);
  const draft = await interview();
  db.run(
    "CREATE TRIGGER reject_save BEFORE UPDATE OF final_text ON reviews BEGIN SELECT RAISE(FAIL, 'offline'); END",
  );
  await page.evaluate(() => {
    navigator.clipboard.writeText = () =>
      new Promise((_, reject) => {
        window.denyCopy = reject;
      });
  });
  const edit = "My latte was excellent. I liked the quiet patio.";
  const failed = page.waitForRequest(
    (r) => r.url().startsWith(origin + "/") && r.method() === "POST" && !!r.postData()?.includes(edit),
  );
  await editor().fill(edit);
  await handoff(id);
  await page.evaluate(() => window.denyCopy(new DOMException("Denied", "NotAllowedError")));
  await page.getByText("Copy the selected text manually.").waitFor();
  expect(await editor().evaluate((el) => el.value.slice(el.selectionStart, el.selectionEnd))).toBe(
    edit,
  );
  expect(await page.getByRole("link", { name: "Open Google Maps" }).getAttribute("href")).toBe(
    WRITE_REVIEW_BASE + id,
  );
  expect(row(id).final_text).toBe(draft);
  await page.getByRole("alert").filter({ hasText: /saved/ }).waitFor();
  db.run("DROP TRIGGER reject_save");
  const retry = button("Retry save");
  const retryText = "My latte was excellent, and I liked the quiet patio.";
  const latest = "I enjoyed an excellent latte on the quiet patio.";
  await editor().fill(retryText);
  await page.context().route(
    page.url(),
    async (route) => {
      const response = await route.fetch();
      expect(row(id)).toMatchObject({ final_text: retryText, text_revision: 2 });
      // The response removes the focused Retry button without a second click.
      await editor().fill(latest);
      await retry.focus();
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await retry.click();
  await retry.waitFor({ state: "hidden" });
  await until(() => row(id).final_text === latest);
  // Replay the original edit as if its upload finished after the retry.
  const late = await page.request.fetch(await failed);
  expect(late.ok()).toBe(true);
  expect(row(id)).toMatchObject({
    generated_text: draft,
    final_text: latest,
    handoff_attempted: 1,
    text_revision: 3,
  });
});

test("AC-QR: select a branch by address and decode its downloaded PNG", async () => {
  const target =
    "https://easy-reviews.ohong.workers.dev/review/manual?name=Blue+Bottle+Coffee&placeId=ChIJBlueBottleCoffee-West";
  await page.goto("/for-business");
  const search = page.getByRole("combobox");
  await search.fill("Blue Bottle");
  const options = page.getByRole("listbox", { name: "Businesses" }).getByRole("option");
  await options.first().waitFor();
  expect(await options.allInnerTexts()).toEqual([
    "Blue Bottle Coffee\n1 East Street",
    "Blue Bottle Coffee\n2 West Street",
  ]);
  await search.press("ArrowUp");
  await search.press("Enter");
  await button("Copy link").click();
  expect(await page.evaluate(() => window.copied)).toBe(target);
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download QR code as PNG" }).click();
  const png = readFileSync(await (await download).path(), "base64");
  const decoded = await page.evaluate(async (data) => {
    const img = new Image();
    img.src = "data:image/png;base64," + data;
    await img.decode();
    const [code] = await new BarcodeDetector({ formats: ["qr_code"] }).detect(img);
    return { url: code.rawValue, width: img.naturalWidth, height: img.naturalHeight };
  }, png);
  expect(decoded).toEqual({ url: target, width: 640, height: 640 });
});
