import { expect, test } from '#test';
import { setupSwitch } from '../setup/switch.js';

test.use({ reducedMotion: 'no-preference' });

test.describe('Switch', () => {
    test.beforeEach(setupSwitch);

    test.describe('transitions', () => {
        test('handles rapid interrupted transitions deterministically', async ({ page }) => {
            await page.evaluate(() => {
                const input = $.findOne('#switch');
                const component = UI.Switch.init(input, {
                    duration: 100,
                    labelWidth: 80,
                });
                component.setState(true);
            });

            const track = page.locator('.switch');
            await expect.poll(() => track.evaluate((node) => node.getAnimations().length)).toBe(1);
            await track.evaluate(() => new Promise(requestAnimationFrame));
            await page.evaluate(() => {
                $.getData('#switch', 'switch').setState(false);
            });
            await expect.poll(() => track.evaluate((node) => node.getAnimations().length)).toBe(1);
            await track.evaluate(() => new Promise(requestAnimationFrame));
            await page.evaluate(() => {
                $.getData('#switch', 'switch').setState(true);
            });

            await expect(page.locator('#switch')).toBeChecked();
            const outer = page.locator('.switch-outer');
            await expect(outer).toHaveAttribute('aria-checked', 'true');
            await expect(track).toHaveCSS(
                'transform',
                'matrix(1, 0, 0, 1, 0, 0)',
            );
        });

        test('allows a second click to reverse an active transition', async ({ page }) => {
            await page.evaluate(() => {
                UI.Switch.init($.findOne('#switch'), {
                    duration: 1000,
                    labelWidth: 80,
                });
            });

            const outer = page.getByRole('switch');
            const track = outer.locator('.switch');
            await outer.evaluate((node) => {
                node.click();
                const [transition] = node.querySelector('.switch').getAnimations();
                transition.pause();
                transition.currentTime = transition.effect.getTiming().duration / 2;
            });
            expect(await track.evaluate((node) => node.getAnimations().length)).toBe(1);

            await outer.click();
            await track.evaluate(async (node) => {
                await Promise.allSettled(node.getAnimations().map((animation) => animation.finished));
                await new Promise(requestAnimationFrame);
            });

            await expect(page.locator('#switch')).not.toBeChecked();
            await expect(outer).toHaveAttribute('aria-checked', 'false');
        });

        test('completes when the track transition is canceled externally', async ({ page }) => {
            await page.evaluate(() => {
                const component = UI.Switch.init($.findOne('#switch'), {
                    duration: 100,
                    labelWidth: 80,
                });
                component.setState(true);

                const transition = $.findOne('.switch').getAnimations()
                    .find((animation) => animation instanceof window.CSSTransition);

                if (!transition) {
                    throw new Error('Expected a CSS transition.');
                }

                transition.cancel();
            });

            await expect(page.locator('#switch')).toBeChecked();
            await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true');

            await page.evaluate(() => {
                $.getData('#switch', 'switch').setState(false);
            });

            await expect(page.locator('#switch')).not.toBeChecked();
            await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
        });
    });
});
