import { mkdir, writeFile } from 'node:fs/promises';
import { test, expect } from './fixtures';

// Browser-local clocks exclude Playwright transport/locator waiting. Two animation
// frames conservatively approximate a rendered response; this is not native-popup timing.
for (const rate of [1, 4]) {
  test(`stays responsive at ${rate}x CPU slowdown`, async ({ popup, context }) => {
    const cdp = await context.newCDPSession(popup);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    await popup.addInitScript(() => {
      const afterPaint = (done: () => void) =>
        requestAnimationFrame(() => requestAnimationFrame(done));
      const observer = new MutationObserver(() => {
        if (!document.getElementById('launch-utm')) return;
        observer.disconnect();
        afterPaint(() => performance.measure('markotter:open', { start: 0 }));
      });
      observer.observe(document, { childList: true, subtree: true });
      for (const type of ['input', 'click']) {
        document.addEventListener(
          type,
          () => {
            const start = performance.now();
            afterPaint(() => performance.measure(`markotter:${type}`, { start }));
          },
          true,
        );
      }
    });
    const openings: number[] = [];
    for (let i = 0; i < 12; i++) {
      await popup.reload();
      await expect
        .poll(() => popup.evaluate(() => performance.getEntriesByName('markotter:open').length))
        .toBe(1);
      openings.push(
        await popup.evaluate(() => performance.getEntriesByName('markotter:open')[0]!.duration),
      );
    }
    await popup.getByRole('button', { name: 'Build a UTM link' }).click();
    await popup.getByLabel('Destination URL').fill('https://example.com/launch');
    await popup
      .getByLabel('Campaign', { exact: true })
      .pressSequentially('a-fast-campaign-for-every-day');
    await popup.getByRole('button', { name: 'All tools' }).click();
    await popup.getByRole('button', { name: 'Make a QR code' }).click();
    // Near the supported payload limit: subsequent keystrokes each rebuild the QR.
    await popup
      .getByLabel('URL', { exact: true })
      .fill('https://example.com/?q=' + 'a'.repeat(1700));
    await popup.getByLabel('URL', { exact: true }).pressSequentially('12345678901234567890');
    await popup.getByRole('radio', { name: /Print/ }).click();
    await popup.getByRole('button', { name: 'Copy image', exact: true }).click();
    await expect(popup.getByRole('status')).toContainText('QR image copied');
    await expect
      .poll(() => popup.evaluate(() => performance.getEntriesByName('markotter:input').length))
      .toBeGreaterThan(45);
    const entries = await popup.evaluate(() =>
      performance.getEntriesByType('measure').map((e) => ({ name: e.name, ms: e.duration })),
    );
    const stats = (values: number[]) => {
      const sorted = values.toSorted((a, b) => a - b);
      return {
        samples: sorted.length,
        median: sorted[Math.floor(sorted.length / 2)]!,
        p95: sorted[Math.ceil(sorted.length * 0.95) - 1]!,
        max: sorted.at(-1)!,
      };
    };
    const result = {
      browser: context.browser()?.version(),
      cpuSlowdown: rate,
      open: stats(openings),
      input: stats(entries.filter((e) => e.name === 'markotter:input').map((e) => e.ms)),
      click: stats(entries.filter((e) => e.name === 'markotter:click').map((e) => e.ms)),
    };
    await mkdir('outputs/performance', { recursive: true });
    await writeFile(
      `outputs/performance/${process.env.PERF_LABEL ?? 'current'}-${rate}x.json`,
      JSON.stringify(result, null, 2) + '\n',
    );
    console.log(JSON.stringify(result));
    expect(result.open.p95).toBeLessThan(rate === 1 ? 200 : 500);
    expect(result.input.p95).toBeLessThan(rate === 1 ? 50 : 100);
    expect(result.click.p95).toBeLessThan(rate === 1 ? 100 : 150);
  });
}
