// Generated from @receiptlab/engine by tools/sync-engine.mjs
// Check the preceding character without lookbehind. A rejected match may
// contain a later valid start, so resume one character after its start.
export function matches(
  text: string,
  pattern: RegExp,
  blocked?: RegExp,
  quantity = false,
) {
  const re = new RegExp(pattern.source, pattern.flags);
  const out: RegExpExecArray[] = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    const prev = text.charAt(m.index - 1);
    if (
      blocked?.test(prev) ||
      (quantity && /^[IL{]/i.test(m[1]) && /[A-Z]/i.test(prev))
    ) {
      re.lastIndex = m.index + 1;
    } else out.push(m);
  }
  return out;
}
export function last<T>(a: T[]): T | undefined {
  return a[a.length - 1];
}
