import { expect, test } from '#test';
import { setupSwitch } from '../setup/switch.js';
import { dispatchDragEvent } from '../support/input/drag.js';

test.use({ reducedMotion: 'no-preference' });

test.describe('Switch', () => {
    test.beforeEach(setupSwitch);

    test.describe('option precedence', () => {
        test('constructor options override data attributes', async ({ page }) => {
            expect(await page.evaluate(() => {
                const input = $.findOne('#switch');
                $.setDataset(input, {
                    uiAnimate: true,
                    uiLabelWidth: 40,
                    uiOnText: 'DATA',
                });
                const component = UI.Switch.init(input, {
                    animate: false,
                    labelWidth: 90,
                    onText: 'OPTION',
                });
                component.setState(true);
                return component.getState();
            })).toBe(true);

            const outer = page.locator('.switch-outer');
            await expect(outer.locator('.switch-toggle-on')).toHaveText('OPTION');
            await expect(outer.locator('.switch-toggle-on')).toHaveCSS('width', '90px');
            await expect(outer.locator('.switch-toggle-off')).toHaveCSS('width', '90px');
            await expect(page.locator('#switch')).toBeChecked();
        });
    });

    test.describe('animate option', () => {
        for (const { name, options = {}, attributes = {} } of [
            { name: 'option', options: { animate: false } },
            { name: 'data attribute', attributes: { uiAnimate: false } },
        ]) {
            test(`updates immediately when animation is disabled (${name})`, async ({ page }) => {
                expect(await page.evaluate(({ options, attributes }) => {
                    const input = $.findOne('#switch');
                    $.setDataset(input, attributes);
                    const component = UI.Switch.init(input, { labelWidth: 80, ...options });
                    component.setState(true);
                    return component.getState();
                }, { options, attributes })).toBe(true);

                await expect(page.locator('#switch')).toBeChecked();
                await expect(page.locator('.switch')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
            });
        }

        test('does not transition when reduced motion is preferred', async ({ page }) => {
            await page.emulateMedia({ reducedMotion: 'reduce' });

            await page.evaluate(() => {
                const input = $.findOne('#switch');
                const component = UI.Switch.init(input, {
                    duration: 200,
                    labelWidth: 80,
                });
                component.setState(true);
            });

            await expect(page.locator('.switch')).toHaveCSS('transition-duration', '0s');
            await expect(page.locator('#switch')).toBeChecked();
        });

        test('does not transition the initial checked state', async ({ page }) => {
            expect(await page.evaluate(() => {
                const input = $.findOne('#switch');
                $.setProperty(input, 'checked', true);
                UI.Switch.init(input, {
                    duration: 200,
                    labelWidth: 80,
                });
                return $.child($.prev(input).shift()).shift()
                    .getAnimations()
                    .length;
            })).toBe(0);

            await expect(page.locator('#switch')).toBeChecked();
            await expect(page.locator('.switch')).toHaveCSS(
                'transform',
                'matrix(1, 0, 0, 1, 0, 0)',
            );
        });
    });

    test.describe('duration option', () => {
        for (const { name, options = {}, attributes = {}, expected } of [
            { name: 'option', options: { duration: 200 }, expected: '0.2s' },
            { name: 'data attribute', attributes: { uiDuration: 120 }, expected: '0.12s' },
        ]) {
            test(`transitions with the configured duration (${name})`, async ({ page }) => {
                expect(await page.evaluate(({ options, attributes }) => {
                    const input = $.findOne('#switch');
                    $.setDataset(input, attributes);
                    const component = UI.Switch.init(input, { labelWidth: 80, ...options });
                    component.setState(true);
                    return component.getState();
                }, { options, attributes })).toBe(false);

                const track = page.locator('.switch');
                await expect(track).toHaveCSS('transition-property', 'transform');
                await expect(track).toHaveCSS('transition-duration', expected);
                await expect(page.locator('#switch')).toBeChecked();
                await expect(page.locator('.switch-outer')).toHaveAttribute('aria-checked', 'true');
            });
        }

        test('shortens the transition after a partial drag', async ({ page }) => {
            await page.evaluate(() => {
                const input = $.findOne('#switch');
                UI.Switch.init(input, {
                    duration: 1200,
                    labelWidth: 80,
                });
            });
            await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'start', fraction: 0.1 });
            await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'move', fraction: 0.6 });

            const outer = page.locator('.switch-outer');
            const track = outer.locator('.switch');
            await expect(outer).toHaveClass(/\bswitch-dragging\b/);
            await expect(track).toHaveCSS('transition-duration', '0s');

            await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'end', fraction: 0.6 });
            await expect(outer).not.toHaveClass(/\bswitch-dragging\b/);
            await expect(track).toHaveCSS('transition-duration', '0.3s');
            await expect(page.locator('#switch')).toBeChecked();
        });

        for (const { name, duration } of [
            { name: 'invalid', duration: Number.NaN },
            { name: 'negative', duration: -1 },
            { name: 'zero', duration: 0 },
        ]) {
            test(`updates immediately with duration ${name}`, async ({ page }) => {
                expect(await page.evaluate((duration) => {
                    const component = UI.Switch.init($.findOne('#switch'), { duration, labelWidth: 80 });
                    component.setState(true);
                    return component.getState();
                }, duration)).toBe(true);

                await expect(page.locator('#switch')).toBeChecked();
                await expect(page.locator('.switch-outer')).toHaveAttribute('aria-checked', 'true');
                await expect(page.locator('.switch')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
            });
        }
    });

    test.describe('dividerWidth and labelWidth options', () => {
        test('measures equal label widths and a half-width divider by default', async ({ page }) => {
            await page.evaluate(() => {
                const input = $.findOne('#switch');
                UI.Switch.init(input, {
                    animate: false,
                    offText: 'A much longer off label',
                });
            });

            const outer = page.locator('.switch-outer');
            const onBox = await outer.locator('.switch-toggle-on').boundingBox();
            const dividerBox = await outer.locator('.switch-toggle-divider').boundingBox();
            const offBox = await outer.locator('.switch-toggle-off').boundingBox();
            expect(onBox).not.toBeNull();
            expect(dividerBox).not.toBeNull();
            expect(offBox).not.toBeNull();
            expect(onBox.width).toBeGreaterThan(0);
            expect(offBox.width).toBe(onBox.width);
            expect(dividerBox.width).toBe(onBox.width / 2);
        });

        test('keeps measured labels unwrapped in a constrained layout', async ({ page }) => {
            await page.evaluate(() => {
                $.setStyle(document.body, { width: '100px' });
                UI.Switch.init($.findOne('#switch'), {
                    animate: false,
                    offText: 'UNAVAILABLE',
                    onText: 'AVAILABLE',
                });
            });

            const outer = page.locator('.switch-outer');
            const on = outer.locator('.switch-toggle-on');
            const off = outer.locator('.switch-toggle-off');
            await expect(on).toHaveCSS('flex-shrink', '0');
            await expect(on).toHaveCSS('white-space', 'nowrap');
            await expect(off).toHaveCSS('flex-shrink', '0');
            await expect(off).toHaveCSS('white-space', 'nowrap');
            expect(await on.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
            expect(await off.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
        });

        for (const { name, options = {}, attributes = {}, widths } of [
            { name: 'options', options: { dividerWidth: 20, labelWidth: 80 }, widths: [100, 180, 80, 20] },
            { name: 'data attributes', attributes: { uiDividerWidth: 18, uiLabelWidth: 70 }, widths: [88, 158, 70, 18] },
        ]) {
            test(`applies explicit widths (${name})`, async ({ page }) => {
                await page.evaluate(({ options, attributes }) => {
                    const input = $.findOne('#switch');
                    $.setDataset(input, attributes);
                    UI.Switch.init(input, { animate: false, ...options });
                }, { options, attributes });

                const [outerWidth, trackWidth, labelWidth, dividerWidth] = widths;
                const outer = page.locator('.switch-outer');
                await expect(outer).toHaveCSS('width', `${outerWidth}px`);
                await expect(outer.locator('.switch')).toHaveCSS('width', `${trackWidth}px`);
                await expect(outer.locator('.switch-toggle-on')).toHaveCSS('width', `${labelWidth}px`);
                await expect(outer.locator('.switch-toggle-divider')).toHaveCSS('width', `${dividerWidth}px`);
                await expect(outer.locator('.switch-toggle-off')).toHaveCSS('width', `${labelWidth}px`);
            });
        }

        test('falls back to measured widths for invalid options', async ({ page }) => {
            await page.evaluate(() => {
                UI.Switch.init($.findOne('#switch'), {
                    animate: false,
                    dividerWidth: Number.NaN,
                    labelWidth: -20,
                });
            });

            const outer = page.locator('.switch-outer');
            const onBox = await outer.locator('.switch-toggle-on').boundingBox();
            const dividerBox = await outer.locator('.switch-toggle-divider').boundingBox();
            const offBox = await outer.locator('.switch-toggle-off').boundingBox();
            expect(onBox).not.toBeNull();
            expect(dividerBox).not.toBeNull();
            expect(offBox).not.toBeNull();
            expect(onBox.width).toBeGreaterThan(0);
            expect(offBox.width).toBe(onBox.width);
            expect(dividerBox.width).toBeGreaterThan(0);
        });
    });

    test.describe('size option', () => {
        for (const { name, options = {}, attributes = {}, size, pixels } of [
            { name: 'xs option', options: { size: 'xs' }, size: 'xs', pixels: 8 },
            { name: 'sm option', options: { size: 'sm' }, size: 'sm', pixels: 12 },
            { name: 'md option', options: { size: 'md' }, size: 'md', pixels: 16 },
            { name: 'lg option', options: { size: 'lg' }, size: 'lg', pixels: 20 },
            { name: 'xl option', options: { size: 'xl' }, size: 'xl', pixels: 24 },
            { name: 'data attribute', attributes: { uiSize: 'lg' }, size: 'lg', pixels: 20 },
        ]) {
            test(`renders the configured size (${name})`, async ({ page }) => {
                await page.evaluate(({ options, attributes }) => {
                    const input = $.findOne('#switch');
                    $.setDataset(input, attributes);
                    UI.Switch.init(input, { animate: false, ...options });
                }, { options, attributes });

                const outer = page.locator('.switch-outer');
                await expect(outer).toHaveCount(1);
                await expect(outer).toHaveClass(`switch-outer switch-${size}`);
                await expect(outer).toHaveCSS('font-size', `${pixels}px`);
                await expect(outer.locator('.switch-toggle-on')).toHaveCSS('padding-inline-start', `${pixels}px`);
            });
        }
    });

    test.describe('style and text options', () => {
        for (const { name, options = {}, attributes = {}, dividerStyle } of [
            {
                name: 'options',
                options: { dividerStyle: 'bg-warning', offStyle: 'text-bg-danger', offText: 'NO', onStyle: 'text-bg-success', onText: 'YES' },
                dividerStyle: 'bg-warning',
            },
            {
                name: 'data attributes',
                attributes: { uiDividerStyle: 'bg-info', uiOffStyle: 'text-bg-danger', uiOffText: 'NO', uiOnStyle: 'text-bg-success', uiOnText: 'YES' },
                dividerStyle: 'bg-info',
            },
        ]) {
            test(`renders custom text and styles (${name})`, async ({ page }) => {
                await page.evaluate(({ options, attributes }) => {
                    const input = $.findOne('#switch');
                    $.setDataset(input, attributes);
                    UI.Switch.init(input, { animate: false, ...options });
                }, { options, attributes });

                const outer = page.locator('.switch-outer');
                await expect(outer.locator('.switch-toggle-on')).toHaveClass('switch-toggle-on text-bg-success');
                await expect(outer.locator('.switch-toggle-on')).toHaveText('YES');
                await expect(outer.locator('.switch-toggle-divider')).toHaveClass(`switch-toggle-divider ${dividerStyle}`);
                await expect(outer.locator('.switch-toggle-off')).toHaveClass('switch-toggle-off text-bg-danger');
                await expect(outer.locator('.switch-toggle-off')).toHaveText('NO');
            });
        }
    });
});
