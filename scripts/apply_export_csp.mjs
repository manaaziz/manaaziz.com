import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parse } from "parse5";

const checkOnly = process.argv.includes("--check");
const outputDirectory = path.resolve("out");
const files = (await readdir(outputDirectory, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && entry.name.endsWith(".html"));

if (files.length === 0) {
  throw new Error("No exported HTML files found for the Content Security Policy.");
}

function findTags(node, tagName) {
  return (node.childNodes || []).flatMap((child) => [
    ...(child.tagName === tagName ? [child] : []),
    ...findTags(child, tagName)
  ]);
}

function attribute(node, name) {
  return node.attrs.find((item) => item.name === name)?.value;
}

function policyFor(document) {
  // Next.js emits route-specific inline bootstrap scripts. Hash the text as
  // parsed by the browser so hydration works without allowing inline scripts globally.
  const hashes = new Set();
  for (const script of findTags(document, "script")) {
    if (attribute(script, "src") !== undefined) continue;
    const text = script.childNodes.map((node) => node.value).join("");
    if (text) hashes.add(`'sha256-${createHash("sha256").update(text).digest("base64")}'`);
  }

  const postHogAssets = "https://us-assets.i.posthog.com https://eu-assets.i.posthog.com";
  return [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-src 'none'",
    "form-action 'self' https://*.list-manage.com",
    `script-src 'self' 'wasm-unsafe-eval' ${postHogAssets} ${[...hashes].join(" ")}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob: https://api.mapbox.com",
    "worker-src 'self' blob:",
    [
      "connect-src 'self'",
      "https://api.mapbox.com https://events.mapbox.com",
      "https://ipapi.co https://ipwho.is https://freeipapi.com",
      "https://us.i.posthog.com https://eu.i.posthog.com",
      "https://us.posthog.com https://eu.posthog.com https://app.posthog.com",
      postHogAssets,
      "https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io"
    ].join(" ")
  ].join("; ");
}

for (const entry of files) {
  const file = path.join(entry.parentPath, entry.name);
  const html = await readFile(file, "utf8");
  const document = parse(html, { sourceCodeLocationInfo: true });
  const [head] = findTags(document, "head");
  const headStart = head?.sourceCodeLocation?.startTag.endOffset;
  if (!headStart) throw new Error(`Missing explicit head tag in ${file}`);

  // Keep the encoding declaration in the first 1024 bytes, even on pages
  // with a long list of hashes, while placing the policy before all resources.
  const firstTag = head.childNodes.find((node) => node.tagName);
  const insertAt = firstTag?.tagName === "meta" && attribute(firstTag, "charset")
    ? firstTag.sourceCodeLocation.endOffset
    : headStart;

  const policy = policyFor(document);
  const meta = `<meta http-equiv="Content-Security-Policy" content="${policy}">`;
  const existing = findTags(document, "meta").filter(
    (node) => attribute(node, "http-equiv")?.toLowerCase() === "content-security-policy"
  );
  const isCurrent = existing.length === 1 && html.startsWith(meta, insertAt);
  if (isCurrent) continue;

  if (checkOnly || existing.length > 0) {
    throw new Error(`Missing, stale, or duplicate Content Security Policy in ${file}`);
  }

  await writeFile(file, html.slice(0, insertAt) + meta + html.slice(insertAt));
}

console.log(`${checkOnly ? "Verified" : "Applied"} Content Security Policy on ${files.length} exported HTML files.`);
