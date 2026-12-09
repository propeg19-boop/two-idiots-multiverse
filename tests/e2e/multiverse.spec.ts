import { expect, test, type Page } from '@playwright/test';

async function playTurnInUno(page: Page): Promise<boolean> {
  // Returns true if the hand is still playing, false if completed
  const continueBtn = page.getByTestId('uno-continue-btn');
  if (await continueBtn.isVisible().catch(() => false)) {
    return false;
  }

  // Dismiss any surprise overlay if visible
  const overlayBtn = page.getByTestId('uno-surprise-overlay').getByRole('button', { name: 'Back to Table' });
  if (await overlayBtn.isVisible().catch(() => false)) {
    await overlayBtn.click({ timeout: 500 }).catch(() => undefined);
  }

  // If Discard All top-card picker modal is open, keep Discard All on top
  const keepDiscardTop = page.getByRole('button', { name: 'Keep Discard All On Top' });
  if (await keepDiscardTop.isVisible().catch(() => false)) {
    await keepDiscardTop.click({ timeout: 400 }).catch(() => undefined);
    return true;
  }

  // If color picker or roulette picker is open, pick red
  const pickRed = page.getByTestId('uno-pick-red');
  if (await pickRed.isVisible().catch(() => false)) {
    await pickRed.click();
    return true;
  }

  // Check if it's our turn
  const turnBadge = await page.getByTestId('uno-turn-indicator').textContent();
  if (!turnBadge?.includes('YOUR TURN') && !turnBadge?.includes('PLAY DRAWN CARD')) {
    return true;
  }

  // Call UNO if eligible
  const unoBtn = page.getByTestId('uno-call-btn');
  if (await unoBtn.isVisible().catch(() => false)) {
    await unoBtn.click();
  }

  // Find first playable card (enabled button inside hand)
  const playableCards = page.locator('[data-testid="uno-my-hand"] button:not([disabled])');
  const count = await playableCards.count();
  if (count > 0) {
    await playableCards.first().click({ timeout: 500 }).catch(() => undefined);
    // If that opened a wild color picker or discard-all picker, resolve it
    if (await pickRed.isVisible().catch(() => false)) {
      await pickRed.click({ timeout: 500 }).catch(() => undefined);
    }
    if (await keepDiscardTop.isVisible().catch(() => false)) {
      await keepDiscardTop.click({ timeout: 500 }).catch(() => undefined);
    }
  } else {
    const drawBtn = page.getByTestId('uno-draw-btn');
    if ((await drawBtn.count()) > 0 && (await drawBtn.isEnabled({ timeout: 400 }).catch(() => false))) {
      await drawBtn.click({ timeout: 500 }).catch(() => undefined);
    }
  }
  return true;
}

