import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInThisContext } from "node:vm";
import test from "node:test";
import React from "react";
import ts from "typescript";
import * as workspace from "./client-workspace.ts";
import { PROGRAMMATIC_NAVIGATION_EVENT } from "./guarded-navigation.ts";

import {
  getCompanyIconSources,
  getCompanyWebsiteHostname,
} from "./company-branding.ts";
import {
  companyWorkspaceHref,
  normalizeClientView,
} from "./client-workspace.ts";

test("derives privacy-safe icon candidates from a company website", () => {
  assert.deepEqual(getCompanyIconSources("www.example.com/support"), [
    "https://www.example.com/favicon.ico",
    "https://www.example.com/apple-touch-icon.png",
  ]);
  assert.equal(getCompanyWebsiteHostname("https://www.example.com/support"), "example.com");
});

test("does not create icon requests for malformed or unsupported websites", () => {
  assert.deepEqual(getCompanyIconSources("javascript:alert(1)"), []);
  assert.deepEqual(getCompanyIconSources("not a website"), []);
  assert.equal(getCompanyWebsiteHostname(""), "");
});

test("normalizes client views and creates navigation without hash anchors", () => {
  assert.equal(normalizeClientView("articles"), "articles");
  assert.equal(normalizeClientView("assets"), "assets");
  assert.equal(normalizeClientView("anything-else"), "overview");
  assert.equal(companyWorkspaceHref("client 1", "overview"), "/companies/client%201");
  assert.equal(
    companyWorkspaceHref("client 1", "articles"),
    "/companies/client%201?view=articles",
  );
  assert.equal(
    companyWorkspaceHref("client 1", "assets"),
    "/companies/client%201?view=assets",
  );
  assert.equal(
    companyWorkspaceHref("client 1", "articles", 3),
    "/companies/client%201?view=articles&page=3",
  );
});

