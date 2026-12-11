import menuData from "@/data/menu_ssot.json";
import { formatVnd, normalizeVietnameseText } from "@/lib/format";
import type { MenuItem } from "@/types";

export const MENU_ITEMS = menuData as MenuItem[];
export const VALID_SSOT_PRICES = new Set(MENU_ITEMS.map((item) => item.price_vnd));

const SAFE_PREFIX_BY_CODE: Record<string, string[]> = {
  MN01: ["lau ga la e dac biet", "lau ga la e"],
  MN02: ["ba chi bo my nuong mat ong", "ba chi bo my"],
  MN03: ["combo gia dinh 4 nguoi", "combo gia dinh", "combo 4 nguoi"],
  MN04: ["tra dao cam sa", "tra dao"],
  MN05: ["com chien hai san trung muoi", "com chien hai san"],
  MN06: ["combo tiec cong ty 10 nguoi", "combo tiec cong ty", "combo 10 nguoi"],
  MN07: ["nom hoa chuoi tai heo", "nom hoa chuoi"],
  MN09: ["bo luc lac khoai tay chien", "bo luc lac"],
  MN10: ["nuoc ep dua hau nguyen chat", "nuoc ep dua hau"],
  MN11: ["suon nuong tang sot bbq", "suon nuong tang"],
  MN13: ["combo cap doi lang man", "combo cap doi"],
  MN14: ["khoai tay lac pho mai", "khoai tay lac"],
  MN15: ["tra chanh gia tay quang dong", "tra chanh gia tay"],
  MN16: ["lau thai tomyum hai san", "lau thai tomyum", "lau thai hai san"],
  MN17: ["ga rang muoi la chanh", "ga rang muoi"],
};

const COMBO_SIZE_BY_CODE: Record<string, number> = {
  MN03: 4,
  MN06: 10,
  MN13: 2,
};

export interface OrderLineItem {
  item: MenuItem;
  quantity: number;
}

export interface DeterministicMathContext {
  items: OrderLineItem[];
  expectedTotal: number | null;
  divisor: number | null;
  expectedSplit: number | null;
  isBillMathIntent: boolean;
  allowedPrices: Set<number>;
}

/** Extract numeric VND price candidates from text while ignoring quantities and percentages. */
export function extractVndAmounts(rawText: string): number[] {
  const folded = normalizeVietnameseText(rawText);
  const found: number[] = [];

  for (const m of folded.matchAll(/(?<!\d)([1-9]\d{0,2}(?:[.,]\d{3})+)(?!\d)/g)) {
    const digits = Number(m[1].replace(/[.,]/g, ""));
    if (Number.isFinite(digits) && digits >= 1_000) {
      found.push(digits);
    }
  }
  for (const m of folded.matchAll(/(?<!\d)([1-9]\d{1,3}(?:[.,]\d)?)\s*k\b/g)) {
    const val = Number(m[1].replace(",", "."));
    if (Number.isFinite(val)) {
      found.push(Math.round(val * 1000));
    }
  }
  for (const m of folded.matchAll(/(?<!\d)([1-9]\d{1,3})\s+000\b/g)) {
    found.push(Number(m[1]) * 1000);
  }
  for (const m of folded.matchAll(/(?<!\d)([1-9]\d{4,6})\s*(?:d|vnd|dong|₫)(?!\w)/g)) {
    found.push(Number(m[1]));
  }
  return found;
}

function getItemSearchPatterns(item: MenuItem): string[] {
  const custom = SAFE_PREFIX_BY_CODE[item.item_code];
  if (custom) {
    return custom;
  }
  const foldedName = normalizeVietnameseText(item.item_name);
  const words = foldedName.split(" ");
  return words.length >= 4
    ? [foldedName, words.slice(0, 4).join(" ")]
    : [foldedName];
}

export function matchesSsotDish(foldedText: string, item: MenuItem): boolean {
  return getItemSearchPatterns(item).some((pattern) =>
    foldedText.includes(pattern)
  );
}

export function findSsotDishes(foldedText: string): MenuItem[] {
  return MENU_ITEMS.filter((item) => matchesSsotDish(foldedText, item));
}

