import $ from '@fr0st/query';
import { BaseComponent, generateId, getPosition, Tooltip } from '@fr0st/ui';
import { getDecimalPlaces, parseNumber } from './helpers.js';

const window = $.getWindow();

const ariaAttributes = [
    'aria-describedby',
    'aria-errormessage',
    'aria-invalid',
    'aria-required',
];

/**
 * @typedef {object} StarRatingOptions
 * @property {boolean} [animate=true] Whether to animate rating changes.
 * @property {boolean} [displayOnly=false] Whether the rating is read-only.
 * @property {boolean} [hover=true] Whether pointer movement previews a rating.
 * @property {number|null} [max=null] The maximum rating, or `null` to use the star count.
 * @property {number} [min=0] The minimum rating.
 * @property {((rating: number) => string)} [ratingText] Returns the accessible text for a rating.
 * @property {'xs'|'sm'|'md'|'lg'|'xl'} [size='md'] The rating size suffix.
 * @property {number} [stars=5] The number of rendered stars.
 * @property {number|'any'} [step=1] The rating increment, or `any` for unrestricted values.
 * @property {boolean} [tooltip=true] Whether to display rating text in a tooltip.
 */

/**
 * Controls a numeric input using an accessible star rating interface.
 * @augments {BaseComponent<StarRatingOptions>}
 */
export default class StarRating extends BaseComponent {
    static classes = {
        animate: 'starrating-animate',
        container: 'starrating',
        disabled: 'starrating-disabled',
        filled: 'starrating-filled',
        hide: 'visually-hidden',
        outline: 'starrating-outline',
    };
    /** @type {StarRatingOptions} */
    static defaults = {
        size: 'md',
        min: 0,
        max: null,
        step: 1,
        stars: 5,
        ratingText(rating) {
            return rating === 1 ?
                `${rating} ${this.constructor.lang.star}` :
                `${rating} ${this.constructor.lang.stars}`;
        },
        tooltip: true,
        hover: true,
        animate: true,
        displayOnly: false,
    };
    static icons = {
        filled: '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" aria-hidden="true" focusable="false" width="1em" height="1em" preserveAspectRatio="xMidYMid meet" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.62L12 2L9.19 8.62L2 9.24l5.45 4.73L5.82 21L12 17.27z" fill="currentColor"/></svg>',
        outline: '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" aria-hidden="true" focusable="false" width="1em" height="1em" preserveAspectRatio="xMidYMid meet" viewBox="0 0 24 24"><path d="M12 15.39l-3.76 2.27l.99-4.28l-3.32-2.88l4.38-.37L12 6.09l1.71 4.04l4.38.37l-3.32 2.88l.99 4.28M22 9.24l-7.19-.61L12 2L9.19 8.63L2 9.24l5.45 4.73L5.82 21L12 17.27L18.18 21l-1.64-7.03L22 9.24z" fill="currentColor"/></svg>',
    };
    static lang = {
        star: 'star',
        stars: 'stars',
    };

    #ariaHidden;
    #container = null;
    #dragging = false;
    #filledContainer = null;
    #form = null;
    #generatedConstraints = {};
    #generatedLabelIds = new Map();
    #hidden;
    #max = 5;
    #min = 0;
    #observer = null;
    #outerContainer = null;
    #precision = 0;
    #rtl = false;
    #stars = 5;
    #step = 1;
    #tabIndex;
    #tooltip = null;
    #tooltipId;
    #tooltipTriggers = new Set();

