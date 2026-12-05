import { describe, expect, it } from 'vitest';
import { compileKeyword, createNgMatcher } from '@/src/features/ngFilter/matcher';

const target = (name: string, shopSubdomain = 'someshop') => ({ name, shopSubdomain });

describe('createNgMatcher', () => {
  it('matches shops case-insensitively', () => {
    const match = createNgMatcher({ shopSubdomains: ['SomeShop'], keywords: [] });
    expect(match(target('x'))).toEqual({ kind: 'shop', value: 'someshop' });
  });

  it('matches plain keywords across width and case', () => {
    const match = createNgMatcher({ shopSubdomains: [], keywords: ['vrc'] });
    expect(match(target('ＶＲＣ向け衣装'))).toEqual({ kind: 'keyword', value: 'vrc' });
    expect(match(target('衣装'))).toBeNull();
  });

  it('supports /regex/flags keywords', () => {
    const match = createNgMatcher({ shopSubdomains: [], keywords: ['/^【.*?AI.*?】/i'] });
    expect(match(target('【ai生成】イラスト'))?.kind).toBe('keyword');
    expect(match(target('イラスト【AI】'))).toBeNull();
  });

  it('ignores invalid and empty patterns', () => {
    const match = createNgMatcher({ shopSubdomains: [], keywords: ['/[/', '  '] });
    expect(match(target('[ anything'))).toBeNull();
  });
});

it('global-flag regex keeps matching on repeated calls', () => {
  const test = compileKeyword('/a/g')!;
  const text = { raw: 'a', normalized: 'a' };
  expect([test(text), test(text)]).toEqual([true, true]);
});
