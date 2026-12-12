/** @import { Page } from '@playwright/test'; */

/**
 * Sets up the StarRating test page.
 * @param {object} fixtures The test fixtures.
 * @param {Page} fixtures.page The Playwright page.
 * @returns {Promise<void>} The promise.
 */
export async function setupStarRating({ page }) {
    await page.evaluate(() => {
        $.setHtml(
            document.body,
            '<input id="rating" type="number"><input id="rating2" type="number">',
        );
    });
}
