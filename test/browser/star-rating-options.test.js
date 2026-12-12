import { expect, test } from '#test';
import { setupStarRating } from '../setup/star-rating.js';

test.describe('StarRating', () => {
    test.beforeEach(setupStarRating);

    test.describe('animate option', () => {
        for (const { name, options, count } of [
            { name: 'by default', options: {}, count: 1 },
            { name: 'when disabled', options: { animate: false }, count: 0 },
        ]) {
            test(`renders ${count} animated wrappers ${name}`, async ({ page }) => {
                await page.evaluate((options) => {
                    UI.StarRating.init($.findOne('#rating'), { ...options, tooltip: false });
                }, options);

                await expect(page.locator('.starrating-animate')).toHaveCount(count);
                await expect(page.locator('.starrating-animate > .starrating')).toHaveCount(count);
                await expect(page.locator('.starrating')).toHaveCount(1);
            });
        }
    });

    test.describe('displayOnly option', () => {
        test('renders display-only controls without interaction handlers', async ({ page }) => {
            await page.evaluate(() => {
                $.setValue('#rating', 2);
                UI.StarRating.init($.findOne('#rating'), {
                    displayOnly: true,
                    tooltip: false,
                });
                const slider = $.findOne('.starrating');
                const rect = $.rect(slider);
                slider.dispatchEvent(new MouseEvent('mousedown', {
                    bubbles: true,
                    button: 0,
                    clientX: rect.right,
                }));
                slider.dispatchEvent(new KeyboardEvent('keydown', {
                    bubbles: true,
                    cancelable: true,
                    code: 'ArrowRight',
                }));
            });

            const slider = page.locator('.starrating');
            await expect(page.locator('#rating')).toHaveValue('2');
            await expect(slider).toHaveAttribute('aria-readonly', 'true');
            await expect(slider).toHaveAttribute('tabindex', '0');
        });
    });

    test.describe('hover option', () => {
        test('previews a hovered rating and restores the committed value on leave', async ({ page }) => {
            await page.evaluate(() => {
                $.setValue('#rating', 2);
                UI.StarRating.init($.findOne('#rating'), { tooltip: false });
            });

            const slider = page.locator('.starrating');
            const filled = page.locator('.starrating-filled');
            const box = await slider.boundingBox();
            await page.mouse.move(
                box.x + (box.width * .7),
                box.y + (box.height / 2),
            );
            await expect(filled).toHaveAttribute('style', /width: 80%/);
            await expect(page.locator('#rating')).toHaveValue('2');

            await page.mouse.move(box.x + box.width + 20, box.y + box.height + 20);
            await expect(filled).toHaveAttribute('style', /width: 40%/);
            await expect(page.locator('#rating')).toHaveValue('2');
        });

        test('does not preview when hover is false', async ({ page }) => {
            await page.evaluate(() => {
                $.setValue('#rating', 2);
                UI.StarRating.init($.findOne('#rating'), {
                    hover: false,
                    tooltip: false,
                });
            });

            const slider = page.locator('.starrating');
            const box = await slider.boundingBox();
            await page.mouse.move(
                box.x + (box.width * .8),
                box.y + (box.height / 2),
            );
            await expect(page.locator('#rating')).toHaveValue('2');
            await expect(page.locator('.starrating-filled')).toHaveAttribute(
                'style',
                /width: 40%/,
            );
        });
    });

    test.describe('min, max, and step options', () => {
        test('clamps and anchors stepped values to the effective minimum', async ({ page }) => {
            await page.evaluate(() => {
                UI.StarRating.init($.findOne('#rating'), {
                    max: 1.1,
                    min: .1,
                    step: .2,
                    tooltip: false,
                }).setValue(.2);
            });
            await expect(page.locator('#rating')).toHaveValue('0.3');
            await expect(page.locator('.starrating')).toHaveAttribute('aria-valuenow', '0.3');

            await page.evaluate(() => {
                $.getData('#rating', 'starrating').setValue(-10);
            });
            await expect(page.locator('#rating')).toHaveValue('0.1');

            await page.evaluate(() => {
                $.getData('#rating', 'starrating').setValue(10);
            });
            await expect(page.locator('#rating')).toHaveValue('1.1');
        });

        test('handles decimal exponent precision', async ({ page }) => {
            await page.evaluate(() => {
                $.setAttribute('#rating', {
                    min: '1e-7',
                    step: '2e-7',
                });
                UI.StarRating.init($.findOne('#rating'), {
                    max: .00001,
                    tooltip: false,
                }).setValue(2e-7);
            });

            await expect(page.locator('#rating')).toHaveValue('3e-7');
            await expect(page.locator('.starrating')).toHaveAttribute(
                'aria-valuenow',
                '3e-7',
            );
        });

        for (const step of ['1e-320', '1e-20', '5e-16']) {
            test(`preserves valid ratings without drift for step ${step}`, async ({ page }) => {
                await page.evaluate((step) => {
                    $.setAttribute('#rating', { step, value: '2' });
                    UI.StarRating.init($.findOne('#rating'), { tooltip: false });
                    window.tinyStepChanges = 0;
                    $.addEvent('#rating', 'change.ui.starrating', () => window.tinyStepChanges++);
                }, step);

                await expect(page.locator('#rating')).toHaveValue('2');
                await expect(page.locator('.starrating')).toHaveAttribute('aria-valuenow', '2');
                await expect(page.locator('.starrating')).toHaveAttribute('aria-valuetext', '2 stars');
                await expect(page.locator('.starrating-filled')).toHaveAttribute('style', /width: 40%/);

                await page.evaluate(() => $.getData('#rating', 'starrating').setValue(2));
                await expect(page.locator('#rating')).toHaveValue('2');
                expect(await page.evaluate(() => window.tinyStepChanges)).toBe(0);

                await page.evaluate(() => {
                    const rating = $.getData('#rating', 'starrating');
                    rating.setValue(3.5);
                    rating.setValue(3.5);
                });

                await expect(page.locator('#rating')).toHaveValue('3.5');
                await expect(page.locator('.starrating')).toHaveAttribute('aria-valuenow', '3.5');
                await expect(page.locator('.starrating')).toHaveAttribute('aria-valuetext', '3.5 stars');
                await expect(page.locator('.starrating-filled')).toHaveAttribute('style', /width: 70%/);
                expect(await page.evaluate(() => window.tinyStepChanges)).toBe(1);
            });
        }

        test('preserves unrestricted fractional values for step any', async ({ page }) => {
            await page.evaluate(() => {
                $.setAttribute('#rating', { step: 'any' });
                UI.StarRating.init($.findOne('#rating'), { tooltip: false })
                    .setValue(.4444);
            });

            await expect(page.locator('#rating')).toHaveValue('0.4444');
            await expect(page.locator('.starrating')).toHaveAttribute(
                'aria-valuenow',
                '0.4444',
            );
        });

        test('normalizes invalid component configuration safely', async ({ page }) => {
            await page.evaluate(() => {
                UI.StarRating.init($.findOne('#rating'), {
                    max: Number.NaN,
                    min: Number.POSITIVE_INFINITY,
                    stars: Number.NaN,
                    step: -1,
                    tooltip: false,
                }).setValue(.375);
            });

            await expect(page.locator('.starrating-outline > svg')).toHaveCount(5);
            await expect(page.locator('.starrating')).toHaveAttribute('aria-valuemin', '0');
            await expect(page.locator('.starrating')).toHaveAttribute('aria-valuemax', '5');
            await expect(page.locator('#rating')).toHaveValue('0.375');
        });
    });

    test.describe('stars option', () => {
        test('renders a normalized custom star count', async ({ page }) => {
            await page.evaluate(() => {
                UI.StarRating.init($.findOne('#rating'), {
                    stars: 7.9,
                    tooltip: false,
                });
            });

            await expect(page.locator('.starrating-outline > svg')).toHaveCount(7);
            await expect(page.locator('.starrating-filled > svg')).toHaveCount(7);
            await expect(page.locator('.starrating')).toHaveAttribute('aria-valuemax', '7');
        });
    });

    test.describe('ratingText option', () => {
        test('updates tooltip and ARIA text with custom rating text', async ({ page }) => {
            await page.evaluate(() => {
                const component = UI.StarRating.init($.findOne('#rating'), {
                    ratingText: (rating) => `Score ${rating} of 5`,
                });
                component.setValue(3);
            });

            const slider = page.locator('.starrating');
            await expect(slider).toHaveAttribute('aria-valuetext', 'Score 3 of 5');
            await expect(slider).toHaveAttribute('data-ui-title', 'Score 3 of 5');
            await slider.focus();
            await expect(page.locator('.tooltip-inner')).toHaveText('Score 3 of 5');
        });
    });

    test.describe('tooltip option', () => {
        test('shows the current rating text on focus and removes it on blur', async ({ page }) => {
            await page.evaluate(() => {
                $.setValue('#rating', 2);
                UI.StarRating.init($.findOne('#rating'));
            });

            await page.locator('.starrating').focus();
            await expect(page.locator('.tooltip')).toBeVisible();
            await expect(page.locator('.tooltip-inner')).toHaveText('2 stars');
            await expect(page.locator('.tooltip')).toHaveAttribute('role', 'tooltip');

            await page.locator('#rating2').focus();
            await expect(page.locator('.tooltip')).toHaveCount(0);
        });

        test('keeps the tooltip visible until every interaction trigger ends', async ({ page }) => {
            await page.evaluate(() => {
                $.setValue('#rating', 2);
                UI.StarRating.init($.findOne('#rating'));
            });

            const slider = page.locator('.starrating');
            await slider.focus();
            await slider.dispatchEvent('mouseenter');
            await expect(page.locator('.tooltip')).toBeVisible();
            await slider.dispatchEvent('mouseleave');
            await expect(page.locator('.tooltip')).toBeVisible();
            await page.locator('#rating2').focus();
            await expect(page.locator('.tooltip')).toHaveCount(0);
        });

        test('previews tooltip content without changing accessible committed state', async ({ page }) => {
            await page.evaluate(() => {
                $.setValue('#rating', 2);
                UI.StarRating.init($.findOne('#rating'));
            });

            const slider = page.locator('.starrating');
            const box = await slider.boundingBox();
            await page.mouse.move(
                box.x + (box.width * .7),
                box.y + (box.height / 2),
            );
            await expect(page.locator('.tooltip-inner')).toHaveText('4 stars');
            await expect(page.locator('#rating')).toHaveValue('2');
            await expect(slider).toHaveAttribute('aria-valuenow', '2');
        });

        test('does not create tooltip state when disabled by option', async ({ page }) => {
            await page.evaluate(() => {
                UI.StarRating.init($.findOne('#rating'), { tooltip: false });
            });

            const slider = page.locator('.starrating');
            await slider.focus();
            await slider.hover();
            await expect(page.locator('.tooltip')).toHaveCount(0);
            await expect(slider).not.toHaveAttribute('data-ui-title');
        });
    });

    test.describe('tooltip descriptions', () => {
        test('preserves help descriptions while showing and hiding the tooltip', async ({ page }) => {
            await page.evaluate(() => {
                $.append(document.body, '<p id="help">First help</p><p id="other-help">Second help</p>');
                $.setAttribute('#rating', 'aria-describedby', 'help other-help');
                $.setValue('#rating', 2);
                UI.StarRating.init($.findOne('#rating'));
            });

            const slider = page.locator('.starrating');
            await slider.focus();
            await expect(page.getByRole('tooltip')).toBeVisible();
            const tooltipId = await page.getByRole('tooltip').getAttribute('id');
            await expect(slider).toHaveAttribute('aria-describedby', `help other-help ${tooltipId}`);
            await expect(slider).toHaveAccessibleDescription('First help Second help 2 stars');

            await slider.dispatchEvent('mouseenter');
            await slider.dispatchEvent('mouseleave');
            await page.evaluate(() => $('#rating').starrating('setValue', 3));
            await expect(slider).toHaveAttribute('aria-describedby', `help other-help ${tooltipId}`);
            await expect(slider).toHaveAccessibleDescription('First help Second help 3 stars');
            await expect(page.locator('#rating')).toHaveAttribute('aria-describedby', 'help other-help');

            await page.locator('#rating2').focus();
            await expect(page.getByRole('tooltip')).toHaveCount(0);
            await expect(slider).toHaveAttribute('aria-describedby', 'help other-help');
            await expect(slider).toHaveAccessibleDescription('First help Second help');
        });

        for (const help of [false, true]) {
            test(`preserves the tooltip reference during native state updates (help=${help})`, async ({ page }) => {
                await page.evaluate((help) => {
                    $.append(document.body, '<p id="help">Help text</p><p id="other-help">Updated help</p>');
                    if (help) {
                        $.setAttribute('#rating', 'aria-describedby', 'help');
                    }
                    $.setValue('#rating', 2);
                    UI.StarRating.init($.findOne('#rating'));
                }, help);

                const slider = page.locator('.starrating');
                await slider.focus();
                await expect(page.getByRole('tooltip')).toBeVisible();
                const tooltipId = await page.getByRole('tooltip').getAttribute('id');
                const description = help ? `help ${tooltipId}` : tooltipId;
                await expect(slider).toHaveAttribute('aria-describedby', description);

                await page.evaluate(() => $.setAttribute('#rating', 'aria-invalid', 'true'));
                await expect(slider).toHaveAttribute('aria-invalid', 'true');
                await expect(slider).toHaveAttribute('aria-describedby', description);
                await page.evaluate(() => $.setAttribute('#rating', 'aria-describedby', 'other-help'));
                await expect(slider).toHaveAttribute('aria-describedby', `other-help ${tooltipId}`);
                await expect(slider).toHaveAccessibleDescription('Updated help 2 stars');
                await page.evaluate(() => $.removeAttribute('#rating', 'aria-describedby'));
                await expect(slider).toHaveAttribute('aria-describedby', tooltipId);
                await expect(slider).toHaveAccessibleDescription('2 stars');

                await page.evaluate(() => $('#rating').starrating('disable'));
                await expect(page.getByRole('tooltip')).toHaveCount(0);
                await expect(slider).not.toHaveAttribute('aria-describedby');
                await page.locator('#rating2').focus();
                await page.evaluate(() => $('#rating').starrating('enable'));
                await slider.focus();
                await expect(page.getByRole('tooltip')).toBeVisible();
                await expect(page.getByRole('tooltip')).not.toHaveAttribute('id', tooltipId);
                const updatedId = await page.getByRole('tooltip').getAttribute('id');
                await expect(slider).toHaveAttribute('aria-describedby', updatedId);
            });
        }
    });

    test.describe('customization', () => {
        test('uses customized defaults', async ({ page }) => {
            await page.evaluate(() => {
                UI.StarRating.defaults.stars = 3;
                UI.StarRating.defaults.tooltip = false;
                UI.StarRating.init($.findOne('#rating'));
            });

            await expect(page.locator('.starrating-outline > svg')).toHaveCount(3);
            await expect(page.locator('.starrating-filled > svg')).toHaveCount(3);
        });

        test('uses customized classes', async ({ page }) => {
            await page.evaluate(() => {
                UI.StarRating.classes.animate = 'custom-animate';
                UI.StarRating.classes.container = 'custom-rating';
                UI.StarRating.classes.filled = 'custom-filled';
                UI.StarRating.classes.hide = 'custom-hidden';
                UI.StarRating.classes.outline = 'custom-outline';
                UI.StarRating.init($.findOne('#rating'), { tooltip: false });
            });

            const rating = page.locator('.custom-rating');
            await expect(page.locator('.custom-animate > .custom-rating')).toHaveCount(1);
            await expect(rating.locator(':scope > .custom-outline')).toHaveCount(1);
            await expect(rating.locator(':scope > .custom-filled')).toHaveCount(1);
            await expect(page.locator('#rating')).toHaveClass('custom-hidden');
        });

        test('uses customized icons', async ({ page }) => {
            await page.evaluate(() => {
                UI.StarRating.icons.outline = '<span class="custom-outline-icon">○</span>';
                UI.StarRating.icons.filled = '<span class="custom-filled-icon">●</span>';
                UI.StarRating.init($.findOne('#rating'), { tooltip: false });
            });

            await expect(page.locator('.custom-outline-icon')).toHaveCount(5);
            await expect(page.locator('.custom-filled-icon')).toHaveCount(5);
            await expect(page.locator('.custom-outline-icon').first()).toHaveText('○');
            await expect(page.locator('.custom-filled-icon').first()).toHaveText('●');
        });

        test('uses customized language', async ({ page }) => {
            await page.evaluate(() => {
                UI.StarRating.lang.star = 'point';
                UI.StarRating.lang.stars = 'points';
                UI.StarRating.init($.findOne('#rating'), { tooltip: false })
                    .setValue(1);
            });

            const slider = page.locator('.starrating');
            await expect(slider).toHaveAttribute('aria-valuetext', '1 point');

            await page.evaluate(() => {
                $.getData('#rating', 'starrating').setValue(2);
            });
            await expect(slider).toHaveAttribute('aria-valuetext', '2 points');
        });
    });
});
