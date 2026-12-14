import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

function source(path: string) {
  return readFileSync(new URL(path, import.meta.url), "utf8");
}

const css = source("../app/globals.css");

/** Top-level CSS statements with their preludes, so layering can be checked. */
function topLevelBlocks(text: string) {
  const stripped = text.replace(/\/\*[\s\S]*?\*\//g, "");
  const blocks: { prelude: string; body: string }[] = [];
  let depth = 0;
  let start = 0;
  let prelude = "";
  for (let index = 0; index < stripped.length; index += 1) {
    const char = stripped[index];
    if (char === "{") {
      if (depth === 0) {
        prelude = stripped.slice(start, index).trim();
        start = index + 1;
      }
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        blocks.push({ prelude, body: stripped.slice(start, index) });
        start = index + 1;
      }
    } else if (char === ";" && depth === 0) {
      start = index + 1;
    }
  }
  return blocks;
}

function token(name: string) {
  const match = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, "i"));
  assert.ok(match, `--color-${name} is defined`);
  return match[1];
}

function luminance(hex: string) {
  const channels = [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255);
  const [red, green, blue] = channels.map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(foreground: string, background: string) {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((left, right) => right - left);
  return (light + 0.05) / (dark + 0.05);
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx$/.test(entry) && !entry.endsWith(".test.tsx") ? [path] : [];
  });
}

test("loads Geist through next/font and maps it to the sans font token", () => {
  const layout = source("../app/layout.tsx");

  assert.match(layout, /import \{ Geist \} from "next\/font\/google"/);
  assert.match(layout, /variable: "--font-geist"/);
  assert.match(layout, /className="minikb-root/);
  assert.match(css, /--font-sans:\s*var\(--font-geist\)/);
});

test("keeps primary and secondary text readable on every surface", () => {
  for (const surface of ["canvas", "surface", "surface-2"]) {
    assert.ok(contrast(token("fg"), token(surface)) >= 7, `fg on ${surface}`);
    assert.ok(contrast(token("fg-2"), token(surface)) >= 4.5, `fg-2 on ${surface}`);
    assert.ok(contrast(token("fg-3"), token(surface)) >= 4.5, `fg-3 on ${surface}`);
  }
});

test("keeps element and component styles in cascade layers so utilities can override them", () => {
  const unlayered = topLevelBlocks(css).filter((block) => !block.prelude.startsWith("@"));

  for (const block of unlayered) {
    assert.doesNotMatch(block.prelude, /(^|,)\s*(input|textarea|select|button|a|body|html)\b/, block.prelude);
    assert.doesNotMatch(block.prelude, /\.(btn|field|kb-toolbar|nav-item|menu|tab|badge)\b/, block.prelude);
  }
  assert.match(css, /@layer base\s*\{[\s\S]*?button\s*\{[\s\S]*?font:\s*inherit/);
  assert.match(css, /@layer components\s*\{[\s\S]*?\.kb-toolbar-button\s*\{/);
  assert.doesNotMatch(css, /\[class\*=/, "substring class selectors match too broadly");
});

test("never sets interface text below 13px", () => {
  const sourceRoot = fileURLToPath(new URL("..", import.meta.url));
  for (const file of sourceFiles(sourceRoot)) {
    const text = readFileSync(file, "utf8");
    assert.doesNotMatch(text, /\btext-xs\b/, file);
    assert.doesNotMatch(text, /\btext-\[(?:0\.(?:[0-7]\d*|80?)rem|(?:[0-9]|1[0-2])px)\]/, file);
  }
  for (const match of css.matchAll(/font-size:\s*([\d.]+)rem/g)) {
    assert.ok(Number(match[1]) >= 0.8125, `font-size ${match[1]}rem`);
  }
  assert.match(css, /html\s*\{[^}]*font-size:\s*1rem|body\s*\{[^}]*font-size:\s*1rem/);
});

test("the app shell clips sideways overflow without trapping sticky toolbars", () => {
  const shell = source("../components/app-shell.tsx");

  assert.match(shell, /minikb-workspace[^"\n]*overflow-x-clip/);
  assert.doesNotMatch(shell, /minikb-workspace[^"\n]*overflow-hidden/);
  assert.match(shell, /minikb-main/);
});

test("marks the current page in the sidebar and uses the client colour for client sections", () => {
  const sidebar = source("../components/app-sidebar.tsx");

  assert.match(sidebar, /aria-current=\{active \? "page" : undefined\}/);
  assert.match(sidebar, /nav-item nav-item-client/);
  assert.match(css, /\.nav-item:hover\s*\{/);
  assert.match(css, /\.nav-item\[aria-current="page"\]\s*\{/);
  assert.match(css, /\.nav-item-client\[aria-current="page"\] svg\s*\{[^}]*var\(--color-client\)/);
  assert.match(css, /:focus-visible\s*\{[^}]*outline:/);
});

test("turns off animation and transitions for reduced motion", () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?animation:\s*none !important[\s\S]*?transition-duration:\s*0ms !important/);
  assert.doesNotMatch(source("../components/kb-category-list.tsx"), /group-hover:scale-/);
});

test("keeps static dashboard panels stationary", () => {
  const dashboard = source("../components/dashboard-overview.tsx");

  assert.doesNotMatch(dashboard, /card-lift|hover:-translate-y|hover:scale-/);
});
