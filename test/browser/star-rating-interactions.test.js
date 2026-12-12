import { expect, test } from '#test';
import { setupStarRating } from '../setup/star-rating.js';
import { dispatchDragEvent, drag } from '../support/input/drag.js';

test.describe('StarRating', () => {
    test.beforeEach(setupStarRating);

    test.describe('input attributes', () => {
        test('renders the component structure and hides the input', async ({ page }) => {
            await page.evaluate(() => {
                UI.StarRating.init($.findOne('#rating'), { tooltip: false });
            });

            const input = page.locator('#rating');
            const slider = page.locator('.starrating');
            await expect(page.locator('.starrating-animate > .starrating')).toHaveCount(1);
            await expect(slider).toHaveClass('starrating starrating-md');
            await expect(slider.locator(':scope > .starrating-outline')).toHaveCount(1);
            await expect(slider.locator(':scope > .starrating-filled')).toHaveCount(1);
            await expect(slider.locator('.starrating-outline > svg')).toHaveCount(5);
            await expect(slider.locator('.starrating-filled > svg')).toHaveCount(5);
            await expect(input).toHaveClass('visually-hidden');
            await expect(input).toHaveAttribute('tabindex', '-1');
        });

        for (const focused of [false, true]) {
            test(`exposes one accessible control when initialized ${focused ? 'focused' : 'unfocused'}`, async ({ page }) => {
                await page.evaluate((focused) => {
                    $.setHtml(document.body,
                        '<button>Other control</button>' +
                        '<label for="rating">Rating</label>' +
                        '<input id="rating" type="number" value="2">',
                    );
                    const input = $.findOne('#rating');
                    const focusTarget = focused ? input : $.findOne('button');
                    focusTarget.focus();
                    UI.StarRating.init(input, { tooltip: false });
                }, focused);

                const control = page.getByRole('slider', { name: 'Rating' });
                await expect(control).toHaveCount(1);
                await expect(control).toHaveAttribute('aria-valuenow', '2');
                await expect(page.getByRole('spinbutton')).toHaveCount(0);
                await expect(page.locator('#rating')).toHaveAttribute('aria-hidden', 'true');
                await expect(focused ? control : page.getByRole('button')).toBeFocused();

                await page.locator('label').click();
                await expect(control).toBeFocused();
                await expect(page.getByRole('spinbutton')).toHaveCount(0);

                await page.evaluate(() => $.getData('#rating', 'starrating').dispose());
                await expect(page.getByRole('slider')).toHaveCount(0);
                await expect(page.getByRole('spinbutton', { name: 'Rating' })).toHaveCount(1);
                await expect(page.locator('#rating')).toHaveValue('2');
            });
        }

        test('renders default slider ARIA state for an empty value', async ({ page }) => {
            await page.evaluate(() => {
                UI.StarRating.init($.findOne('#rating'), { tooltip: false });
            });

            const slider = page.locator('.starrating');
            await expect(page.locator('#rating')).toHaveValue('');
            await expect(slider).toHaveAttribute('role', 'slider');
            await expect(slider).toHaveAttribute('aria-valuemin', '0');
            await expect(slider).toHaveAttribute('aria-valuemax', '5');
            await expect(slider).toHaveAttribute('aria-valuenow', '0');
            await expect(slider).toHaveAttribute('aria-valuetext', '0 stars');
            await expect(slider).toHaveAttribute('aria-required', 'false');
            await expect(slider).toHaveAttribute('aria-readonly', 'false');
            await expect(slider).toHaveAttribute('aria-disabled', 'false');
            await expect(slider).toHaveAttribute('tabindex', '0');
            await expect(page.locator('.starrating-filled')).toHaveAttribute('style', /width: 0%/);
        });

        test('normalizes native attributes without changing frozen options', async ({ page }) => {
            await page.evaluate(() => {
                $.setHtml(
                    document.body,
                    '<input id="rating" type="number" min=".1" max="2.1" step=".25" value=".2" readonly required>',
                );
                UI.StarRating.init($.findOne('#rating'), {
                    displayOnly: false,
                    max: 4,
                    min: 1,
                    step: 1,
                    tooltip: false,
                });
            });

            const input = page.locator('#rating');
            const slider = page.locator('.starrating');
            await expect(input).toHaveValue('0.35');
            await expect(slider).toHaveAttribute('aria-valuemin', '0.1');
            await expect(slider).toHaveAttribute('aria-valuemax', '2.1');
            await expect(slider).toHaveAttribute('aria-valuenow', '0.35');
            await expect(slider).toHaveAttribute('aria-required', 'true');
            await expect(slider).toHaveAttribute('aria-readonly', 'true');
            expect(await page.evaluate(() =>
                $.getData('#rating', 'starrating').options.min)).toBe(1);
            expect(await page.evaluate(() =>
                $.getData('#rating', 'starrating').options.max)).toBe(4);
            expect(await page.evaluate(() =>
                $.getData('#rating', 'starrating').options.step)).toBe(1);
        });

        test('falls back from invalid native bounds and handles an invalid step safely', async ({ page }) => {
            await page.evaluate(() => {
                const input = $.findOne('#rating');
                $.setAttribute(input, {
                    max: 'invalid',
                    min: 'invalid',
                    step: 'invalid',
                });
                $.setValue(input, .4);
                UI.StarRating.init(input, {
                    max: 4,
                    min: 1,
                    step: .5,
                    tooltip: false,
                });
            });

            const slider = page.locator('.starrating');
            await expect(page.locator('#rating')).toHaveValue('1');
            await expect(slider).toHaveAttribute('aria-valuemin', '1');
            await expect(slider).toHaveAttribute('aria-valuemax', '4');

            await page.evaluate(() => {
                $.getData('#rating', 'starrating').setValue(1.234);
            });
            await expect(page.locator('#rating')).toHaveValue('1.234');
        });

        test('inherits an explicit aria-label when no labels exist', async ({ page }) => {
            await page.evaluate(() => {
                $.setAttribute('#rating', { 'aria-label': 'Product rating' });
                UI.StarRating.init($.findOne('#rating'), { tooltip: false });
            });

            await expect(page.locator('.starrating')).toHaveAttribute(
                'aria-label',
                'Product rating',
            );
            await expect(page.locator('.starrating')).not.toHaveAttribute('aria-labelledby');
        });

        test('combines existing, wrapping, and multiple label references', async ({ page }) => {
            await page.evaluate(() => {
                $.setHtml(document.body,
                    '<span id="description">Description</span>' +
                    '<label id="wrapper">Wrapped ' +
                    '<input id="rating" type="number" aria-label="Fallback" aria-labelledby="description"></label>' +
                    '<label id="external" for="rating">External</label>',
                );
                UI.StarRating.init($.findOne('#rating'), { tooltip: false });
            });

            const slider = page.locator('.starrating');
            await expect(slider).toHaveAttribute(
                'aria-labelledby',
                'description wrapper external',
            );
            await expect(slider).not.toHaveAttribute('aria-label');
        });

        test('generates safe IDs for every unlabelled associated label', async ({ page }) => {
            await page.evaluate(() => {
                $.setHtml(
                    document.body,
                    '<label>First</label><label>Second</label><input type="number">',
                );
                const input = $.findOne('input');
                $.setProperty(input, 'id', 'rating"][data-invalid="');
                for (const label of $.find('label')) {
                    $.setProperty(label, 'htmlFor', $.getProperty(input, 'id'));
                }
                UI.StarRating.init(input, { tooltip: false });
            });

            await expect(page.locator('label').first()).toHaveAttribute(
                'id',
                /^starrating-label/,
            );
            await expect(page.locator('label').nth(1)).toHaveAttribute(
                'id',
                /^starrating-label/,
            );
            await expect(page.locator('.starrating')).toHaveAttribute(
                'aria-labelledby',
                /^starrating-label\S+ starrating-label\S+$/,
            );
        });
    });

    test.describe('events', () => {
        test('normalizes external input changes without emitting another change', async ({ page }) => {
            await page.evaluate(() => {
                const input = $.findOne('#rating');
                UI.StarRating.init(input, {
                    min: .1,
                    step: .2,
                    tooltip: false,
                });
                window.changeCount = 0;
                input.addEventListener('change', () => window.changeCount++);
                input.value = '.24';
                input.dispatchEvent(new Event('change', { bubbles: true }));
            });

            await expect(page.locator('#rating')).toHaveValue('0.3');
            await expect(page.locator('.starrating')).toHaveAttribute('aria-valuenow', '0.3');
            expect(await page.evaluate(() => window.changeCount)).toBe(1);
        });

        test('emits one namespaced change for each distinct normalized value', async ({ page }) => {
            await page.evaluate(() => {
                const input = $.findOne('#rating');
                const component = UI.StarRating.init(input, { tooltip: false });
                window.changeCount = 0;
                window.lastChangeNamespace = null;
                window.lastChangeSkipUpdate = null;
                $.addEvent(input, 'change.ui.starrating', (event) => {
                    window.changeCount++;
                    window.lastChangeNamespace = event.namespace;
                    window.lastChangeSkipUpdate = event.skipUpdate;
                });
                component.setValue(2);
                component.setValue(2);
                component.setValue(2.1);
                component.setValue(3);
                component.setValue(Number.NaN);
            });

            await expect(page.locator('#rating')).toHaveValue('3');
            expect(await page.evaluate(() => window.changeCount)).toBe(2);
            expect(await page.evaluate(() => window.lastChangeNamespace)).toBe('ui.starrating');
            expect(await page.evaluate(() => window.lastChangeSkipUpdate)).toBe(true);
        });
    });

    test.describe('user events', () => {
        test.describe('click', () => {
            test('sets a value with a primary mouse click', async ({ page }) => {
                await page.evaluate(() => {
                    UI.StarRating.init($.findOne('#rating'), { tooltip: false });
                });

                const slider = page.locator('.starrating');
                const box = await slider.boundingBox();
                await page.mouse.click(box.x + (box.width / 2), box.y + (box.height / 2));
                await expect(page.locator('#rating')).toHaveValue('3');
                await expect(slider).toHaveAttribute('aria-valuenow', '3');
                await expect(slider).toBeFocused();
            });

            test('ignores secondary and invalid pointer input', async ({ page }) => {
                await page.evaluate(() => {
                    const input = $.findOne('#rating');
                    UI.StarRating.init(input, { tooltip: false });
                    const slider = $.findOne('.starrating');
                    slider.dispatchEvent(new MouseEvent('mousedown', {
                        bubbles: true,
                        button: 1,
                        clientX: 400,
                    }));
                    slider.dispatchEvent(new Event('mousedown', {
                        bubbles: true,
                        cancelable: true,
                    }));
                });

                await expect(page.locator('#rating')).toHaveValue('');
                await expect(page.locator('.starrating-filled')).not.toHaveAttribute(
                    'style',
                    /NaN|Infinity/,
                );
            });
        });

        test.describe('keyboard', () => {
            for (const { key, value } of [
                { key: 'ArrowRight', value: '3' },
                { key: 'ArrowLeft', value: '1' },
                { key: 'ArrowUp', value: '3' },
                { key: 'ArrowDown', value: '1' },
                { key: 'PageUp', value: '3' },
                { key: 'PageDown', value: '1' },
                { key: 'End', value: '5' },
                { key: 'Home', value: '0' },
            ]) {
                test(`handles ${key} and prevents its default action`, async ({ page }) => {
                    await page.evaluate(() => {
                        $.setValue('#rating', 2);
                        UI.StarRating.init($.findOne('#rating'), { tooltip: false });
                        $.findOne('.starrating').addEventListener('keydown', (event) => {
                            window.keyDefaultPrevented = event.defaultPrevented;
                        });
                    });

                    await page.locator('.starrating').press(key);
                    await expect(page.locator('#rating')).toHaveValue(value);
                    expect(await page.evaluate(() => window.keyDefaultPrevented)).toBe(true);
                });
            }

            test('moves by at least one step with Page keys when the step exceeds one', async ({ page }) => {
                await page.evaluate(() => {
                    $.setAttribute('#rating', { step: '2' });
                    $.setValue('#rating', 4);
                    UI.StarRating.init($.findOne('#rating'), { tooltip: false });
                });

                const input = page.locator('#rating');
                const slider = page.locator('.starrating');
                await slider.press('PageDown');
                await expect(input).toHaveValue('2');
                await expect(slider).toHaveAttribute('aria-valuenow', '2');
                await slider.press('PageUp');
                await expect(input).toHaveValue('4');
                await slider.press('PageUp');
                await expect(input).toHaveValue('5');
                await slider.press('PageUp');
                await expect(input).toHaveValue('5');
                await slider.press('Home');
                await slider.press('PageDown');
                await expect(input).toHaveValue('0');
            });

            test('keeps the page position for handled slider keys', async ({ page }) => {
                await page.evaluate(() => {
                    $.setHtml(document.body,
                        '<div style="height: 1200px"></div>' +
                        '<input id="rating" type="number" value="2">' +
                        '<div style="height: 1200px"></div>',
                    );
                    UI.StarRating.init($.findOne('#rating'), { tooltip: false });
                });

                const slider = page.locator('.starrating');
                await slider.focus();
                await page.evaluate(() => window.scrollTo(0, 1000));
                await expect.poll(async () =>
                    page.evaluate(() => window.scrollY)).toBe(1000);
                const initialScroll = await page.evaluate(() => window.scrollY);
                await slider.press('ArrowDown');
                expect(await page.evaluate(() => window.scrollY)).toBe(initialScroll);
            });

            test('uses direction-aware horizontal keyboard behavior in RTL', async ({ page }) => {
                await page.evaluate(() => {
                    $.setAttribute('#rating', { dir: 'rtl' });
                    $.setValue('#rating', 2);
                    UI.StarRating.init($.findOne('#rating'), { tooltip: false });
                });

                const input = page.locator('#rating');
                const slider = page.locator('.starrating');
                await expect(slider).toHaveAttribute('dir', 'rtl');
                await slider.press('ArrowLeft');
                await expect(input).toHaveValue('3');
                await slider.press('ArrowRight');
                await expect(input).toHaveValue('2');
            });
        });

        test.describe('focus', () => {
            test('forwards focus from the hidden input', async ({ page }) => {
                await page.evaluate(() => {
                    UI.StarRating.init($.findOne('#rating'), { tooltip: false });
                    $.focus('#rating');
                });

                await expect(page.locator('.starrating')).toBeFocused();
            });
        });

        test.describe('drag', () => {
            test('drags with the mouse in both directions', async ({ page }) => {
                await page.evaluate(() => {
                    UI.StarRating.init($.findOne('#rating'), { tooltip: false });
                });

                await drag(page, '.starrating', { from: .01, to: .99 });
                await expect(page.locator('#rating')).toHaveValue('5');

                await drag(page, '.starrating', { from: .99, to: .01 });
                await expect(page.locator('#rating')).toHaveValue('1');
            });

            test('drags with touch and prevents handled touch movement', async ({ page }) => {
                await page.evaluate(() => {
                    const input = $.findOne('#rating');
                    UI.StarRating.init(input, { tooltip: false });
                    const slider = $.findOne('.starrating');
                    const rect = $.rect(slider);
                    const y = rect.top + (rect.height / 2);
                    const dispatchTouch = (target, type, x, active) => {
                        const event = new Event(type, {
                            bubbles: true,
                            cancelable: true,
                        });
                        Object.defineProperty(event, 'touches', {
                            value: active ? [{ pageX: x, pageY: y }] : [],
                        });
                        target.dispatchEvent(event);
                        return event.defaultPrevented;
                    };

                    dispatchTouch(slider, 'touchstart', rect.left + (rect.width * .2), true);
                    window.touchMovePrevented = dispatchTouch(
                        window,
                        'touchmove',
                        rect.left + (rect.width * .7),
                        true,
                    );
                    dispatchTouch(window, 'touchend', rect.left + (rect.width * .7), false);
                });

                await expect(page.locator('#rating')).toHaveValue('4');
                expect(await page.evaluate(() => window.touchMovePrevented)).toBe(true);
                await expect(page.locator('.starrating-filled')).toHaveCSS(
                    'transition-property',
                    'width',
                );
            });

            for (const direction of ['ltr', 'rtl']) {
                for (const afterMove of [false, true]) {
                    for (const remainingTouch of [false, true]) {
                        test(`touch cancellation preserves the ${direction} rating after ${afterMove ? 'movement' : 'startup'} with ${remainingTouch ? 'another touch remaining' : 'no touches remaining'}`, async ({ page }) => {
                            await page.evaluate((direction) => {
                                $.setAttribute('#rating', { dir: direction, step: '.5', value: '2' });
                                UI.StarRating.init($.findOne('#rating'));
                                window.cancelChanges = 0;
                                $.addEvent('#rating', 'change.ui.starrating', () => window.cancelChanges++);
                            }, direction);
                            const fraction = (value) => direction === 'rtl' ? 1 - value : value;
                            await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'start', fraction: fraction(.2) });

                            if (afterMove) {
                                await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'move', fraction: fraction(.5) });
                            }

                            await expect(page.locator('.tooltip')).toHaveCount(1);
                            await page.evaluate(({ remainingTouch, fraction }) => {
                                window.cancelChanges = 0;
                                const rect = $.rect('.starrating');
                                const touch = {
                                    identifier: 2,
                                    target: $.findOne('#rating2'),
                                    pageX: rect.left + (rect.width * fraction),
                                    pageY: rect.top + (rect.height / 2),
                                };
                                const event = new Event('touchcancel', { bubbles: true });
                                Object.defineProperty(event, 'touches', { value: remainingTouch ? [touch] : [] });
                                Object.defineProperty(event, 'changedTouches', {
                                    value: [{ ...touch, identifier: 1, target: $.findOne('.starrating') }],
                                });
                                window.dispatchEvent(event);
                            }, { remainingTouch, fraction: fraction(.9) });

                            const value = afterMove ? '2.5' : '1';
                            await expect(page.locator('#rating')).toHaveValue(value);
                            await expect(page.locator('.starrating')).toHaveAttribute('aria-valuenow', value);
                            expect(await page.locator('.starrating-filled').evaluate((node) => $.getStyle(node, 'width'))).toBe(afterMove ? '50%' : '20%');
                            expect(await page.locator('.starrating-filled').evaluate((node) => $.getStyle(node, 'transition'))).toBe('');
                            await page.locator('#rating2').focus();
                            await expect(page.locator('.tooltip')).toHaveCount(0);

                            await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'move', fraction: fraction(.9) });
                            await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'end', fraction: fraction(.9) });
                            await expect(page.locator('#rating')).toHaveValue(value);
                            expect(await page.evaluate(() => window.cancelChanges)).toBe(0);

                            await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'start', fraction: fraction(.68) });
                            await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'end', fraction: fraction(.68) });
                            await expect(page.locator('#rating')).toHaveValue('3.5');
                            expect(await page.evaluate(() => window.cancelChanges)).toBe(1);
                        });
                    }
                }
            }

            for (const pointer of ['mouse', 'touch']) {
                test(`disabling ends a ${pointer} drag and preserves the committed value`, async ({ page }) => {
                    await page.evaluate(() => {
                        $.setAttribute('#rating', { step: '.5', value: '2' });
                        UI.StarRating.init($.findOne('#rating'));
                        window.interruptedChanges = 0;
                        $.addEvent('#rating', 'change.ui.starrating', () => window.interruptedChanges++);
                    });
                    await page.evaluate(dispatchDragEvent, { pointer, phase: 'start', fraction: .1 });
                    await page.evaluate(dispatchDragEvent, { pointer, phase: 'move', fraction: .5 });
                    await page.evaluate(() => window.interruptedChanges = 0);
                    await page.evaluate(() => $.getData('#rating', 'starrating').disable());

                    await expect(page.locator('#rating')).toBeDisabled();
                    await expect(page.locator('#rating')).toHaveValue('2.5');
                    await expect(page.locator('.starrating')).toHaveAttribute('aria-valuenow', '2.5');
                    expect(await page.locator('.starrating-filled').evaluate((node) => $.getStyle(node, 'transition'))).toBe('');
                    await page.locator('#rating2').focus();
                    await expect(page.locator('.tooltip')).toHaveCount(0);

                    await page.evaluate(dispatchDragEvent, { pointer, phase: 'move', fraction: .9 });
                    await page.evaluate(dispatchDragEvent, { pointer, phase: 'end', fraction: .9 });
                    await expect(page.locator('#rating')).toHaveValue('2.5');
                    expect(await page.evaluate(() => window.interruptedChanges)).toBe(0);

                    await page.evaluate(() => $.getData('#rating', 'starrating').enable());
                    await page.locator('.starrating').press('ArrowUp');
                    await expect(page.locator('#rating')).toHaveValue('3');
                });
            }

            test('cancels drag startup when a focus handler calls disable', async ({ page }) => {
                await page.evaluate(() => {
                    const input = $.findOne('#rating');
                    $.setAttribute(input, { step: '.5', value: '2' });
                    const component = UI.StarRating.init(input, { tooltip: false });
                    const slider = $.findOne('.starrating');
                    const rect = $.rect(slider);
                    window.focusChanges = 0;
                    $.addEvent(input, 'change.ui.starrating', () => window.focusChanges++);
                    $.addEventOnce(slider, 'focus', () => component.disable());
                    slider.dispatchEvent(new MouseEvent('mousedown', {
                        button: 0,
                        clientX: rect.left + (rect.width * .9),
                    }));
                    window.dispatchEvent(new MouseEvent('mousemove', { clientX: rect.right }));
                    window.dispatchEvent(new MouseEvent('mouseup', { clientX: rect.right }));
                });

                await expect(page.locator('#rating')).toHaveValue('2');
                await expect(page.locator('#rating')).toBeDisabled();
                await expect(page.locator('.starrating')).toHaveAttribute('aria-valuenow', '2');
                expect(await page.locator('.starrating-filled').evaluate((node) => $.getStyle(node, 'transition'))).toBe('');
                expect(await page.evaluate(() => window.focusChanges)).toBe(0);
            });

            test('cancels drag startup when a focus handler calls dispose', async ({ page }) => {
                await page.evaluate(() => {
                    const input = $.findOne('#rating');
                    $.setAttribute(input, { step: '.5', value: '2' });
                    const component = UI.StarRating.init(input, { tooltip: false });
                    const slider = $.findOne('.starrating');
                    const rect = $.rect(slider);
                    window.focusChanges = 0;
                    $.addEvent(input, 'change.ui.starrating', () => window.focusChanges++);
                    $.addEventOnce(slider, 'focus', () => component.dispose());
                    slider.dispatchEvent(new MouseEvent('mousedown', {
                        button: 0,
                        clientX: rect.left + (rect.width * .9),
                    }));
                    window.dispatchEvent(new MouseEvent('mousemove', { clientX: rect.right }));
                    window.dispatchEvent(new MouseEvent('mouseup', { clientX: rect.right }));
                });

                await expect(page.locator('#rating')).toHaveValue('2');
                await expect(page.locator('.starrating')).toHaveCount(0);
                expect(await page.evaluate(() => window.focusChanges)).toBe(0);
            });

            test('does not retain a drag tooltip when a change handler disables the control', async ({ page }) => {
                await page.evaluate(() => {
                    const input = $.findOne('#rating');
                    $.setAttribute(input, { step: '.5', value: '2' });
                    const component = UI.StarRating.init(input);
                    $.addEvent(input, 'change.ui.starrating', () => component.disable());
                    const slider = $.findOne('.starrating');
                    const rect = $.rect(slider);
                    slider.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: rect.left + (rect.width * .5) }));
                });
                await page.locator('#rating2').focus();

                await expect(page.locator('#rating')).toBeDisabled();
                await expect(page.locator('#rating')).toHaveValue('2.5');
                await expect(page.locator('.tooltip')).toHaveCount(0);
                expect(await page.locator('.starrating-filled').evaluate((node) => $.getStyle(node, 'transition'))).toBe('');
            });
        });
    });
});
