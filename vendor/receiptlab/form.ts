// Generated from @receiptlab/engine by tools/sync-engine.mjs
import { balanced, dec, key, norm, type Receipt } from "./model";

export type FormLine = {
  name: string;
  quantity: string;
  unit: string;
  price: string;
  discount?: string;
};

// Use the same per-line rounding for preview, edits and the saved transaction.
export function lineGrosze({
  price,
  quantity,
  discount,
}: Pick<FormLine, "price" | "quantity" | "discount">) {
  const validPrice = /^\d{1,9}(?:[.,]\d{0,2})?$/;
  if (
    !validPrice.test(price) ||
    !/^\d{1,9}(?:[.,]\d{0,6})?$/.test(quantity) ||
    !validPrice.test(discount || "0")
  )
    return null;
  const p = dec(price),
    q = dec(quantity);
  if (!p.gt(0) || !q.gt(0)) return null;
  const cents = p
    .mul(q)
    .toDP(2)
    .minus(discount ? dec(discount) : 0)
    .mul(100)
    .toNumber();
  return Number.isSafeInteger(cents) && cents >= 0 ? cents : null;
}

// Only link a named reduction to the immediately preceding matching product.
export function discountLabel(name: string) {
  const match = norm(name).match(
    /^(?:[OQ0]PUST|RABAT)\s+(.+?)\s+[A-G]?\s*[-–]\s*\d+[.,]\s*\d\d\s*[A-G]?$/,
  );
  return match ? key(match[1]) : "";
}

export function receiptForm(r: Receipt) {
  if (!balanced(r))
    return {
      error: "Check the item lines against the printed total.",
    } as const;
  if (r.paid && !dec(r.paid).eq(r.total))
    return { error: "The payment differs from the printed total." } as const;
  if (
    r.flags.some((f) =>
      /currency|multiple receipts|discount|card amount differs|split payment/.test(
        f,
      ),
    )
  )
    return {
      error: "Verify currency, discounts and payment before manual entry.",
    } as const;
  const items: FormLine[] = [];
  for (const t of r.items) {
    if (t.category === "discount") {
      const prev = items[items.length - 1];
      const label = discountLabel(t.name);
      if (
        !prev ||
        prev.discount ||
        label.length < 4 ||
        label !== key(prev.name) ||
        !dec(t.amount).lt(0) ||
        items.filter((item) => key(item.name) === label).length !== 1
      )
        return {
          error:
            "Check which product the discount belongs to before entering it.",
        } as const;
      prev.discount = dec(t.amount).abs().toFixed(2);
      if (lineGrosze(prev) == null)
        return { error: "Discount exceeds the product price." } as const;
      continue;
    }
    const line = {
      name: t.name,
      quantity: t.quantity,
      unit: t.unit,
      price: t.unit_price,
    };
    if (
      !t.name ||
      !t.quantity ||
      !t.unit_price ||
      !["pcs", "kg", "g", "l", "ml"].includes(t.unit) ||
      lineGrosze(line) !== dec(t.amount).mul(100).toNumber()
    )
      return {
        error:
          "A price, unit, quantity or rounding difference needs manual entry.",
      } as const;
    items.push(line);
  }
  if (
    items.reduce((total, t) => total + lineGrosze(t)!, 0) !==
    dec(r.total).mul(100).toNumber()
  )
    return { error: "The form would calculate a different total." } as const;
  return {
    items,
    date: r.date,
    time: r.time.slice(0, 5),
    vendor: r.vendor,
    currency: "PLN",
  } as const;
}
