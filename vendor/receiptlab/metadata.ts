// Generated from @receiptlab/engine by tools/sync-engine.mjs
import { matches, last } from "./matches";
import { DATE_RE, TIME_RE, AMT, vendors } from "./patterns";
import { clean, norm, key, money, validDate, type Receipt } from "./model";
export const amounts = (s: string) =>
  Array.from(matches(s, AMT), (m) => money(m[1]));
export function datesTimes(lines: string[]) {
  const dates: string[] = [],
    times: string[] = [],
    flags: string[] = [];
  let date = "",
    time = "",
    ds = -1,
    ts = -1;
  for (const line of lines) {
    const s = norm(line);
    if (/WAZN|EXPIR|PROMOC|OTWARC|CZYNN|GODZINY|TERMIN|VALID UNTIL/.test(s))
      continue;
    const found: string[] = [],
      clocks: string[] = [];
    for (const [, a, b, c] of matches(s, DATE_RE, /\d/)) {
      if (a.length === c.length || ![a.length, c.length].includes(4)) continue;
      const [y, d] = a.length === 4 ? [a, c] : [c, a],
        day = [y, b.padStart(2, "0"), d.padStart(2, "0")].join("-");
      if (+y >= 1900 && validDate(day)) found.push(day);
    }
    // A separator in "2026-01-13 : 14:22" must not turn day 13 into an hour.
    const clockText = found.length ? s.replace(DATE_RE, " ") : s;
    for (const m of matches(clockText, TIME_RE, /[\d:,.]/)) {
      if (
        /(?:NR|TEL|TRANS|KASJER|POS)\s*$/.test(clockText.slice(0, m.index)) ||
        (!found.length && /[*×]|\d[.,]\d{2}/.test(s))
      )
        continue;
      clocks.push(
        m[1].padStart(2, "0") + ":" + m[2] + (m[3] ? ":" + m[3] : ""),
      );
    }
    const score =
      (clocks.length && found.length ? 5 : 0) +
      (/DATA|SPRZED|GODZ|TRANSAK/.test(s) ? 2 : 0);
    dates.push(...found);
    times.push(...clocks);
    if (found.length && score >= ds) {
      ds = score;
      date = last(found.sort())!;
    }
    if (clocks.length && score >= ts) {
      ts = score;
      time = last(clocks.sort())!;
    }
  }
  if (new Set(dates).size > 1) flags.push("multiple dates");
  if (new Set(times.map((t) => t.slice(0, 5))).size > 1)
    flags.push("multiple times");
  const now = new Date();
  if (
    date >
    new Date(+now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  )
    flags.push("future date");
  return { date, time, flags };
}
export function metadata(lines: string[]): Receipt {
  const { date, time, flags } = datesTimes(lines),
    text = lines.join("\n");
  const hd = clean(
    norm(text)
      .split(/PARA.{0,6}\s+F/)[0]
      .split("\n")
      .slice(0, 10)
      .join(" "),
  );
  const nip = (
    hd.match(/\bNIP\s*[:.]?\s*(\d(?:[ -]?\d){9})(?!\d)/)?.[1] || ""
  ).replace(/\D/g, "");
  let vendor: string =
    vendors.find((v) => new RegExp("\\b" + norm(v) + "\\b").test(hd)) || "";
  if (!vendor && (key(hd).includes("ALDISP") || nip === "1070002973"))
    vendor = "ALDI";
  if (!vendor && nip === "7121008323") vendor = "Stokrotka";
  if (!vendor) {
    vendor =
      lines
        .slice(0, 5)
        .find(
          (l) =>
            /[A-Z]{3}/.test(norm(l)) &&
            !/PARA|NIP|WWW|[0-9]{3}|TEL|SUMA|FISK|^UL[. ]|[,*]\d/.test(norm(l)),
        )
        ?.replace(/^[ ._*•|-]+|[ ._*•|-]+$/g, "")
        .slice(0, 52) || "";
    if (vendor) flags.push("check store");
  }
  const receipt_no =
    text.match(/\bNR\s*SYS[.,: ]+(\d{4}\/[\d/]+)/i)?.[1] ||
    text.match(
      /\bNR\s*(?:(?:PARAGONU|WYDR|DOK)\.?)?[\s.:]+(\d{3,}(?:\/\d+)?)/i,
    )?.[1] ||
    "";
  let total = "",
    due = "",
    tax = "",
    card = "";
  const methods = new Set<string>();
  for (const line of lines) {
    const s = norm(line),
      k = key(s),
      v = last(amounts(s));
    if (
      /\b(?:KART\s*A|CARD\b|VISA\b|MASTERCARD\b)/.test(s) &&
      !/LOJAL|KARTA KLIENT/.test(s)
    ) {
      methods.add("card");
      if (v) card = v;
    }
    if (/\b(?:GOT[O0D].{0,3}KA|CASH)\b/.test(s) && !s.includes("RESZTA"))
      methods.add("cash");
    if (/\bBLIK\b/.test(s)) methods.add("BLIK");
    if (!v) continue;
    if (/SU[MHN]A[P][TFI]U|PODATEKPTU/.test(k)) tax = v;
    else if (/DOZAPLAT|DOZAPTAT|AMOUNTDUE/.test(k)) due = v;
    else if (
      /SU[MHNT](?:A|FL|H)PLN|PLNSU[MHN]A/.test(k) ||
      /^(?:GRAND )?(?:TOTAL|SUMA|RAZEM)\s*[:=]?\s*\d/.test(s)
    )
      total = v;
  }
  if (methods.size > 1) flags.push("check split payment");
  let payment = [...methods].sort().join("+");
  const lastFour = text.match(/(?:[*X•][ -]*){3,}(\d{4})\b/i)?.[1];
  if (payment === "card" && lastFour) payment += "-" + lastFour;
  if (!total && !due && card) {
    total = card;
    flags.push("total from card slip");
  }
  if (card && (due || total) && card !== (due || total) && methods.size === 1)
    flags.push("card amount differs");
  if (/\b(EUR|USD|GBP|UAH)\b/i.test(text))
    flags.push("check currency, reports assume PLN");
  if ((norm(text).match(/PARA.{0,5}\s+F[I ]/g) || []).length > 1)
    flags.push("possible multiple receipts");
  return {
    date,
    time,
    vendor,
    payment,
    total,
    paid: due || total,
    tax,
    nip,
    receipt_no,
    note: "",
    flags,
    items: [],
  };
}
