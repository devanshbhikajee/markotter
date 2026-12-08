import { defineBackground } from 'wxt/utils/define-background';

export default defineBackground(() => {
  // Apply both independently so one failure can't skip the other or go unhandled.
  const restrictStorage = () =>
    Promise.allSettled([
      chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' }),
      chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' }),
    ]);
  chrome.runtime.onInstalled.addListener(() => {
    void restrictStorage();
  });
  chrome.runtime.onStartup.addListener(() => {
    void restrictStorage();
  });
  // No page data, persistent background state, or externally reachable message handlers.
  void restrictStorage();
});
