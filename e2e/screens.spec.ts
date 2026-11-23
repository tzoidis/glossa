// A whole day as the child lives it, at each screen size: «Πάμε!», a letter coming
// back, the stations, three rounds with their first-time demos and breaks, the end of
// the day, the village, then the parent's gate and screen. Audio is silent (?fast).

import { expect, test, type Page } from '@playwright/test';
import { checkLayout, checkLetters, playStep, seeded, setUp, shot, watchErrors } from './robot.ts';

const POS = 27; // end of unit 3: most games are open
/** taps, strokes and waits allowed for the whole day before it counts as stuck */
const MAX_STEPS = 2500;

async function visible(page: Page, selector: string): Promise<boolean> {
  return page
    .locator(selector)
    .first()
    .isVisible()
    .catch(() => false);
}

test('a whole day, from «Πάμε!» to the parent screen', async ({ page }, info) => {
  const errors = watchErrors(page);
  await page.goto('./?fast');
  await setUp(page, { upToPosition: POS, dailyLimitMinutes: 600, seenDemos: [], enabledExercises: null }, { roundsPlayed: 3, lettersReturned: POS - 2, stars: 9 });

  // start
  await page.locator('.go').waitFor();
  await checkLayout(page, 'start');
  await checkLetters(page, POS, 'start');
  await shot(page, info, 'start');
  await page.locator('.go').click();

  // the letters taught since last time come back
  await page.locator('.letter-return').waitFor();
  await page.waitForTimeout(2500); // let them land
  await checkLayout(page, 'letters return');
  await checkLetters(page, POS, 'letters return');
  await shot(page, info, 'letters return');
  await page.locator('.letter-return .icon-button--primary').click();

  // home: the first station choice
  await page.locator('.stations').waitFor();
  await checkLayout(page, 'home');
  await checkLetters(page, POS, 'home');
  await shot(page, info, 'home');

  const rng = seeded(7);
  const seen = new Set<string>();
  let steps = 0;
  let rounds = 0;
  while (!(await visible(page, 'main.done')) && steps++ < MAX_STEPS) {
    if (await visible(page, '.stations')) {
      if (rounds > 0 && !seen.has('choice')) {
        seen.add('choice');
        await checkLayout(page, 'station choice');
        await shot(page, info, 'station choice');
      }
      const stations = page.locator('.stations .station');
      await stations.nth(Math.floor(rng() * (await stations.count()))).click();
      rounds++;
      seen.delete('round');
    } else if (await visible(page, '.break')) {
      if (!seen.has('break')) {
        seen.add('break');
        seen.delete('welcomed');
        await page.waitForTimeout(700); // the new residents are read from the database
        await checkLayout(page, 'break');
        await shot(page, info, 'break');
      }
      // welcome one new resident, then on
      const newcomer = page.locator('.break .newcomer:not(.newcomer--home)');
      if ((await newcomer.count()) && !seen.has('welcomed')) {
        seen.add('welcomed');
        await newcomer.first().click();
        await checkLetters(page, POS, 'break');
      } else await page.locator('.break .icon-button--primary').click();
    } else if (await visible(page, '.exercise-stage')) {
      if (!seen.has('round')) {
        seen.add('round');
        await page.waitForTimeout(300);
        const game = ((await page.locator('.exercise-stage').first().getAttribute('class')) ?? '').replace('exercise-stage', '').trim();
        const where = `round ${rounds}, ${game}${(await visible(page, '.demo-hand, .trace-hand')) ? ' (first-time demo)' : ''}`;
        await checkLayout(page, where);
        await checkLetters(page, POS, where);
        await shot(page, info, where);
      }
      if (!(await playStep(page, rng))) await page.waitForTimeout(150);
    } else {
      await page.waitForTimeout(200);
    }
  }
  expect(steps, 'the day reached its end').toBeLessThan(MAX_STEPS);
  expect(rounds, 'rounds played').toBe(3);

  // end of the day, with the day's treat waiting in a bush
  await page.waitForTimeout(1500);
  await checkLayout(page, 'end of the day');
  await shot(page, info, 'end of the day');
  await expect(page.locator('.treat-button'), 'the treat is offered after a full day').toBeVisible();
  await page.locator('.treat-button').click();
  await page.locator('.exercise-stage').waitFor();
  await page.waitForTimeout(400);
  await checkLayout(page, 'treat: who hides in the bush');
  await checkLetters(page, POS, 'treat: who hides in the bush');
  await shot(page, info, 'treat: who hides in the bush');
  let taps = 0;
  while ((await visible(page, '.exercise-stage')) && taps++ < 300) {
    if (taps === 4) await shot(page, info, 'treat: playing');
    if (!(await playStep(page, rng))) await page.waitForTimeout(150);
  }
  expect(taps, 'the treat ended').toBeLessThan(300);
  await page.locator('main.done').waitFor();
  await expect(page.locator('.treat-button'), 'once a day').toHaveCount(0);

  // the street of letters, and a house with the words found
  await page.locator('main.done .icon-button:not(.icon-button--primary)').click();
  await page.locator('.village').waitFor();
  await page.waitForTimeout(800);
  await checkLayout(page, 'village');
  await checkLetters(page, POS, 'village');
  await shot(page, info, 'village');
  // a house with someone found in it, if any
  const lived = page.locator('.street-house').filter({ has: page.locator('.street-meter span:not([style*="width: 0%"])') });
  await ((await lived.count()) ? lived.first() : page.locator('.street-house').first()).click();
  await page.locator('.house-view').waitFor();
  await page.waitForTimeout(400);
  await checkLayout(page, 'a house');
  await checkLetters(page, POS, 'a house');
  await shot(page, info, 'a house');
  await page.locator('.house-view .icon-button--primary').click();

  // the star shop: an outfit for Αγκαθούλης
  await page.locator('.star-count--shop').click();
  await page.locator('.shop').waitFor();
  await checkLayout(page, 'shop');
  await shot(page, info, 'shop');
  await page.locator('.shop__row').first().locator('.shop-item:not(.shop-item--locked)').first().click();
  await page.waitForTimeout(500);
  await expect(page.locator('.shop .outfit')).toHaveCount(1);
  await shot(page, info, 'shop, after buying');
  await page.locator('.shop .icon-button--primary').click();
  await page.waitForTimeout(600);
  await checkLayout(page, 'village, dressed');
  await shot(page, info, 'village, dressed');

  // home, then the parent's gate and screen
  await page.locator('.village-bar .icon-button').first().click();
  await page.locator('.parent-lock').click();
  const question = await page.locator('label[for="gate-input"]').innerText();
  const [a, b] = (question.match(/\d+/g) ?? []).map(Number);
  await shot(page, info, 'parent gate');
  await page.locator('#gate-input').fill(String(a! * b!));
  await page.locator('.gate-card button[type="submit"]').click();
  await expect(page.locator('html.parent-mode')).toHaveCount(1);
  // not installed in the robot's browser: past the install card to the settings
  const install = page.locator('.parent-card.install button');
  if (await install.count()) await install.click();
  await page.waitForTimeout(800);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect.soft(wide, 'parent screen: wider than the screen by').toBeLessThanOrEqual(1);
  await shot(page, info, 'parent screen', true);

  expect(errors, 'errors on the page').toEqual([]);
});
