import { expect, it } from 'vitest';
import { shortenAvatarName } from '@/src/booth/avatarName';

// Real titles from BOOTH's most-wished 3D characters (2026-12-05).
it.each([
  ['オリジナル3Dモデル「しなの」', 'しなの'],
  ['オリジナル3Ｄモデル「愛莉」Ver.1.01', '愛莉'],
  ['プラム -Plum- / オリジナル3Dモデル', 'プラム'],
  ['キプフェル Kipfel / オリジナル3Dモデル', 'キプフェル Kipfel'],
  ['【オリジナル3Dモデル】狛乃-Komano-', '狛乃'],
  ['【オリジナル3Dモデル】 Sio / しお / ver.2.5', 'Sio'],
  ['【ウィンターセール中‼】オリジナル3Dモデル「ネメシス」-Nemesis-  ver.2.0.4', 'ネメシス'],
  ['オリジナル3Dモデル「瑞希」メニューギミック搭載【周年記念セール6000円→3000円12/1~13日まで】', '瑞希'],
  ['【VRC / VRM 対応3Dモデル】白鳥 -Shiratori- ver4.09', '白鳥'],
  ['【くうた-Kuuta-】オリジナル3Dモデル #Kuuta3D', 'くうた'],
  ['【オリジナル3Dモデル】エク - Eku #Eku3D ', 'エク'],
  ['Lapwing', 'Lapwing'],
])('shortens %s to %s', (title, expected) => {
  expect(shortenAvatarName(title)).toBe(expected);
});

it.each([
  // Real title that was shortened to "1" (2026-12-29).
  ['【1/4まで❄️1000円OFF】プラム -Plum- / オリジナル3Dモデル', 'プラム'],
  ['【1/5まで】オリジナル3Dモデル テスト', 'テスト'],
  ['【１／５まで】テスト', 'テスト'],
  ['【12/25~1/5】テスト', 'テスト'],
  ['【30%OFF】テスト', 'テスト'],
  ['1/5までセール テスト', 'テスト'],
  ['1000円OFF テスト / オリジナル3Dモデル', 'テスト'],
  ['【テスト 1/5まで】オリジナル3Dモデル', 'テスト'],
  ['【1/5まで】オリジナル3Dモデル', '【1/5まで】オリジナル3Dモデル'],
])('ignores the sale notice in %s', (title, expected) => {
  expect(shortenAvatarName(title)).toBe(expected);
});

it.each([
  ['1 / テスト', 'テスト'],
  ['オリジナル3Dモデル「13」', '13'],
  ['13 / オリジナル3Dモデル', '13'],
])('uses a number as the name only when nothing else is left: %s', (title, expected) => {
  expect(shortenAvatarName(title)).toBe(expected);
});

it('falls back to the whole title when nothing is left', () => {
  expect(shortenAvatarName('オリジナル3Dモデル')).toBe('オリジナル3Dモデル');
});