    /**
     * Creates a StarRating.
     * @param {HTMLInputElement} node The numeric input node.
     * @param {StarRatingOptions} [options] The StarRating options.
     * @throws {TypeError} When the node is not a number input element.
     */
    constructor(node, options) {
        if (!$._isElement(node) || !$.is(node, 'input[type="number"]')) {
            throw new TypeError('StarRating must be created on a number input element.');
        }

        super(node, options);

        try {
            this.#form = $.getProperty(this.node, 'form');

            this.#hidden = $.hasClass(this.node, this.constructor.classes.hide);
            this.#tabIndex = $.getAttribute(this.node, 'tabindex');
            this.#ariaHidden = $.getAttribute(this.node, 'aria-hidden');

            const configuredStars = parseNumber(this.options.stars, 5);
            this.#stars = Math.max(1, Math.trunc(configuredStars));

            const minAttribute = $.getAttribute(this.node, 'min');
            const optionMin = parseNumber(this.options.min, 0);
            const configuredMin = parseNumber(minAttribute, optionMin);
            this.#min = $._clamp(
                configuredMin,
                0,
                this.#stars,
            );

            const maxAttribute = $.getAttribute(this.node, 'max');
            const optionMax = parseNumber(this.options.max, this.#stars);
            const configuredMax = parseNumber(maxAttribute, optionMax);
            this.#max = $._clamp(
                configuredMax,
                this.#min,
                this.#stars,
            );

            const stepAttribute = $.getAttribute(this.node, 'step');
            const step = parseNumber(stepAttribute ?? this.options.step, NaN);
            this.#step = step > 0 ? step : null;

            if (minAttribute === null) {
                this.#generatedConstraints.min = this.#min;
            }

            if (maxAttribute === null) {
                this.#generatedConstraints.max = this.#max;
            }

            if (stepAttribute === null) {
                // The exact maximum is selectable even when it falls between steps.
                const steps = this.#step === null ? NaN : (this.#max - this.#min) / this.#step;
                const aligned = Math.abs(steps - Math.round(steps)) <= Number.EPSILON * Math.max(1, steps);
                this.#generatedConstraints.step = aligned ? this.#step : 'any';
            }

            $.setAttribute(this.node, this.#generatedConstraints);

            this.#precision = Math.max(
                getDecimalPlaces(this.#min),
                getDecimalPlaces(this.#max),
                this.#step === null ? 0 : getDecimalPlaces(this.#step),
            );
            const focused = $.is(this.node, ':focus');

            this.#render();
            this.#refresh();
            this.#refreshState();
            this.#events();

            if (focused) {
                $.focus(this.#container);
            }
        } catch (error) {
            this.dispose();
            throw error;
        }
    }

    /**
     * Disables the StarRating.
     */
    disable() {
        $.setAttribute(this.node, { disabled: true });
        this.#refreshState();
    }

    /** @inheritdoc */
    dispose() {
        if (!this.node) {
            return;
        }

        this.#observer?.disconnect();
        this.#dragging = false;

        for (const [attribute, value] of Object.entries(this.#generatedConstraints)) {
            if ($.getAttribute(this.node, attribute) === String(value)) {
                $.removeAttribute(this.node, attribute);
            }
        }

        for (const [label, id] of this.#generatedLabelIds || []) {
            if ($.getAttribute(label, 'id') === id) {
                $.removeAttribute(label, 'id');
            }
        }

        if (this.#tooltip) {
            this.#tooltip.dispose();
        }

        $.remove(this.#outerContainer);

        if (this.#hidden) {
            $.addClass(this.node, this.constructor.classes.hide);
        } else {
            $.removeClass(this.node, this.constructor.classes.hide);
        }

        if (this.#ariaHidden === null) {
            $.removeAttribute(this.node, 'aria-hidden');
        } else {
            $.setAttribute(this.node, { 'aria-hidden': this.#ariaHidden });
        }

        if (this.#tabIndex === null) {
            $.removeAttribute(this.node, 'tabindex');
        } else {
            $.setAttribute(this.node, { tabindex: this.#tabIndex });
        }

        this.#container = null;
        this.#filledContainer = null;
        this.#form = null;
        this.#generatedLabelIds = null;
        this.#observer = null;
        this.#outerContainer = null;
        this.#tooltip = null;
        this.#tooltipId = null;
        this.#tooltipTriggers = null;

        super.dispose();
    }

    /**
     * Enables the StarRating.
     */
    enable() {
        $.removeAttribute(this.node, 'disabled');
        this.#refreshState();
    }

    /**
     * Gets the current rating.
     * @returns {number|null} The current rating, or `null` when the input is empty.
     */
    getValue() {
        const value = $.getValue(this.node);

        if (value === '') {
            return null;
        }

        const number = Number(value);

        return Number.isFinite(number) ? number : null;
    }

    /**
     * Sets the current rating.
     * @param {number} value The rating to set.
     */
    setValue(value) {
        const normalizedValue = this.#normalizeValue(value);

        if (normalizedValue === null) {
            return;
        }

        this.#setDisplayedValue(normalizedValue);

        if (normalizedValue === this.getValue()) {
            return;
        }

        $.setValue(this.node, normalizedValue);
        $.triggerEvent(this.node, 'change.ui.starrating', {
            data: { skipUpdate: true },
        });
    }

    /**
     * Attaches input, keyboard, pointer, hover, and tooltip events.
     */
    #events() {
        if (this.#form) {
            this.listen(this.#form, 'reset.ui.starrating', (event) => {
                // Read the value after the browser completes its native reset.
                window.setTimeout(() => {
                    if (this.node && !event.defaultPrevented) {
                        this.#resetState();
                    }
                }, 0);
            });
        }

        this.listen(this.node, 'focus.ui.starrating', () => {
            $.focus(this.#container);
        });

        this.listen(this.node, 'change.ui.starrating', (event) => {
            if (!event.skipUpdate) {
                this.#refresh();
            }
        });

        this.#observer = new window.MutationObserver(() => {
            if (!this.node) {
                return;
            }

            this.#refreshState();
        });
        this.#observer.observe(this.node, {
            attributes: true,
            attributeFilter: ['disabled', 'required', 'readonly', ...ariaAttributes],
        });
        for (const fieldset of $.parents(this.node, 'fieldset')) {
            this.#observer.observe(fieldset, {
                attributes: true,
                attributeFilter: ['disabled'],
            });
        }

        if (this.options.tooltip) {
            $.addEvent(this.#container, 'mouseenter.ui.starrating', () => {
                this.#triggerTooltip('hover');
            });

            $.addEvent(this.#container, 'mouseleave.ui.starrating', () => {
                this.#triggerTooltip('hover', false);
            });

            $.addEvent(this.#container, 'focus.ui.starrating', () => {
                this.#triggerTooltip('focus');
            });

