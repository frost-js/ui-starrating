import { expect, test } from '#test';
import { setupStarRating } from '../setup/star-rating.js';

test.describe('StarRating', () => {
    test.beforeEach(setupStarRating);

    test.describe('#init', () => {
        for (const { name, init } of [
            { name: 'class', init: () => UI.StarRating.init($.findOne('#rating'), { tooltip: false }) },
            { name: 'QuerySet', init: () => $('#rating').starrating({ tooltip: false }) },
        ]) {
            test(`creates and registers a StarRating (${name})`, async ({ page }) => {
                const instance = await page.evaluateHandle(init);
                expect(await instance.evaluate((value) => value instanceof UI.StarRating)).toBe(true);
                expect(await instance.evaluate((value) => $.getData('#rating', 'starrating') === value)).toBe(true);
                await expect(page.locator('.starrating')).toHaveCount(1);
            });
        }

        test('rejects non-element arguments without disturbing an existing instance', async ({ page }) => {
            const state = await page.evaluate(() => {
                const node = $.findOne('#rating');
                const instance = UI.StarRating.init(node);
                const html = $.getHtml(document.body);
                const errors = [];

                for (const [name, argument] of [
                    ['null', null],
                    ['undefined', undefined],
                    ['selector', '#rating'],
                    ['malformed selector', '['],
                    ['array', [node]],
                    ['QuerySet', $('#rating')],
                    ['document', document],
                    ['text node', document.createTextNode('text')],
                ]) {
                    for (const [method, init] of [
                        ['constructor', (node) => new UI.StarRating(node)],
                        ['init', (node) => UI.StarRating.init(node)],
                    ]) {
                        let message = null;

                        try {
                            init(argument);
                        } catch (error) {
                            message = `${error.name}: ${error.message}`;
                        }

                        errors.push({ name, method, message });
                    }
                }

                return {
                    errors,
                    unchanged: $.getHtml(document.body) === html &&
                        $.getData(node, UI.StarRating.DATA_KEY) === instance,
                };
            });

            for (const { name, method, message } of state.errors) {
                expect(message, `${name} (${method})`).toBe('TypeError: StarRating must be created on a number input element.');
            }
            expect(state.unchanged).toBe(true);
        });

        for (const { tag, type } of [
            { tag: 'div' },
            { tag: 'select' },
            { tag: 'textarea' },
            { tag: 'input' },
            { tag: 'input', type: 'text' },
            { tag: 'input', type: 'checkbox' },
            { tag: 'input', type: 'range' },
        ]) {
            for (const { name, init } of [
                { name: 'constructor', init: () => new UI.StarRating($.findOne('#invalid')) },
                { name: 'class', init: () => UI.StarRating.init($.findOne('#invalid')) },
                { name: 'QuerySet', init: () => $('#invalid').starrating() },
            ]) {
                const description = type ? `${type} inputs` : `${tag} elements`;

                test(`rejects ${description} without side effects (${name})`, async ({ page }) => {
                    const markup = await page.evaluate(({ tag, type }) => {
                        const typeAttribute = type ? ` type="${type}"` : '';
                        $.setHtml(document.body,
                            `<${tag} id="invalid" class="existing" tabindex="7"${typeAttribute}></${tag}>`,
                        );
                        return $.getHtml(document.body);
                    }, { tag, type });

                    await expect(page.evaluate(init)).rejects.toThrow(
                        'StarRating must be created on a number input element.',
                    );

                    expect(await page.evaluate(() => $.hasData('#invalid', 'starrating'))).toBe(false);
                    expect(await page.evaluate(() => $.getHtml(document.body))).toBe(markup);
                });
            }
        }

        test('creates multiple StarRatings (QuerySet)', async ({ page }) => {
            await page.evaluate(() => {
                $('input').starrating({ tooltip: false });
            });
            await expect(page.locator('.starrating')).toHaveCount(2);
        });

        test('returns the first StarRating (QuerySet)', async ({ page }) => {
            expect(await page.evaluate(() => {
                const first = $('input').starrating({ tooltip: false });
                return first === $.getData('#rating', 'starrating');
            })).toBe(true);
        });

        test('reuses an existing instance and its resolved options', async ({ page }) => {
            expect(await page.evaluate(() => {
                const input = $.findOne('#rating');
                const first = UI.StarRating.init(input, {
                    stars: 7,
                    tooltip: false,
                });
                const second = UI.StarRating.init(input, {
                    stars: 3,
                    tooltip: false,
                });
                return first === second;
            })).toBe(true);

            await expect(page.locator('.starrating-outline > svg')).toHaveCount(7);
        });

        test('exposes the input and frozen default options', async ({ page }) => {
            expect(await page.evaluate(() => {
                const input = $.findOne('#rating');
                const component = UI.StarRating.init(input);
                const { ratingText, ...options } = component.options;
                return {
                    options,
                    frozen: Object.isFrozen(component.options),
                    ownsInput: component.node === input,
                    singular: ratingText.call(component, 1),
                    plural: ratingText.call(component, 2),
                };
            })).toEqual({
                options: {
                    animate: true,
                    displayOnly: false,
                    hover: true,
                    max: null,
                    min: 0,
                    size: 'md',
                    stars: 5,
                    step: 1,
                    tooltip: true,
                },
                frozen: true,
                ownsInput: true,
                singular: '1 star',
                plural: '2 stars',
            });
        });

        test('resolves data attributes', async ({ page }) => {
            await page.evaluate(() => {
                const input = $.findOne('#rating');
                $.setDataset(input, {
                    uiAnimate: false,
                    uiDisplayOnly: true,
                    uiHover: false,
                    uiMax: 6,
                    uiMin: 1,
                    uiSize: 'lg',
                    uiStars: 7,
                    uiStep: .5,
                    uiTooltip: false,
                });
                UI.StarRating.init(input);
            });

            const slider = page.locator('.starrating');
            await expect(slider).toHaveClass('starrating starrating-lg');
            await expect(slider).toHaveAttribute('aria-valuemin', '1');
            await expect(slider).toHaveAttribute('aria-valuemax', '6');
            await expect(slider).toHaveAttribute('aria-readonly', 'true');
            await expect(page.locator('.starrating-outline > svg')).toHaveCount(7);
            await expect(page.locator('.starrating-animate')).toHaveCount(0);
            expect(await page.evaluate(() =>
                $.getData('#rating', 'starrating').options.hover)).toBe(false);
            expect(await page.evaluate(() =>
                $.getData('#rating', 'starrating').options.step)).toBe(.5);
        });

        test('constructor options override data attributes', async ({ page }) => {
            await page.evaluate(() => {
                const input = $.findOne('#rating');
                $.setDataset(input, {
                    uiDisplayOnly: true,
                    uiMax: 4,
                    uiMin: 1,
                    uiSize: 'sm',
                    uiStars: 4,
                });
                UI.StarRating.init(input, {
                    displayOnly: false,
                    max: 8,
                    min: 2,
                    size: 'xl',
                    stars: 8,
                    tooltip: false,
                });
            });

            const slider = page.locator('.starrating');
            await expect(slider).toHaveClass('starrating starrating-xl');
            await expect(slider).toHaveAttribute('aria-valuemin', '2');
            await expect(slider).toHaveAttribute('aria-valuemax', '8');
            await expect(slider).toHaveAttribute('aria-readonly', 'false');
            await expect(page.locator('.starrating-outline > svg')).toHaveCount(8);
        });

        test.describe('failed initialization', () => {
            test.beforeEach(async ({ page }) => {
                await page.evaluate(() => {
                    $.setHtml(document.body,
                        '<form id="lifecycle-form"><label for="lifecycle-input">Label</label>' +
                        '<input id="lifecycle-input" tabindex="7" aria-hidden="false" aria-describedby="hint" type="number"></form>',
                    );
                    window.resetCalls = 0;
                    $.addEvent('#lifecycle-form', 'reset.ui.starrating', () => window.resetCalls++);
                });
            });

            test('rolls back a rating text failure', async ({ page }) => {
                await expect(page.evaluate(() =>
                    UI.StarRating.init($.findOne('#lifecycle-input'), { ratingText: () => {
                        throw new Error('Rating text failed');
                    } }),
                )).rejects.toThrow();

                expect(await page.evaluate(() => $.hasData('#lifecycle-input', 'starrating'))).toBe(false);
                await expect(page.locator('#lifecycle-input')).not.toHaveClass(/\bvisually-hidden\b/);
                await expect(page.locator('#lifecycle-input')).toHaveAttribute('tabindex', '7');
                await expect(page.locator('#lifecycle-input')).toHaveAttribute('aria-hidden', 'false');
                await expect(page.locator('#lifecycle-input')).toHaveAttribute('aria-describedby', 'hint');
                await expect(page.locator('#lifecycle-form > label')).not.toHaveAttribute('id');
                await expect(page.locator('#lifecycle-form > *')).toHaveCount(2);

                await page.evaluate(() => $.triggerEvent('#lifecycle-form', 'reset.ui.starrating'));
                expect(await page.evaluate(() => window.resetCalls)).toBe(1);

                expect(await page.evaluate(() => {
                    const node = $.findOne('#lifecycle-input');
                    const instance = UI.StarRating.init(node);
                    return $.getData(node, 'starrating') === instance;
                })).toBe(true);
            });
        });
    });

    test.describe('#dispose', () => {
        for (const { name, dispose } of [
            { name: 'class', dispose: (instance) => instance.dispose() },
            { name: 'QuerySet', dispose: () => $('#rating').starrating('dispose') },
        ]) {
            test(`removes the StarRating and restores the original input (${name})`, async ({ page }) => {
                const instance = await page.evaluateHandle(() => {
                    $.setHtml(
                        document.body,
                        '<input class="existing" id="rating" tabindex="4" type="number">',
                    );
                    const input = $.findOne('#rating');
                    const component = UI.StarRating.init(input, { tooltip: false });
                    $.addClass(input, 'runtime');
                    return component;
                });

                await page.evaluate(dispose, instance);

                const input = page.locator('#rating');
                await expect(input).toHaveClass('existing runtime');
                await expect(input).toHaveAttribute('tabindex', '4');
                await expect(page.locator('.starrating')).toHaveCount(0);
                expect(await page.evaluate(() => $.hasData('#rating', 'starrating'))).toBe(false);
                expect(await instance.evaluate((value) => value.node)).toBeNull();
                expect(await instance.evaluate((value) => value.options)).toBeNull();
            });
        }

        test('restores existing hidden and absent tabindex state', async ({ page }) => {
            await page.evaluate(() => {
                $.setHtml(
                    document.body,
                    '<input class="visually-hidden existing" id="rating" type="number">',
                );
                UI.StarRating.init($.findOne('#rating'), { tooltip: false }).dispose();
            });

            const input = page.locator('#rating');
            await expect(input).toHaveClass('visually-hidden existing');
            await expect(input).not.toHaveAttribute('tabindex');
            await expect(page.locator('.starrating')).toHaveCount(0);
        });

        for (const ariaHidden of [null, 'false', 'true']) {
            test(`restores original aria-hidden ${ariaHidden ?? 'absence'} after disposal`, async ({ page }) => {
                await page.evaluate((ariaHidden) => {
                    const input = $.findOne('#rating');
                    if (ariaHidden !== null) {
                        $.setAttribute(input, 'aria-hidden', ariaHidden);
                    }
                    UI.StarRating.init(input, { tooltip: false });
                }, ariaHidden);

                const input = page.locator('#rating');
                await expect(input).toHaveAttribute('aria-hidden', 'true');
                await page.evaluate(() => $.getData('#rating', 'starrating').dispose());

                if (ariaHidden === null) {
                    await expect(input).not.toHaveAttribute('aria-hidden');
                } else {
                    await expect(input).toHaveAttribute('aria-hidden', ariaHidden);
                }
            });
        }

        test('restores owned label IDs without removing runtime IDs', async ({ page }) => {
            await page.evaluate(() => {
                $.setHtml(document.body,
                    '<label>Generated ' +
                    '<input id="rating" type="number"></label>' +
                    '<label id="existing" for="rating">Existing</label>',
                );
                UI.StarRating.init($.findOne('#rating'), { tooltip: false });
            });

            const labels = page.locator('label');
            await expect(labels.first()).toHaveAttribute('id', /^starrating-label/);
            await expect(labels.nth(1)).toHaveAttribute('id', 'existing');

            await page.evaluate(() => {
                const input = $.findOne('#rating');
                const [label] = $.getProperty(input, 'labels');
                $.setProperty(label, 'id', 'runtime-label');
                $.getData(input, 'starrating').dispose();
            });
            await expect(labels.first()).toHaveAttribute('id', 'runtime-label');

            await page.evaluate(() => {
                const input = $.findOne('#rating');
                const [label] = $.getProperty(input, 'labels');
                $.removeAttribute(label, 'id');
                UI.StarRating.init(input, { tooltip: false });
            });
            await expect(labels.first()).toHaveAttribute('id', /^starrating-label/);

            await page.evaluate(() => {
                $.getData('#rating', 'starrating').dispose();
            });
            await expect(labels.first()).not.toHaveAttribute('id');
            await expect(labels.nth(1)).toHaveAttribute('id', 'existing');
        });

        test('preserves consumer change listeners registered before and after initialization', async ({ page }) => {
            const events = await page.evaluate(() => {
                const node = $.findOne('#rating');
                const events = [];
                $.addEvent(node, 'change.ui.starrating', (event) => events.push(`before:${event.type}`));

                const instance = UI.StarRating.init(node, { tooltip: false });
                $.addEvent(node, 'change.ui.starrating', (event) => events.push(`after:${event.type}`));

                instance.dispose();
                instance.dispose();
                $.triggerEvent(node, 'change.ui.starrating');

                return events;
            });

            expect(events).toEqual(['before:change', 'after:change']);
        });

        test('allows repeated disposal of the same instance', async ({ page }) => {
            expect(await page.evaluate(() => {
                const component = UI.StarRating.init($.findOne('#rating'), { tooltip: false });
                component.dispose();
                component.dispose();
                return {
                    node: component.node,
                    options: component.options,
                    registered: $.hasData('#rating', 'starrating'),
                };
            })).toEqual({ node: null, options: null, registered: false });

            await expect(page.locator('.starrating')).toHaveCount(0);
            await expect(page.locator('#rating')).not.toHaveAttribute('aria-hidden');
        });

        test('can reinitialize after disposal', async ({ page }) => {
            expect(await page.evaluate(() => {
                const input = $.findOne('#rating');
                const first = UI.StarRating.init(input, { tooltip: false });
                first.dispose();
                const second = UI.StarRating.init(input, {
                    stars: 3,
                    tooltip: false,
                });
                return first !== second;
            })).toBe(true);

            await expect(page.locator('.starrating')).toHaveCount(1);
            await expect(page.locator('.starrating-outline > svg')).toHaveCount(3);
        });

        test('ignores repeated disposal after reinitialization', async ({ page }) => {
            expect(await page.evaluate(() => {
                const node = $.findOne('#rating');
                const first = UI.StarRating.init(node);
                first.dispose();
                first.dispose();
                const second = UI.StarRating.init(node);
                first.dispose();
                return $.getData(node, 'starrating') === second;
            })).toBe(true);
        });

        test('disposes automatically when the original input is removed', async ({ page }) => {
            const instance = await page.evaluateHandle(() => {
                const input = $.findOne('#rating');
                const component = UI.StarRating.init(input, { tooltip: false });
                $.remove(input);
                return component;
            });

            await expect(page.locator('#rating')).toHaveCount(0);
            await expect(page.locator('.starrating')).toHaveCount(0);
            expect(await instance.evaluate((value) => value.node)).toBeNull();
            expect(await instance.evaluate((value) => value.options)).toBeNull();
        });

        test('cleans up an active drag and visible tooltip safely', async ({ page }) => {
            const instance = await page.evaluateHandle(() => {
                const input = $.findOne('#rating');
                $.setAttribute(input, 'aria-describedby', 'help');
                const component = UI.StarRating.init(input);
                const slider = $.findOne('.starrating');
                const rect = $.rect(slider);
                $.focus(slider);
                slider.dispatchEvent(new MouseEvent('mousedown', {
                    bubbles: true,
                    button: 0,
                    clientX: rect.left + (rect.width / 2),
                }));
                component.dispose();
                window.dispatchEvent(new MouseEvent('mousemove', {
                    clientX: rect.right,
                }));
                window.dispatchEvent(new MouseEvent('mouseup', {
                    clientX: rect.right,
                }));
                return component;
            });

            await expect(page.locator('.starrating')).toHaveCount(0);
            await expect(page.locator('.tooltip')).toHaveCount(0);
            await expect(page.locator('#rating')).toHaveAttribute('aria-describedby', 'help');
            expect(await instance.evaluate((value) => value.node)).toBeNull();
        });
    });

    test.describe('#disable', () => {
        for (const { name, action } of [
            { name: 'class', action: (instance) => instance.disable() },
            { name: 'QuerySet', action: () => $('#rating').starrating('disable') },
        ]) {
            test(`disables the StarRating (${name})`, async ({ page }) => {
                const instance = await page.evaluateHandle(() => {
                    const input = $.findOne('#rating');
                    return UI.StarRating.init(input, { tooltip: false });
                });
                await page.evaluate(action, instance);

                const slider = page.locator('.starrating');
                await expect(page.locator('#rating')).toBeDisabled();
                await expect(slider).toHaveClass(/starrating-disabled/);
                await expect(slider).toHaveAttribute('aria-disabled', 'true');
                await expect(slider).toHaveAttribute('tabindex', '-1');
            });
        }

        test('ignores user interaction when disabled', async ({ page }) => {
            await page.evaluate(() => {
                $.setValue('#rating', 2);
                UI.StarRating.init($.findOne('#rating'), { tooltip: false }).disable();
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
            await expect(slider).toHaveClass(/starrating-disabled/);
            await expect(slider).toHaveAttribute('aria-disabled', 'true');
            await expect(slider).toHaveAttribute('tabindex', '-1');
            await expect(slider).toHaveCSS('pointer-events', 'none');
        });

        test('restores the committed rating when disabled during a hover preview', async ({ page }) => {
            await page.evaluate(() => {
                $.setValue('#rating', 2);
                UI.StarRating.init($.findOne('#rating'));
                window.disableChanges = 0;
                $.addEvent('#rating', 'change.ui.starrating', () => window.disableChanges++);
            });

            const slider = page.locator('.starrating');
            const filled = page.locator('.starrating-filled');
            const box = await slider.boundingBox();
            await page.mouse.move(
                box.x + (box.width * .9),
                box.y + (box.height / 2),
            );
            await expect(filled).toHaveAttribute('style', /width: 100%/);
            await expect(slider).toHaveAttribute('data-ui-title', '5 stars');

            await page.evaluate(() => $.getData('#rating', 'starrating').disable());

            await expect(page.locator('#rating')).toBeDisabled();
            await expect(page.locator('#rating')).toHaveValue('2');
            await expect(filled).toHaveAttribute('style', /width: 40%/);
            await expect(slider).toHaveAttribute('aria-valuenow', '2');
            await expect(slider).toHaveAttribute('data-ui-title', '2 stars');

            await page.mouse.move(box.x + box.width + 20, box.y + box.height + 20);
            await expect(filled).toHaveAttribute('style', /width: 40%/);
            expect(await page.evaluate(() => window.disableChanges)).toBe(0);
        });
    });

    test.describe('#enable', () => {
        for (const { name, action } of [
            { name: 'class', action: (instance) => instance.enable() },
            { name: 'QuerySet', action: () => $('#rating').starrating('enable') },
        ]) {
            test(`enables the StarRating (${name})`, async ({ page }) => {
                const instance = await page.evaluateHandle(() => {
                    const input = $.findOne('#rating');
                    $.setAttribute(input, { disabled: true });
                    return UI.StarRating.init(input, { tooltip: false });
                });
                await page.evaluate(action, instance);

                const slider = page.locator('.starrating');
                await expect(page.locator('#rating')).toBeEnabled();
                await expect(slider).not.toHaveClass(/starrating-disabled/);
                await expect(slider).toHaveAttribute('aria-disabled', 'false');
                await expect(slider).toHaveAttribute('tabindex', '0');
            });
        }
    });

    test.describe('#getValue', () => {
        for (const { name, getValue } of [
            { name: 'class', getValue: (instance) => instance.getValue() },
            { name: 'QuerySet', getValue: () => $('#rating').starrating('getValue') },
        ]) {
            for (const { value, expected } of [
                { value: '', expected: null },
                { value: '3', expected: 3 },
            ]) {
                test(`gets the ${value || 'empty'} value (${name})`, async ({ page }) => {
                    const instance = await page.evaluateHandle((value) => {
                        $.setValue('#rating', value);
                        return UI.StarRating.init($.findOne('#rating'), { tooltip: false });
                    }, value);

                    expect(await page.evaluate(getValue, instance)).toBe(expected);
                });
            }
        }
    });

    test.describe('#setValue', () => {
        for (const { name, setValue } of [
            { name: 'class', setValue: (instance) => instance.setValue(3) },
            { name: 'QuerySet', setValue: () => $('#rating').starrating('setValue', 3) },
        ]) {
            test(`sets the value (${name})`, async ({ page }) => {
                const instance = await page.evaluateHandle(() =>
                    UI.StarRating.init($.findOne('#rating'), { tooltip: false }));
                await page.evaluate(setValue, instance);

                await expect(page.locator('#rating')).toHaveValue('3');
                await expect(page.locator('.starrating')).toHaveAttribute('aria-valuenow', '3');
            });
        }

        for (const { name, value } of [
            { name: 'invalid text', value: 'invalid' },
            { name: 'infinity', value: Number.POSITIVE_INFINITY },
            { name: 'null', value: null },
        ]) {
            test(`ignores ${name}`, async ({ page }) => {
                await page.evaluate((value) => {
                    $.setValue('#rating', 2);
                    UI.StarRating.init($.findOne('#rating'), { tooltip: false }).setValue(value);
                }, value);

                await expect(page.locator('#rating')).toHaveValue('2');
                await expect(page.locator('.starrating')).toHaveAttribute('aria-valuenow', '2');
                await expect(page.locator('.starrating-filled')).not.toHaveAttribute('style', /NaN|Infinity/);
            });
        }
    });
});
