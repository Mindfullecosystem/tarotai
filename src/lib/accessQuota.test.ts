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
  getIsoWeekKey,
  isValidEmail,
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

test("deep spread flow: 1st free -> needs email -> 2nd free with email -> needs pass -> 1 free next week", () => {
  const fridayWeek44 = new Date(2026, 9, 30, 12, 0, 0); // Oct 30, 2026
  const nextWeek45 = new Date(2026, 10, 4, 12, 0, 0); // Nov 4, 2026

  let state = createInitialAccessQuotaState();

  // 1. Visitor gets 1st 3-card spread free
  const firstCheck = evaluateSpreadAccess(state, 3, fridayWeek44);
  assert.equal(firstCheck.allowed, true);
  assert.equal(firstCheck.reason, "welcome_free");

  state = applyCompletedSpread(state, 3, fridayWeek44);

  // 2. Visitor attempting 2nd 3-card spread must unlock with email
  const secondCheckNoEmail = evaluateSpreadAccess(state, 3, fridayWeek44);
  assert.equal(secondCheckNoEmail.allowed, false);
  assert.equal(secondCheckNoEmail.reason, "needs_email");
  assert.equal(secondCheckNoEmail.canSwitchToFreeDailySingle, true);

  // 1-card quick spread ("Consejo") is still free today!
  const singleCardCheck = evaluateSpreadAccess(state, 1, fridayWeek44);
  assert.equal(singleCardCheck.allowed, true);
  assert.equal(singleCardCheck.reason, "free_daily_single");

  // 3. Visitor unlocks with valid email -> 2nd deep spread immediately unlocked
  state = applyEmailUnlock(state, "Luna@Arcana.es", "Luna", fridayWeek44);
  assert.equal(state.memberEmail, "luna@arcana.es");
  assert.equal(state.emailUnlockedWeekKey, getIsoWeekKey(fridayWeek44));

  const secondCheckWithEmail = evaluateSpreadAccess(state, 3, fridayWeek44);
  assert.equal(secondCheckWithEmail.allowed, true);
  assert.equal(secondCheckWithEmail.reason, "email_bonus");

  state = applyCompletedSpread(state, 3, fridayWeek44);

  // 4. Attempting 3rd deep spread in the same week prompts Digital Pass / Elena
  const thirdCheckSameWeek = evaluateSpreadAccess(state, 3, fridayWeek44);
  assert.equal(thirdCheckSameWeek.allowed, false);
  assert.equal(thirdCheckSameWeek.reason, "needs_pass");

  // 5. Next ISO week grants 1 weekly free deep spread to Círculo Lunar member
  const nextWeekFirst = evaluateSpreadAccess(state, 3, nextWeek45);
  assert.equal(nextWeekFirst.allowed, true);
  assert.equal(nextWeekFirst.reason, "weekly_member_free");

  state = applyCompletedSpread(state, 3, nextWeek45);
  const nextWeekSecond = evaluateSpreadAccess(state, 3, nextWeek45);
  assert.equal(nextWeekSecond.allowed, false);
  assert.equal(nextWeekSecond.reason, "needs_pass");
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