            $.addEvent(this.#container, 'blur.ui.starrating', () => {
                this.#triggerTooltip('focus', false);
            });
        }

        if (this.options.displayOnly) {
            return;
        }

        $.addEvent(this.#container, 'keydown.ui.starrating', (event) => {
            if (this.#isReadOnly() || $.is(this.node, ':disabled')) {
                return;
            }

            let value = this.getValue() ?? this.#min;
            const step = this.#step ?? 1;

            switch (event.code) {
                case 'ArrowLeft':
                    value += this.#rtl ? step : -step;
                    break;
                case 'ArrowDown':
                    value -= step;
                    break;
                case 'ArrowRight':
                    value += this.#rtl ? -step : step;
                    break;
                case 'ArrowUp':
                    value += step;
                    break;
                case 'End':
                    value = this.#max;
                    break;
                case 'Home':
                    value = this.#min;
                    break;
                case 'PageDown':
                    value -= Math.max(1, step);
                    break;
                case 'PageUp':
                    value += Math.max(1, step);
                    break;
                default:
                    return;
            }

            event.preventDefault();
            this.setValue(value);
        });

        const downHandler = (event) => {
            if (
                !this.node ||
                (event.type === 'mousedown' && event.button !== 0) ||
                this.#isReadOnly() ||
                $.is(this.node, ':disabled')
            ) {
                return false;
            }

            const value = this.#getEventValue(event);

            if (value === null) {
                return false;
            }

            this.#dragging = true;
            $.focus(this.#container);

            // A focus handler may prevent editing or dispose the control synchronously.
            if (!this.#dragging || this.#isReadOnly() || $.is(this.node, ':disabled')) {
                return false;
            }

            $.setStyle(this.#filledContainer, { transition: 'none' });
            this.setValue(value);

            // A change handler may prevent editing or dispose the control synchronously.
            if (!this.#dragging || this.#isReadOnly() || $.is(this.node, ':disabled')) {
                return false;
            }

            this.#triggerTooltip('drag');
        };

        const moveHandler = (event) => {
            if (!this.node || !this.#dragging || this.#isReadOnly() || $.is(this.node, ':disabled')) {
                return;
            }

            if (event.cancelable) {
                event.preventDefault();
            }

            const value = this.#getEventValue(event);

            if (value !== null) {
                this.setValue(value);
            }
        };

        const upHandler = (event) => {
            if (!this.node || !this.#dragging || this.#isReadOnly() || $.is(this.node, ':disabled')) {
                return;
            }

            if (event.type === 'touchcancel') {
                this.#resetState();
                return;
            }

            const value = this.#getEventValue(event);

            if (value !== null) {
                this.setValue(value);
            } else {
                this.#refresh();
            }

            this.#dragging = false;
            this.#triggerTooltip('drag', false);

            // Force a redraw before restoring the configured transition.
            $.rect(this.#filledContainer);
            $.setStyle(this.#filledContainer, { transition: '' });
        };

        const dragHandler = $.mouseDragFactory(downHandler, moveHandler, upHandler, {
            debounce: false,
            passive: false,
            preventDefault: false,
        });

        $.addEvent(
            this.#container,
            'mousedown.ui.starrating touchstart.ui.starrating',
            dragHandler,
        );

        if (this.options.hover) {
            $.addEvent(this.#container, 'mousemove.ui.starrating', $.debounce((event) => {
                if (
                    !this.node ||
                    this.#dragging ||
                    this.#isReadOnly() ||
                    $.is(this.node, ':disabled')
                ) {
                    return;
                }

                const value = this.#getEventValue(event);

                if (value === null) {
                    return;
                }

                $.setStyle(this.#filledContainer, { transition: 'none' });
                this.#setDisplayedValue(value, { updateAria: false });

                // Force a redraw before restoring the configured transition.
                $.rect(this.#filledContainer);
                $.setStyle(this.#filledContainer, { transition: '' });
            }), { passive: true });

            $.addEvent(this.#container, 'mouseleave.ui.starrating', () => {
                if (
                    !this.node ||
                    this.#dragging ||
                    this.#isReadOnly() ||
                    $.is(this.node, ':disabled')
                ) {
                    return;
                }

                this.#refresh();
            });
        }
    }

    /**
     * Gets a normalized rating from a pointer event.
     * @param {MouseEvent|TouchEvent} event The pointer event.
     * @returns {number|null} The normalized rating, or `null` for invalid coordinates.
     */
    #getEventValue(event) {
        const { x } = getPosition(event);

        if (!Number.isFinite(x)) {
            return null;
        }

        let percentX = $.percentX(this.#container, x, { offset: true });

        if (!Number.isFinite(percentX)) {
            return null;
        }

        if (this.#rtl) {
            percentX = 100 - percentX;
        }

        return this.#normalizeValue(
            $._lerp(0, this.#stars, percentX / 100),
        );
    }

    /**
     * Gets whether the rating is configured or natively read-only.
     * @returns {boolean} Whether editing is disabled.
     */
    #isReadOnly() {
        return Boolean(this.options.displayOnly || $.getProperty(this.node, 'readOnly'));
    }

    /**
     * Clamps and snaps a rating to the effective range and step.
     * @param {*} value The rating to normalize.
     * @returns {number|null} The normalized rating, or `null` for invalid input.
     */
    #normalizeValue(value) {
        value = parseNumber(value, NaN);

        if (!Number.isFinite(value)) {
            return null;
        }

        value = $._clamp(value, this.#min, this.#max);

        if (
            this.#step !== null &&
            value !== this.#min &&
            value !== this.#max
        ) {
            const steps = (value - this.#min) / this.#step;
            const tolerance = Number.EPSILON * Math.max(1, Math.abs(steps));

            // Preserve the value when the step count is too imprecise to snap reliably.
            if (tolerance < .5) {
                value = this.#min + (Math.ceil(steps - tolerance) * this.#step);
            }
        }

        if (this.#step !== null && this.#precision <= 100) {
            value = Number(value.toFixed(this.#precision));
        }

        return $._clamp(value, this.#min, this.#max);
    }

    /**
     * Renders and normalizes the current input value.
     */
    #refresh() {
        const value = this.getValue();
        const normalizedValue = value === null ? null : this.#normalizeValue(value);

        if (
            normalizedValue !== null &&
            normalizedValue !== value
        ) {
            $.setValue(this.node, normalizedValue);
        }

        this.#setDisplayedValue(normalizedValue);
    }

    /**
     * Synchronizes native input state and inherited accessibility attributes.
     */
    #refreshState() {
        const disabled = $.is(this.node, ':disabled');
        const readOnly = this.#isReadOnly();

        if (disabled || readOnly) {
            this.#resetState();
        }

        if (disabled) {
            $.addClass(this.#container, this.constructor.classes.disabled);
        } else {
            $.removeClass(this.#container, this.constructor.classes.disabled);
        }

        $.setAttribute(this.#container, {
            'aria-disabled': disabled,
            'aria-readonly': readOnly,
            'aria-required': Boolean($.getProperty(this.node, 'required')),
            'tabindex': disabled ? -1 : 0,
        });

        for (const attribute of ariaAttributes) {
            const value = $.getAttribute(this.node, attribute);
            if (value === null) {
                if (attribute !== 'aria-required') {
                    $.removeAttribute(this.#container, attribute);
                }
            } else {
                $.setAttribute(this.#container, { [attribute]: value });
            }
        }

        this.#refreshTooltip();
    }

    /**
     * Updates the public Tooltip using the combined hover, focus, and drag state.
     */
    #refreshTooltip() {
        if (!this.node || !this.#tooltip) {
            return;
        }

        if ($.is(this.node, ':disabled')) {
            this.#tooltip.hide();
        } else if (this.#tooltipTriggers.size) {
            const current = $.getAttribute(this.#container, 'aria-describedby');

            this.#tooltip.show();

            const tooltipId = $.getAttribute(this.#container, 'aria-describedby');

            // Native state updates replace this attribute, so retain Tooltip's own ID.
            if (tooltipId !== current) {
                this.#tooltipId = tooltipId;
            }

            const description = $.getAttribute(this.node, 'aria-describedby') || '';

            if (description || this.#tooltipId) {
                const ids = [...new Set(`${description} ${this.#tooltipId || ''}`.trim().split(/\s+/))];

                $.setAttribute(this.#container, 'aria-describedby', ids.join(' '));
            }
        } else {
            this.#tooltip.hide();
        }
    }

    /**
     * Renders the StarRating and records input and label attributes for disposal.
     */
    #render() {
        const labelledBy = new Set();
        const inputLabelledBy = $.getAttribute(this.node, 'aria-labelledby');

        if (inputLabelledBy) {
            for (const id of inputLabelledBy.split(/\s+/)) {
                if (id) {
                    labelledBy.add(id);
                }
            }
        }

        for (const label of $.getProperty(this.node, 'labels') || []) {
            let id = $.getAttribute(label, 'id');

            if (!id) {
                id = generateId('starrating-label');
                $.setAttribute(label, { id });
                this.#generatedLabelIds.set(label, id);
            }

            labelledBy.add(id);
        }

        const attributes = {
            'role': 'slider',
            'aria-valuemin': this.#min,
            'aria-valuemax': this.#max,
            'aria-valuenow': '',
            'aria-valuetext': '',
            'aria-required': Boolean($.getProperty(this.node, 'required')),
            'aria-readonly': this.#isReadOnly(),
        };
        const ariaLabel = $.getAttribute(this.node, 'aria-label');
        const direction = $.getAttribute(this.node, 'dir');

        if (labelledBy.size) {
            attributes['aria-labelledby'] = Array.from(labelledBy).join(' ');
        } else if (ariaLabel) {
            attributes['aria-label'] = ariaLabel;
        }

        if (direction) {
            attributes.dir = direction;
        }

        this.#outerContainer = $.create('div');

        if (this.options.animate) {
            $.addClass(this.#outerContainer, this.constructor.classes.animate);
        }

        this.#container = $.create('div', {
            class: [
                this.constructor.classes.container,
                `starrating-${this.options.size}`,
            ],
            attributes,
        });

        const outlineContainer = $.create('div', {
            class: this.constructor.classes.outline,
            html: this.constructor.icons.outline.repeat(this.#stars),
        });
        this.#filledContainer = $.create('div', {
            class: this.constructor.classes.filled,
            html: this.constructor.icons.filled.repeat(this.#stars),
        });

        $.append(this.#container, outlineContainer);
        $.append(this.#container, this.#filledContainer);
        $.append(this.#outerContainer, this.#container);

        $.addClass(this.node, this.constructor.classes.hide);
        $.setAttribute(this.node, {
            'tabindex': -1,
            'aria-hidden': true,
        });
        $.before(this.node, this.#outerContainer);

        this.#rtl = $.css(this.#container, 'direction') === 'rtl';

        if (this.options.tooltip) {
            this.#tooltip = Tooltip.init(this.#container, {
                appendTo: 'body',
                placement: 'top',
                trigger: '',
            });

            $.addEvent(this.#container, 'hidden.ui.tooltip', (event) => {
                this.#tooltipId = null;

                const description = $.getAttribute(this.node, 'aria-describedby');

                if (description !== null) {
                    $.setAttribute(event.currentTarget, 'aria-describedby', description);
                }
            });
        }
    }

    /**
     * Restores the rendered value from the input and cancels an active drag.
     */
    #resetState() {
        this.#dragging = false;

        $.setStyle(this.#filledContainer, { transition: 'none' });
        this.#refresh();
        $.rect(this.#filledContainer);
        $.setStyle(this.#filledContainer, { transition: '' });

        this.#triggerTooltip('drag', false);
    }

    /**
     * Updates the rendered fill and accessible rating text.
     * @param {number|null} value The rating to render.
     * @param {{updateAria?: boolean}} [options] The update options. ARIA updates default to `true`.
     */
    #setDisplayedValue(value, { updateAria = true } = {}) {
        value ??= this.#min;

        $.setStyle(this.#filledContainer, {
            width: `${$._clamp((value / this.#stars) * 100, 0, 100)}%`,
        });

        const ratingText = this.options.ratingText.call(this, value);

        if (updateAria) {
            $.setAttribute(this.#container, {
                'aria-valuenow': value,
                'aria-valuetext': ratingText,
            });
        }

        if (this.#tooltip) {
            $.setDataset(this.#container, { uiTitle: ratingText });
            this.#tooltip.refresh();
            this.#tooltip.update();
        }
    }

    /**
     * Shows or hides the tooltip for one interaction source.
     * @param {string} type The interaction source.
     * @param {boolean} [show=true] Whether the source is active.
     */
    #triggerTooltip(type, show = true) {
        if (!this.#tooltip) {
            return;
        }

        if (show) {
            this.#tooltipTriggers.add(type);
        } else {
            this.#tooltipTriggers.delete(type);
        }

        this.#refreshTooltip();
    }
}
