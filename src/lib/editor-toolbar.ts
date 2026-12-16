export function placeEditorPopover(
  anchor: { left: number; top: number; bottom: number },
  panel: { width: number; height: number },
  viewport: { width: number; height: number },
) {
  const margin = 8;
  const gap = 6;
  const below = Math.max(0, viewport.height - margin - anchor.bottom - gap);
  const above = Math.max(0, anchor.top - gap - margin);
  const opensAbove = panel.height > below && above > below;
  const maxHeight = opensAbove ? above : below;

  return {
    left: Math.max(margin, Math.min(anchor.left, viewport.width - panel.width - margin)),
    top: opensAbove
      ? Math.max(margin, anchor.top - gap - Math.min(panel.height, maxHeight))
      : Math.max(margin, anchor.bottom + gap),
    maxHeight,
  };
}

export type ToolbarGroupSize = { id: string; width: number; priority: number };

/**
 * Decides which groups leave the toolbar row so it stays on one line. The
 * lowest priority goes first; `moreWidth` is reserved as soon as anything does,
 * because that's the button the hidden groups move behind.
 */
export function groupsToHide(
  groups: ToolbarGroupSize[],
  available: number,
  moreWidth: number,
): string[] {
  let used = groups.reduce((total, group) => total + group.width, 0);
  if (used <= available) return [];

  const hidden: string[] = [];
  for (const group of [...groups].sort((left, right) => left.priority - right.priority)) {
    if (used + moreWidth <= available) break;
    hidden.push(group.id);
    used -= group.width;
  }

  // Hiding a wide group can leave room for a narrower one that went before it.
  for (const id of [...hidden].reverse()) {
    const { width } = groups.find((group) => group.id === id)!;
    if (used + width + moreWidth > available) continue;
    hidden.splice(hidden.indexOf(id), 1);
    used += width;
  }
  return hidden;
}

/** Whether typed text is a web address rather than words to search articles for. */
export function looksLikeAddress(value: string) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(value)
    || /^\S+\.[a-z]{2,}(?:[/:?#]\S*)?$/i.test(value);
}
