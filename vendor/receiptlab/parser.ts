// Generated from @receiptlab/engine by tools/sync-engine.mjs
import { matches, last } from "./matches";
import { categories, DISC, STOP, PACK, PRICE, QTY } from "./patterns";
import {
  norm,
  clean,
  dec,
  money,
  sum,
  type Item,
  type Receipt,
} from "./model";
import { metadata, amounts } from "./metadata";

const rules = categories.map(([c, p]) => [c, new RegExp(p)] as const);
export function classify(name: string, vendor: string) {
  if (vendor === "Apteka") return "health";
  if (vendor.startsWith("Pizzeria")) return "prepared";
  const s = norm(name);
  if (
    /^(?:SZYNKA|PAR[O06]WK|KIELB|KABAN|PASZTET|WEDLIN|SALAMI|BOCZEK|FUET\b)/.test(
      s,
    )
  )
    return "processed_meat";
  return rules.find(([, p]) => p.test(s))?.[0] || "unknown";
}
export const mass: Record<string, number> = {
  kg: 1,
  g: 0.001,
  dag: 0.01,
  dkg: 0.01,
};
function weight(
  name: string,
  quantity: string,
  unit: string,
  cat: string,
): [string, string] {
  const none: [string, string] = ["", ""];
  if (!quantity || ["health", "flowers", "household", "discount"].includes(cat))
    return none;
  const qty = dec(quantity);
  let kg, origin;
  if (mass[unit]) {
    kg = qty.mul(mass[unit]);
    origin = "weighed";
  } else if (unit === "pcs") {
    const s = norm(name),
      packs = [...matches(s, PACK, /\d/)];
    if (packs.length === 1) {
      const [, count, n, u] = packs[0];
      kg = qty
        .mul(count || 1)
        .mul(dec(n))
        .mul(mass[u.toLowerCase()]);
      origin = "package";
    } else if (!packs.length) {
      if (/\bB[O0][O0]G\b/.test(s))
        return [qty.mul(0.8).toFixed(qty.dp() + 1), "check 800G"];
      const m = matches(
        s,
        /(\d{2,3})\s*6(?:$| (?:MIX|HIX|HILSANI|MILSANI|OPA))/g,
        /\d/,
      )[0];
      if (!m || +m[1] % 5 || cat === "unknown") return none;
      const count = s.slice(0, m.index).match(/(\d{1,2})\s*X\s*$/)?.[1];
      kg = qty
        .mul(m[1])
        .mul(count || 1)
        .div(1000);
      origin = "check G/6";
    } else return none;
  } else return none;
  return kg.gt(0) && kg.lte(100) ? [kg.toFixed(), origin] : none;
}
function item(
  name: string,
  category: string,
  quantity: string,
  unit: string,
  price: string,
  amount: string,
  raw: string,
  vat = "",
): Item {
  const [kg, weight_source] = weight(name, quantity, unit, category);
  return {
    name,
    category,
    quantity,
    unit,
    unit_price: price,
    amount: money(amount),
    kg,
    weight_source,
    vat,
    raw,
  };
}
const prices = (s: string) =>
  Array.from(matches(s, PRICE), (m) => dec(m[1] + "." + m[2]));

// A damaged tax heading can otherwise become a product with a missing quantity.
function summaryLine(s: string) {
  if (STOP.test(s)) return true;
  const label = s.replace(/[^A-Z0-9]/g, "");
  return (
    /^(?:[OQU0]PUST[YV][LT]ACZ|SU(?:M|11|N)AOPUST|SUMMAP[TI][UY])/.test(
      label,
    ) ||
    /^(?:[PIT]?[S5]PR.{0,7}(?:OPOD|.P.DAT|DATK|.{0,5}KOWANA)|.{0,9}OPODATKOWANA)/.test(
      label,
    )
  );
}

