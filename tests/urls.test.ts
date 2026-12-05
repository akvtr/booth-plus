import { describe, expect, it } from 'vitest';
import { getLanguage, itemJsonUrl, parseItemId } from '@/src/booth/urls';

describe('parseItemId', () => {
  it.each([
    ['https://booth.pm/ja/items/7657840', 7657840],
    ['https://booth.pm/en/items/7657840?foo=1', 7657840],
    ['https://someshop.booth.pm/items/123', 123],
    ['/ja/items/42.json', 42],
    ['https://booth.pm/ja/items?tags[]=VRChat', null],
    ['https://booth.pm/ja/search/衣装', null],
  ])('%s -> %s', (url, expected) => {
    expect(parseItemId(url)).toBe(expected);
  });
});

describe('getLanguage', () => {
  it('reads the language prefix', () => expect(getLanguage('/en/search/x')).toBe('en'));
  it('falls back to ja', () => expect(getLanguage('/items/1')).toBe('ja'));
});

it('builds item JSON url', () => {
  expect(itemJsonUrl(1, 'en')).toBe('https://booth.pm/en/items/1.json');
});
