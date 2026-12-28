// Generated from @receiptlab/engine by tools/sync-engine.mjs
import { fields, itemFields } from "./patterns";
import {
  balanced,
  clean,
  dec,
  validDate,
  type DocumentRecord,
  type Receipt,
} from "./model";
import { mass } from "./parser";
function sanitize<K extends string>(
  keys: readonly K[],
  row: Record<K, unknown>,
) {
  const result = {} as Record<K, string>;
  for (const k of keys) {
    let v = clean(String(row[k] ?? ""));
    if (v.length > 2000) throw Error("Too long: " + k);
    if (
      v &&
      [
        "total",
        "paid",
        "tax",
        "unit_price",
        "amount",
        "quantity",
        "kg",
      ].includes(k)
    ) {
      const weight = k === "quantity" || k === "kg";
      if (
        !(
          weight ? /^-?\d{1,9}(?:[.,]\d{1,6})?$/ : /^-?\d{1,9}(?:[.,]\d{1,2})?$/
        ).test(v)
      )
        throw Error("Invalid " + k + ": " + v);
      if (weight && dec(v).lt(0))
        throw Error("Use a positive " + k + " or leave it blank");
      v = v.replace(",", ".");
    }
    result[k] = v;
  }
  return result;
}
export function validate(data: Receipt & Pick<DocumentRecord, "decision">) {
  const r: Receipt = { ...sanitize(fields, data), flags: [], items: [] };
  if (r.date && !validDate(r.date)) throw Error("Use YYYY-MM-DD");
  if (r.time && !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(r.time))
    throw Error("Use HH:MM or HH:MM:SS");
  if (r.payment.replace(/\D/g, "").length > 4)
    throw Error("Use a card nickname or last four digits only");
  for (const a of data.items) {
    const t = sanitize(itemFields, a);
    if (!t.name) throw Error("Each line needs a name");
    t.category = t.category.toLowerCase() || "unknown";
    if (!t.kg) t.weight_source = "";
    else if (
      !t.weight_source ||
      (data.decision === "checked" && t.weight_source.startsWith("check"))
    )
      t.weight_source = "manual";
    r.items.push(t);
  }
  if (data.decision === "checked") {
    if (!r.date) throw Error("Set a purchase date or save as a draft");
    if (!balanced(r))
      throw Error(
        "To include a receipt, match the fiscal total to the item lines including discounts",
      );
    for (const t of r.items)
      if (
        Object.prototype.hasOwnProperty.call(mass, t.unit) &&
        t.quantity &&
        t.kg &&
        dec(t.quantity).mul(mass[t.unit]).sub(t.kg).abs().gt(".00001")
      )
        throw Error("Check weight against quantity for " + t.name);
    r.paid ||= r.total;
  }
  return r;
}
