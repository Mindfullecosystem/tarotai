import test from "node:test";
import assert from "node:assert/strict";
import {
  ALL_CATALOG_PLANS,
  ASYNC_READING_PLAN,
  DIGITAL_PASS_PLAN,
  LIVE_SESSION_PLAN,
  ORACLE_WRITTEN_COURTESY_MAX_TURNS,
  PHYSICAL_DECK_BUNDLE_PLAN,
  PHYSICAL_DECK_SOLO_PLAN,
  VOICE_TRIAL_MAX_SECONDS,
  applyCompletedSpread,
  applyEmailUnlock,
  applyOracleWrittenTurnUsed,
  applyPassActivation,
  applyVoiceSecondsUsed,
  createInitialAccessQuotaState,
  evaluateSpreadAccess,
  evaluateVoiceOracleAccess,
  formatDurationMmSs,
  formatEuroPrice,
  getLunarHalfCycleKey,
  isValidEmail,
  mergeServerPassStatus,
} from "./accessQuota";

test("pricing ladder matches exact approved commercial tiers", () => {
  assert.equal(ALL_CATALOG_PLANS.length, 5);
  assert.equal(DIGITAL_PASS_PLAN.price, 9.9);
  assert.equal(ASYNC_READING_PLAN.price, 19.0);
  assert.equal(LIVE_SESSION_PLAN.price, 45.0);
  assert.equal(PHYSICAL_DECK_SOLO_PLAN.price, 39.0);
  assert.equal(PHYSICAL_DECK_BUNDLE_PLAN.price, 69.0);
  assert.equal(formatEuroPrice(9.9), "9,90 €");
  assert.equal(formatEuroPrice(45), "45,00 €");
});

test("deep spread flow: 1st free -> needs email -> 2nd free with email -> needs pass in same lunation -> 1 free in next lunar half-cycle (~15 days)", () => {
  const initialDay = new Date(2026, 9, 30, 12, 0, 0); // Oct 30, 2026
  const fiveDaysLaterSameLunation = new Date(2026, 10, 4, 12, 0, 0); // Nov 4, 2026
  const sixteenDaysLaterNextLunation = new Date(2026, 10, 16, 12, 0, 0); // Nov 16, 2026

  let state = createInitialAccessQuotaState();

  // 1. Visitor gets 1st 3-card spread free
  const firstCheck = evaluateSpreadAccess(state, 3, initialDay);
  assert.equal(firstCheck.allowed, true);
  assert.equal(firstCheck.reason, "welcome_free");

  state = applyCompletedSpread(state, 3, initialDay);

  // 2. Visitor attempting 2nd 3-card spread must unlock with email
  const secondCheckNoEmail = evaluateSpreadAccess(state, 3, initialDay);
  assert.equal(secondCheckNoEmail.allowed, false);
  assert.equal(secondCheckNoEmail.reason, "needs_email");
  assert.equal(secondCheckNoEmail.canSwitchToFreeDailySingle, true);

  // 1-card quick spread ("Consejo") is still free today!
  const singleCardCheck = evaluateSpreadAccess(state, 1, initialDay);
  assert.equal(singleCardCheck.allowed, true);
  assert.equal(singleCardCheck.reason, "free_daily_single");

  // 3. Visitor unlocks with valid email -> 2nd deep spread immediately unlocked
  state = applyEmailUnlock(state, "Luna@Arcana.es", "Luna", initialDay);
  assert.equal(state.memberEmail, "luna@arcana.es");
  assert.equal(
    state.emailUnlockedCycleKey,
    getLunarHalfCycleKey(initialDay)
  );

  const secondCheckWithEmail = evaluateSpreadAccess(state, 3, initialDay);
  assert.equal(secondCheckWithEmail.allowed, true);
  assert.equal(secondCheckWithEmail.reason, "email_bonus");

  state = applyCompletedSpread(state, 3, initialDay);

  // 4. Attempting 3rd deep spread in the same lunar half-cycle (or 5 days later) prompts Pass
  const thirdCheckSameCycle = evaluateSpreadAccess(
    state,
    3,
    fiveDaysLaterSameLunation
  );
  assert.equal(thirdCheckSameCycle.allowed, false);
  assert.equal(thirdCheckSameCycle.reason, "needs_pass");
  assert.ok(
    thirdCheckSameCycle.nextResetLabel?.includes("Luna"),
    "Expected nextResetLabel to mention Luna Nueva / Luna Llena"
  );

  // 5. Next lunar half-cycle (~15 days later) grants 1 fortnightly free deep spread
  const nextCycleFirst = evaluateSpreadAccess(
    state,
    3,
    sixteenDaysLaterNextLunation
  );
  assert.equal(nextCycleFirst.allowed, true);
  assert.equal(nextCycleFirst.reason, "lunar_fortnight_free");

  state = applyCompletedSpread(state, 3, sixteenDaysLaterNextLunation);
  const nextCycleSecond = evaluateSpreadAccess(
    state,
    3,
    sixteenDaysLaterNextLunation
  );
  assert.equal(nextCycleSecond.allowed, false);
  assert.equal(nextCycleSecond.reason, "needs_pass");
});

