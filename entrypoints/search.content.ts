import { runItemListPage } from '@/src/features/itemListPage';
import '@/src/ui/tokens.css';

export default defineContentScript({
  matches: ['*://booth.pm/*', '*://*.booth.pm/*'],
  // Account and seller-admin pages have no item lists to filter; the dashboard has its own entrypoint.
  excludeMatches: ['*://accounts.booth.pm/*', '*://manage.booth.pm/*'],
  runAt: 'document_idle',
  main: runItemListPage,
});
