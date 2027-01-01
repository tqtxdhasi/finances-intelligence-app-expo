// Generated from @receiptlab/engine by tools/sync-engine.mjs
import { clean, key, norm, dec, type Receipt, type Item } from "./model";
type Product = { name: string; category: string; pack: string };
type Match = ["exact" | "suggest", Product] | ["ambiguous" | "new", null];
const label = (s: string) =>
  clean(
    norm(s)
      .replace(/(\d),(?=\d)/g, "$1.")
      .replace(/[.]/g, (_, i, v) =>
        /\d/.test(v[i - 1]) && /\d/.test(v[i + 1]) ? "." : " ",
      ),
  );
const repair = (s: string) => s.replace(/(^|\D)(\d{2,4})6\b/g, "$1$2G");
const approx = (s: string) => repair(s).replace(/ /g, "");
const sizes = (s: string) => (s.match(/\d+(?:[.]\d+)?/g) || []).join(",");
const variants = (s: string) =>
  (
    repair(s)
      .match(/\d(?:XL|XS|KG|ML|[SMLG])\b|\b(?:XL|XS|[SML])\b/g)
      ?.map((v) => v.replace(/^\d/, "")) || []
  ).join(",");

// SequenceMatcher without autojunk. Resolve ties by earliest left then right start.
function ratio(a: string, b: string) {
  const stack = [[0, a.length, 0, b.length]];
  let total = 0;
  while (stack.length) {
    const [lo, hi, start, end] = stack.pop()!;
    let x = 0,
      y = 0,
      best = 0;
    const lengths = new Uint32Array(end + 1);
    for (let i = lo; i < hi; i++) {
      let prev = 0;
      for (let j = start; j < end; j++) {
        const old = lengths[j];
        lengths[j] = a[i] === b[j] ? prev + 1 : 0;
        prev = old;
        if (lengths[j] > best) {
          best = lengths[j];
          x = i - best + 1;
          y = j - best + 1;
        }
      }
    }
    if (!best) continue;
    total += best;
    if (x > lo && y > start) stack.push([lo, x, start, y]);
    if (x + best < hi && y + best < end)
      stack.push([x + best, hi, y + best, end]);
  }
  return (2 * total) / (a.length + b.length);
}
export class Memory {
  byStore = new Map<string, Map<string, Map<string, Product>>>();
  learn(vendor: string, a: Item, t: Item) {
    const k = key(vendor) + "/" + a.unit,
      text = label(a.name);
    if (
      !key(vendor) ||
      !text ||
      !a.unit ||
      a.unit !== t.unit ||
      ["unknown", "discount", ""].includes(t.category) ||
      !t.name
    )
      return;
    const pack =
      a.unit === "pcs" && Number(t.quantity) > 0 && Number(t.kg) > 0
        ? dec(t.kg).div(t.quantity).toFixed()
        : "";
    const p = { name: t.name, category: t.category, pack };
    if (!this.byStore.has(k)) this.byStore.set(k, new Map());
    const store = this.byStore.get(k)!;
    if (!store.has(text)) store.set(text, new Map());
    store.get(text)!.set(JSON.stringify(p), p);
  }
  match(vendor: string, t: Item, suggest = false): Match {
    const text = label(t.name),
      known = this.byStore.get(key(vendor) + "/" + t.unit);
    if (t.category === "discount" || !known) return ["new", null];
    const exact = known.get(text);
    if (exact) {
      const p = [...exact.values()][0];
      if (
        exact.size !== 1 ||
        (p.pack &&
          t.kg &&
          t.quantity &&
          !dec(t.kg).eq(dec(p.pack).mul(t.quantity)))
      )
        return ["ambiguous", null];
      return ["exact", p];
    }
    if (!suggest || text.length < 6) return ["new", null];
    const probe = approx(text),
      sig = variants(text),
      numbers = sizes(probe),
      scores = new Map<string, { p: Product; score: number }>();
    for (const [alias, options] of known) {
      if (
        options.size !== 1 ||
        variants(alias) !== sig ||
        sizes(approx(alias)) !== numbers
      )
        continue;
      const score = ratio(probe, approx(alias)),
        [id, p] = [...options][0];
      if (score >= 0.84 && score > (scores.get(id)?.score || 0))
        scores.set(id, { score, p });
    }
    const [a, b] = [...scores.values()].sort((a, b) => b.score - a.score);
    return a && (!b || a.score - b.score >= 0.06)
      ? ["suggest", a.p]
      : ["new", null];
  }
  apply(r: Receipt) {
    for (const t of r.items) {
      const [how, p] = this.match(r.vendor, t);
      if (how === "ambiguous") r.flags.push("conflicting product history");
      if (how !== "exact") continue;
      const printed = label(t.name);
      t.printedName ??= t.name;
      t.name = p.name;
      t.category = p.category;
      if (
        p.pack &&
        t.quantity &&
        (!t.kg || t.weight_source.startsWith("check"))
      ) {
        t.kg = dec(p.pack).mul(t.quantity).toFixed();
        if (!/\d\s*(?:KG|G|DAG|DKG)\b/.test(printed)) {
          t.weight_source = "check previous pack";
          r.flags.push("confirm pack size");
        } else t.weight_source = "previously checked";
      }
    }
  }
}
export type ProductRule = {
  vendor?: string;
  name: string;
  category?: string;
  kgPerPiece?: string;
};
export function productRules(input: readonly ProductRule[]) {
  const data = input.map((r) => [
    r.vendor || "",
    r.name,
    r.category || "",
    r.kgPerPiece || "",
  ]);
  const rules = new Map<string, [string, string]>();
  for (const [vendor, name, cat, weight] of data) {
    if (!clean(name || "")) continue;
    const kg = clean(weight || "");
    if (kg && (!/^\d{1,4}(?:[.,]\d{1,6})?$/.test(kg) || dec(kg).lte(0)))
      throw Error("Invalid kg_per_piece for " + name);
    rules.set(key(vendor) + "/" + norm(clean(name)), [
      cat.trim().toLowerCase(),
      kg,
    ]);
  }
  return (r: Receipt, original?: string[]) => {
    function lookup(name: string) {
      const k = "/" + norm(clean(name));
      return rules.get(key(r.vendor) + k) || rules.get(k);
    }
    r.items.forEach((t, i) => {
      const rule = lookup(t.name) || (original && lookup(original[i]));
      if (!rule || t.category === "discount") return;
      const [cat, kg] = rule;
      if (cat) t.category = cat;
      if (kg && t.unit === "pcs" && t.quantity) {
        t.kg = dec(kg).mul(t.quantity).toFixed();
        t.weight_source = "rule";
      }
    });
  };
}
