import { expect, test } from '#test';
import { setupSwitch } from '../setup/switch.js';
import { dispatchDragEvent } from '../support/input/drag.js';

test.use({ reducedMotion: 'no-preference' });

test.describe('Switch', () => {
    test.beforeEach(setupSwitch);

    test.describe('#init', () => {
        for (const { name, init } of [
            { name: 'class', init: () => UI.Switch.init($.findOne('#switch')) },
            { name: 'QuerySet', init: () => $('#switch').switch() },
        ]) {
            test(`creates and registers a Switch (${name})`, async ({ page }) => {
                const instance = await page.evaluateHandle(init);
                expect(await instance.evaluate((value) => value instanceof UI.Switch)).toBe(true);
                expect(await instance.evaluate((value) => $.getData('#switch', 'switch') === value)).toBe(true);
                await expect(page.locator('.switch-outer')).toHaveCount(1);
            });
        }

        test('rejects non-element arguments without disturbing an existing instance', async ({ page }) => {
            const state = await page.evaluate(() => {
                const node = $.findOne('#switch');
                const instance = UI.Switch.init(node);
                const html = $.getHtml(document.body);
                const errors = [];

                for (const [name, argument] of [
                    ['null', null],
                    ['undefined', undefined],
                    ['selector', '#switch'],
                    ['malformed selector', '['],
                    ['array', [node]],
                    ['QuerySet', $('#switch')],
                    ['document', document],
                    ['text node', document.createTextNode('text')],
                ]) {
                    for (const [method, init] of [
                        ['constructor', (node) => new UI.Switch(node)],
                        ['init', (node) => UI.Switch.init(node)],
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
                        $.getData(node, UI.Switch.DATA_KEY) === instance,
                };
            });

            for (const { name, method, message } of state.errors) {
                expect(message, `${name} (${method})`).toBe('TypeError: Switch must be created on a checkbox input element.');
            }
            expect(state.unchanged).toBe(true);
        });

        for (const { tag, type } of [
            { tag: 'div' },
            { tag: 'select' },
            { tag: 'textarea' },
            { tag: 'input' },
            { tag: 'input', type: 'text' },
            { tag: 'input', type: 'radio' },
            { tag: 'input', type: 'number' },
        ]) {
            for (const { name, init } of [
                { name: 'constructor', init: () => new UI.Switch($.findOne('#invalid')) },
                { name: 'class', init: () => UI.Switch.init($.findOne('#invalid')) },
                { name: 'QuerySet', init: () => $('#invalid').switch() },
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
                        'Switch must be created on a checkbox input element.',
                    );

                    expect(await page.evaluate(() => $.hasData('#invalid', 'switch'))).toBe(false);
                    expect(await page.evaluate(() => $.getHtml(document.body))).toBe(markup);
                });
            }
        }

        test('creates multiple Switches (QuerySet)', async ({ page }) => {
            expect(await page.evaluate(() => {
                $('input').switch();
                return ['#switch', '#switch2'].every((selector) =>
                    $.getData(selector, 'switch') instanceof UI.Switch,
                );
            })).toBe(true);

            await expect(page.locator('.switch-outer')).toHaveCount(2);
        });

        test('returns the first Switch (QuerySet)', async ({ page }) => {
            expect(await page.evaluate(() => {
                const component = $('input').switch();
                return component === $.getData('#switch', 'switch');
            })).toBe(true);
        });

        test('reuses an existing Switch', async ({ page }) => {
            expect(await page.evaluate(() => {
                const input = $.findOne('#switch');
                const first = UI.Switch.init(input, {
                    animate: false,
                    onText: 'YES',
                });
                const second = UI.Switch.init(input, { onText: 'OTHER' });
                return first === second;
            })).toBe(true);

            await expect(page.locator('.switch-toggle-on')).toHaveText('YES');
        });

        test('exposes frozen default options', async ({ page }) => {
            expect(await page.evaluate(() => {
                const component = UI.Switch.init($.findOne('#switch'));
                return {
                    animate: component.options.animate,
                    dividerStyle: component.options.dividerStyle,
                    dividerWidth: component.options.dividerWidth,
                    duration: component.options.duration,
                    frozen: Object.isFrozen(component.options),
                    labelWidth: component.options.labelWidth,
                    offStyle: component.options.offStyle,
                    offText: component.options.offText,
                    onStyle: component.options.onStyle,
                    onText: component.options.onText,
                    size: component.options.size,
                };
            })).toEqual({
                animate: true,
                dividerStyle: 'bg-body-tertiary',
                dividerWidth: null,
                duration: 500,
                frozen: true,
                labelWidth: null,
                offStyle: 'text-bg-secondary',
                offText: 'OFF',
                onStyle: 'text-bg-primary',
                onText: 'ON',
                size: 'md',
            });
        });

        test.describe('failed initialization', () => {
            test.beforeEach(async ({ page }) => {
                await page.evaluate(() => {
                    $.setHtml(document.body,
                        '<form id="lifecycle-form"><label for="lifecycle-input">Label</label>' +
                        '<input id="lifecycle-input" tabindex="7" aria-hidden="false" aria-describedby="hint" type="checkbox"></form>',
                    );
                    window.resetCalls = 0;
                    $.addEvent('#lifecycle-form', 'reset.ui.switch', () => window.resetCalls++);
                });
            });

            test('rolls back an invalid label style', async ({ page }) => {
                await expect(page.evaluate(() =>
                    UI.Switch.init($.findOne('#lifecycle-input'), { onStyle: 123 }),
                )).rejects.toThrow();

                expect(await page.evaluate(() => $.hasData('#lifecycle-input', 'switch'))).toBe(false);
                await expect(page.locator('#lifecycle-input')).not.toHaveClass(/\bvisually-hidden\b/);
                await expect(page.locator('#lifecycle-input')).toHaveAttribute('tabindex', '7');
                await expect(page.locator('#lifecycle-input')).toHaveAttribute('aria-hidden', 'false');
                await expect(page.locator('#lifecycle-input')).toHaveAttribute('aria-describedby', 'hint');
                await expect(page.locator('#lifecycle-form > label')).not.toHaveAttribute('id');
                await expect(page.locator('#lifecycle-form > *')).toHaveCount(2);

                await page.evaluate(() => $.triggerEvent('#lifecycle-form', 'reset.ui.switch'));
                expect(await page.evaluate(() => window.resetCalls)).toBe(1);

                expect(await page.evaluate(() => {
                    const node = $.findOne('#lifecycle-input');
                    const instance = UI.Switch.init(node);
                    return $.getData(node, 'switch') === instance;
                })).toBe(true);
            });
        });
    });

    test.describe('#dispose', () => {
        test.use({ mockClock: true });

        for (const { name, dispose } of [
            { name: 'class', dispose: (instance) => instance.dispose() },
            { name: 'QuerySet', dispose: () => $('#switch').switch('dispose') },
        ]) {
            test(`removes the Switch and restores the original input (${name})`, async ({ page }) => {
                const instance = await page.evaluateHandle(() => {
                    $.setHtml(document.body, '<input class="existing" id="switch" tabindex="4" type="checkbox">');
                    const input = $.findOne('#switch');
                    const component = UI.Switch.init(input, { animate: false });
                    $.addClass(input, 'runtime');
                    return component;
                });
                await page.evaluate(dispose, instance);

                expect(await instance.evaluate((value) => ({
                    registered: $.hasData('#switch', 'switch'),
                    node: value.node,
                    options: value.options,
                }))).toEqual({ registered: false, node: null, options: null });
                const input = page.locator('#switch');
                await expect(input).toHaveClass('existing runtime');
                await expect(input).toHaveAttribute('tabindex', '4');
                await expect(page.locator('.switch-outer')).toHaveCount(0);
            });
        }

        test('restores existing hidden and absent tabindex state', async ({ page }) => {
            await page.evaluate(() => {
                $.setHtml(
                    document.body,
                    '<input class="visually-hidden existing" id="switch" type="checkbox">',
                );
                UI.Switch.init($.findOne('#switch'), { animate: false }).dispose();
            });

            const input = page.locator('#switch');
            await expect(input).toHaveClass('visually-hidden existing');
            await expect(input).not.toHaveAttribute('tabindex');
            await expect(page.locator('.switch-outer')).toHaveCount(0);
        });

        for (const ariaHidden of [null, 'false', 'true']) {
            test(`restores original aria-hidden ${ariaHidden ?? 'absence'} after disposal`, async ({ page }) => {
                await page.evaluate((ariaHidden) => {
                    const input = $.findOne('#switch');
                    if (ariaHidden !== null) {
                        $.setAttribute(input, 'aria-hidden', ariaHidden);
                    }
                    UI.Switch.init(input, { animate: false });
                }, ariaHidden);

                const input = page.locator('#switch');
                await expect(input).toHaveAttribute('aria-hidden', 'true');
                await page.evaluate(() => $.getData('#switch', 'switch').dispose());

                if (ariaHidden === null) {
                    await expect(input).not.toHaveAttribute('aria-hidden');
                } else {
                    await expect(input).toHaveAttribute('aria-hidden', ariaHidden);
                }
            });
        }

        test('restores generated label IDs without removing runtime IDs', async ({ page }) => {
            await page.evaluate(() => {
                $.setHtml(document.body,
                    '<label>Generated ' +
                    '<input id="switch" type="checkbox"></label>' +
                    '<label id="existing" for="switch">Existing</label>',
                );
                UI.Switch.init($.findOne('#switch'), { animate: false });
            });

            const labels = page.locator('label');
            await expect(labels.first()).toHaveAttribute('id', /^switch-label/);
            await expect(labels.nth(1)).toHaveAttribute('id', 'existing');

            await page.evaluate(() => {
                const input = $.findOne('#switch');
                input.labels[0].id = 'runtime-label';
                $.getData(input, 'switch').dispose();
            });
            await expect(labels.first()).toHaveAttribute('id', 'runtime-label');

            await page.evaluate(() => {
                const input = $.findOne('#switch');
                $.removeAttribute(input.labels[0], 'id');
                UI.Switch.init(input, { animate: false });
            });
            await expect(labels.first()).toHaveAttribute('id', /^switch-label/);

            await page.evaluate(() => {
                $.getData('#switch', 'switch').dispose();
            });
            await expect(labels.first()).not.toHaveAttribute('id');
            await expect(labels.nth(1)).toHaveAttribute('id', 'existing');
        });

        test('preserves consumer change listeners registered before and after initialization', async ({ page }) => {
            const events = await page.evaluate(() => {
                const node = $.findOne('#switch');
                const events = [];
                $.addEvent(node, 'change.ui.switch', (event) => events.push(`before:${event.type}`));

                const instance = UI.Switch.init(node, { animate: false });
                $.addEvent(node, 'change.ui.switch', (event) => events.push(`after:${event.type}`));

                instance.dispose();
                instance.dispose();
                $.triggerEvent(node, 'change.ui.switch');

                return events;
            });

            expect(events).toEqual(['before:change', 'after:change']);
        });

        test('can initialize again after disposal', async ({ page }) => {
            expect(await page.evaluate(() => {
                const input = $.findOne('#switch');
                const first = UI.Switch.init(input, { animate: false });
                first.dispose();
                const second = UI.Switch.init(input, { animate: false });
                return { newInstance: first !== second, initialized: second instanceof UI.Switch };
            })).toEqual({ newInstance: true, initialized: true });

            await expect(page.locator('.switch-outer')).toHaveCount(1);
        });

        test('allows repeated disposal without affecting a new instance', async ({ page }) => {
            expect(await page.evaluate(() => {
                const input = $.findOne('#switch');
                const first = UI.Switch.init(input, { animate: false });
                first.dispose();
                first.dispose();

                const second = UI.Switch.init(input, { animate: false });
                first.dispose();
                return { node: first.node, options: first.options, registered: $.getData(input, 'switch') === second };
            })).toEqual({ node: null, options: null, registered: true });

            await expect(page.locator('.switch-outer')).toHaveCount(1);
            await page.locator('.switch-outer').click();
            await expect(page.locator('#switch')).toBeChecked();
        });

        test('removes the Switch when the original input is removed', async ({ page }) => {
            expect(await page.evaluate(() => {
                const input = $.findOne('#switch');
                const component = UI.Switch.init(input, { animate: false });
                $.remove(input);
                return { node: component.node, options: component.options };
            })).toEqual({ node: null, options: null });

            await expect(page.locator('#switch')).toHaveCount(0);
            await expect(page.locator('.switch-outer')).toHaveCount(0);
        });

        test('stops native synchronization after disposal with pending mutations', async ({ page }) => {
            const outer = await page.evaluateHandle(() => {
                $.setHtml(document.body, '<fieldset id="fieldset"><input id="switch" type="checkbox"></fieldset>');
                const input = $.findOne('#switch');
                const component = UI.Switch.init(input, { animate: false });
                const outer = $.prev(input).shift();
                $.setProperty(input, { disabled: true, required: true });
                $.setAttribute(input, { 'aria-invalid': 'true' });
                component.dispose();
                $.setProperty('#fieldset', 'disabled', true);
                return outer;
            });

            await expect(page.locator('.switch-outer')).toHaveCount(0);
            expect(await outer.evaluate((node) => $.getAttribute(node, 'aria-disabled'))).toBe('false');
            expect(await outer.evaluate((node) => $.getAttribute(node, 'aria-required'))).toBe('false');
            expect(await outer.evaluate((node) => $.getAttribute(node, 'aria-invalid'))).toBeNull();
            await expect(page.locator('#switch')).toBeDisabled();
            await expect(page.locator('#switch')).toHaveAttribute('required', '');
            await expect(page.locator('#switch')).toHaveAttribute('aria-invalid', 'true');
        });

        test('disposes safely after a touch interrupts an animation', async ({ page }) => {
            const component = await page.evaluateHandle(() => {
                const input = $.findOne('#switch');
                const component = UI.Switch.init(input, {
                    duration: 100,
                    labelWidth: 80,
                });
                component.setState(true);
                return component;
            });
            await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'start', fraction: 0.1 });
            await component.evaluate((value) => value.dispose());
            await page.clock.runFor(120);

            expect(await component.evaluate((value) => value.node)).toBeNull();

            await expect(page.locator('.switch-outer')).toHaveCount(0);
        });
    });

    test.describe('#disable', () => {
        test.use({ mockClock: true });

        for (const { name, update } of [
            { name: 'class', update: (instance) => instance.disable() },
            { name: 'QuerySet', update: () => $('#switch').switch('disable') },
        ]) {
            test(`updates disabled state (${name})`, async ({ page }) => {
                const instance = await page.evaluateHandle(() => {
                    const input = $.findOne('#switch');
                    $.setProperty(input, 'disabled', false);
                    return UI.Switch.init(input, { animate: false });
                });
                await page.evaluate(update, instance);

                const outer = page.locator('.switch-outer');
                await expect(page.locator('#switch')).toBeDisabled();
                await expect(outer).toHaveClass(/\bswitch-disabled\b/);
                await expect(outer).toHaveAttribute('aria-disabled', 'true');
                await expect(outer).toHaveAttribute('tabindex', '-1');
            });
        }

        for (const checked of [false, true]) {
            test(`cancels an active drag from the ${checked ? 'checked' : 'unchecked'} state`, async ({ page }) => {
                await page.evaluate((checked) => {
                    const input = $.findOne('#switch');
                    $.setProperty(input, 'checked', checked);
                    UI.Switch.init(input, { animate: false, labelWidth: 80 });
                    window.disableChanges = 0;
                    $.addEvent(input, 'change.ui.switch', () => window.disableChanges++);
                }, checked);
                await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'start', fraction: checked ? 0.9 : 0.1 });
                await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'move', fraction: checked ? 0.4 : 0.6 });
                await page.evaluate(() => $.getData('#switch', 'switch').disable());

                const input = page.locator('#switch');
                const outer = page.locator('.switch-outer');
                await expect(input).toBeDisabled();
                await expect(outer).not.toHaveClass(/\bswitch-dragging\b/);
                await expect(page.locator('.switch')).toHaveCSS(
                    'transform',
                    `matrix(1, 0, 0, 1, ${checked ? 0 : -80}, 0)`,
                );

                await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'move', fraction: checked ? 0.1 : 0.9 });
                await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'end', fraction: checked ? 0.1 : 0.9 });
                await outer.dispatchEvent('click', { button: 0 });

                await expect(input).toHaveJSProperty('checked', checked);
                await expect(outer).toHaveAttribute('aria-checked', `${checked}`);
                expect(await page.evaluate(() => window.disableChanges)).toBe(0);

                await page.evaluate(() => $.getData($.findOne('#switch'), 'switch').enable());
                await page.clock.runFor(501);
                await outer.click();

                await expect(input).toHaveJSProperty('checked', !checked);
                await expect(outer).toHaveAttribute('aria-checked', `${!checked}`);
                expect(await page.evaluate(() => window.disableChanges)).toBe(1);
            });
        }
    });

    test.describe('#enable', () => {
        for (const { name, update } of [
            { name: 'class', update: (instance) => instance.enable() },
            { name: 'QuerySet', update: () => $('#switch').switch('enable') },
        ]) {
            test(`updates disabled state (${name})`, async ({ page }) => {
                const instance = await page.evaluateHandle(() => {
                    const input = $.findOne('#switch');
                    $.setProperty(input, 'disabled', true);
                    return UI.Switch.init(input, { animate: false });
                });
                await page.evaluate(update, instance);

                const outer = page.locator('.switch-outer');
                await expect(page.locator('#switch')).toBeEnabled();
                await expect(outer).not.toHaveClass(/\bswitch-disabled\b/);
                await expect(outer).toHaveAttribute('aria-disabled', 'false');
                await expect(outer).toHaveAttribute('tabindex', '0');
            });
        }
    });

    test.describe('#getState', () => {
        for (const { name, getState } of [
            { name: 'class', getState: (instance) => instance.getState() },
            { name: 'QuerySet', getState: () => $('#switch').switch('getState') },
        ]) {
            test(`gets the state (${name})`, async ({ page }) => {
                const instance = await page.evaluateHandle(() => {
                    const input = $.findOne('#switch');
                    $.setProperty(input, 'checked', true);
                    return UI.Switch.init(input);
                });
                expect(await page.evaluate(getState, instance)).toBe(true);
            });
        }
    });

    test.describe('#setState', () => {
        for (const { name, update } of [
            { name: 'class', update: (instance) => instance.setState(true) },
            { name: 'QuerySet', update: () => $('#switch').switch('setState', true) },
        ]) {
            test(`updates the state (${name})`, async ({ page }) => {
                const instance = await page.evaluateHandle(() =>
                    UI.Switch.init($.findOne('#switch'), { animate: false }));
                await page.evaluate(update, instance);

                await expect(page.locator('#switch')).toBeChecked();
                await expect(page.locator('.switch-outer')).toHaveAttribute('aria-checked', 'true');
            });
        }

        test('normalizes the state', async ({ page }) => {
            await page.evaluate(() => {
                UI.Switch.init(
                    $.findOne('#switch'),
                    { animate: false },
                ).setState(1);
            });

            await expect(page.locator('#switch')).toBeChecked();
            await expect(page.locator('.switch-outer')).toHaveAttribute('aria-checked', 'true');
        });
    });

    test.describe('#toggleState', () => {
        for (const { name, update } of [
            { name: 'class', update: (instance) => instance.toggleState() },
            { name: 'QuerySet', update: () => $('#switch').switch('toggleState') },
        ]) {
            test(`updates the state (${name})`, async ({ page }) => {
                const instance = await page.evaluateHandle(() =>
                    UI.Switch.init($.findOne('#switch'), { animate: false }));
                await page.evaluate(update, instance);

                await expect(page.locator('#switch')).toBeChecked();
                await expect(page.locator('.switch-outer')).toHaveAttribute('aria-checked', 'true');
            });
        }
    });
});
