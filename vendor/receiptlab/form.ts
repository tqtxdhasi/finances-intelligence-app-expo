// Generated from @receiptlab/engine by tools/sync-engine.mjs
import { balanced, dec, key, norm, type Receipt } from "./model";

export type FormLine = {
  name: string;
  quantity: string;
  unit: string;
  price: string;
  priceIsTotal?: boolean;
  discount?: string;
};

// Use the same per-line rounding for preview, edits and the saved transaction.
export function lineGrosze({
  price,
  quantity,
  discount,
  priceIsTotal,
}: Pick<FormLine, "price" | "quantity" | "discount" | "priceIsTotal">) {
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
    .mul(priceIsTotal ? 1 : q)
    .toDP(2)
    .minus(discount ? dec(discount) : 0)
    .mul(100)
    .toNumber();
  return Number.isSafeInteger(cents) && cents >= 0 ? cents : null;
}

function scale(unit: string) {
  if (unit === "kg" || unit === "l") return 1;
  if (unit === "g" || unit === "ml") return 0.001;
}

// For measured goods, keep the line price fixed while editing the amount.
export function measuredLine(
  line: FormLine,
  packSize?: string,
  packUnit?: string,
) {
  const measured = scale(line.unit);
  if (!measured && !(packSize && packUnit)) return {};
  const gross = lineGrosze({ ...line, discount: "" });
  if (gross === null) return {};
  const quantity = measured
    ? line.quantity
    : dec(line.quantity).mul(packSize!).toFixed();
  return {
    quantity,
    unit: measured ? line.unit : packUnit!,
    price: (gross / 100).toFixed(2),
    priceIsTotal: true,
  };
}

export function changeUnit(line: FormLine, unit: string) {
  const from = scale(line.unit),
    to = scale(unit);
  const sameDimension = line.unit.endsWith("g") === unit.endsWith("g");
  if (from && to && sameDimension && /^\d+([.,]\d*)?$/.test(line.quantity))
    return {
      unit,
      quantity: dec(line.quantity).mul(from).div(to).toFixed(),
      priceIsTotal: true,
    };
  return { unit, priceIsTotal: !!to };
}

export function comparisonPrice(line: FormLine) {
  const cents = lineGrosze(line);
  if (cents === null) return;
  const factor = scale(line.unit);
  const unit = factor ? (line.unit.endsWith("g") ? "kg" : "L") : line.unit;
  const amount = dec(line.quantity).mul(factor ?? 1);
  return dec(cents).div(100).div(amount).toFixed(2) + "/" + unit;
}

// Compare the receipt wording even after a learned product rename.
function discountKey(label: string) {
  return key(label)
    .replace(/(^|\D)(\d{2,3})6$/, "$1$2G")
    .replace(/(^|\D)(\d{2}[05])6G$/, "$1$2G")
    .replace(/K6$/, "KG");
}

// Only allow familiar OCR substitutions on longer labels. Keep digits intact.
function similarDiscount(a: string, b: string) {
  if (a === b) return true;
  if (a.length !== b.length || a.length < 8) return false;
  let differences = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    if (
      !["MHN", "ODG", "YV", "UW", "IL"].some(
        (pair) => pair.includes(a[i]) && pair.includes(b[i]),
      )
    )
      return false;
    differences++;
  }
  return differences <= (a.length >= 15 ? 2 : 1);
}

// Keys are discount source lines. Never distribute a basket adjustment or
// jump over another product to make a receipt balance.
export function assignedDiscounts(r: Receipt) {
  const result = new Map<number, string>();
  const retail = /^(ALDI|LIDL)$/.test(key(r.vendor));
  const names = r.items.map((t) => {
    if (t.category === "discount") return "";
    const printed = t.printedName || t.name;
    return discountKey(
      retail && t.unit === "kg" ? printed.replace(/\bKI$/i, "KG") : printed,
    );
  });
  for (const [i, t] of r.items.entries()) {
    if (t.category !== "discount" || !i || !/^-\d+[.,]\d{2}$/.test(t.amount))
      continue;
    const prev = r.items[i - 1];
    if (!names[i - 1] || !prev.amount || prev.review || !prev.unit) continue;
    const m = norm(t.name)
      .trim()
      .match(
        /^([OQ0G□]PUST|RABAT|ZNIZKA|OBNIZKA|DISCOUNT)\s+(.+?)\s+(?:([A-G])\s*[,']?\s*)?([-–~])\s*(\d{1,9}[.,]\s*\d\d)\s*-?\s*([A-G]?)$/,
      );
    if (!m || (m[4] === "~" && !retail)) continue;
    const [, prefix, product, before, , amount, after] = m;
    if (
      (before && after && before !== after) ||
      (prev.vat && (before || after) && prev.vat !== (before || after))
    )
      continue;
    const discount = dec(t.amount).abs();
    if (!discount.gt(0) || !discount.eq(dec(amount))) continue;
    const line = { quantity: prev.quantity, price: prev.unit_price };
    const gross = lineGrosze(line);
    if (
      gross === null ||
      !dec(prev.amount).mul(100).eq(gross) ||
      discount.mul(100).gt(gross)
    )
      continue;
    const label = discountKey(product);
    const adjacent = names[i - 1];
    if (label.length < 4 || !/[A-Z]{3}/.test(label)) continue;
    const inline = retail && prefix.endsWith("PUST");
    if (label !== adjacent && !(inline && similarDiscount(label, adjacent)))
      continue;
    // Identical packs may repeat with the promotion under only one.
    if (
      names.some((other, j) => {
        if (j === i - 1 || !other) return false;
        if (other !== names[i - 1])
          return label !== adjacent && similarDiscount(label, other);
        const row = r.items[j];
        return (
          !inline ||
          row.amount !== prev.amount ||
          row.quantity !== prev.quantity ||
          row.unit !== prev.unit ||
          row.unit_price !== prev.unit_price ||
          row.vat !== prev.vat
        );
      })
    )
      continue;
    result.set(i, discount.toFixed(2));
  }
  return result;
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
  const discounts = assignedDiscounts(r);
  for (const [i, t] of r.items.entries()) {
    if (t.category === "discount") {
      const prev = items[items.length - 1];
      const discount = discounts.get(i);
      if (!prev || !discount)
        return {
          error:
            "Check which product the discount belongs to before entering it.",
        } as const;
      prev.discount = discount;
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
