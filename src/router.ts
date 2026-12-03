/* =========================================================
   Client-side routing. One page, four screens:
   /  (Today)   /people   /calendar   /settings
   The old .html addresses still work and are rewritten.
   ========================================================= */
import { $, anySheetOpen, hydrateIcons } from './ui';

export interface View {
  /** Shown in the browser tab: "FarCare — Today" */
  title: string;
  /** The screen's content, inside .app (header and body) */
  html(): string;
  /** Its bottom sheets, kept outside .app so the page can go inert behind them */
  sheets?(): string;
  /** After the HTML is in the page */
  mount?(): void;
  /** Before another screen replaces it */
  unmount?(): void;
  /** Redraw after data changed elsewhere (another tab) */
  refresh?(): void;
}

const LEGACY: Record<string, string> = {
  '/index.html': '/',
  '/contacts.html': '/people',
  '/history.html': '/calendar',
  '/settings.html': '/settings',
};

let routes: Record<string, () => View> = {};
let current: View | null = null;
let currentPath = '';

export function normalizePath(path: string): string {
  const p = LEGACY[path] ?? path;
  return routes[p] ? p : '/';
}

export function startRouter(table: Record<string, () => View>): void {
  routes = table;
  // Links marked data-link change screen without reloading
  document.addEventListener('click', e => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-link]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(a.getAttribute('href') || '/');
  });
  window.addEventListener('popstate', () => render(normalizePath(location.pathname)));
  const path = normalizePath(location.pathname);
  if (path !== location.pathname) history.replaceState(null, '', path + location.search);
  render(path);
}

export function navigate(path: string): void {
  const p = normalizePath(path);
  if (p === currentPath) return;
  history.pushState(null, '', p);
  render(p);
}

/** Redraw the current screen (e.g. after a backup was restored) */
export function rerender(): void { render(currentPath, true); }

/** Data changed in another tab: redraw unless the user is mid-way through a sheet */
export function refreshFromElsewhere(): void {
  if (anySheetOpen()) return;
  if (current?.refresh) current.refresh(); else rerender();
}

function render(path: string, force = false): void {
  if (path === currentPath && !force) return;
  current?.unmount?.();
  const view = routes[path]();
  current = view;
  currentPath = path;
  document.title = 'FarCare — ' + view.title;

  const viewEl = $('view');
  viewEl.innerHTML = view.html();
  $('sheets').innerHTML = view.sheets ? view.sheets() : '';
  hydrateIcons(viewEl);
  hydrateIcons($('sheets'));

  document.querySelectorAll<HTMLAnchorElement>('.bottom-nav .nav-item').forEach(a => {
    const on = a.getAttribute('href') === path;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  document.querySelector('.app')?.removeAttribute('inert');
  window.scrollTo(0, 0);
  view.mount?.();
}
