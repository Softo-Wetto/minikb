import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

function source(path: string) {
  return readFileSync(new URL(path, import.meta.url), "utf8");
}

test("deduplicates authenticated user reads within one server render", () => {
  const server = source("./pocketbase/server.ts");

  assert.match(server, /import \{ cache \} from "react"/);
  assert.match(server, /export const getServerAuth = cache\(/);
  assert.match(server, /export const getServerUser = cache\(/);
  assert.match(server, /api\/collections\/users\/records/);
});

test("routes collection loaders through the behavioral concurrency harness", () => {
  for (const path of [
    "../app/page.tsx",
    "../app/articles/page.tsx",
    "../app/assets/page.tsx",
    "../app/companies/page.tsx",
    "./article-folders.ts",
  ]) {
    assert.match(source(path), /(?:run|settle)Concurrent\(\s*\[/, path);
  }
});

test("routes detail and editor loaders through the behavioral concurrency harness", () => {
  for (const path of [
    "../app/articles/[id]/page.tsx",
    "../app/articles/new/page.tsx",
    "../app/articles/[id]/edit/page.tsx",
    "../app/assets/[id]/page.tsx",
    "../app/assets/[id]/edit/page.tsx",
    "../app/companies/[id]/page.tsx",
  ]) {
    assert.match(source(path), /(?:run|settle)Concurrent\(\s*\[/, path);
  }
});

test("keeps article editor folder failures fatal", () => {
  const articleEdit = source("../app/articles/[id]/edit/page.tsx");

  assert.match(
    articleEdit,
    /if \(folderOptionsResult\.status === "rejected"\) \{\s*throw folderOptionsResult\.reason;\s*\}/,
  );
});

test("preserves the app shell during optimized internal navigation", () => {
  const palette = source("../components/command-palette.tsx");
  const sidebar = source("../components/app-sidebar.tsx");

  assert.match(palette, /useRouter/);
  assert.match(palette, /runGuardedNavigation\(\(\) => router\.push\(/);
  assert.doesNotMatch(palette, /window\.location\.href =/);
  assert.match(
    sidebar,
    /const href = companyWorkspaceHref\(clientId, item\.section\);[\s\S]*?<Link\s+key=\{item\.section\}\s+href=\{href\}/,
  );
});

test("programmatic navigation runs only when unsaved-change guards allow it", async () => {
  const navigation = await import("./guarded-navigation.ts");
  assert.equal(typeof navigation.runGuardedNavigation, "function");
  assert.equal(typeof navigation.PROGRAMMATIC_NAVIGATION_EVENT, "string");

  const cancelledTarget = new EventTarget();
  cancelledTarget.addEventListener(
    navigation.PROGRAMMATIC_NAVIGATION_EVENT,
    (event) => event.preventDefault(),
  );
  let cancelledCalls = 0;
  const cancelled = navigation.runGuardedNavigation(
    () => {
      cancelledCalls += 1;
    },
    cancelledTarget,
  );

  assert.equal(cancelled, false);
  assert.equal(cancelledCalls, 0);

  const allowedTarget = new EventTarget();
  let allowedCalls = 0;
  const allowed = navigation.runGuardedNavigation(
    () => {
      allowedCalls += 1;
    },
    allowedTarget,
  );

  assert.equal(allowed, true);
  assert.equal(allowedCalls, 1);
});

test("a guard that holds a navigation back can run it once the person agrees", async () => {
  const navigation = await import("./guarded-navigation.ts");
  const target = new EventTarget();
  let held: (() => void) | undefined;
  target.addEventListener(navigation.PROGRAMMATIC_NAVIGATION_EVENT, (event) => {
    event.preventDefault();
    held = (event as CustomEvent<{ proceed: () => void }>).detail.proceed;
  });

  let calls = 0;
  assert.equal(navigation.runGuardedNavigation(() => { calls += 1; }, target), false);
  assert.equal(calls, 0);
  held?.();
  assert.equal(calls, 1);
});

test("shows immediate route loading feedback", () => {
  const loading = source("../app/loading.tsx");
  const css = source("../app/globals.css");
  assert.match(loading, /role="status"/);
  assert.match(loading, /className="skeleton/);
  assert.match(css, /\.skeleton::after\s*\{[^}]*animation:\s*shimmer/);
  assert.match(css, /prefers-reduced-motion[\s\S]*\.skeleton::after[\s\S]*?animation:\s*none !important/);
});

test("uses client routing after successful record saves", () => {
  for (const path of [
    "../components/new-article-form.tsx",
    "../components/edit-article-form.tsx",
    "../components/asset-form.tsx",
  ]) {
    const form = source(path);
    assert.match(form, /useRouter/);
    assert.doesNotMatch(form, /window\.location\.href = `\/(?:articles|assets)/);
  }
});

test("loads pages ahead of time only for links someone is about to open", () => {
  const components = new URL("../", import.meta.url);
  const files = readdirSync(components, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".tsx") && !file.endsWith("app-link.tsx"));

  // next/link preloads every link on screen, which tripped the site's rate limit.
  for (const file of files) {
    assert.doesNotMatch(readFileSync(new URL(file.replaceAll("\\", "/"), components), "utf8"), /from "next\/link"/, file);
  }
  assert.match(source("../components/app-link.tsx"), /prefetch=\{prefetch \?\? wanted\}/);
});

test("runs the server next to the database", () => {
  assert.match(source("../../wrangler.jsonc"), /"placement":\s*\{\s*"region":\s*"aws:eu-central-1"/);
});

test("clears pages loaded ahead of time before showing a saved record", () => {
  for (const path of ["new-article-form", "edit-article-form", "asset-form", "company-form", "delete-article-button"]) {
    const form = source(`../components/${path}.tsx`);
    const pushes = form.match(/router\.push\(/g)?.length ?? 0;
    assert.ok(pushes > 0, path);
    assert.equal(form.match(/router\.refresh\(\);\s*router\.push\(/g)?.length, pushes, path);
  }
});

test("a connection problem doesn't sign anyone out", () => {
  const server = source("./pocketbase/server.ts");
  assert.match(server, /if \(status && status < 500 && status !== 429\) return null;\s*if \(attempt === 2\) throw error;/);
});

test("browsers may keep the scripts and styles between visits", () => {
  const headers = source("../../public/_headers");

  assert.match(headers, /^\/_next\/static\/\*\r?\n\s+Cache-Control: public,max-age=31536000,immutable\s*$/m);
  // Cloudflare joins the values of every matching rule, so a broad one would undo it.
  assert.doesNotMatch(headers, /^\/\*\s*$/m);
});