test("routes inbound asset links through the stable client workspace view", () => {
  const assetPage = readFileSync("src/app/assets/[id]/page.tsx", "utf8");
  const adminPage = readFileSync("src/app/admin/page.tsx", "utf8");

  assert.doesNotMatch(assetPage, /#assets/);
  assert.match(assetPage, /companyWorkspaceHref\(company\.id, "assets"\)/);
  assert.doesNotMatch(adminPage, /\/companies\/\$\{company\.id\}\/assets/);
  assert.match(adminPage, /companyWorkspaceHref\(company\.id, "assets"\)/);
});

test("recognizes article, asset and company detail/edit records with safely decoded IDs", () => {
  assert.equal(typeof workspace.parseWorkspaceRecordRoute, "function");
  for (const collection of ["articles", "assets", "companies"]) {
    for (const suffix of ["", "/", "/edit", "/edit/"]) {
      assert.deepEqual(workspace.parseWorkspaceRecordRoute(`/${collection}/record%201${suffix}`), {
        collection, id: "record 1",
      });
    }
  }
  assert.deepEqual(workspace.parseWorkspaceRecordRoute("/articles/caf%C3%A9"), { collection: "articles", id: "caf\u00e9" });
  assert.deepEqual(workspace.parseWorkspaceRecordRoute("/assets/record%25id/edit"), { collection: "assets", id: "record%id" });
});

test("does not treat static pages, malformed IDs or unrelated paths as workspace records", () => {
  assert.equal(typeof workspace.parseWorkspaceRecordRoute, "function");
  for (const pathname of [
    "/", "/articles", "/articles/", "/articles/new", "/articles/favorites", "/articles/folders", "/articles/templates",
    "/articles/new/", "/articles/favorites/", "/articles/folders/", "/articles/templates/",
    "/articles/%66avorites", "/articles/%6Eew", "/articles/templates/edit",
    "/assets", "/assets/new", "/companies", "/companies/new", "/companies/new/edit", "/profile", "/admin",
    "/articles/%", "/assets/%E0%A4%A", "/companies/%FF", "/articles/%2F", "/assets/%5C", "/companies/%00",
    "/articles/%20", "/articles//edit", "/articles/id/delete", "/assets/id/edit/extra", "/companies/id/assets",
  ]) {
    assert.equal(workspace.parseWorkspaceRecordRoute(pathname), null, pathname);
  }
});

type RequestResult = { items: Record<string, unknown>[]; totalItems: number };
type PendingRequest = {
  collection: string;
  params: URLSearchParams;
  resolve: (items: Record<string, unknown>[], totalItems?: number) => void;
  reject: (error: Error) => void;
};

// Run the real hook and sidebar with controlled React hooks and pending network requests.
const compiledModules = new Map<string, (require: (id: string) => unknown, module: object, exports: object) => void>();

function compileModule(path: string) {
  if (!compiledModules.has(path)) {
    const { outputText } = ts.transpileModule(
      readFileSync(new URL(`../${path}`, import.meta.url), "utf8"),
      { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
    );
    compiledModules.set(path, runInThisContext(`(function(require, module, exports) {${outputText}\n})`));
  }
  return compiledModules.get(path)!;
}

/** Expands function components so their output can be inspected like host elements. */
function renderDeep(node: React.ReactNode): React.ReactNode {
  if (Array.isArray(node)) return node.map(renderDeep);
  if (!React.isValidElement<Record<string, unknown>>(node)) return node;
  if (typeof node.type === "function") {
    return renderDeep((node.type as (props: object) => React.ReactNode)(node.props));
  }
  return React.cloneElement(node, undefined, renderDeep(node.props.children as React.ReactNode));
}

function hookHarness() {
  const require = createRequire(import.meta.url);
  const states: unknown[] = [];
  const memos = new Map<number, { dependencies: unknown[]; value: unknown }>();
  const effects = new Map<number, { dependencies: unknown[]; cleanup?: () => void }>();
  const pendingEffects = new Map<number, { dependencies: unknown[]; effect: () => (() => void) | void }>();
  const requests: PendingRequest[] = [];
  const actions: string[] = [];
  let hookIndex = 0;
  let pathname = "/";
  let searchParams = new URLSearchParams();
  const sameDependencies = (left: unknown[], right: unknown[]) => left.length === right.length && left.every((value, index) => Object.is(value, right[index]));
  const react = {
    ...React,
    useState(initial: unknown) {
      const index = hookIndex++;
      if (!(index in states)) states[index] = typeof initial === "function" ? (initial as () => unknown)() : initial;
      return [states[index], (next: unknown) => {
        states[index] = typeof next === "function" ? next(states[index]) : next;
      }];
    },
    useMemo(factory: () => unknown, dependencies: unknown[]) {
      const index = hookIndex++;
      const previous = memos.get(index);
      if (!previous || !sameDependencies(previous.dependencies, dependencies)) {
        memos.set(index, { dependencies, value: factory() });
      }
      return memos.get(index)!.value;
    },
    // Browser-only stores (recent articles) render their server snapshot here.
    useSyncExternalStore(_subscribe: unknown, _read: unknown, serverSnapshot: () => unknown) {
      return serverSnapshot();
    },
    useEffect(effect: () => (() => void) | void, dependencies: unknown[]) {
      const index = hookIndex++;
      const previous = effects.get(index);
      if (!previous || !sameDependencies(previous.dependencies, dependencies)) {
        pendingEffects.set(index, { dependencies, effect });
      }
    },
  };
  const mockRequire = (id: string) => {
    if (id === "react") return react;
    if (id === "react/jsx-runtime") return require("react/jsx-runtime");
    if (id === "@/components/app-link") return { default: "a" };
    if (id === "next/navigation") return {
      usePathname: () => pathname,
      useSearchParams: () => searchParams,
      useRouter: () => ({
        push: (href: string) => { actions.push(`push:${href}`); },
        replace: (href: string) => { actions.push(`replace:${href}`); },
        refresh: () => { actions.push("refresh"); },
      }),
    };
    if (id === "@/lib/client-workspace") return workspace;
    if (id === "@/lib/pocketbase/client") return {
      signOut: () => { actions.push("signOut"); },
      getClientRecords: (collection: string, params: URLSearchParams) => new Promise<RequestResult>((resolve, reject) => {
        requests.push({ collection, params, reject, resolve: (items, totalItems = items.length) => resolve({ items, totalItems }) });
      }),
    };
    if (id.startsWith("@/components/")) return { default: () => null };
    if (id.startsWith("@/lib/")) return require(`./${id.slice("@/lib/".length)}.ts`);
    return require(id);
  };
  const load = <T,>(path: string) => {
    const compiled = { exports: {} as T };
    compileModule(path)(mockRequire, compiled, compiled.exports);
    return compiled.exports;
  };

  return {
    actions,
    requests,
    load,
    beginRender(nextPathname = pathname, query = searchParams.toString()) {
      pathname = nextPathname;
      if (query !== searchParams.toString()) searchParams = new URLSearchParams(query);
      hookIndex = 0;
    },
    flushEffects() {
      const queued = Array.from(pendingEffects.entries());
      pendingEffects.clear();
      for (const [index, pending] of queued) {
        effects.get(index)?.cleanup?.();
        const cleanup = pending.effect();
        effects.set(index, { dependencies: pending.dependencies, cleanup: cleanup || undefined });
      }
    },
    dispose() { for (const effect of effects.values()) effect.cleanup?.(); },
  };
}

const editorProfile = { id: "user-1", role: "editor", username: "Editor", full_name: null, email: null };

/** The sidebar fed by the real client-context hook, as the app shell wires them. */
function sidebarHarness() {
  const harness = hookHarness();
  // Called under its own name the hook would trip the rules-of-hooks lint; the harness supplies the hook state.
  const readClientContext = harness.load<{ useClientContext: () => unknown }>("hooks/use-client-context.ts").useClientContext;
  const sidebar = harness.load<{ default: (props: object) => React.ReactNode }>("components/app-sidebar.tsx");

  return {
    ...harness,
    render(nextPathname?: string, query?: string) {
      harness.beginRender(nextPathname, query);
      const context = readClientContext();
      return renderDeep(sidebar.default({ profile: editorProfile, context, onOpenSearch: () => {} }));
    },
  };
}

function elements(node: React.ReactNode): React.ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!React.isValidElement<Record<string, unknown>>(node)) return [];
  return [node, ...elements(node.props.children as React.ReactNode)];
}

