// Generated from @receiptlab/engine by tools/sync-engine.mjs
import { dec, key, type Receipt } from "./model";
import { discountLabel, lineGrosze, type FormLine } from "./form";

export type ReviewLine = FormLine & {
  sourceLine?: number;
  check?: string;
  evidence?: string;
  suggestion?: string;
};
export type ReviewDraft = {
  items: ReviewLine[];
  adjustments: string[];
  vendor: string;
  date: string;
  time: string;
  total: string;
  warnings: string[];
};
export function printedGrosze(value: string) {
  if (!/^\d{1,9}([.,]\d{1,2})?$/.test(value)) return null;
  return dec(value).mul(100).toNumber();
}
export function readyLine(t: ReviewLine) {
  return !!t.name.trim() && !!t.unit.trim() && lineGrosze(t) !== null;
}
// This is a draft for human review, never a request to create a transaction.
export function partialReceipt(r: Receipt): ReviewDraft {
  if (r.flags.some((f) => /currency|multiple receipts/.test(f)))
    throw Error("Use one PLN receipt at a time.");
  const items: ReviewLine[] = [],
    adjustments: string[] = [];
  const names = new Map<string, number>();
  for (const t of r.items)
    if (t.category !== "discount")
      names.set(key(t.name), (names.get(key(t.name)) ?? 0) + 1);
  for (const [sourceLine, t] of r.items.entries()) {
    if (t.category === "discount" || dec(t.amount || 0).lt(0)) {
      const prev = items[items.length - 1],
        label = discountLabel(t.name);
      const discount = dec(t.amount || 0)
        .abs()
        .toFixed(2);
      if (
        t.category === "discount" &&
        prev &&
        prev.sourceLine === sourceLine - 1 &&
        label.length >= 4 &&
        label === key(prev.name) &&
        names.get(label) === 1 &&
        dec(t.amount || 0).lt(0) &&
        lineGrosze({ ...prev, discount }) !== null
      ) {
        prev.discount = discount;
      } else adjustments.push(t.raw || t.name + " " + t.amount);
      continue;
    }
    const row: ReviewLine = {
      sourceLine,
      name: t.name,
      quantity: t.quantity,
      unit: t.unit,
      price: t.unit_price,
      evidence: t.raw || t.name + " " + t.amount,
      suggestion: t.suggestion?.name,
    };
    const reasons: string[] = [];
    if (t.review) reasons.push(t.review);
    if (!row.name.trim()) reasons.push("Missing name");
    if (!row.quantity || !row.unit || !row.price)
      reasons.push("Complete quantity, unit or price");
    else if (
      lineGrosze(row) !== printedGrosze(t.amount) ||
      lineGrosze(row) === null
    )
      reasons.push(
        "Check quantity × price against " + (t.amount || "the receipt"),
      );
    if (
      !t.confirmedName &&
      (t.suggestion || t.category === "unknown" || /[~|{}?]/.test(t.name))
    )
      reasons.push("Check name");
    if (reasons.length) row.check = reasons.join(" · ");
    items.push(row);
  }
  if (!items.length)
    throw Error(
      "No usable product lines. Try a clearer scan or enter the items manually.",
    );
  return {
    items,
    adjustments,
    vendor: r.vendor,
    date: r.date,
    time: r.time.slice(0, 5),
    total: r.total,
    warnings: [...new Set(r.flags)],
  };
}

// Recheck the edited rows even when the displayed total happens to balance.
export function reviewProblem(
  items: ReviewLine[],
  total: string,
  adjustments: string[],
) {
  if (!items.length) return "Add an item.";
  const n = items.filter((t) => t.check || !readyLine(t)).length;
  if (n) return "Review " + n + " item" + (n === 1 ? "" : "s") + ".";
  if (adjustments.length) return "Resolve the remaining discounts or returns.";
  const target = printedGrosze(total);
  if (target === null || target <= 0)
    return "Enter the total printed on the receipt.";
  const gap = target - items.reduce((s, t) => s + lineGrosze(t)!, 0);
  return gap
    ? "Items are " +
        (Math.abs(gap) / 100).toFixed(2) +
        " PLN " +
        (gap > 0 ? "below" : "above") +
        " the printed total."
    : "";
}
