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

it('falls back to the whole title when nothing is left', () => {
  expect(shortenAvatarName('オリジナル3Dモデル')).toBe('オリジナル3Dモデル');
});