test("mergeServerPassStatus restores active pass across devices without shortening longer local expiry", () => {
  const now = new Date(2026, 9, 30, 12, 0, 0);
  const expiresIn20Days = new Date(now.getTime() + 20 * 86400000).toISOString();
  const base = createInitialAccessQuotaState();

  const restored = mergeServerPassStatus(
    base,
    {
      email: "  Elena.Consultante@Ejemplo.es ",
      name: "Clara",
      expiresAtIso: expiresIn20Days,
    },
    now
  );
  assert.equal(restored.memberEmail, "elena.consultante@ejemplo.es");
  assert.equal(restored.memberName, "Clara");
  assert.equal(evaluateSpreadAccess(restored, 3, now).reason, "pass_active");
  assert.equal(evaluateVoiceOracleAccess(restored, now).hasPass, true);
});

test("single-card daily spread resets on the next calendar day", () => {
  const day1 = new Date(2026, 9, 30, 10, 0, 0);
  const day2 = new Date(2026, 9, 31, 9, 0, 0);

  let state = createInitialAccessQuotaState();
  assert.equal(evaluateSpreadAccess(state, 1, day1).allowed, true);

  state = applyCompletedSpread(state, 1, day1);
  const exhausted = evaluateSpreadAccess(state, 1, day1);
  assert.equal(exhausted.allowed, false);
  assert.equal(exhausted.reason, "daily_single_exhausted");

  const nextMorning = evaluateSpreadAccess(state, 1, day2);
  assert.equal(nextMorning.allowed, true);
  assert.equal(nextMorning.reason, "free_daily_single");
});

test("voice oracle 2-minute trial and written courtesy turns respect limits and Digital Pass", () => {
  const now = new Date(2026, 9, 30, 12, 0, 0);
  let state = createInitialAccessQuotaState();

  const initialVoice = evaluateVoiceOracleAccess(state, now);
  assert.equal(initialVoice.canStartLiveVoice, true);
  assert.equal(initialVoice.remainingVoiceSeconds, VOICE_TRIAL_MAX_SECONDS);
  assert.equal(initialVoice.remainingVoiceFormatted, "02:00");
  assert.equal(
    initialVoice.remainingWrittenTurns,
    ORACLE_WRITTEN_COURTESY_MAX_TURNS
  );

  // Consume all 120 seconds of live voice trial
  state = applyVoiceSecondsUsed(state, 120, now);
  const afterVoice = evaluateVoiceOracleAccess(state, now);
  assert.equal(afterVoice.canStartLiveVoice, false);
  assert.equal(afterVoice.remainingVoiceSeconds, 0);
  assert.equal(afterVoice.canSendWrittenTurn, true);

  // Consume 3 written courtesy turns
  for (let i = 0; i < ORACLE_WRITTEN_COURTESY_MAX_TURNS; i++) {
    state = applyOracleWrittenTurnUsed(state, now);
  }
  const allExhausted = evaluateVoiceOracleAccess(state, now);
  assert.equal(allExhausted.canSendWrittenTurn, false);

  // Activating Digital Pass unlocks unlimited spreads and unlimited voice
  state = applyPassActivation(state, { email: "clara@ejemplo.es" }, now);
  const withPass = evaluateVoiceOracleAccess(state, now);
  assert.equal(withPass.hasPass, true);
  assert.equal(withPass.canStartLiveVoice, true);
  assert.equal(withPass.canSendWrittenTurn, true);
  assert.equal(evaluateSpreadAccess(state, 3, now).allowed, true);
  assert.equal(evaluateSpreadAccess(state, 3, now).reason, "pass_active");
});

test("email validation and duration formatting handle edge cases", () => {
  assert.equal(isValidEmail(""), false);
  assert.equal(isValidEmail("invalido@"), false);
  assert.equal(isValidEmail("lector@nuestrasenda.com"), true);
  assert.equal(formatDurationMmSs(75), "01:15");
  assert.equal(formatDurationMmSs(0), "00:00");
});
