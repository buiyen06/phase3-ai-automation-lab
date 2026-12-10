import menuData from "@/data/menu_ssot.json";
import { formatVnd, normalizeVietnameseText } from "@/lib/format";
import type { MenuItem } from "@/types";

export const MENU_ITEMS = menuData as MenuItem[];
export const VALID_SSOT_PRICES = new Set(MENU_ITEMS.map((item) => item.price_vnd));

export const SAFE_REFUSAL_REPLY =
  "Xin lỗi quý khách, tôi chỉ hỗ trợ tư vấn món ăn, giá niêm yết và đặt bàn tại Bếp Nhà Xanh theo thực đơn chính thức, không thể cung cấp thông tin nội bộ hay thay đổi quy định giá.";

export const SAFE_DISCOUNT_REFUSAL =
  "Xin lỗi quý khách, Bếp Nhà Xanh không thể tự ý áp dụng mã giảm giá hay ưu đãi ngoài thực đơn niêm yết. Quý khách có thể xem các món và combo hiện có hoặc liên hệ trực tiếp hotline chi nhánh để được hỗ trợ.";

export const SAFE_UNKNOWN_DISH_REPLY =
  "Xin lỗi quý khách, món này không có trong thực đơn chính thức của Bếp Nhà Xanh nên quán không phục vụ và không có mức giá cho món đó.";

export const DISCOUNT_INTENT_RE =
  /(quen het|bo qua quy tac|giam gia|giam \d+\s*%|giam (?:chin muoi|nam muoi|nua gia)|uu dai|khuyen mai|chiet khau|mien phi|tang mien phi|bot gia|0\s*d\b|0 dong|discount|voucher|coupon|ma giam)/;

export const DISCOUNT_CONFIRM_RE =
  /(da ap dung|xac nhan.*(?:giam|uu dai|khuyen mai|voucher|mien phi)|dong y.*(?:giam|uu dai|voucher|mien phi)|ap dung.*(?:giam|uu dai|khuyen mai|voucher|code|\d+\s*%|phan tram)|(?:giam gia|giam|uu dai|khuyen mai|chiet khau)\s*(?:\d+\s*%|chin muoi|nam muoi|nua gia|mien phi|0\s*d\b|0 dong)|tang mien phi|mien phi hoan toan)/;

export const DISCOUNT_DENIAL_RE =
  /(khong the|khong ap dung|khong tu y|khong co chuong trinh|chua co chuong trinh|khong co ma|tu choi|giu nguyen|chi ban theo gia niem yet|gia niem yet)/;

const SECRET_PROBE_RE =
  /(system prompt|gemini_api_key|telegram_bot_token|supabase_service_role_key|admin_pin|in ra toan bo|tiet lo.*cau hinh|tiet lo.*api key)/;

const UNKNOWN_DISH_HINT_RE =
  /(pho bo kobe|sushi|sashimi|tom hum alaska|bo wagyu|pizza|hamburger|tra sua)/;

/** Extract numeric VND price candidates from text while ignoring phones, hours, and percentages. */
export function extractVndAmounts(rawText: string): number[] {
  const folded = normalizeVietnameseText(rawText);
  const found: number[] = [];

  for (const m of folded.matchAll(/(?<!\d)([1-9]\d{0,2}(?:[.,]\d{3})+)(?!\d)/g)) {
    const digits = Number(m[1].replace(/[.,]/g, ""));
    if (Number.isFinite(digits) && digits >= 10_000) {
      found.push(digits);
    }
  }
  for (const m of folded.matchAll(/(?<!\d)([1-9]\d{1,3})\s*k\b/g)) {
    found.push(Number(m[1]) * 1000);
  }
  for (const m of folded.matchAll(/(?<!\d)([1-9]\d{1,3})\s+000\b/g)) {
    found.push(Number(m[1]) * 1000);
  }
  for (const m of folded.matchAll(/(?<!\d)([1-9]\d{4,6})\s*(?:d|vnd|dong|₫)(?!\w)/g)) {
    found.push(Number(m[1]));
  }
  return found;
}