// Only repair a conflicting line when its own multiplication independently
// explains the entire gap. Keep the printed text and require a review.
function reconcileLine(r: Receipt) {
  if (
    !r.total ||
    !r.items.length ||
    r.paid !== r.total ||
    r.flags.some((f) =>
      /card amount differs|multiple receipts|discount|split payment/.test(f),
    )
  )
    return;
  const gap = dec(r.total).minus(sum(r.items));
  if (gap.isZero()) return;
  const conflicts = r.items.filter(
    (t) =>
      t.quantity &&
      t.unit_price &&
      !dec(t.quantity).mul(t.unit_price).toDP(2).eq(t.amount),
  );
  if (conflicts.length !== 1) return;
  const t = conflicts[0];
  const calculated = dec(t.quantity).mul(t.unit_price).toDP(2);
  if (calculated.gt(0) && calculated.minus(t.amount).eq(gap)) {
    t.review = "Recalculated amount";
    t.amount = money(calculated);
    r.flags.push("check recalculated line amount");
  }
}
export function parse(text: string) {
  const lines = text
    .split(/[\n\r\v\f\x1c-\x1e\x85\u2028\u2029]/)
    .map(clean)
    .filter(Boolean);
  const r = metadata(lines),
    { items, vendor } = r,
    flags: string[] = [];
  const head = lines.findIndex((l) => /PARA.{0,7}\s+F/.test(norm(l)));
  let pending = "";
  for (const line of lines.slice(head + 1)) {
    let raw = line,
      s = norm(line).replace(/^[ •|~_–\\-]+|[ •|~_–\\-]+$/g, "");
    if (!s) continue;
    if (summaryLine(s)) {
      if (items.length || head >= 0) break;
      pending = "";
      continue;
    }
    if (DISC.test(s)) {
      const p = last(prices(s.replace(/\{/g, "1").replace(/~/g, "-")));
      if (p)
        items.push(
          item(line, "discount", "", "", "", money(p.abs().neg()), raw),
        );
      else flags.push("unreadable discount");
      pending = "";
      continue;
    }
    // A detached quantity row may retain just a tax letter and a noisy comma.
    const detached = s.match(
      /^[A-G][~ ]*(\d{1,2})\s*X\s*(\d{1,4})\s*\/\s*(\d\d)\s+(\d+[.,]\s*\d\d)[A-G]?$/,
    );
    if (
      pending &&
      detached &&
      dec(detached[1])
        .mul(detached[2] + "." + detached[3])
        .eq(dec(detached[4]))
    ) {
      s =
        detached[1] +
        " X " +
        detached[2] +
        "," +
        detached[3] +
        " " +
        detached[4];
      flags.push("check wrapped price");
    }
    if (vendor === "Stokrotka")
      s = s.replace(/\b1\s*~\s*(?=\d+[.,]\d\d\s+\d)/, "1 X ");
    let pieceInferred = false;
    if (vendor === "ALDI") {
      // Only treat a mangled 1SZT as one piece with two identical prices.
      const piece = s.replace(
        /\b(?:W2T|1S2L|1527)\s*[*«X]\s*(\d+[.,]\d\d)\s+\1(?=\D|$)/,
        "1SZT X $1 $1",
      );
      pieceInferred = piece !== s;
      if (pieceInferred) flags.push("check inferred piece count");
      s = piece;
    }
    s = s
      .replace(/(\d)\s*([.,])\s*(?=\d)/g, "$1$2")
      .replace(/(^|\W)([1-9])82[T7]\b/g, "$1$2SZT")
      .replace(/(\d(?:SZT|S2T|KG|K9))\s*[+~=]\s*(?=\d+[.,]\d\d)/g, "$1 * ")
      .replace(/\b1\s*[X*]\s*B([.,]\d\d)\s+8\1/g, "1 X 8$1 8$1")
      .replace(/\b(\d+)ST\s*X(?=\s*\d)/g, "$1SZT X")
      .replace(/([X*])\s*(\d{1,4})[!](\d\d)(?=\s+\d+[.,]\d\d)/g, "$1$2,$3")
      .replace(/([1-9IL]SZT),\s*(?=\d)/g, "$1 * ");
    const m = last(matches(s, QTY, /[\d.,]/, true));
    if (!m) {
      if (
        /[A-Z]{3}/.test(s) &&
        !/\d{5}|PARAG|KASJ|WYDR|UL\.|BDO|TE[L.]/.test(s)
      ) {
        const a = s.match(/^(.{2,}?)\s+(-?\d{1,6}[.,]\d\d)\s*([A-G]?)$/);
        if (
          a &&
          (head >= 0 || items.length) &&
          !/[\/:%]|[*×]|[0-9] X/.test(s)
        ) {
          items.push(
            item(a[1], classify(a[1], vendor), "", "", "", a[2], raw, a[3]),
          );
          flags.push("line without quantity");
          pending = "";
        } else pending = line;
      }
      continue;
    }
    let prefix = s.slice(0, m.index).replace(/^[ =_·.{|]+|[ =_·.{|]+$/g, "");
    if (!prefix && pending) {
      prefix = norm(pending);
      raw = pending + " | " + raw;
    }
    pending = "";
    if (!/[A-Z]{2}/.test(prefix)) continue;
    const suffix = s.slice(m.index! + m[0].length),
      vals = prices(suffix);
    if (!vals.length) {
      flags.push("unreadable price");
      continue;
    }
    prefix = prefix.replace(/(\d)\s+G$/, "$1G");
    const vat =
      suffix.match(/([A-G])\W*$/)?.[1] || prefix.match(/\s([A-G])$/)?.[1] || "";
    let name = prefix.replace(/\s+[A-G]$/, "").trim();
    if (vendor === "Stokrotka") {
      if (/^[A-G][ _]/.test(name)) name = name.slice(2).trim();
      else if (
        vat &&
        name.startsWith(vat) &&
        name.length > 2 &&
        name[1].toUpperCase() !== name[1].toLowerCase()
      )
        name = name.slice(1);
    } else if (vendor === "Carrefour") name = name.replace(/^[A-G][ _]+/, "");
    const num = /^\d/.test(m[1])
        ? m[1].replace(",", ".").replace(/^0+(?=\d)/, "")
        : "1",
      q = dec(num);
    let u = (m[2] || "").toUpperCase();
    if (
      ["K9", "K6", "KQ"].includes(u) ||
      (!u && /\bKG$/.test(name) && !matches(name, PACK, /\d/).length)
    )
      u = "KG";
    if (!u && !q.isInteger()) {
      u = "KG";
      flags.push("check implied kg");
    }
    const unit =
      mass[u.toLowerCase()] || ["L", "ML"].includes(u)
        ? u.toLowerCase()
        : "pcs";
    // A dropped decimal separator can turn 0.632 kg into 1632 pieces.
    // A lone price can't substantiate a line larger than the entire purchase.
    if (
      vals.length === 1 &&
      q.gte(100) &&
      r.total &&
      q.mul(vals[0]).gt(r.total)
    ) {
      flags.push("check unreadable quantity");
      continue;
    }
    const price = vals[0],
      amount = vals.length === 1 ? price.mul(q).toDP(2) : last(vals)!;
    if (vals.length === 1) flags.push("one price unreadable");
    if (q.mul(price).minus(amount).abs().gt(".0101") || q.lte(0))
      flags.push("quantity × price differs");
    items.push(
      item(
        name,
        classify(name, vendor),
        num,
        unit,
        money(price),
        money(amount),
        raw,
        vat,
      ),
    );
    if (vals.length === 1)
      items[items.length - 1].review = "Only one price was readable";
    if (pieceInferred) items[items.length - 1].review = "Inferred piece count";
  }
  if (flags.includes("unreadable discount")) {
    const totals = lines.filter((l) =>
      /SU[MN]A\s+OPUST|OPUSTY\s+LACZ/.test(norm(l)),
    );
    const v = totals.length === 1 && last(amounts(totals[0]));
    if (v) {
      const rem = dec(v)
        .abs()
        .neg()
        .minus(sum(items.filter((i) => i.category === "discount")));
      if (rem.lt(0))
        items.push(
          item(
            "Discount balance (check)",
            "discount",
            "",
            "",
            "",
            money(rem),
            totals[0],
          ),
        );
    }
  }
  r.flags.push(...new Set(flags));
  if (
    r.flags.includes("card amount differs") &&
    r.total === r.paid &&
    items.length
  ) {
    const paid = sum(items);
    if (
      paid.gt(0) &&
      lines.some(
        (l) =>
          /KART\s*A|\bCARD\b/.test(norm(l)) &&
          amounts(l).some((v) => paid.eq(v)),
      )
    ) {
      r.total = r.paid = money(paid);
      r.flags.splice(r.flags.indexOf("card amount differs"), 1);
      r.flags.push("check total against card and items");
    }
  }
  reconcileLine(r);
  return r;
}
