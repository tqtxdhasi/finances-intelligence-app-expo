// Generated from @receiptlab/engine by tools/sync-engine.mjs
import { parse } from "./parser";
import { issues, key, type Receipt } from "./model";
import { Memory, productRules, type ProductRule } from "./learning";
export { parse as parseReceipt, classify } from "./parser";
export { issues, balanced, type Receipt, type Item } from "./model";
export { validate as validateReceipt } from "./validation";
export { Memory, productRules, type ProductRule } from "./learning";

export type EngineOptions = {
  memory?: Memory;
  rules?: readonly ProductRule[];
  merchants?: Readonly<Record<string, string>>;
};
export function createEngine(options: EngineOptions = {}) {
  const rules = productRules(options.rules ?? []);
  const merchants = new Map(
    Object.entries(options.merchants ?? {}).map(([k, v]) => [key(k), v]),
  );
  function enrich(receipt: Receipt) {
    const names = receipt.items.map((t) => t.name);
    const vendor = merchants.get(key(receipt.vendor));
    if (vendor) receipt.vendor = vendor;
    options.memory?.apply(receipt);
    rules(receipt, names);
    return { receipt, issues: issues(receipt) };
  }
  return {
    analyze(text: string) {
      return enrich(parse(text));
    },
  };
}
export {
  receiptForm,
  lineGrosze,
  measuredLine,
  changeUnit,
  comparisonPrice,
} from "./form";
export * from "./partial";
