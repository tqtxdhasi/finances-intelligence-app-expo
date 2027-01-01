// Generated from @receiptlab/engine by tools/sync-engine.mjs
import { Decimal as BaseDecimal } from "decimal.js";
import { fields, itemFields } from "./patterns";
const Decimal = BaseDecimal.clone({ precision: 28 });
export type Item = Record<(typeof itemFields)[number], string> & {
  suggestion?: { name: string; category: string };
  review?: string;
  confirmedName?: boolean;
  printedName?: string;
};
export type Receipt = Record<(typeof fields)[number], string> & {
  flags: string[];
  items: Item[];
};
export type Decision = "auto" | "review" | "checked" | "ignored" | "duplicate";
export type DocumentRecord = Receipt & {
  id: string;
  archive: string;
  decision: Decision;
  revision: number;
  source: string;
  engine: string;
  pages: number;
  status: Decision;
  warning: string;
  raw: string;
  alternate: string;
};
export const clean = (s: string) => s.trim().replace(/\s+/g, " ");
const polish: Record<string, string> = {
  Ą: "A",
  Ć: "C",
  Ę: "E",
  Ł: "L",
  Ń: "N",
  Ó: "O",
  Ś: "S",
  Ź: "Z",
  Ż: "Z",
};
export function norm(s: string) {
  const upper = s.toUpperCase().replace(/[ĄĆĘŁŃÓŚŹŻ]/g, (ch) => polish[ch]);
  return (
    typeof upper.normalize === "function" ? upper.normalize("NFKD") : upper
  ).replace(/[\u0300-\u036f]/g, "");
}
export const key = (s: string) => norm(s).replace(/[^A-Z0-9]/g, "");
export const dec = (v: BaseDecimal.Value) =>
  new Decimal(String(v).replace(",", ".").replace(/ /g, ""));
export const money = (v: BaseDecimal.Value) => dec(v).toFixed(2);
export function validDate(day: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(day) &&
    !day.startsWith("0000") &&
    Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().startsWith(day)
  );
}
export const sum = (items: Item[]) =>
  items.reduce((a, t) => a.plus(dec(t.amount)), dec(0));
export const balanced = (r: Receipt) =>
  !!(
    r.total &&
    r.items.length &&
    r.items.every((t) => t.amount) &&
    sum(r.items).eq(dec(r.total))
  );
export function issues(r: Receipt) {
  const reasons = [...r.flags];
  for (const k of ["date", "time", "payment", "vendor", "total"] as const)
    if (!r[k]) reasons.push("missing " + k);
  if (!r.items.length) reasons.push("no items");
  else if (!balanced(r)) reasons.push("items do not match total");
  const meat = r.items.filter((t) => t.category === "meat");
  if (meat.some((t) => !t.kg)) reasons.push("missing meat weight");
  if (meat.some((t) => t.weight_source.startsWith("check")))
    reasons.push("check meat weight");
  if (meat.some((t) => t.kg && dec(t.kg).gt(10)))
    reasons.push("large meat weight");
  return [...new Set(reasons)];
}
