// User-facing strings live here so a later move to browser.i18n touches one file.
export const MESSAGES = {
  brandMark: 'B+',
  cardMenuLabel: 'Booth Plus メニュー',
  excludeShop: 'このショップを除外',
  ngReasonShop: (shopName: string) => `除外されたショップ: ${shopName}`,
  ngReasonKeyword: (pattern: string) => `NGワード: ${pattern}`,
  reveal: '表示する',
  removeNgRule: '除外解除',
} as const;