function text(node: React.ReactNode): string {
  if (Array.isArray(node)) return node.map(text).join(" ");
  if (typeof node === "string" || typeof node === "number") return String(node);
  return React.isValidElement<Record<string, unknown>>(node) ? text(node.props.children as React.ReactNode) : "";
}

function hrefs(node: React.ReactNode) {
  return elements(node).map((element) => element.props.href).filter((href) => typeof href === "string");
}

function settleRequests() {
  return new Promise<void>((resolve) => setImmediate(resolve));
}

test("client context makes no record requests for static article, asset or company pages", () => {
  const harness = sidebarHarness();
  try {
    for (const pathname of ["/articles", "/articles/new", "/articles/favorites", "/articles/folders", "/articles/templates", "/assets/new", "/companies/new"]) {
      harness.render(pathname);
      harness.flushEffects();
      assert.equal(harness.requests.length, 0, pathname);
    }
  } finally { harness.dispose(); }
});

test("client context requests real article and asset records on detail and edit routes", () => {
  const harness = sidebarHarness();
  try {
    for (const collection of ["articles", "assets"]) {
      for (const suffix of ["", "/edit"]) {
        harness.render(`/${collection}/record%201${suffix}`);
        harness.flushEffects();
        const request = harness.requests.at(-1)!;
        assert.equal(request.collection, collection);
        assert.equal(request.params.get("fields"), "id,company_id");
        assert.equal(request.params.get("filter"), 'id = "record 1"');
      }
    }
  } finally { harness.dispose(); }
});

test("client context safely ignores malformed URI segments", () => {
  const harness = sidebarHarness();
  try {
    for (const pathname of ["/articles/%", "/assets/%FF/edit", "/companies/%E0%A4%A"]) {
      harness.render(pathname);
      harness.flushEffects();
      assert.equal(harness.requests.length, 0, pathname);
    }
  } finally { harness.dispose(); }
});

