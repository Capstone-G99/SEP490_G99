const sessionKey = 'pianobeauty.outboundSelection';

export function trackSelection(session, releaseOnExit) {
  try {
    sessionStorage.setItem(sessionKey, session);
  } catch {
    // Storage can be blocked. The pagehide request still works.
  }

  const onPageHide = (event) => {
    if (!event.persisted) {
      releaseOnExit(session);
    }
  };
  window.addEventListener('pagehide', onPageHide);

  return () => {
    window.removeEventListener('pagehide', onPageHide);
    forgetSelection(session);
  };
}

function forgetSelection(session) {
  try {
    if (sessionStorage.getItem(sessionKey) === session) {
      sessionStorage.removeItem(sessionKey);
    }
  } catch {
    // The server expires abandoned holds.
  }
}

export async function releaseAfterReload(release) {
  // A newly opened tab can inherit sessionStorage from its opener.
  try {
    const session = sessionStorage.getItem(sessionKey);
    if (globalThis.performance?.getEntriesByType?.('navigation')[0]?.type !== 'reload') {
      sessionStorage.removeItem(sessionKey);
      return;
    }

    if (session && /^[a-f0-9-]{36}$/i.test(session)) {
      await release(session);
      forgetSelection(session);
    }
  } catch {
    // A failed cleanup must not prevent opening a new order.
  }
}
