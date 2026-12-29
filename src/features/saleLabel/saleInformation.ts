export type SaleInformation =
  | { type: 'percentage'; percentage: number }
  | { type: 'amount'; yen: number }
  // On sale, but the name gives no single definite discount.
  | { type: 'sale' };

const MAXIMUM_PERCENTAGE = 100;

// BOOTH has no discount field on cards or in item JSON (checked 2026-12-05); sellers announce
// sales in the item name instead, e.g. "【ウィンターセール中‼】" or "27％OFF". A bare "OFF" is left
// out because names like "Night_mode:OFF" use it for other things.
const SALE_WORD = /セール|\bsale\b|割引|値下げ/i;
// A sale that is over: "セール終了", "【30%OFF】終了". "終了間近" and "終了まで3日" mean it is still on.
const ENDED_SALE = /(?:セール|sale|off|割引|値下げ)[はが]?[^\p{L}\p{N}]*終了(?!間近|間際|直前|まで|予定|日)/giu;
// The lookbehind keeps "12.5%" from being read as 5%.
const DISCOUNT = /(?<![\d.,])(\d[\d,.]*)\s*([%円])\s*(?:off|割引)/gi;
// Digits with no separators, or with one before every three digits. Anything else may be a list or a typo.
const WHOLE_NUMBER = /^(?:\d+|\d{1,3}(?:,\d{3})+)$/;
// What makes the discount after it a limit, a range or conditional: "【最大】50%OFF", "10~50%OFF", "20%/30%OFF", "2着30%OFF".
const CONDITION_BEFORE =
  /(?:(?:最大|\bmax|\bup\s*to)\D{0,10}|最高[^\p{L}\p{N}]*|(?:[~〜]|[%円]\s*[/・、,-]|\d\s*-|以上\D{0,5}|\d\s*[点着個体つ])\s*)$/iu;
// "30%OFF~" is open-ended, but "30%OFF~1/5まで" only gives the end date.
const CONDITION_AFTER = /^\s*(?:[~〜](?!\s*\d{1,2}[/月])|から|以上)/;
// Terms of purchase, which apply wherever the name puts them: "2点購入で30%OFF", "30%OFF(2点以上購入)".
const PURCHASE_CONDITION =
  /\d\s*[点着個体つ]\s*(?:目|以上|で|ご?購入|お?買)|以上(?:で|の?(?:ご?購入|お?買))|購入(?:で|者|時|特典)|同時購入|まとめ買い|クーポン/;

/** Reads the sale a seller announces in an item's name; null when the name announces none. */
export function parseSaleInformation(name: string): SaleInformation | null {
  // NFKC turns full-width digits and signs into the plain ones the patterns look for.
  const text = name.normalize('NFKC');
  const withoutEnded = text.replace(ENDED_SALE, ' ');
  if (withoutEnded !== text) {
    // Which sale a discount belongs to is unclear here, so only another sale word counts, and no number is shown.
    return SALE_WORD.test(withoutEnded.replace(DISCOUNT, ' ')) ? { type: 'sale' } : null;
  }

  const discounts = [...text.matchAll(DISCOUNT)];
  if (discounts.length === 0) return SALE_WORD.test(text) ? { type: 'sale' } : null;

  const isConditional =
    PURCHASE_CONDITION.test(text) ||
    discounts.some(
      (match) =>
        CONDITION_BEFORE.test(text.slice(0, match.index)) || CONDITION_AFTER.test(text.slice(match.index + match[0].length)),
    );
  const amounts = discounts.map(([, digits = '', unit = '']) => ({
    value: WHOLE_NUMBER.test(digits) ? Number(digits.replaceAll(',', '')) : null,
    unit,
  }));
  const [first] = amounts;
  const isSingle = first && amounts.every(({ value, unit }) => value === first.value && unit === first.unit);
  if (isConditional || !isSingle || first.value === null || first.value < 1) return { type: 'sale' };
  if (first.unit === '円') return { type: 'amount', yen: first.value };
  return first.value <= MAXIMUM_PERCENTAGE ? { type: 'percentage', percentage: first.value } : { type: 'sale' };
}
