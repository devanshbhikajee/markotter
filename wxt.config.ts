import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  imports: false,
  manifest: {
    name: 'Markotter',
    description:
      'Pick colors, find fonts, check SEO, build UTM links and make QR codes on any page.',
    incognito: 'not_allowed',
    minimum_chrome_version: '155',
    permissions: ['activeTab', 'storage', 'scripting', 'sidePanel'],
    side_panel: { default_path: 'sidepanel.html' },
    action: {
      default_title: 'Markotter',
      default_icon: {
        16: 'icon/markotter-16.png',
        24: 'icon/markotter-24.png',
        32: 'icon/markotter-32.png',
      },
    },
    icons: {
      16: 'icon/markotter-16.png',
      32: 'icon/markotter-32.png',
      48: 'icon/markotter-48.png',
      128: 'icon/markotter-128.png',
    },
    content_security_policy: {
      extension_pages:
        "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'",
    },
  },
  vite: () => ({ build: { target: 'chrome155', sourcemap: false } }),
});
