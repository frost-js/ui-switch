import { expect, test } from '#test';
import { setupSwitch } from '../setup/switch.js';
import { dispatchDragEvent, drag } from '../support/input/drag.js';

test.use({ reducedMotion: 'no-preference' });

test.describe('Switch', () => {
    test.beforeEach(setupSwitch);

    test.describe('events', () => {
        test('updates from a native input change', async ({ page }) => {
            await page.evaluate(() => {
                const input = $.findOne('#switch');
                UI.Switch.init(input, { animate: false });
                $.setProperty(input, 'checked', true);
                input.dispatchEvent(new Event('change', { bubbles: true }));
            });

            await expect(page.locator('#switch')).toBeChecked();
            const outer = page.locator('.switch-outer');
            await expect(outer).toHaveAttribute('aria-checked', 'true');
            await expect(outer.locator('.switch')).toHaveCSS(
                'transform',
                'matrix(1, 0, 0, 1, 0, 0)',
            );
        });

        test('triggers namespaced change events only when state changes', async ({ page }) => {
            expect(await page.evaluate(() => {
                const input = $.findOne('#switch');
                const events = [];
                const component = UI.Switch.init(input, { animate: false });
                $.addEvent(input, 'change.ui.switch', (event) => {
                    events.push({
                        checked: $.getProperty(event.currentTarget, 'checked'),
                        namespace: event.namespace,
                        skipUpdate: event.skipUpdate,
                        type: event.type,
                    });
                });
                component.setState(true);
                component.setState(true);
                component.setState(false);
                return events;
            })).toEqual([
                {
                    checked: true,
                    namespace: 'ui.switch',
                    skipUpdate: true,
                    type: 'change',
                },
                {
                    checked: false,
                    namespace: 'ui.switch',
                    skipUpdate: true,
                    type: 'change',
                },
            ]);
        });
    });

    test.describe('user events', () => {
        test.describe('click', () => {
            test('clicks to toggle once', async ({ page }) => {
                await page.evaluate(() => {
                    UI.Switch.init($.findOne('#switch'), { animate: false });
                });

                const outer = page.locator('.switch-outer');
                await outer.click();
                await expect(page.locator('#switch')).toBeChecked();
                await expect(outer).toHaveAttribute('aria-checked', 'true');
                await outer.click();
                await expect(page.locator('#switch')).not.toBeChecked();
            });

            for (const { name, disabled, button } of [
                { name: 'non-primary', disabled: false, button: 1 },
                { name: 'disabled', disabled: true, button: 0 },
            ]) {
                test(`ignores ${name} clicks`, async ({ page }) => {
                    await page.evaluate(({ disabled, button }) => {
                        const input = $.findOne('#switch');
                        const component = UI.Switch.init(input, { animate: false });
                        if (disabled) {
                            component.disable();
                        }
                        $.prev(input).shift().dispatchEvent(new MouseEvent('click', {
                            bubbles: true,
                            button,
                            cancelable: true,
                        }));
                    }, { disabled, button });

                    await expect(page.locator('#switch')).not.toBeChecked();
                    await expect(page.locator('.switch-outer')).toHaveAttribute('aria-checked', 'false');
                });
            }
        });

        test.describe('keyboard', () => {
            for (const { key, checked } of [
                { key: 'Space', checked: false },
                { key: 'Enter', checked: true },
            ]) {
                test(`toggles with ${key}`, async ({ page }) => {
                    await page.evaluate((checked) => {
                        const input = $.findOne('#switch');
                        $.setProperty(input, 'checked', checked);
                        UI.Switch.init(input, { animate: false });
                    }, checked);

                    await page.locator('.switch-outer').press(key);
                    await expect(page.locator('#switch')).toBeChecked({ checked: !checked });
                    await expect(page.locator('.switch-outer')).toHaveAttribute('aria-checked', `${!checked}`);
                });
            }

            for (const { name, press } of [
                { name: 'unrelated keys', press: (outer) => outer.press('ArrowLeft') },
                {
                    name: 'repeated keydown events',
                    press: (outer) => outer.evaluate((node) => node.dispatchEvent(new KeyboardEvent('keydown', {
                        bubbles: true,
                        code: 'Space',
                        repeat: true,
                    }))),
                },
            ]) {
                test(`ignores ${name}`, async ({ page }) => {
                    await page.evaluate(() => UI.Switch.init($.findOne('#switch'), { animate: false }));

                    const outer = page.locator('.switch-outer');
                    await outer.focus();
                    await press(outer);
                    await expect(page.locator('#switch')).not.toBeChecked();
                    await expect(outer).toHaveAttribute('aria-checked', 'false');
                });
            }

            test('ignores keyboard interaction while disabled', async ({ page }) => {
                await page.evaluate(() => {
                    UI.Switch.init(
                        $.findOne('#switch'),
                        { animate: false },
                    ).disable();
                    $.findOne('.switch-outer').dispatchEvent(new KeyboardEvent('keydown', {
                        bubbles: true,
                        code: 'Space',
                    }));
                });

                await expect(page.locator('#switch')).not.toBeChecked();
            });
        });

        test.describe('focus', () => {
            test('redirects input focus to the rendered Switch', async ({ page }) => {
                await page.evaluate(() => {
                    UI.Switch.init($.findOne('#switch'), { animate: false });
                    $.focus('#switch');
                });

                await expect(page.locator('.switch-outer')).toBeFocused();
            });

            test('renders logical padding and a visible focus ring', async ({ page }) => {
                await page.evaluate(() => {
                    UI.Switch.init($.findOne('#switch'), { animate: false });
                });

                await page.keyboard.press('Tab');
                const outer = page.locator('.switch-outer');
                await expect(outer).toBeFocused();
                await expect(outer).not.toHaveCSS('box-shadow', 'none');
                const on = outer.locator('.switch-toggle-on');
                await expect(on).toHaveCSS('padding-inline-start', '16px');
                await expect(on).toHaveCSS('padding-inline-end', '16px');
                await expect(on).toHaveCSS('padding-block-start', '4px');
                await expect(on).toHaveCSS('padding-block-end', '4px');
            });
        });

        test.describe('drag', () => {
            test('drags with the mouse in both directions', async ({ page }) => {
                await page.evaluate(() => {
                    UI.Switch.init($.findOne('#switch'), { animate: false, labelWidth: 80 });
                });

                await drag(page, '.switch-outer');
                await expect(page.locator('#switch')).toBeChecked();

                await drag(page, '.switch-outer', { from: 0.9, to: 0.1 });
                await expect(page.locator('#switch')).not.toBeChecked();
            });

            test('renders and drags correctly in RTL', async ({ page }) => {
                await page.evaluate(() => {
                    const input = $.findOne('#switch');
                    $.setAttribute(input, { dir: 'rtl' });
                    UI.Switch.init(input, { animate: false, labelWidth: 80 });
                });

                const outer = page.locator('.switch-outer');
                await expect(outer).toHaveAttribute('dir', 'rtl');
                await expect(outer).toHaveCSS('direction', 'rtl');
                await expect(outer.locator('.switch')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 80, 0)');

                await drag(page, '.switch-outer', { from: 0.9, to: 0.1 });
                await expect(page.locator('#switch')).toBeChecked();
                await expect(outer.locator('.switch')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
            });

            test('treats sub-threshold mouse movement as a click', async ({ page }) => {
                await page.evaluate(() => {
                    UI.Switch.init($.findOne('#switch'), { animate: false, labelWidth: 80 });
                });

                await drag(page, '.switch-outer', { from: 0.5, to: 0.51 });
                await expect(page.locator('#switch')).toBeChecked();
            });

            test('drags with touch and suppresses the generated click', async ({ page }) => {
                await page.evaluate(() => {
                    UI.Switch.init($.findOne('#switch'), { animate: false, labelWidth: 80 });
                });
                await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'start', fraction: 0.1 });
                expect(await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'move', fraction: 0.9 })).toBe(true);
                await page.evaluate(() => $.getData('#switch', 'switch').setState(true));
                await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'end', fraction: 0.9 });

                const outer = page.locator('.switch-outer');
                await outer.dispatchEvent('click', { button: 0 });
                await expect(page.locator('#switch')).toBeChecked();
                await expect(outer).not.toHaveClass(/\bswitch-dragging\b/);
                await expect(outer).toHaveAttribute('aria-checked', 'true');
                await expect(outer.locator('.switch')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
            });

            test.describe('touch cancellation', () => {
                test.use({ mockClock: true });

                for (const direction of ['ltr', 'rtl']) {
                    for (const checked of [false, true]) {
                        for (const distance of [0.01, 0.8]) {
                            for (const remainingTouch of [false, true]) {
                                const stage = distance === 0.01 ? 'before' : 'after';

                                test(`restores ${checked ? 'checked' : 'unchecked'} ${direction} state ${stage} the drag threshold with ${remainingTouch ? 'another touch remaining' : 'no touches remaining'}`, async ({ page }) => {
                                    await page.evaluate(({ direction, checked }) => {
                                        const input = $.findOne('#switch');
                                        $.setProperty(input, { checked });
                                        $.setAttribute(input, { dir: direction });
                                        UI.Switch.init(input, { animate: false, labelWidth: 80 });
                                        window.touchCancelChanges = 0;
                                        $.addEvent(input, 'change.ui.switch', () => window.touchCancelChanges++);
                                    }, { direction, checked });
                                    const sign = (checked ? -1 : 1) * (direction === 'rtl' ? -1 : 1);
                                    const from = sign > 0 ? 0.1 : 0.9;
                                    const to = from + (distance * sign);
                                    await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'start', fraction: from });
                                    await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'move', fraction: to });

                                    const outer = page.locator('.switch-outer');
                                    if (distance === 0.01) {
                                        await expect(outer).not.toHaveClass(/\bswitch-dragging\b/);
                                    } else {
                                        await expect(outer).toHaveClass(/\bswitch-dragging\b/);
                                    }

                                    await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'cancel', fraction: to, remainingTouch });
                                    await page.clock.runFor(1);

                                    const uncheckedX = direction === 'rtl' ? 80 : -80;
                                    const x = checked ? 0 : uncheckedX;
                                    await expect(page.locator('#switch')).toHaveJSProperty('checked', checked);
                                    await expect(outer).toHaveAttribute('aria-checked', `${checked}`);
                                    await expect(outer).not.toHaveClass(/\bswitch-dragging\b/);
                                    await expect(outer.locator('.switch')).toHaveCSS('transform', `matrix(1, 0, 0, 1, ${x}, 0)`);
                                    expect(await page.evaluate(() => window.touchCancelChanges)).toBe(0);

                                    const destination = from + (0.8 * sign);
                                    await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'move', fraction: destination });
                                    await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'end', fraction: destination });
                                    await expect(page.locator('#switch')).toHaveJSProperty('checked', checked);
                                    expect(await page.evaluate(() => window.touchCancelChanges)).toBe(0);

                                    await outer.click();
                                    await expect(page.locator('#switch')).toHaveJSProperty('checked', !checked);
                                    await expect(outer).toHaveAttribute('aria-checked', `${!checked}`);
                                    expect(await page.evaluate(() => window.touchCancelChanges)).toBe(1);

                                    await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'start', fraction: 1 - from });
                                    await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'move', fraction: 1 - destination });
                                    await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'end', fraction: 1 - destination });
                                    await expect(page.locator('#switch')).toHaveJSProperty('checked', checked);
                                    await expect(outer).toHaveAttribute('aria-checked', `${checked}`);
                                    expect(await page.evaluate(() => window.touchCancelChanges)).toBe(2);
                                });
                            }
                        }
                    }
                }

                test('restores committed state after interrupting a transition before dragging', async ({ page }) => {
                    await page.evaluate(() => {
                        const input = $.findOne('#switch');
                        const component = UI.Switch.init(input, { duration: 5000, labelWidth: 80 });
                        window.touchCancelChanges = 0;
                        $.addEvent(input, 'change.ui.switch', () => window.touchCancelChanges++);
                        component.setState(true);
                    });
                    await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'start', fraction: 0.1 });
                    await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'cancel', fraction: 0.1 });
                    await page.clock.runFor(5100);

                    await expect(page.locator('#switch')).not.toBeChecked();
                    const outer = page.locator('.switch-outer');
                    await expect(outer).toHaveAttribute('aria-checked', 'false');
                    await expect(outer.locator('.switch')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, -80, 0)');
                    expect(await page.evaluate(() => window.touchCancelChanges)).toBe(0);

                    await outer.click();
                    await page.clock.runFor(5100);
                    await expect(page.locator('#switch')).toBeChecked();
                    expect(await page.evaluate(() => window.touchCancelChanges)).toBe(1);
                });

                test('preserves a state change started after the drag was reset', async ({ page }) => {
                    await page.evaluate(() => {
                        const input = $.findOne('#switch');
                        UI.Switch.init(input, { duration: 100, labelWidth: 80 });
                        window.touchCancelChanges = 0;
                        $.addEvent(input, 'change.ui.switch', () => window.touchCancelChanges++);
                    });
                    await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'start', fraction: 0.1 });
                    await page.evaluate(() => {
                        const component = $.getData('#switch', 'switch');
                        component.disable();
                        component.enable();
                        component.setState(true);
                    });
                    await page.evaluate(dispatchDragEvent, { pointer: 'touch', phase: 'cancel', fraction: 0.1 });
                    await page.clock.runFor(200);

                    await expect(page.locator('#switch')).toBeChecked();
                    await expect(page.locator('.switch-outer')).toHaveAttribute('aria-checked', 'true');
                    expect(await page.evaluate(() => window.touchCancelChanges)).toBe(1);
                });
            });

            test('rejects a drag start with a non-primary button', async ({ page }) => {
                await page.evaluate(() => {
                    UI.Switch.init($.findOne('#switch'), { animate: false, labelWidth: 80 });
                });
                const outer = page.locator('.switch-outer');
                const box = await outer.boundingBox();
                if (!box) {
                    throw new Error('Could not measure the switch control.');
                }

                const y = box.y + (box.height / 2);
                await page.mouse.move(box.x + (box.width * 0.1), y);
                await page.mouse.down({ button: 'right' });
                await page.mouse.move(box.x + (box.width * 0.9), y, { steps: 8 });
                await expect(outer).not.toHaveClass(/\bswitch-dragging\b/);
                await expect(outer.locator('.switch')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, -80, 0)');

                await page.mouse.up({ button: 'right' });
                await expect(page.locator('#switch')).not.toBeChecked();
                await expect(outer).toHaveAttribute('aria-checked', 'false');
            });

            test('rejects a drag start with a malformed mouse event', async ({ page }) => {
                await page.evaluate(() => {
                    const input = $.findOne('#switch');
                    UI.Switch.init(input, { animate: false, labelWidth: 80 });
                    $.prev(input).shift().dispatchEvent(new Event('mousedown', { bubbles: true, cancelable: true }));
                });
                await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'move', fraction: 0.9 });
                const outer = page.locator('.switch-outer');
                await expect(outer).not.toHaveClass(/\bswitch-dragging\b/);
                await expect(outer.locator('.switch')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, -80, 0)');

                await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'end', fraction: 0.9 });
                await expect(page.locator('#switch')).not.toBeChecked();
                await expect(outer).toHaveAttribute('aria-checked', 'false');
            });

            test('ignores movement without a valid coordinate during a drag', async ({ page }) => {
                await page.evaluate(() => UI.Switch.init($.findOne('#switch'), { animate: false, labelWidth: 80 }));
                await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'start', fraction: 0.1 });
                await page.evaluate(() => window.dispatchEvent(new Event('mousemove')));

                const outer = page.locator('.switch-outer');
                await expect(outer).not.toHaveClass(/\bswitch-dragging\b/);
                await expect(outer.locator('.switch')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, -80, 0)');

                await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'end', fraction: 0.1 });
                await expect(page.locator('#switch')).not.toBeChecked();
                await expect(outer).toHaveAttribute('aria-checked', 'false');
            });
        });
    });
});
