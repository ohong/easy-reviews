import { mkdir, mkdtemp, copyFile } from "node:fs/promises";
import { resolve } from "node:path";
import postcss from "postcss";
import { publicOrigin } from "../lib/public-origin.ts";
import tailwind from "@tailwindcss/postcss";

// Publish only files built in this run, never a source directory or an old build.
await mkdir("out", { recursive: true });
const dir = await mkdtemp("out/release-");
const result = await Bun.build({
  entrypoints: ["cloudflare/client.tsx"],
  outdir: dir,
  target: "browser",
  external: ["/street.webp", "/street-compact.webp"],
  minify: true,
  splitting: true,
  naming: "[name]-[hash].[ext]",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [
    {
      name: "static-browser",
      setup(build) {
        build.onResolve({ filter: /^(next\/navigation|@\/app\/actions|\.\.\/actions|\.\/tailored-review)$/ }, () => ({
          path: resolve("cloudflare/browser.tsx"),
        }));
        build.onResolve({ filter: /^next\/(link|image)$/ }, ({ path }) => ({
          path,
          namespace: "html",
        }));
        build.onLoad({ filter: /.*/, namespace: "html" }, ({ path }) => ({
          contents:
            path === "next/link"
              ? 'export default "a"'
              : 'export {Image as default} from "@/cloudflare/browser"',
          loader: "js",
          resolveDir: process.cwd(),
        }));
      },
    },
  ],
});
if (!result.success) throw new AggregateError(result.logs);
const output = (ext) =>
  result.outputs
    .find((file) => file.path.includes("/client-") && file.path.endsWith(ext))
    .path.split("/")
    .pop();
const css = await postcss([tailwind({ optimize: true })]).process(
  await Bun.file("app/globals.css").text(),
  { from: "app/globals.css" },
);
await Bun.write(dir + "/theme.css", css.css);
for (const file of [
  "easy-reviews.webp",
  "terms.html",
  "street.webp",
  "street-compact.webp",
  "neighborhood.webp",
]) {
  await copyFile("public/" + file, dir + "/" + file);
}
await copyFile("app/favicon.ico", dir + "/favicon.ico");
await Bun.write(dir + "/health", "ok");
await Bun.write(
  dir + "/_headers",
  "/*\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n",
);
await Bun.write(
  dir + "/index.html",
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Easy Reviews — Write a Google review</title>
<meta name="description" content="Rate your visit, choose what stood out, and edit a Google review in your own words.">
<meta property="og:title" content="Easy Reviews">
<meta property="og:description" content="Turn a few quick answers into a Google review in your own words.">
<meta property="og:image" content="${publicOrigin}/neighborhood.webp">
<meta name="theme-color" content="#fcf8ef">
<link rel="icon" href="/favicon.ico">
<link rel="stylesheet" href="/theme.css">
<link rel="stylesheet" href="/${output(".css")}">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,100..900;1,100..900&family=Geist:wght@100..900&display=swap">
<style>:root{--font-serif:Fraunces,Georgia,serif;--font-sans:Geist,Arial,sans-serif}#app{display:contents}</style>
</head>
<body class="flex min-h-svh flex-col">
<div id="app"><noscript>Please enable JavaScript to write a review.</noscript></div>
<script type="module" src="/${output(".js")}"></script>
</body>
</html>`,
);
console.log(dir);
