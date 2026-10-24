const $ = globalThis.fQuery;
const { StarRating } = globalThis.UI;
const themeKey = 'frostui-starrating-demo-theme';

const setTheme = (theme) => {
    if (theme === 'system') {
        $(document.documentElement).removeAttribute('data-ui-theme');
    } else {
        $(document.documentElement).setAttribute('data-ui-theme', theme);
    }

    $('[data-demo-theme]').setValue(theme);
};

const logEvent = (message, className = 'text-body-secondary') => {
    const log = $.findOne('#event-log');
    const entry = $.create('div', {
        class: ['small', 'font-monospace', 'py-2', 'border-bottom', className],
        text: message,
    });

    $.append(log, entry);

    while ($.children(log).length > 50) {
        $.remove($.child(log)[0]);
    }

    $.setScrollY(log, $.height(log, { boxSize: $.SCROLL_BOX }));
};

$.ready(() => {
    let storedTheme;

    try {
        storedTheme = localStorage.getItem(themeKey);
    } catch {
        // The demo remains usable when browser storage is unavailable.
    }

    const requestedTheme = new URLSearchParams(location.search).get('theme');
    const initialTheme = requestedTheme || storedTheme;
    setTheme(['light', 'dark'].includes(initialTheme) ? initialTheme : 'system');

    $('[data-demo-theme]').addEvent('change', (event) => {
        const theme = $.getValue(event.currentTarget);
        setTheme(theme);

        try {
            if (theme === 'system') {
                localStorage.removeItem(themeKey);
            } else {
                localStorage.setItem(themeKey, theme);
            }
        } catch {
            // Theme selection still applies for the current page.
        }
    });

    $('#clear-log').addEvent('click', () => {
        $('#event-log').empty();
    });

    const apiInput = $.findOne('#api-rating');

    const getApiComponent = () => {
        const component = $.getData(apiInput, 'starrating');

        if (!component) {
            logEvent('The method target is disposed. Select Init first.', 'text-danger');
            return null;
        }

        return component;
    };

    $('[data-ui-toggle="starrating"]').starrating();

    $.addEventDelegate(document, 'change.ui.starrating', '#api-rating', (event) => {
        const namespace = event.namespace || 'native';
        logEvent(
            `change.${namespace}: value is ${$.getValue(apiInput)}.`,
            'text-primary',
        );
    });

    $('[data-demo-action]').addEvent('click', (event) => {
        const action = $.getDataset(event.currentTarget, 'demoAction');

        switch (action) {
            case 'set': {
                const component = getApiComponent();

                if (!component) {
                    break;
                }

                const value = Number($.getDataset(event.currentTarget, 'demoValue'));
                component.setValue(value);
                logEvent(`setValue(${value}) completed with ${component.getValue()}.`);
                break;
            }
            case 'get': {
                const component = getApiComponent();

                if (component) {
                    logEvent(`getValue() returned ${component.getValue()}.`);
                }

                break;
            }
            case 'disable': {
                const component = getApiComponent();

                if (component) {
                    component.disable();
                    logEvent('disable() made the slider unavailable and unfocusable.');
                }

                break;
            }
            case 'enable': {
                const component = getApiComponent();

                if (component) {
                    component.enable();
                    logEvent('enable() restored slider interaction.', 'text-success');
                }

                break;
            }
            case 'dispose': {
                const component = getApiComponent();

                if (component) {
                    component.dispose();
                    logEvent('dispose() removed the generated slider and restored the input.', 'text-danger');
                }

                break;
            }
            case 'init': {
                const existing = $.getData(apiInput, 'starrating');
                const component = StarRating.init(apiInput);
                logEvent(
                    existing ?
                        'init() returned the existing instance.' :
                        `init() created a new instance with value ${component.getValue()}.`,
                    'text-success',
                );
                break;
            }
        }
    });
});
