import { runItemListPage } from '@/src/features/itemListPage';
import '@/src/ui/tokens.css';

export default defineContentScript({
  // フォローしているショップの新着: the same cards as search pages, on the accounts host.
  matches: ['*://accounts.booth.pm/dashboard*'],
  runAt: 'document_idle',
  main: runItemListPage,
});