test('full two-player multiplayer adventure from Lobby to Universe 99 Finale (desktop + mobile)', async ({
  browser,
}) => {
  test.setTimeout(180_000);

  // Desktop context for Host (Leo)
  const hostContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  // Mobile context for Guest (Birthday VIP)
  const guestContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  // Unauthorized 3rd player context
  const intruderContext = await browser.newContext({ viewport: { width: 1024, height: 768 } });

  const hostPage = await hostContext.newPage();
  const guestPage = await guestContext.newPage();
  const intruderPage = await intruderContext.newPage();

  const consoleErrors: string[] = [];
  for (const [label, p] of [
    ['host', hostPage],
    ['guest', guestPage],
  ] as const) {
    // Fulfill external Google Font requests cleanly in offline test environments
    await p.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
      route.fulfill({ status: 200, contentType: 'text/css', body: '' })
    );
    p.on('pageerror', (err) => consoleErrors.push(`[${label} pageerror] ${err.message}`));
    p.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(`[${label} console.error] ${msg.text()}`);
      }
    });
  }

  // 1. Opening & Room Creation
  await hostPage.goto('/');
  await expect(hostPage.getByText('TWO IDIOTS ACROSS THE MULTIVERSE')).toBeVisible();
  // Verify soundtrack starts at opening (Blue Hour), global volume defaults to 25%, and slider updates locally
  await expect(hostPage.locator('html')).toHaveAttribute('data-music-track', 'blue_hour');
  await expect(hostPage.getByTestId('music-volume-pct')).toHaveText('25%');
  await hostPage.getByTestId('music-volume-slider').fill('40');
  await expect(hostPage.getByTestId('music-volume-pct')).toHaveText('40%');
  await hostPage.screenshot({ path: 'test-results/rework-01-opening-desktop.png' });
  await guestPage.goto('/');
  // Guest device keeps its own independent 25% default
  await expect(guestPage.getByTestId('music-mobile-toggle')).toContainText('25%');
  await guestPage.screenshot({ path: 'test-results/rework-01-opening-mobile.png' });

  await hostPage.getByRole('button', { name: 'Create Universe' }).click();
  await hostPage.getByLabel('Detective Callsign').fill('Leo');
  await hostPage.getByRole('button', { name: /Open Precinct/i }).click();

  const caseNumber = (await hostPage.getByTestId('case-number-display').textContent())?.trim() ?? '';
  expect(caseNumber).toHaveLength(8);

  // 2. Guest joins via mobile viewport
  await guestPage.goto('/');
  await guestPage.getByRole('button', { name: 'Join Universe' }).click();
  await guestPage.getByLabel('Confidential Case Number').fill(caseNumber);
  await guestPage.getByLabel('Detective Callsign').fill('Birthday VIP');
  await guestPage.getByRole('button', { name: 'Join Precinct' }).click();

  await expect(guestPage.getByRole('heading', { name: 'PRECINCT 99 BRIEFING ROOM' })).toBeVisible();
  await expect(hostPage.getByRole('heading', { name: 'Birthday VIP' })).toBeVisible();
  await expect(hostPage.locator('html')).toHaveAttribute('data-music-track', 'blue_orangeade');

  // 3. Third player must be rejected
  await intruderPage.goto('/');
  await intruderPage.getByRole('button', { name: 'Join Universe' }).click();
  await intruderPage.getByLabel('Confidential Case Number').fill(caseNumber);
  await intruderPage.getByLabel('Detective Callsign').fill('Scully');
  await intruderPage.getByRole('button', { name: 'Join Precinct' }).click();
  await expect(intruderPage.getByRole('alert')).toContainText(/Third player rejected/i);
  await intruderContext.close();

  console.log('[E2E] Lobby & 3rd player rejection passed');

  // 4. Refresh persistence check in Lobby before readying up
  await guestPage.reload();
  await expect(guestPage.getByTestId('case-number-display')).toHaveText(caseNumber);
  // Mute host music on hostPage and verify guest volume remains independent
  await hostPage.getByTestId('music-mute-btn').click();
  await expect(hostPage.getByTestId('music-volume-pct')).toHaveText('0%');
  await expect(guestPage.getByTestId('music-mobile-toggle')).toContainText('25%');
  // Unmute & reload hostPage to confirm 40% volume preference persisted locally
  await hostPage.getByTestId('music-mute-btn').click();
  await hostPage.reload();
  await expect(hostPage.getByTestId('music-volume-pct')).toHaveText('40%');

  // 5. Ready up -> Intro -> Multiverse Hub
  await hostPage.getByRole('button', { name: /Report for Duty/i }).click();
  await guestPage.getByRole('button', { name: /Report for Duty/i }).click();

  await expect(hostPage.getByText(/INCIDENT BRIEFING/i)).toBeVisible();
  await expect(guestPage.getByText(/INCIDENT BRIEFING/i)).toBeVisible();

  await hostPage.getByRole('button', { name: /Enter Multiverse Hub/i }).click();
  await guestPage.getByRole('button', { name: /Enter Multiverse Hub/i }).click();

  await expect(hostPage.getByTestId('portal-basketball')).toBeEnabled();
  await expect(hostPage.getByTestId('portal-doodle')).toBeDisabled();
  await expect(hostPage.getByTestId('portal-uno')).toBeDisabled();
  await expect(hostPage.getByTestId('portal-finale')).toBeDisabled();
  // Verify living B99 & Harry Potter map props in State 0 (e.g. Cheddar & Lumos/Nox Wand)
  await hostPage.getByTestId('landmark-cheddar').first().click();
  await expect(hostPage.getByTestId('landmark-quote-box')).toContainText(/Cheddar/i);
  await hostPage.getByTestId('landmark-wand').first().click();
  await expect(hostPage.getByTestId('landmark-quote-box')).toContainText(/stars/i);
  await hostPage.screenshot({ path: 'test-results/rework-02-hub-desktop.png' });
  await guestPage.screenshot({ path: 'test-results/rework-02-hub-mobile.png' });

  // Layout overflow gate check on desktop & mobile
  for (const p of [hostPage, guestPage]) {
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);
  }

  // 6. Game 1: Jimmy Jab Basketball
  await expect(hostPage.locator('html')).toHaveAttribute('data-music-track', 'run_away');
  await hostPage.getByTestId('portal-basketball').click();
  await expect(hostPage.locator('html')).toHaveAttribute('data-music-track', 'no_rules');
  await expect(hostPage.getByRole('heading', { name: 'JIMMY JAB BASKETBALL' })).toBeVisible();
  await expect(guestPage.getByRole('heading', { name: 'JIMMY JAB BASKETBALL' })).toBeVisible();

  console.log('[E2E] Entered Basketball');

  for (let step = 0; step < 30; step++) {
    const hostDone = await hostPage.getByTestId('bball-continue-btn').isVisible().catch(() => false);
    const guestDone = await guestPage.getByTestId('bball-continue-btn').isVisible().catch(() => false);
    if (hostDone && guestDone) break;

    for (const p of [hostPage, guestPage]) {
      const skipAnim = p.getByRole('button', { name: 'Skip Animation' });
      if ((await skipAnim.count()) > 0 && (await skipAnim.isVisible().catch(() => false))) {
        await skipAnim.click({ timeout: 400 }).catch(() => undefined);
      }
      const shootBtn = p.getByTestId('bball-keyboard-shoot');
      if ((await shootBtn.count()) > 0 && (await shootBtn.isEnabled({ timeout: 300 }).catch(() => false))) {
        // Vary power slightly between host & guest so tie resolves cleanly in regulation
        const rangeInputs = p.locator('input[type="range"]');
        await rangeInputs.nth(1).fill(p === hostPage ? '72' : '30');
        await shootBtn.click({ timeout: 500 }).catch(() => undefined);
        await p.waitForTimeout(100);
        if ((await skipAnim.count()) > 0 && (await skipAnim.isVisible().catch(() => false))) {
          await skipAnim.click({ timeout: 400 }).catch(() => undefined);
        }
      }
    }
    await hostPage.waitForTimeout(200);
  }

  // Skip any remaining animation on both screens
  for (const p of [hostPage, guestPage]) {
    const skipAnim = p.getByRole('button', { name: 'Skip Animation' });
    if ((await skipAnim.count()) > 0 && (await skipAnim.isVisible().catch(() => false))) {
      await skipAnim.click({ timeout: 400 }).catch(() => undefined);
    }
  }

  await expect(hostPage.getByTestId('bball-continue-btn')).toBeVisible({ timeout: 15_000 });
  await expect(guestPage.getByTestId('bball-continue-btn')).toBeVisible({ timeout: 15_000 });
  await hostPage.getByTestId('bball-continue-btn').click();
  await guestPage.getByTestId('bball-continue-btn').click();
  console.log('[E2E] Basketball completed');

  // Coffee mug puzzle piece 1/3 joins quietly on Map (NO early fullscreen cutscene video!)
  await expect(hostPage.getByTestId('fragment-cutscene-overlay')).toHaveCount(0);
  await expect(hostPage.getByTestId('mug-puzzle-toast')).toContainText(/1\/3/);

  // Verify State 1 map progression unlocked Golden Snitch & Dobby's Sock
  await expect(hostPage.getByTestId('landmark-snitch').first()).toBeVisible();
  await hostPage.getByTestId('landmark-snitch').first().click();
  await expect(hostPage.getByTestId('landmark-quote-box')).toContainText(/150/i);

  // Back in Hub with 1/3 fragments and Doodleverse unlocked
  await expect(hostPage.getByTestId('portal-doodle')).toBeEnabled();

  // 7. Game 2: Doodleverse (Setup Category + Time Limit Together -> 3 rounds)
  await hostPage.getByTestId('portal-doodle').click();
  await expect(hostPage.getByTestId('doodle-cat-b99')).toBeVisible();
  await hostPage.getByTestId('doodle-cat-b99').click();
  await hostPage.getByTestId('doodle-time-30').click();
  await expect(guestPage.getByTestId('doodle-time-30')).toHaveClass(/btn-gold/);
  await hostPage.getByTestId('doodle-start-btn').click();
  await guestPage.getByTestId('doodle-start-btn').click();

  await expect(hostPage.getByTestId('doodle-prompt')).toBeVisible();
  await expect(guestPage.getByTestId('doodle-prompt')).toBeVisible();

  const hostPrompt1 = await hostPage.getByTestId('doodle-prompt').textContent();
  const guestPrompt1 = await guestPage.getByTestId('doodle-prompt').textContent();
  expect(hostPrompt1).toBe(guestPrompt1);

  for (let round = 1; round <= 3; round++) {
    for (const p of [hostPage, guestPage]) {
      const canvas = p.getByTestId('doodle-canvas');
      const box = await canvas.boundingBox();
      if (box) {
        await p.mouse.move(box.x + 40, box.y + 40);
        await p.mouse.down();
        await p.mouse.move(box.x + 120, box.y + 90);
        await p.mouse.up();
      }
      await p.getByTestId('doodle-submit-btn').click();
    }

    await expect(hostPage.getByTestId('doodle-ack-reveal-btn')).toBeVisible();
    await expect(guestPage.getByTestId('doodle-ack-reveal-btn')).toBeVisible();
    await hostPage.getByTestId('doodle-ack-reveal-btn').click();
    await guestPage.getByTestId('doodle-ack-reveal-btn').click();
  }

  // Gallery & Fragment 02
  await expect(hostPage.getByRole('heading', { name: 'PRECINCT 99 SKETCH GALLERY' })).toBeVisible();
  await expect(guestPage.getByTestId('doodle-continue-btn')).toBeVisible();
  await hostPage.getByTestId('doodle-continue-btn').click();
  await guestPage.waitForTimeout(100);
  await guestPage.getByTestId('doodle-continue-btn').click();
  console.log('[E2E] Doodleverse completed');

  await expect(hostPage.getByTestId('portal-uno')).toBeEnabled();

  // 7B. Bonus Mode unlocked after Doodleverse: Live Draw & Guess
  await expect(hostPage.getByTestId('portal-doodle-bonus')).toBeEnabled();
  await hostPage.getByTestId('portal-doodle-bonus').click();
  await hostPage.getByTestId('dg-cat-animals').click();
  await guestPage.getByTestId('dg-cat-animals').click();
  await expect(hostPage.getByTestId('dg-canvas')).toBeVisible();
  await expect(guestPage.getByTestId('dg-canvas')).toBeVisible();

  const hostIsDrawer = await hostPage.getByTestId('dg-secret-word').isVisible().catch(() => false);
  const drawerPage = hostIsDrawer ? hostPage : guestPage;
  const guesserPage = hostIsDrawer ? guestPage : hostPage;
  await expect(drawerPage.getByTestId('dg-secret-word')).toBeVisible();
  await expect(guesserPage.getByTestId('dg-word-hint')).toBeVisible();
  await expect(guesserPage.getByTestId('dg-secret-word')).toHaveCount(0);

  const dgBox = await drawerPage.getByTestId('dg-canvas').boundingBox();
  if (dgBox) {
    await drawerPage.mouse.move(dgBox.x + 60, dgBox.y + 60);
    await drawerPage.mouse.down();
    await drawerPage.mouse.move(dgBox.x + 150, dgBox.y + 120);
    await drawerPage.mouse.up();
  }
  await guesserPage.getByTestId('dg-guess-input').fill('test guess');
  await guesserPage.getByTestId('dg-guess-submit').click();
  await hostPage.getByRole('button', { name: 'Back to Hub' }).click();
  await expect(hostPage.getByTestId('portal-uno')).toBeVisible();

  // 8. Game 3: UNO: No Mercy (verify private hands & complete hand)
  await guestPage.getByTestId('portal-uno').click();
  await expect(hostPage.getByTestId('uno-my-hand')).toBeVisible();
  await expect(guestPage.getByTestId('uno-my-hand')).toBeVisible();

  // Host has 7 cards, Birthday VIP starts with 8 (7 + exclusive Birthday VIP Power card!)
  await expect(hostPage.locator('[data-testid="uno-my-hand"] button')).toHaveCount(7);
  await expect(guestPage.locator('[data-testid="uno-my-hand"] button')).toHaveCount(8);
  await hostPage.screenshot({ path: 'test-results/rework-03-uno-desktop.png' });
  await guestPage.screenshot({ path: 'test-results/rework-03-uno-mobile.png' });

  for (let turn = 0; turn < 140; turn++) {
    const hStill = await playTurnInUno(hostPage);
    const gStill = await playTurnInUno(guestPage);
    if (!hStill && !gStill) break;
    await hostPage.waitForTimeout(30);
  }

  // Dismiss any final surprise overlay before clicking Continue
  for (const p of [hostPage, guestPage]) {
    const closeOverlay = p
      .getByTestId('uno-surprise-overlay')
      .getByRole('button', { name: 'Back to Table' });
    if (await closeOverlay.isVisible().catch(() => false)) {
      await closeOverlay.click({ timeout: 500 }).catch(() => undefined);
    }
  }

  await expect(hostPage.getByTestId('uno-continue-btn')).toBeVisible({ timeout: 15_000 });
  await expect(guestPage.getByTestId('uno-continue-btn')).toBeVisible({ timeout: 15_000 });
  // Birthday VIP must be the winner!
  await expect(guestPage.getByTestId('uno-winner-heading')).toContainText('Birthday VIP');

  await hostPage.getByTestId('uno-continue-btn').click();
  await guestPage.getByTestId('uno-continue-btn').click();
  console.log('[E2E] UNO completed, entering Universe 99');

  // 9. Universe 99 Unlocked! Verify State 3 Map Secrets (Heist Belt + Gina's Disco) before entering
  await expect(hostPage.getByTestId('portal-finale')).toBeEnabled();
  await hostPage.getByTestId('landmark-heist-belt').first().click();
  await expect(hostPage.getByTestId('landmark-quote-box')).toContainText(/AMAZING HUMAN\/GENIUS/i);

  await guestPage.getByTestId('portal-finale').click();
  await expect(guestPage.locator('html')).toHaveAttribute('data-music-track', 'nap_of_a_star', { timeout: 6_000 });

  await expect(guestPage.getByTestId('finale-dialogue-text')).toBeVisible();
  for (let b = 0; b < 5; b++) {
    const nextBtn = guestPage.getByTestId('finale-next-beat-btn');
    if ((await nextBtn.count()) > 0 && (await nextBtn.isVisible().catch(() => false))) {
      await nextBtn.click({ timeout: 500 }).catch(() => undefined);
      await guestPage.waitForTimeout(100);
    }
  }

  // Final piece button triggers fullscreen Coffee Mug cutscene -> reveals letter code popup!
  await expect(guestPage.getByTestId('finale-collect-last-piece-btn')).toBeVisible({ timeout: 10_000 });
  await guestPage.getByTestId('finale-collect-last-piece-btn').click();
  await expect(guestPage.getByTestId('fragment-cutscene-overlay')).toBeVisible({ timeout: 5_000 });
  await expect(guestPage.locator('html')).toHaveAttribute('data-music-track', 'sugar_rush_ride');
  await expect(guestPage.getByTestId('fragment-cutscene-overlay')).toBeHidden({ timeout: 14_000 });

  await expect(guestPage.getByTestId('finale-letter-input')).toBeVisible({ timeout: 10_000 });

  // Wrong code rejected, backup code HELP unlocks finale + renders exact on-screen letter
  await guestPage.getByTestId('finale-letter-input').fill('WRONG');
  await guestPage.getByTestId('finale-unlock-btn').click();
  await expect(guestPage.getByRole('alert')).toBeVisible();

  await guestPage.getByTestId('finale-letter-input').fill('HELP');
  await guestPage.getByTestId('finale-unlock-btn').click();

  await expect(guestPage.getByTestId('finale-backup-letter')).toBeVisible();
  await expect(guestPage.getByTestId('finale-backup-letter')).toContainText(
    'AYOOOO ITS FINALLY YOUR BIRTHDAYYY LEZZZ GOOOOOOO'
  );
  await expect(guestPage.getByTestId('finale-backup-letter')).toContainText(
    'IN THIS UNIVERSE AND EVERY OTHER STUPID UNIVERSE OUT THERE.'
  );
  await expect(hostPage.getByTestId('finale-backup-letter')).toBeVisible();

  await expect(guestPage.getByTestId('finale-birthday-message')).toBeVisible();
  await expect(guestPage.getByTestId('finale-birthday-message')).toContainText(/Always yours, Leo\./i);
  await expect(guestPage.getByText(/Placeholder Memory/i)).toHaveCount(0);
  await expect(hostPage.getByTestId('finale-birthday-message')).toBeVisible();
  await expect(guestPage.getByTestId('finale-video-section')).toBeVisible();
  await expect(guestPage.getByText(/Song Written For You/i)).toHaveCount(0);

  const finaleVideo = guestPage.getByTestId('finale-video-section').locator('video');
  if ((await finaleVideo.count()) > 0) {
    await expect(finaleVideo).toBeVisible();
    await expect
      .poll(
        async () =>
          finaleVideo.evaluate((v: HTMLVideoElement) => ({
            ready: v.readyState >= 1 && v.videoWidth > 0 && Number.isFinite(v.duration) && v.duration > 0,
            src: v.currentSrc,
            err: v.error ? v.error.code : null,
          })),
        { timeout: 10_000 }
      )
      .toMatchObject({ ready: true, err: null });
    const meta = await finaleVideo.evaluate((v: HTMLVideoElement) => ({
      readyState: v.readyState,
      videoWidth: v.videoWidth,
      videoHeight: v.videoHeight,
      duration: v.duration,
      src: v.currentSrc,
    }));
    console.log('[E2E] Finale Video Meta:', JSON.stringify(meta));
    expect(meta.videoWidth).toBeGreaterThan(0);
    expect(meta.duration).toBeGreaterThan(0);

    // If a 2nd edit exists, switch to Edit #2 and verify it also loads & decodes cleanly
    const editTab2 = guestPage.getByTestId('finale-video-tab-1');
    if ((await editTab2.count()) > 0) {
      await editTab2.click();
      await expect
        .poll(
          async () =>
            finaleVideo.evaluate((v: HTMLVideoElement) => ({
              ready:
                v.currentSrc.includes('1208.mp4') &&
                v.readyState >= 1 &&
                v.videoWidth > 0 &&
                Number.isFinite(v.duration) &&
                v.duration > 0,
              src: v.currentSrc,
              err: v.error ? v.error.code : null,
            })),
          { timeout: 10_000 }
        )
        .toMatchObject({ ready: true, err: null });
      const meta2 = await finaleVideo.evaluate((v: HTMLVideoElement) => ({
        readyState: v.readyState,
        videoWidth: v.videoWidth,
        videoHeight: v.videoHeight,
        duration: v.duration,
        src: v.currentSrc,
      }));
      console.log('[E2E] Finale Video #2 Meta:', JSON.stringify(meta2));
      expect(meta2.videoWidth).toBeGreaterThan(0);
      expect(meta2.duration).toBeGreaterThan(0);
    }
  }

  await hostPage.screenshot({ path: 'test-results/rework-04-finale-desktop.png' });
  await guestPage.screenshot({ path: 'test-results/rework-04-finale-mobile.png' });

  // Return to Hub & verify completed level replayability without losing fragments
  await guestPage.getByTestId('finale-replay-hub-btn').click();
  await expect(hostPage.getByTestId('portal-basketball')).toBeEnabled();
  await hostPage.getByTestId('portal-basketball').click();
  await expect(hostPage.getByRole('heading', { name: 'JIMMY JAB BASKETBALL' })).toBeVisible();

  expect(consoleErrors).toEqual([]);

  await hostContext.close();
  await guestContext.close();
});
