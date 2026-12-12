import { expect, test } from '#test';
import { setupSwitch } from '../setup/switch.js';
import { dispatchDragEvent } from '../support/input/drag.js';

test.use({ reducedMotion: 'no-preference' });

test.describe('Switch', () => {
    test.beforeEach(setupSwitch);

    test.describe('input attributes', () => {
        test('renders the component structure and hides the input', async ({ page }) => {
            await page.evaluate(() => {
                UI.Switch.init($.findOne('#switch'), { animate: false });
            });

            const input = page.locator('#switch');
            const outer = page.locator('.switch-outer');
            await expect(outer).toHaveClass('switch-outer switch-md');
            await expect(outer.locator(':scope > .switch')).toHaveCount(1);
            await expect(outer.locator('.switch-toggle-on')).toHaveText('ON');
            await expect(outer.locator('.switch-toggle-divider')).toHaveCount(1);
            await expect(outer.locator('.switch-toggle-off')).toHaveText('OFF');
            await expect(input).toHaveClass('visually-hidden');
            await expect(input).toHaveAttribute('tabindex', '-1');
        });

        for (const focused of [false, true]) {
            test(`exposes one accessible control when initialized ${focused ? 'focused' : 'unfocused'}`, async ({ page }) => {
                await page.evaluate((focused) => {
                    $.setHtml(document.body,
                        '<button>Other control</button>' +
                        '<label for="switch">Notifications</label>' +
                        '<input id="switch" type="checkbox">',
                    );
                    const input = $.findOne('#switch');
                    const focusTarget = focused ? input : $.findOne('button');
                    focusTarget.focus();
                    UI.Switch.init(input, { animate: false });
                }, focused);

                const control = page.getByRole('switch', { name: 'Notifications' });
                await expect(control).toHaveCount(1);
                await expect(page.getByRole('checkbox')).toHaveCount(0);
                await expect(page.locator('body')).toMatchAriaSnapshot(`
                    - button "Other control"
                    - text: Notifications
                    - switch "Notifications"
                `);
                await expect(focused ? control : page.getByRole('button')).toBeFocused();

                await page.locator('label').click();
                await expect(control).toBeChecked();
                await expect(page.locator('#switch')).toBeChecked();
                await expect(page.getByRole('checkbox')).toHaveCount(0);

                await page.evaluate(() => $.getData('#switch', 'switch').dispose());
                await expect(page.getByRole('switch')).toHaveCount(0);
                await expect(page.getByRole('checkbox', { name: 'Notifications' })).toBeChecked();
            });
        }

        test('renders checked, required, and disabled state', async ({ page }) => {
            await page.evaluate(() => {
                $.setHtml(
                    document.body,
                    '<input id="switch" type="checkbox" checked required disabled>',
                );
                UI.Switch.init($.findOne('#switch'), { animate: false });
            });

            const outer = page.locator('.switch-outer');
            await expect(page.locator('#switch')).toBeChecked();
            await expect(page.locator('#switch')).toBeDisabled();
            await expect(outer).toHaveAttribute('role', 'switch');
            await expect(outer).toHaveAttribute('aria-checked', 'true');
            await expect(outer).toHaveAttribute('aria-required', 'true');
            await expect(outer).toHaveAttribute('aria-disabled', 'true');
            await expect(outer).toHaveAttribute('tabindex', '-1');
            await expect(outer).toHaveClass(/switch-disabled/);
            await expect(outer).toHaveCSS('opacity', '0.5');
            await expect(outer).toHaveCSS('pointer-events', 'none');
        });

        test('inherits validation ARIA attributes', async ({ page }) => {
            await page.evaluate(() => {
                $.setAttribute('#switch', {
                    'aria-describedby': 'hint',
                    'aria-errormessage': 'error',
                    'aria-invalid': 'true',
                    'aria-required': 'true',
                });
                UI.Switch.init($.findOne('#switch'), { animate: false });
            });

            const outer = page.locator('.switch-outer');
            await expect(outer).toHaveAttribute('aria-describedby', 'hint');
            await expect(outer).toHaveAttribute('aria-errormessage', 'error');
            await expect(outer).toHaveAttribute('aria-invalid', 'true');
            await expect(outer).toHaveAttribute('aria-required', 'true');
        });

        test('renders an unlabelled input without an invalid label reference', async ({ page }) => {
            await page.evaluate(() => {
                UI.Switch.init($.findOne('#switch'), { animate: false });
            });

            const outer = page.locator('.switch-outer');
            await expect(outer).not.toHaveAttribute('aria-labelledby');
            await expect(outer).not.toHaveAttribute('aria-label');
        });

        test('inherits an explicit aria-label', async ({ page }) => {
            await page.evaluate(() => {
                $.setAttribute('#switch', { 'aria-label': 'Notifications' });
                UI.Switch.init($.findOne('#switch'), { animate: false });
            });

            await expect(page.locator('.switch-outer')).toHaveAttribute(
                'aria-label',
                'Notifications',
            );
        });

        test('uses existing and generated explicit label IDs safely', async ({ page }) => {
            await page.evaluate(() => {
                $.setHtml(
                    document.body,
                    '<label id="first-label">First</label><label>Second</label><input type="checkbox">',
                );
                const input = $.findOne('input');
                $.setProperty(input, 'id', 'switch"][data-invalid="');
                const labels = $.find('label');
                $.setProperty(labels[0], 'htmlFor', $.getProperty(input, 'id'));
                $.setProperty(labels[1], 'htmlFor', $.getProperty(input, 'id'));
                UI.Switch.init(input, { animate: false });
            });

            await expect(page.locator('label').nth(1)).toHaveAttribute(
                'id',
                /^switch-label/,
            );
            await expect(page.locator('.switch-outer')).toHaveAttribute(
                'aria-labelledby',
                /^first-label switch-label/,
            );
        });

        test('combines input and associated label references', async ({ page }) => {
            await page.evaluate(() => {
                $.setHtml(document.body,
                    '<span id="description">Description</span>' +
                    '<label id="label" for="switch">Label</label>' +
                    '<input id="switch" type="checkbox" aria-labelledby="description">',
                );
                UI.Switch.init($.findOne('#switch'), { animate: false });
            });

            await expect(page.locator('.switch-outer')).toHaveAttribute(
                'aria-labelledby',
                'description label',
            );
        });

        test('supports a wrapping label', async ({ page }) => {
            await page.evaluate(() => {
                $.setHtml(
                    document.body,
                    '<label id="wrapper">Notifications <input id="switch" type="checkbox"></label>',
                );
                UI.Switch.init($.findOne('#switch'), { animate: false });
            });

            const outer = page.locator('.switch-outer');
            await expect(outer).toHaveAttribute('aria-labelledby', 'wrapper');
            await expect(page.getByRole('switch', { name: 'Notifications' })).toHaveCount(1);
            await expect(page.getByRole('checkbox')).toHaveCount(0);
            await outer.click();
            await expect(page.locator('#switch')).toBeChecked();
            await page.locator('#wrapper').click({ position: { x: 2, y: 2 } });
            await expect(page.locator('#switch')).not.toBeChecked();
        });

        test.describe('native updates', () => {
            test.use({ mockClock: true });

            test('synchronizes native disabled changes', async ({ page }) => {
                await page.evaluate(() => UI.Switch.init($.findOne('#switch'), { animate: false }));
                const outer = page.locator('.switch-outer');

                await page.evaluate(() => $.setProperty('#switch', 'disabled', true));
                await expect(outer).toHaveClass(/\bswitch-disabled\b/);
                await expect(outer).toHaveAttribute('aria-disabled', 'true');
                await expect(outer).toHaveAttribute('tabindex', '-1');

                await page.evaluate(() => $.setProperty('#switch', 'disabled', false));
                await expect(outer).not.toHaveClass(/\bswitch-disabled\b/);
                await expect(outer).toHaveAttribute('aria-disabled', 'false');
                await expect(outer).toHaveAttribute('tabindex', '0');
                await outer.click();
                await expect(page.locator('#switch')).toBeChecked();
            });

            test('synchronizes native required changes and preserves explicit aria-required', async ({ page }) => {
                await page.evaluate(() => UI.Switch.init($.findOne('#switch'), { animate: false }));
                const outer = page.locator('.switch-outer');

                await page.evaluate(() => $.setProperty('#switch', 'required', true));
                await expect(outer).toHaveAttribute('aria-required', 'true');

                await page.evaluate(() => $.setAttribute('#switch', { 'aria-required': 'false' }));
                await expect(outer).toHaveAttribute('aria-required', 'false');

                await page.evaluate(() => $.removeAttribute('#switch', 'aria-required'));
                await expect(outer).toHaveAttribute('aria-required', 'true');

                await page.evaluate(() => $.setProperty('#switch', 'required', false));
                await expect(outer).toHaveAttribute('aria-required', 'false');
            });

            test('synchronizes nested fieldsets and respects the first legend exemption', async ({ page }) => {
                await page.evaluate(() => {
                    $.setHtml(document.body, `
                        <fieldset id="outer" disabled>
                            <legend><input id="legend-switch" type="checkbox"></legend>
                            <fieldset id="inner"><input id="switch" type="checkbox"></fieldset>
                        </fieldset>
                    `);
                    UI.Switch.init($.findOne('#legend-switch'), { animate: false });
                    UI.Switch.init($.findOne('#switch'), { animate: false });
                });
                const outer = page.locator('#inner .switch-outer');
                const legend = page.locator('legend .switch-outer');
                await expect(outer).toHaveAttribute('aria-disabled', 'true');
                await expect(legend).toHaveAttribute('aria-disabled', 'false');
                await expect(legend).toHaveAttribute('tabindex', '0');

                await page.evaluate(() => $.setProperty('#outer', 'disabled', false));
                await expect(outer).toHaveAttribute('aria-disabled', 'false');

                await page.evaluate(() => $.setProperty('#outer', 'disabled', true));
                await expect(outer).toHaveClass(/\bswitch-disabled\b/);
                await expect(outer).toHaveAttribute('aria-disabled', 'true');
                await expect(outer).toHaveAttribute('tabindex', '-1');
                await expect(legend).not.toHaveClass(/\bswitch-disabled\b/);
                await expect(legend).toHaveAttribute('aria-disabled', 'false');
                await legend.click();
                await expect(page.locator('#legend-switch')).toBeChecked();

                await page.evaluate(() => {
                    $.setProperty('#inner', 'disabled', true);
                    $.setProperty('#outer', 'disabled', false);
                });
                await expect(outer).toHaveAttribute('aria-disabled', 'true');

                await page.evaluate(() => $.setProperty('#inner', 'disabled', false));
                await expect(outer).not.toHaveClass(/\bswitch-disabled\b/);
                await expect(outer).toHaveAttribute('aria-disabled', 'false');
                await expect(outer).toHaveAttribute('tabindex', '0');
            });

            for (const { attribute, values } of [
                { attribute: 'aria-describedby', values: ['first-hint', 'second-hint'] },
                { attribute: 'aria-errormessage', values: ['first-error', 'second-error'] },
                { attribute: 'aria-invalid', values: ['true', 'false'] },
                { attribute: 'aria-required', values: ['true', 'false'] },
            ]) {
                test(`synchronizes native ${attribute} updates and removal`, async ({ page }) => {
                    await page.evaluate(() => UI.Switch.init($.findOne('#switch'), { animate: false }));
                    const outer = page.locator('.switch-outer');

                    for (const value of values) {
                        await page.evaluate(({ attribute, value }) => {
                            $.setAttribute('#switch', { [attribute]: value });
                        }, { attribute, value });
                        await expect(outer).toHaveAttribute(attribute, value);
                    }

                    await page.evaluate((attribute) => $.removeAttribute('#switch', attribute), attribute);
                    if (attribute === 'aria-required') {
                        await expect(outer).toHaveAttribute(attribute, 'false');
                    } else {
                        await expect(outer).not.toHaveAttribute(attribute);
                    }
                    await expect(page.locator('#switch')).toHaveAttribute('aria-hidden', 'true');
                });
            }

            for (const target of ['#switch', '#fieldset']) {
                test(`cancels an active drag when ${target} becomes disabled`, async ({ page }) => {
                    await page.evaluate(() => {
                        $.setHtml(document.body, '<fieldset id="fieldset"><input id="switch" type="checkbox"></fieldset>');
                        const input = $.findOne('#switch');
                        UI.Switch.init(input, { animate: false, labelWidth: 80 });
                        window.disabledChanges = 0;
                        $.addEvent(input, 'change.ui.switch', () => window.disabledChanges++);
                    });
                    await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'start', fraction: 0.1 });
                    await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'move', fraction: 0.9 });
                    const outer = page.locator('.switch-outer');
                    await expect(outer).toHaveClass(/\bswitch-dragging\b/);

                    await page.evaluate((target) => $.setProperty(target, 'disabled', true), target);
                    await expect(outer).toHaveAttribute('aria-disabled', 'true');
                    await expect(outer).not.toHaveClass(/\bswitch-dragging\b/);
                    await expect(outer.locator('.switch')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, -80, 0)');

                    await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'move', fraction: 1 });
                    await page.evaluate(dispatchDragEvent, { pointer: 'mouse', phase: 'end', fraction: 1 });
                    await expect(page.locator('#switch')).not.toBeChecked();
                    await expect(outer).toHaveAttribute('aria-checked', 'false');
                    expect(await page.evaluate(() => window.disabledChanges)).toBe(0);

                    await page.evaluate((target) => $.setProperty(target, 'disabled', false), target);
                    await page.clock.runFor(501);
                    await outer.click();
                    await expect(page.locator('#switch')).toBeChecked();
                    expect(await page.evaluate(() => window.disabledChanges)).toBe(1);
                });
            }
        });
    });
});
