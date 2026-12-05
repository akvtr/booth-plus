import { ngRulesItem, shopDisplayNamesItem } from './items';

export async function addExcludedShop(subdomain: string, displayName: string): Promise<void> {
  const names = await shopDisplayNamesItem.getValue();
  await shopDisplayNamesItem.setValue({ ...names, [subdomain]: displayName });
  const rules = await ngRulesItem.getValue();
  if (rules.shopSubdomains.includes(subdomain)) return;
  await ngRulesItem.setValue({ ...rules, shopSubdomains: [...rules.shopSubdomains, subdomain] });
}

export async function removeExcludedShop(subdomain: string): Promise<void> {
  const rules = await ngRulesItem.getValue();
  const target = subdomain.toLowerCase();
  await ngRulesItem.setValue({
    ...rules,
    shopSubdomains: rules.shopSubdomains.filter((shop) => shop.toLowerCase() !== target),
  });
}

export async function addExcludedKeyword(pattern: string): Promise<void> {
  const rules = await ngRulesItem.getValue();
  if (rules.keywords.includes(pattern)) return;
  await ngRulesItem.setValue({ ...rules, keywords: [...rules.keywords, pattern] });
}

export async function removeExcludedKeyword(pattern: string): Promise<void> {
  const rules = await ngRulesItem.getValue();
  await ngRulesItem.setValue({ ...rules, keywords: rules.keywords.filter((keyword) => keyword !== pattern) });
}
