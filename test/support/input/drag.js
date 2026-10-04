/** @import { Page } from '@playwright/test'; */
/**
 * Drags between horizontal positions within a rating control.
 * @param {Page} page The test page.
 * @param {string} selector The rating control selector.
 * @param {object} [options] The drag position options.
 * @param {number} [options.from=.1] The starting position as a fraction of the control.
 * @param {number} [options.to=.9] The ending position as a fraction of the control.
 */
export async function drag(page, selector, { from = .1, to = .9 } = {}) {
    const box = await page.locator(selector).boundingBox();

    if (!box) {
        throw new Error('Could not measure the rating control.');
    }

    const y = box.y + (box.height / 2);
    await page.mouse.move(box.x + (box.width * from), y);
    await page.mouse.down();
    await page.mouse.move(box.x + (box.width * to), y, { steps: 8 });
    await page.mouse.up();
}

/**
 * Dispatches a synthetic mouse or touch drag event on the rating control.
 * @param {object} options The drag event options.
 * @param {'mouse'|'touch'} options.pointer The input type.
 * @param {'start'|'move'|'end'} options.phase The drag phase.
 * @param {number} options.fraction The horizontal position as a fraction of the control.
 */
export function dispatchDragEvent({ pointer, phase, fraction }) {
    const slider = $.findOne('.starrating');
    const rect = $.rect(slider);
    const x = rect.left + (rect.width * fraction);
    const y = rect.top + (rect.height / 2);
    const target = phase === 'start' ? slider : window;

    if (pointer === 'mouse') {
        const type = { start: 'mousedown', move: 'mousemove', end: 'mouseup' }[phase];
        target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: y }));
    } else {
        const type = { start: 'touchstart', move: 'touchmove', end: 'touchend' }[phase];
        const event = new Event(type, { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'touches', { value: phase === 'end' ? [] : [{ pageX: x, pageY: y }] });
        Object.defineProperty(event, 'changedTouches', { value: [{ pageX: x, pageY: y }] });
        target.dispatchEvent(event);
    }
}