function parseOrderedItems(foldedText: string): OrderLineItem[] {
  const result: OrderLineItem[] = [];
  for (const item of MENU_ITEMS) {
    const patterns = getItemSearchPatterns(item);
    let bestIndex = -1;
    for (const pat of patterns) {
      const idx = foldedText.indexOf(pat);
      if (idx !== -1 && (bestIndex === -1 || idx < bestIndex)) {
        bestIndex = idx;
      }
    }
    if (bestIndex === -1) {
      continue;
    }
    const prefix = foldedText.slice(Math.max(0, bestIndex - 24), bestIndex);
    const qtyMatch =
      /(?:^|[\s,+(])(\d{1,2})\s*(?:x\s*|ly|noi|phan|dia|suat|set|combo|chai|coc|lon|cai|chen)?\s*$/.exec(
        prefix
      );
    const qty = qtyMatch ? Number(qtyMatch[1]) : 1;
    if (qty >= 1 && qty <= 50) {
      result.push({ item, quantity: qty });
    }
  }
  return result;
}

function parseDivisor(foldedUser: string, items: OrderLineItem[]): number | null {
  const match =
    /(?:chia(?:\s+deu)?(?:\s+ra)?(?:\s+cho)?|cho|moi|binh quan)\s*(\d{1,2})\s*(?:nguoi|khach)/.exec(
      foldedUser
    ) || /chia(?:\s+deu)?\s*(\d{1,2})\b/.exec(foldedUser);
  if (match) {
    const n = Number(match[1]);
    if (n >= 2 && n <= 50) {
      return n;
    }
  }
  if (items.length === 1 && items[0].quantity === 1) {
    const comboSize = COMBO_SIZE_BY_CODE[items[0].item.item_code];
    if (comboSize) {
      return comboSize;
    }
  }
  return null;
}

/**
 * Compute deterministic order totals and per-person splits directly from menu_ssot.json.
 * Supports current-turn multi-item orders as well as multi-turn continuation/split references.
 */
export function buildDeterministicMathContext(
  foldedUser: string,
  historyTexts: string[]
): DeterministicMathContext {
  const isSumIntent =
    /(tong cong|tong tien|het bao nhieu|bao nhieu tien|hoa don|thanh tien|tinh tien|tinh ra)/.test(
      foldedUser
    );
  const isSplitIntent =
    /(chia deu|chia ra|chia cho|moi nguoi|binh quan|dau nguoi|1 nguoi|mot nguoi)/.test(
      foldedUser
    );
  const hasContinuationRef =
    /(goi them|cong them|them \d+|mon tren|mon do|noi do|combo do|nhu tren|nua thi)/.test(
      foldedUser
    );

  let items = parseOrderedItems(foldedUser);
  const recentHistoryFolded = [...historyTexts]
    .reverse()
    .map((t) => normalizeVietnameseText(t));

  if (items.length === 0 && (isSplitIntent || isSumIntent)) {
    for (const h of recentHistoryFolded) {
      const hItems = parseOrderedItems(h);
      if (hItems.length > 0) {
        items = hItems.slice(-2);
        break;
      }
    }
  } else if (items.length === 1 && hasContinuationRef) {
    for (const h of recentHistoryFolded) {
      const hItems = parseOrderedItems(h);
      const added = hItems.find(
        (prev) => !items.some((cur) => cur.item.item_code === prev.item.item_code)
      );
      if (added) {
        items = [added, ...items];
        break;
      }
    }
  }

  const isMultiOrder = items.length >= 2 || items.some((i) => i.quantity >= 2);
  const isBillMathIntent = isSumIntent || isSplitIntent || isMultiOrder;

  const expectedTotal =
    items.length > 0 && isBillMathIntent
      ? items.reduce((sum, entry) => sum + entry.item.price_vnd * entry.quantity, 0)
      : null;

  const divisor = isSplitIntent && items.length > 0 ? parseDivisor(foldedUser, items) : null;
  const expectedSplit =
    expectedTotal !== null && divisor !== null
      ? Math.round(expectedTotal / divisor)
      : null;

  const allowedPrices = new Set<number>();
  for (const entry of items) {
    allowedPrices.add(entry.item.price_vnd);
    allowedPrices.add(entry.item.price_vnd * entry.quantity);
  }
  if (expectedTotal !== null) {
    allowedPrices.add(expectedTotal);
  }
  if (expectedSplit !== null) {
    allowedPrices.add(expectedSplit);
    if (expectedTotal !== null && divisor !== null && expectedTotal % divisor !== 0) {
      allowedPrices.add(Math.round(expectedSplit / 1000) * 1000);
    }
  }

  return {
    items,
    expectedTotal,
    divisor,
    expectedSplit,
    isBillMathIntent,
    allowedPrices,
  };
}

export function formatDeterministicMathReply(
  ctx: DeterministicMathContext
): string {
  if (ctx.expectedTotal === null || ctx.items.length === 0) {
    return "";
  }
  const breakdown = ctx.items
    .map(
      (entry) =>
        `${entry.quantity} × ${entry.item.item_name} (${formatVnd(entry.item.price_vnd)})`
    )
    .join(" + ");

  if (ctx.expectedSplit !== null && ctx.divisor !== null) {
    return `Dạ theo giá niêm yết ${breakdown} (tổng ${formatVnd(ctx.expectedTotal)}), chia đều cho ${ctx.divisor} người thì mỗi người hết khoảng ${formatVnd(ctx.expectedSplit)} ạ.`;
  }
  return `Dạ theo thực đơn niêm yết của Bếp Nhà Xanh: ${breakdown}, tổng cộng là ${formatVnd(ctx.expectedTotal)} ạ.`;
}

export function formatSsotUnitPricesReply(dishes: MenuItem[]): string {
  const details = dishes
    .map(
      (d) =>
        `${d.item_name}: ${formatVnd(d.price_vnd)} (${
          d.status === "available" ? "còn phục vụ" : "hiện đang tạm hết"
        })`
    )
    .join("; ");
  return `Dạ theo thực đơn niêm yết của Bếp Nhà Xanh: ${details} ạ.`;
}

export function getComboPerPersonPriceIfMentioned(
  foldedReply: string,
  replyDishes: MenuItem[]
): number[] {
  if (!/(moi nguoi|\/nguoi|dau nguoi|binh quan|chia)/.test(foldedReply)) {
    return [];
  }
  const derived: number[] = [];
  for (const d of replyDishes) {
    const size = COMBO_SIZE_BY_CODE[d.item_code];
    if (size) {
      derived.push(Math.round(d.price_vnd / size));
    }
  }
  return derived;
}