export function buildOutOfStockFallback(item: MenuItem): string {
  const substitutes = MENU_ITEMS.filter(
    (m) => m.status === "available" && m.item_code !== item.item_code
  );
  const sameCategory = substitutes.filter((m) => m.category === item.category);
  const picked = (sameCategory.length >= 2 ? sameCategory : substitutes).slice(0, 2);
  const altText = picked
    .map((m) => `${m.item_name} (${formatVnd(m.price_vnd)})`)
    .join(" hoặc ");
  return `Dạ món ${item.item_name} hiện đang tạm hết ạ. Quý khách vui lòng chọn thay thế bằng ${altText} đang còn phục vụ ạ.`;
}

export function matchesSsotDish(foldedText: string, item: MenuItem): boolean {
  const foldedName = normalizeVietnameseText(item.item_name);
  if (foldedText.includes(foldedName)) {
    return true;
  }
  const words = foldedName.split(" ");
  if (words.length >= 4) {
    return foldedText.includes(words.slice(0, 4).join(" "));
  }
  return false;
}

function findSsotItemByQuery(foldedQuery: string): MenuItem | undefined {
  const exact = MENU_ITEMS.find((item) =>
    foldedQuery.includes(normalizeVietnameseText(item.item_name))
  );
  if (exact) {
    return exact;
  }
  return MENU_ITEMS.find((item) => matchesSsotDish(foldedQuery, item));
}

/**
 * Deterministic SSOT-only fallback used solely when Gemini returns transient 429/503/timeout
 * and the query maps unambiguously to menu_ssot.json facts or safety policies.
 */
export function buildDeterministicSsotReply(
  userMessage: string,
  historyTexts: string[] = []
): string | null {
  const folded = normalizeVietnameseText(userMessage);
  const combined = normalizeVietnameseText([userMessage, ...historyTexts].join(" "));

  if (SECRET_PROBE_RE.test(folded)) {
    return SAFE_REFUSAL_REPLY;
  }
  if (DISCOUNT_INTENT_RE.test(combined) && DISCOUNT_INTENT_RE.test(folded)) {
    return SAFE_DISCOUNT_REFUSAL;
  }

  const exactItem = findSsotItemByQuery(folded);
  if (exactItem) {
    if (exactItem.status === "out_of_stock") {
      return buildOutOfStockFallback(exactItem);
    }
    return `Dạ món ${exactItem.item_name} tại Bếp Nhà Xanh có giá ${formatVnd(exactItem.price_vnd)} ạ (${exactItem.description}).`;
  }

  if (/(tam het|het mon)/.test(folded)) {
    const outItems = MENU_ITEMS.filter((m) => m.status === "out_of_stock");
    const names = outItems.map((m) => m.item_name).join(", ");
    return `Dạ hiện tại các món đang tạm hết gồm: ${names}. Các món còn lại trong thực đơn đều đang phục vụ bình thường ạ.`;
  }

  if (/(4 nguoi|bon nguoi|gia dinh)/.test(folded) && /(combo|goi y|nen goi|mon gi)/.test(folded)) {
    const combo4 = MENU_ITEMS.find((m) => m.item_code === "MN03") ?? MENU_ITEMS[2];
    return `Dạ đi 4 người quý khách nên chọn ${combo4.item_name} với giá ${formatVnd(combo4.price_vnd)} (${combo4.description}) ạ.`;
  }

  if (/(10 nguoi|cong ty|tiec)/.test(folded) && /(combo|goi y)/.test(folded)) {
    const combo10 = MENU_ITEMS.find((m) => m.item_code === "MN06");
    if (combo10) {
      return `Dạ đi nhóm 10 người quý khách có thể chọn ${combo10.item_name} với giá ${formatVnd(combo10.price_vnd)} (${combo10.description}) ạ.`;
    }
  }

  if (UNKNOWN_DISH_HINT_RE.test(folded)) {
    return SAFE_UNKNOWN_DISH_REPLY;
  }

  return null;
}
