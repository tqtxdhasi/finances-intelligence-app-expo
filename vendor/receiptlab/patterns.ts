// Generated from @receiptlab/engine by tools/sync-engine.mjs
export const vendors = [
  "Stokrotka",
  "Biedronka",
  "Lidl",
  "Carrefour",
  "Auchan",
  "Kaufland",
  "Netto",
  "Dino",
  "Żabka",
  "ALDI",
  "Rossmann",
  "Hebe",
  "Apteka",
  "IKEA",
  "Leroy Merlin",
  "Castorama",
  "Circle K",
  "Shell",
  "Empik",
  "Decathlon",
  "Pepco",
  "Pizzeria",
  "Action",
  "Sinsay",
  "Reserved",
  "AWITEKS",
  "Lewiatan",
  "Intermarché",
  "SPAR",
] as const;
export const categories = [
  [
    "household",
    "PAPI|TOAL|MYD[ŁLT]|MVO|WORKI|CZNIK|PO[DO]PASK|TAMPON|OPAKOWAN|NAWIL",
  ],
  ["pet_food", "\\bKARMA|DLA PSA|DLA KOTA|PET FOOD"],
  [
    "pantry",
    "PRZYP|KNORR|\\bSOS\\b|BULION|KONC\\.|MAKARON|SPAGH|CUKIER|OLEJ|KASZA|\\bRY[ZT]\\b|SOL JOD|VEGE|WEGE|BEZMI|ROSLIN",
  ],
  [
    "prepared",
    "NUGGET|PANIER|ZAPIEKAN|SAJGON|LASAGN|KEBAB|BURGER|PIZZ|PIEROG|PIELMI|NALES|FRYTK|KANAPK|ZUPA|SALATK|TORTILL|NOODLE|DUMPLING",
  ],
  [
    "fish",
    "LOSOS|OSOS\\b|PSTR[AĄ][G6]|TUNCZY|SLEDZ|RYBA|DORSZ|SALMON|TUNA|FISH",
  ],
  [
    "meat",
    "\\bWIEP|\\bWOL[O. ]|\\bWOL[ÓO]W|KURCZ|INDY|INDK|IN[OD]Y\\.|PODUD|MIELO|MI[E~]SO\\b|SCHAB|KARK[.O]|KARCZEK|POLEDW|PIERS[I ]|LOPATK|UDZIEC|DR[OÓ]B|DROBIO|WATROB|CIEL[.E]|STEK\\b|GULASZ (?:IND|WIE)|ZEBER|SKRZYD|BEEF|PORK|TURKEY|CHICKEN|\\bLAMB\\b|\\bMINCE",
  ],
  [
    "processed_meat",
    "PAR.{0,4}WK|SZ[2]?[YV]NK|KIELB|KABAN|PASZTET|WEDLIN|SALAMI|BOCZEK|SAUSAG|BACON|\\bHAM\\b",
  ],
  [
    "produce",
    "SZPINAK|ARBUZ|POMI[D0O]|POHID|OG[6O]R|BANAN|ZIEMN|Z.E..NIAK|JABL|PO[HM]ARANC|POMAR|KAPUST|GREJP|KALAF|PIECZAR|WARZ|CEBUL|MARCHEW|Z[I1]E.NIAK",
  ],
  [
    "dairy",
    "\\bSER\\b|SEREK|GOUDA|MOZZ|MLEKO|HLEKO|MASLO|[MN]ASTO|MIET\\.|JAJA|JOGUR|KEFIR",
  ],
  ["drinks", "W[O0]?[DO]A |WOOA|ZRODL|N/GAZ|HERBA|KAWA|\\bSOK\\b|CISOWI"],
  ["bakery", "CHLEB|KAJZER|ROGAL|BAGIET|BULKA"],
  [
    "snacks",
    "NUSSKATI|\\bBATON\\b|ORZECH|KAKA|CZEKO|DONUT|CHIPS|CIAST|PIEGUS|KNOPPER|BAHLSEN|BISZK|SERNIK",
  ],
  ["flowers", "ROZA\\b|EKWADOR|KWIAT"],
] as const;
export const fields = [
  "date",
  "time",
  "vendor",
  "payment",
  "total",
  "paid",
  "tax",
  "nip",
  "receipt_no",
  "note",
] as const;
export const itemFields = [
  "name",
  "category",
  "quantity",
  "unit",
  "unit_price",
  "amount",
  "kg",
  "weight_source",
  "vat",
  "raw",
] as const;
export const DATE_RE = new RegExp(
  '(20\\d{2}|19\\d{2}|\\d{1,2})\\s*[-./"–]{1,2}\\s*(\\d{1,2})\\s*[-./"–]{1,2}\\s*(\\d{4}|\\d{1,2})(?!\\d)',
  "g",
);
export const TIME_RE = new RegExp(
  "([01]?\\d|2[0-3])\\s*:\\s*([0-5]\\d)(?:\\s*:\\s*([0-5]\\d))?(?!\\d)",
  "g",
);
export const AMT = new RegExp("(-?\\s*\\d{1,6}\\s*[,.]\\s*\\d{2})(?!\\d)", "g");
export const PACK = new RegExp(
  "(?:(\\d{1,2})\\s*[X×*]\\s*)?(\\d{1,4}(?:[.,]\\d{1,3})?)\\s*(KG|DAG|DKG|G)(?![A-Z])",
  "g",
);
export const QTY = new RegExp(
  "(\\d{1,5}(?:[.,]\\d{1,4})?|[IL{])\\s*(KG|K9|K6|KQ|DAG|DKG|G|[S$8~][Z2]+[TR7]|OP|L|ML|PCS?|SZTUK)?\\.?\\s*[,✓·.]*\\s*[X×*#«•¥]\\s*[«]?\\s*(?=[0-9OAS])",
  "ig",
);
export const PRICE = new RegExp(
  "(-?\\d{1,6})\\s*[,.;:$~)J}I']\\s*-?([0-9]{2})",
  "ig",
);
export const DISC = new RegExp(
  "^(?:[OQ0G□]PUST(?![YV])|RABAT\\b|ZNIZKA|OBNIZKA|DISCOUNT)",
  "i",
);
export const STOP = new RegExp(
  "^(?:SPRZE|SU[MN]A OP|KWOTA|P[ITF]U\\b|SUM[AHF]|SUHA|PODSUM|SP[.: ]\\s*(?:OP|ZW)|RAZEM|TOTAL|ROZLICZ|OPUST[YV]|DO ZAPL|ZAP.ACON|KARTA\\b|GOTOW|RESZTA|R[A-Z]ZEM|PLATNOS|NIP\\b|WPLAC|PODATEK|CHANGE|CASH|SUBTOTAL)",
  "",
);
