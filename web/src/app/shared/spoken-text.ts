/**
 * Test helper (H-1219): the text a screen reader reads from a DOM node, every text node outside an `aria-hidden`
 * subtree. It stands in for Chrome's computed name where a visible capital is paired with a hidden lowercase form
 * (COLL-027 AC 85, IMP-081 (b), SYNC-084). Whitespace is collapsed.
 */
export function spokenText(node: Node | null | undefined): string {
  const walk = (n: Node): string =>
    n.nodeType === Node.TEXT_NODE
      ? (n.textContent ?? '')
      : n instanceof Element && n.getAttribute('aria-hidden') === 'true'
        ? ''
        : Array.from(n.childNodes).map(walk).join('');
  return node ? walk(node).replace(/\s+/g, ' ').trim() : '';
}