for (const destination of ["/articles/next", "/assets/old", "/articles/favorites", "/articles/folders", "/articles/templates"]) {
  test(`sidebar never renders the previous record's client on ${destination}`, async () => {
    const harness = sidebarHarness();
    try {
      harness.render("/articles/old");
      harness.flushEffects();
      harness.requests[0].resolve([{ id: "old", company_id: "client-a" }]);
      await settleRequests();
      harness.render();
      harness.flushEffects();
      for (const request of harness.requests.slice(1)) {
        request.resolve(request.collection === "companies" ? [{ id: "client-a", name: "Client A", website: "https://a.example" }] : [], 17);
      }
      await settleRequests();
      assert.match(text(harness.render()), /Client A/);

      const nextTree = harness.render(destination);
      assert.doesNotMatch(text(nextTree), /Client A|a\.example/);
      assert.ok(hrefs(nextTree).every((href) => !href.includes("client-a")));
      const requestCount = harness.requests.length;
      harness.flushEffects();
      if (["/articles/favorites", "/articles/folders", "/articles/templates"].includes(destination)) {
        assert.equal(harness.requests.length, requestCount);
      } else {
        assert.equal(harness.requests.at(-1)?.params.get("fields"), "id,company_id");
      }
    } finally { harness.dispose(); }
  });
}

test("sidebar hides the old client's name and counts while the next client loads", async () => {
  const harness = sidebarHarness();
  try {
    harness.render("/companies/client-a");
    harness.flushEffects();
    for (const request of harness.requests) {
      request.resolve(request.collection === "companies" ? [{ id: "client-a", name: "Client A", website: "https://a.example" }] : [], 17);
    }
    await settleRequests();
    const loaded = text(harness.render());
    assert.match(loaded, /Client A/);
    assert.match(loaded, /17/);
    const nextTree = harness.render("/companies/client-b/edit");
    assert.doesNotMatch(text(nextTree), /Client A|a\.example|17|34/);
    assert.ok(hrefs(nextTree).some((href) => href.includes("client-b")));
    assert.ok(hrefs(nextTree).every((href) => !href.includes("client-a")));
    harness.flushEffects();
  } finally { harness.dispose(); }
});

test("sidebar keeps seeded creation links without applying companyId to static lists", () => {
  const harness = sidebarHarness();
  try {
    for (const pathname of ["/articles/new", "/assets/new"]) {
      const tree = harness.render(pathname, "companyId=client%201");
      assert.ok(hrefs(tree).includes("/articles/new?companyId=client%201"));
    }
    const staticTree = harness.render("/articles/favorites", "companyId=client%201");
    assert.ok(hrefs(staticTree).every((href) => !href.includes("companyId=")));
  } finally { harness.dispose(); }
});

test("sign out is cancelled before signOut and navigates with refresh only after the guard allows it", async () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const browser = Object.assign(new EventTarget(), { location: { href: "/articles/old/edit" } });
  Object.defineProperty(globalThis, "window", { configurable: true, value: browser });
  const harness = hookHarness();
  const userMenu = harness.load<{ default: (props: object) => React.ReactNode }>("components/user-menu.tsx");
  const render = () => {
    harness.beginRender("/articles/old/edit");
    return userMenu.default({ profile: editorProfile });
  };
  try {
    const menuButton = elements(render()).find((element) => element.type === "button")!;
    (menuButton.props.onClick as () => void)();
    const signOutButton = elements(render()).find((element) => element.type === "button" && text(element).includes("Sign out"))!;
    assert.ok(signOutButton, "the open menu offers Sign out");
    const cancel = (event: Event) => event.preventDefault();
    browser.addEventListener(PROGRAMMATIC_NAVIGATION_EVENT, cancel);
    await (signOutButton.props.onClick as () => void)();
    assert.deepEqual(harness.actions, []);
    assert.equal(browser.location.href, "/articles/old/edit");
    browser.removeEventListener(PROGRAMMATIC_NAVIGATION_EVENT, cancel);
    browser.addEventListener(PROGRAMMATIC_NAVIGATION_EVENT, () => { harness.actions.push("guard"); });
    await (signOutButton.props.onClick as () => void)();
    assert.deepEqual(harness.actions, ["guard", "signOut", "replace:/login", "refresh"]);
    assert.equal(browser.location.href, "/articles/old/edit");
  } finally {
    harness.dispose();
    if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
