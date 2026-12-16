const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
if (!account || !token) throw new Error("Missing Cloudflare deployment credentials");

// Only the default handler is a Worker entry point. The SQL export is for tests.
const build = await Bun.build({
  entrypoints: ["cloudflare/search/entry.ts"],
  target: "browser",
  format: "esm",
});
if (!build.success) throw new AggregateError(build.logs);
const form = new FormData();
form.set("metadata", JSON.stringify({
  main_module: "worker.mjs",
  compatibility_date: "2026-11-01",
  keep_bindings: ["secret_text", "d1", "ratelimit"],
}));
form.set("worker.mjs", new Blob([build.outputs[0]], {
  type: "application/javascript+module",
}), "worker.mjs");
const response = await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${account}/workers/scripts/easy-reviews-places`,
  { method: "PUT", headers: { Authorization: `Bearer ${token}` }, body: form },
);
const result = await response.json();
if (!response.ok || !result.success) throw new Error(JSON.stringify(result.errors));
console.log("Published autocomplete", result.result.id);
