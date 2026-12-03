/* =========================================================
   FarCare start-up
   ========================================================= */
import './styles.css';
import { registerSW } from 'virtual:pwa-register';
import { setStore, store } from './app';
import { openStore } from './storage';
import { refreshFromElsewhere, startRouter } from './router';
import { hydrateIcons, installEventDelegation, scheduleReminder, showToast } from './ui';
import { todayView } from './views/today';
import { peopleView } from './views/people';
import { calendarView } from './views/calendar';
import { settingsView } from './views/settings';

/* ---- Opening splash: once per app session, then it fades ---- */
function runSplash(): void {
  const s = document.getElementById('splash');
  if (!s) return;
  try {
    if (sessionStorage.getItem('fc-splash')) { s.remove(); return; }
    sessionStorage.setItem('fc-splash', '1');
  } catch { /* private mode: just show it */ }
  const quick = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  setTimeout(() => {
    s.classList.add('out');
    setTimeout(() => s.remove(), 400);
  }, quick ? 500 : 1300);
}

async function boot(): Promise<void> {
  runSplash();
  installEventDelegation();
  hydrateIcons(document);

  setStore(await openStore(() => {
    showToast("Couldn't save. Your browser's storage is full or turned off.", 'error');
  }));

  // Keep other open FarCare tabs in step
  if ('BroadcastChannel' in window) {
    const channel = new BroadcastChannel('farcare');
    let fromOtherTab = false;
    store.onChange(() => {
      if (fromOtherTab) return;
      store.flush().then(() => channel.postMessage('changed'));
    });
    channel.onmessage = async () => {
      fromOtherTab = true;
      try { await store.init(); } finally { fromOtherTab = false; }
      refreshFromElsewhere();
    };
  }

  startRouter({
    '/': todayView,
    '/people': peopleView,
    '/calendar': calendarView,
    '/settings': settingsView,
  });

  scheduleReminder();

  // Works offline; a new version takes over the next time the app opens
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    registerSW({ immediate: true });
  }
}

boot().catch(err => {
  console.error(err);
  document.getElementById('splash')?.remove();
  const view = document.getElementById('view');
  if (view) {
    view.innerHTML = `<div class="empty-state"><h3>FarCare couldn't start</h3>
      <p>Please close the app and open it again.</p></div>`;
  }
});
