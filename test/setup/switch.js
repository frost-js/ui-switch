/** @import { Page } from '@playwright/test'; */

/**
 * Sets up the Switch test page.
 * @param {object} fixtures The test fixtures.
 * @param {Page} fixtures.page The Playwright page.
 * @returns {Promise<void>} The promise.
 */
export async function setupSwitch({ page }) {
    await page.evaluate(() => {
        $.setHtml(
            document.body,
            '<input id="switch" type="checkbox"><input id="switch2" type="checkbox">',
        );
    });
}
