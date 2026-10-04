import { expect, test } from '#test';
import { dispatchDragEvent } from '../support/input/drag.js';

test.beforeEach(async ({ page }) => {
    await page.evaluate(() => {
        $.setHtml(document.body,
            '<fieldset id="fieldset"><input id="rating" type="number" step=".5" value="2"></fieldset>' +
            '<input id="rating2" type="number">',
        );
        UI.StarRating.init($.findOne('#rating'));
        window.stateChanges = 0;
        $.addEvent('#rating', 'change.ui.starrating', () => window.stateChanges++);
    });
});

test.describe('StarRating native state synchronization', () => {
    test.describe('native properties and fieldsets', () => {
        for (const { property, attribute } of [
            { property: 'disabled', attribute: 'aria-disabled' },
            { property: 'required', attribute: 'aria-required' },
            { property: 'readOnly', attribute: 'aria-readonly' },
        ]) {
            test(`synchronizes native ${property} changes and removal`, async ({ page }) => {
                const slider = page.locator('.starrating');
                await page.evaluate((property) => $.setProperty('#rating', property, true), property);
                await expect(slider).toHaveAttribute(attribute, 'true');
                await expect(slider).toHaveAttribute('tabindex', property === 'disabled' ? '-1' : '0');

                if (property === 'disabled') {
                    await expect(slider).toHaveClass(/starrating-disabled/);
                }

                if (property !== 'required') {
                    await slider.press('ArrowUp');
                    await expect(page.locator('#rating')).toHaveValue('2');
                }

                await page.evaluate((property) => $.setProperty('#rating', property, false), property);
                await expect(slider).toHaveAttribute(attribute, 'false');
                await expect(slider).toHaveAttribute('tabindex', '0');
                await expect(slider).not.toHaveClass(/starrating-disabled/);
                expect(await page.evaluate(() => window.stateChanges)).toBe(0);
                await slider.press('ArrowUp');
                await expect(page.locator('#rating')).toHaveValue('2.5');
                expect(await page.evaluate(() => window.stateChanges)).toBe(1);
            });
        }

        test('observes nested disabled fieldsets and respects the first legend exemption', async ({ page }) => {
            await page.evaluate(() => {
                $.setHtml(document.body, `
                    <fieldset id="outer">
                        <legend><input id="legend-rating" type="number" value="2"></legend>
                        <fieldset id="inner"><input id="rating" type="number" value="2"></fieldset>
                    </fieldset>
                `);
                UI.StarRating.init($.findOne('#legend-rating'), { tooltip: false });
                UI.StarRating.init($.findOne('#rating'), { tooltip: false });
            });
            const slider = page.locator('#inner .starrating');
            const legendSlider = page.locator('legend .starrating');
            await page.evaluate(() => $.setProperty('#outer', 'disabled', true));
            await expect(slider).toHaveAttribute('aria-disabled', 'true');
            await expect(slider).toHaveClass(/starrating-disabled/);
            await expect(slider).toHaveAttribute('tabindex', '-1');
            await expect(legendSlider).toHaveAttribute('aria-disabled', 'false');
            await legendSlider.press('ArrowUp');
            await expect(page.locator('#legend-rating')).toHaveValue('3');
            await slider.press('ArrowUp');
            await expect(page.locator('#rating')).toHaveValue('2');

            await page.evaluate(() => {
                $.setProperty('#inner', 'disabled', true);
                $.setProperty('#outer', 'disabled', false);
                $.getData('#rating', 'starrating').enable();
            });
            await expect(slider).toHaveAttribute('aria-disabled', 'true');
            await page.evaluate(() => $.setProperty('#inner', 'disabled', false));
            await expect(slider).toHaveAttribute('aria-disabled', 'false');
            await expect(slider).not.toHaveClass(/starrating-disabled/);
            await expect(slider).toHaveAttribute('tabindex', '0');
            await slider.press('ArrowUp');
            await expect(page.locator('#rating')).toHaveValue('3');
        });

        test('enables editing when an initially read-only input becomes writable', async ({ page }) => {
            await page.evaluate(() => {
                $.getData('#rating', 'starrating').dispose();
                $.setProperty('#rating', 'readOnly', true);
                UI.StarRating.init($.findOne('#rating'));
            });
            await expect(page.locator('.starrating')).toHaveAttribute('aria-readonly', 'true');
            await page.locator('.starrating').press('ArrowUp');
            await expect(page.locator('#rating')).toHaveValue('2');
            await page.evaluate(() => $.setProperty('#rating', 'readOnly', false));
            await expect(page.locator('.starrating')).toHaveAttribute('aria-readonly', 'false');
            await page.locator('.starrating').press('ArrowUp');
            await expect(page.locator('#rating')).toHaveValue('2.5');
            await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'start', fraction: .7 });
            await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'end', fraction: .7 });
            await expect(page.locator('#rating')).toHaveValue('3.5');
            await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'start', fraction: .9 });
            await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'end', fraction: .9 });
            await expect(page.locator('#rating')).toHaveValue('4.5');
        });

        test('preserves displayOnly when native readonly is removed', async ({ page }) => {
            await page.evaluate(() => {
                $.getData('#rating', 'starrating').dispose();
                $.setProperty('#rating', 'readOnly', true);
                UI.StarRating.init($.findOne('#rating'), { displayOnly: true, tooltip: false });
                $.setProperty('#rating', 'readOnly', false);
            });
            await expect(page.locator('.starrating')).toHaveAttribute('aria-readonly', 'true');
            await page.locator('.starrating').press('ArrowUp');
            await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'start', fraction: .9 });
            await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'end', fraction: .9 });
            await expect(page.locator('#rating')).toHaveValue('2');
        });
    });

    test.describe('accessibility attributes', () => {
        for (const { attribute, value } of [
            { attribute: 'aria-describedby', value: 'hint' },
            { attribute: 'aria-errormessage', value: 'error' },
            { attribute: 'aria-invalid', value: 'true' },
            { attribute: 'aria-required', value: 'true' },
        ]) {
            test(`inherits ${attribute} and synchronizes changes and removal`, async ({ page }) => {
                await page.evaluate(({ attribute, value }) => {
                    $.getData('#rating', 'starrating').dispose();
                    $.setAttribute('#rating', { [attribute]: value, 'aria-label': 'Rating' });
                    UI.StarRating.init($.findOne('#rating'));
                    $.addEvent('#rating', 'change.ui.starrating', () => window.stateChanges++);
                }, { attribute, value });
                const slider = page.locator('.starrating');
                await expect(slider).toHaveAttribute(attribute, value);

                await page.evaluate((attribute) => $.setAttribute('#rating', { [attribute]: 'false' }), attribute);
                await expect(slider).toHaveAttribute(attribute, 'false');
                await page.evaluate((attribute) => $.removeAttribute('#rating', attribute), attribute);

                if (attribute === 'aria-required') {
                    await expect(slider).toHaveAttribute(attribute, 'false');
                    await page.evaluate(() => $.setProperty('#rating', 'required', true));
                    await expect(slider).toHaveAttribute(attribute, 'true');
                } else {
                    await expect(slider).not.toHaveAttribute(attribute);
                }

                await expect(slider).toHaveAttribute('aria-label', 'Rating');
                await expect(page.locator('#rating')).toHaveAttribute('aria-hidden', 'true');
                await expect(page.locator('#rating')).toHaveValue('2');
                expect(await page.evaluate(() => window.stateChanges)).toBe(0);
            });
        }

        test('keeps explicit aria-required while the native required property changes', async ({ page }) => {
            await page.evaluate(() => $.setAttribute('#rating', { 'aria-required': 'false' }));
            await page.evaluate(() => $.setProperty('#rating', 'required', true));
            await expect(page.locator('.starrating')).toHaveAttribute('aria-required', 'false');
            await page.evaluate(() => $.removeAttribute('#rating', 'aria-required'));
            await expect(page.locator('.starrating')).toHaveAttribute('aria-required', 'true');
        });
    });

    test.describe('interaction interruption', () => {
        for (const { name, target, property, attribute } of [
            { name: 'disabled input', target: '#rating', property: 'disabled', attribute: 'aria-disabled' },
            { name: 'read-only input', target: '#rating', property: 'readOnly', attribute: 'aria-readonly' },
            { name: 'disabled fieldset', target: '#fieldset', property: 'disabled', attribute: 'aria-disabled' },
        ]) {
            test(`restores a hover preview when becoming a ${name}`, async ({ page }) => {
                const box = await page.locator('.starrating').boundingBox();
                await page.mouse.move(box.x + (box.width * .7), box.y + (box.height / 2));
                await expect(page.locator('.starrating-filled')).toHaveAttribute('style', /width: 70%/);
                await page.evaluate(({ target, property }) => $.setProperty(target, property, true), { target, property });
                await expect(page.locator('.starrating')).toHaveAttribute(attribute, 'true');
                await expect(page.locator('.starrating-filled')).toHaveAttribute('style', /width: 40%/);
                await expect(page.locator('.starrating')).toHaveAttribute('data-ui-title', '2 stars');
                await expect(page.locator('#rating')).toHaveValue('2');
                expect(await page.evaluate(() => window.stateChanges)).toBe(0);
            });

            for (const pointer of ['mouse', 'touch']) {
                test(`ends a ${pointer} drag when becoming a ${name}`, async ({ page }) => {
                    await page.evaluate(dispatchDragEvent, { pointer, phase: 'start', fraction: .1 });
                    await page.evaluate(dispatchDragEvent, { pointer, phase: 'move', fraction: .5 });
                    await page.evaluate(({ target, property }) => {
                        window.stateChanges = 0;
                        $.setProperty(target, property, true);
                    }, { target, property });
                    await expect(page.locator('.starrating')).toHaveAttribute(attribute, 'true');
                    await expect(page.locator('#rating')).toHaveValue('2.5');
                    await expect(page.locator('.starrating')).toHaveAttribute('aria-valuenow', '2.5');
                    expect(await page.locator('.starrating-filled').evaluate((node) => $.getStyle(node, 'transition'))).toBe('');
                    await page.locator('#rating2').focus();
                    await expect(page.locator('.tooltip')).toHaveCount(0);

                    await page.evaluate(({ target, property }) => $.setProperty(target, property, false), { target, property });
                    await expect(page.locator('.starrating')).toHaveAttribute(attribute, 'false');
                    await page.evaluate(dispatchDragEvent, { pointer, phase: 'move', fraction: .9 });
                    await page.evaluate(dispatchDragEvent, { pointer, phase: 'end', fraction: .9 });
                    await expect(page.locator('#rating')).toHaveValue('2.5');
                    expect(await page.evaluate(() => window.stateChanges)).toBe(0);
                    await page.locator('.starrating').press('ArrowUp');
                    await expect(page.locator('#rating')).toHaveValue('3');
                    expect(await page.evaluate(() => window.stateChanges)).toBe(1);
                });
            }
        }

        for (const property of ['disabled', 'readOnly']) {
            for (const stage of ['focus', 'change']) {
                test(`stops drag startup when a ${stage} handler sets native ${property}`, async ({ page }) => {
                    expect(await page.evaluate(({ property, stage }) => {
                        const slider = $.findOne('.starrating');
                        const rect = $.rect(slider);
                        $.addEventOnce(stage === 'focus' ? slider : '#rating', stage === 'focus' ? 'focus' : 'change.ui.starrating', () => {
                            $.setProperty('#rating', property, true);
                        });
                        slider.dispatchEvent(new MouseEvent('mousedown', {
                            bubbles: true,
                            button: 0,
                            clientX: rect.left + (rect.width * .5),
                        }));
                        window.dispatchEvent(new MouseEvent('mousemove', { clientX: rect.right }));
                        window.dispatchEvent(new MouseEvent('mouseup', { clientX: rect.right }));
                        return $.getValue('#rating');
                    }, { property, stage })).toBe(stage === 'focus' ? '2' : '2.5');
                    await expect(page.locator('.starrating')).toHaveAttribute(property === 'disabled' ? 'aria-disabled' : 'aria-readonly', 'true');
                    expect(await page.locator('.starrating-filled').evaluate((node) => $.getStyle(node, 'transition'))).toBe('');
                    await page.locator('#rating2').focus();
                    await expect(page.locator('.tooltip')).toHaveCount(0);
                });
            }
        }
    });

    test.describe('disposal', () => {
        test('stops observing inputs and fieldsets after disposal with pending mutations', async ({ page }) => {
            expect(await page.evaluate(async () => {
                const input = $.findOne('#rating');
                const component = $.getData(input, 'starrating');
                const slider = $.findOne('.starrating');
                $.setProperty(input, { disabled: true, required: true, readOnly: true });
                $.setAttribute(input, { 'aria-invalid': 'true' });
                component.dispose();
                $.setProperty('#fieldset', 'disabled', true);
                await Promise.resolve();
                return {
                    connected: $.getProperty(slider, 'isConnected'),
                    disabled: $.getAttribute(slider, 'aria-disabled'),
                    readOnly: $.getAttribute(slider, 'aria-readonly'),
                    required: $.getAttribute(slider, 'aria-required'),
                    invalid: $.getAttribute(slider, 'aria-invalid'),
                    node: component.node,
                };
            })).toEqual({ connected: false, disabled: 'false', readOnly: 'false', required: 'false', invalid: null, node: null });
        });
    });
});
