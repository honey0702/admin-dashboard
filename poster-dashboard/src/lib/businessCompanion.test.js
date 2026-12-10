import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPANION_MESSAGES,
  businessDateKey,
  daysInMonth,
  evaluateBusinessCompanion,
  previousMonthKey,
} from './businessCompanion.js';

const timeZone = 'Asia/Kolkata';
const target = 1000;
const monthNow = new Date('2027-01-15T12:00:00+05:30');

function sale(date, net, cogs = 0) {
  return {
    status: 'completed', date, gross: net, discount: 0, net, payment: 'Cash',
    lines: [{ qty: 1, unitCost: cogs }],
  };
}

function expense(date, amount) {
  return { date, amount };
}

function operatingProfitRows(monthKey, profit) {
  const date = `${monthKey}-15T12:00:00+05:30`;
  if (profit < 0) return { sales: [sale(date, 100, 100)], expenses: [expense(date, -profit)] };
  const net = Math.max(100, profit);
  return { sales: [sale(date, net, net - profit)], expenses: [] };
}

function evaluateClosedMonth(profit, options = {}) {
  const rows = operatingProfitRows('2026-12', profit);
  return evaluateBusinessCompanion({
    ...rows,
    breakEvenTarget: target,
    now: monthNow,
    timeZone,
    random: () => 0,
    ...options,
  });
}

test('includes all 20 supplied messages exactly once', () => {
  const messages = Object.values(COMPANION_MESSAGES).flat();
  assert.equal(messages.length, 20);
  assert.equal(new Set(messages.map(({ id }) => id)).size, 20);
});

test('classifies a completed month at a loss as loss', () => {
  const result = evaluateClosedMonth(-100);
  assert.equal(result.category, 'loss');
  assert.equal(result.kind, 'monthly');
  assert.equal(result.period, '2026-12');
});

test('classifies zero and very low completed-month profit as low profit', () => {
  assert.equal(evaluateClosedMonth(0).category, 'lowProfit');
  assert.equal(evaluateClosedMonth(400).category, 'lowProfit');
});

test('classifies normal and good completed-month profit against the configured target', () => {
  assert.equal(evaluateClosedMonth(700).category, 'normal');
  assert.equal(evaluateClosedMonth(1000).category, 'goodProfit');
});

test('does not infer zero profit when the period has no financial records', () => {
  const result = evaluateBusinessCompanion({
    sales: [], expenses: [], breakEvenTarget: target, now: monthNow, timeZone,
  });
  assert.equal(result.message, null);
  assert.equal(result.changed, false);
});

test('does not calculate profit when a matching sale lacks cost data', () => {
  const incomplete = sale('2026-12-15T12:00:00+05:30', 900);
  incomplete.lines = [{ qty: 1, unitPrice: 900 }];
  const result = evaluateBusinessCompanion({
    sales: [incomplete], expenses: [], breakEvenTarget: target, now: monthNow, timeZone,
  });
  assert.equal(result.message, null);
  assert.equal(result.changed, false);
});

test('does not evaluate the incomplete current month as a monthly result', () => {
  const result = evaluateBusinessCompanion({
    sales: [sale('2027-01-15T12:00:00+05:30', 600)],
    expenses: [],
    breakEvenTarget: 31000,
    now: new Date('2027-01-15T12:00:00+05:30'),
    timeZone,
  });
  assert.equal(result.message, null);
  assert.equal(result.changed, false);
});

test('daily loss and significant under-target profit can show a message', () => {
  const now = new Date('2027-01-15T12:00:00+05:30');
  const loss = evaluateBusinessCompanion({
    sales: [], expenses: [expense('2027-01-15T12:00:00+05:30', 80)],
    breakEvenTarget: 31000, now, timeZone, random: () => 0,
  });
  const low = evaluateBusinessCompanion({
    sales: [sale('2027-01-15T12:00:00+05:30', 400)], expenses: [],
    breakEvenTarget: 31000, now, timeZone, random: () => 0,
  });
  assert.equal(loss.category, 'loss');
  assert.equal(loss.kind, 'daily');
  assert.equal(low.category, 'lowProfit');
  assert.equal(low.kind, 'daily');
});

test('does not trigger on a minor daily dip above half the expected daily target', () => {
  const result = evaluateBusinessCompanion({
    sales: [sale('2027-01-15T12:00:00+05:30', 600)], expenses: [],
    breakEvenTarget: 31000, now: new Date('2027-01-15T12:00:00+05:30'), timeZone,
  });
  assert.equal(result.message, null);
  assert.equal(result.changed, false);
});

test('uses the business timezone for a December-to-January rollover', () => {
  assert.equal(businessDateKey('2026-12-31T19:00:00Z', timeZone), '2027-01-01');
  assert.equal(previousMonthKey('2027-01'), '2026-12');
  assert.equal(daysInMonth('2027-01'), 31);

  const result = evaluateBusinessCompanion({
    sales: [sale('2026-12-31T17:30:00Z', 1500)],
    expenses: [expense('2026-12-31T19:00:00Z', 500)],
    breakEvenTarget: 1000,
    now: new Date('2027-01-01T00:10:00Z'),
    timeZone,
    random: () => 0,
  });
  assert.equal(result.kind, 'monthly');
  assert.equal(result.period, '2026-12');
  assert.equal(result.category, 'goodProfit');
});

test('keeps one monthly message stable when the owner opens the dashboard repeatedly', () => {
  const first = evaluateClosedMonth(700);
  const second = evaluateClosedMonth(700, { savedState: first.state });
  assert.equal(first.changed, true);
  assert.equal(second.changed, false);
  assert.equal(second.messageId, first.messageId);
  assert.deepEqual(second.state.seen.normal, [first.messageId]);

  const laterDate = evaluateClosedMonth(700, {
    now: new Date('2027-01-16T12:00:00+05:30'),
    savedState: first.state,
  });
  assert.equal(laterDate.message, null);
  assert.equal(laterDate.changed, false);
});

test('cycles through every message in a category before allowing a repeat', () => {
  let state;
  const selected = [];
  for (let index = 0; index < 6; index += 1) {
    const month = new Date(Date.UTC(2027, index, 15, 12));
    const currentMonth = `${month.getUTCFullYear()}-${String(month.getUTCMonth() + 1).padStart(2, '0')}`;
    const closedMonth = previousMonthKey(currentMonth);
    const rows = operatingProfitRows(closedMonth, 100);
    const result = evaluateBusinessCompanion({
      ...rows,
      breakEvenTarget: target,
      now: month,
      timeZone,
      savedState: state,
      random: () => 0,
    });
    selected.push(result.messageId);
    state = result.state;
  }
  assert.equal(new Set(selected.slice(0, 5)).size, 5);
  assert.equal(selected[5], selected[0]);
});
