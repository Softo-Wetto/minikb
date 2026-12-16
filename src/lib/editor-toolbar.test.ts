import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { groupsToHide, looksLikeAddress, placeEditorPopover } from "./editor-toolbar.ts";

test("keeps a dropdown inside the viewport when its trigger is near the bottom right", () => {
  assert.deepEqual(placeEditorPopover(
    { left: 350, top: 400, bottom: 436 },
    { width: 280, height: 200 },
    { width: 390, height: 480 },
  ), { left: 102, top: 194, maxHeight: 386 });
});

test("constrains tall dropdowns to the available space below their trigger", () => {
  assert.deepEqual(placeEditorPopover(
    { left: 12, top: 72, bottom: 108 },
    { width: 288, height: 600 },
    { width: 320, height: 400 },
  ), { left: 12, top: 114, maxHeight: 278 });
});

const groups = [
  { id: "history", width: 70, priority: 2 },
  { id: "format", width: 150, priority: 3 },
  { id: "align", width: 50, priority: 1 },
];

test("keeps every toolbar group in the row when they fit exactly", () => {
  assert.deepEqual(groupsToHide(groups, 270, 40), []);
});

test("moves the least important toolbar groups out first, leaving room for the menu button", () => {
  // One pixel short: dropping "align" alone leaves 220 + 40 for the button.
  assert.deepEqual(groupsToHide(groups, 269, 40), ["align"]);
  // "align" alone isn't enough here, and once "history" goes there's room for it again.
  assert.deepEqual(groupsToHide(groups, 259, 40), ["history"]);
  assert.deepEqual(groupsToHide(groups, 239, 40), ["align", "history"]);
  assert.deepEqual(groupsToHide(groups, 80, 40), ["align", "history", "format"]);
});

test("tells a pasted address from words to search articles for", () => {
  for (const value of ["https://example.com", "mailto:help@example.com", "/articles/abc", "#setup", "example.com", "intranet.example.com:8080/wiki?a=1"]) {
    assert.equal(looksLikeAddress(value), true, value);
  }
  for (const value of ["router", "VPN setup", "Server 2.5 notes", "wi-fi"]) {
    assert.equal(looksLikeAddress(value), false, value);
  }
});

test("puts a narrow group back when hiding a wide one made room for it", () => {
  const groups = [
    { id: "style", width: 100, priority: 3 },
    { id: "color", width: 100, priority: 2 },
    { id: "align", width: 40, priority: 1 },
  ];

  assert.deepEqual(groupsToHide(groups, 190, 40), ["color"]);
  assert.deepEqual(groupsToHide(groups, 170, 40), ["align", "color"]);
});

test("a panel's text box can take focus before the panel has been placed", () => {
  const parts = readFileSync(new URL("../components/editor-toolbar-parts.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(parts, /visibility: coords/);
  assert.match(parts, /opacity: coords \? undefined : 0/);
});
