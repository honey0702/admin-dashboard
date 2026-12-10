import { expenseTotal, totals } from './finance.js';

export const COMPANION_MESSAGES = {
  loss: [
    { id: 'm01', text: 'Every successful business has difficult days, but never let a bad day make you doubt your dream.' },
    { id: 'm04', text: "Don't measure your journey by one bad month. Great things take time." },
    { id: 'm06', text: "Today's struggle could become tomorrow's success story." },
    { id: 'm07', text: "You started with a dream. Don't let temporary challenges make you forget it." },
    { id: 'm13', text: "Don't give up on something you worked so hard to build." },
    { id: 'm16', text: 'One difficult season cannot define the future of your business.' },
  ],
  lowProfit: [
    { id: 'm02', text: 'Small progress is still progress. Keep moving forward.' },
    { id: 'm08', text: "A slow day doesn't mean a failed business. Tomorrow is another opportunity." },
    { id: 'm11', text: 'Every mistake is a lesson, and every lesson makes your business stronger.' },
    { id: 'm15', text: 'Trust the process, learn from the numbers and keep improving.' },
    { id: 'm18', text: 'You may not see the results today, but consistent effort creates opportunities.' },
  ],
  normal: [
    { id: 'm03', text: "Your business doesn't need to grow every day; it needs someone who refuses to give up." },
    { id: 'm05', text: 'Behind every successful business is someone who kept going when things got difficult.' },
    { id: 'm09', text: "Success isn't built in a day; it's built by showing up every day." },
    { id: 'm12', text: 'Your current situation is not your final destination.' },
    { id: 'm14', text: 'Sometimes the biggest achievement is simply refusing to quit.' },
    { id: 'm19', text: 'Your dream deserves patience, courage and another chance tomorrow.' },
  ],
  goodProfit: [
    { id: 'm10', text: "Be proud of yourself. You're doing something many people only dream about." },
    { id: 'm17', text: 'Celebrate the small wins. They are the foundation of bigger achievements.' },
    { id: 'm20', text: "Keep building, keep learning and never underestimate how far you've come." },
  ],
};

const CATEGORIES = Object.keys(COMPANION_MESSAGES);
const MESSAGE_BY_ID = new Map(Object.values(COMPANION_MESSAGES).flat().map((message) => [message.id, message]));

export function businessDateKey(value, timeZone = 'Asia/Kolkata') {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function previousMonthKey(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const previous = new Date(Date.UTC(year, month - 2, 1));
  return `${previous.getUTCFullYear()}-${String(previous.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function daysInMonth(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function normalizeState(value) {
  const saved = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const seen = Object.fromEntries(CATEGORIES.map((category) => {
    const ids = Array.isArray(saved.seen?.[category]) ? saved.seen[category] : [];
    const validIds = new Set(COMPANION_MESSAGES[category].map(({ id }) => id));
    return [category, [...new Set(ids.filter((id) => validIds.has(id)))]];
  }));
  const validActive = (entry, dateKeyName) => {
    if (!entry || typeof entry !== 'object' || !MESSAGE_BY_ID.has(entry.messageId)) return null;
    if (messageCategory(entry.messageId) !== entry.category || typeof entry[dateKeyName] !== 'string') return null;
    return { ...entry };
  };
  return {
    version: 1,
    seen,
    monthly: validActive(saved.monthly, 'forMonth'),
    daily: validActive(saved.daily, 'date'),
  };
}

function messageCategory(messageId) {
  return CATEGORIES.find((category) => COMPANION_MESSAGES[category].some((message) => message.id === messageId));
}

function chooseMessage(category, state, random) {
  const pool = COMPANION_MESSAGES[category];
  const used = state.seen[category];
  const available = used.length >= pool.length ? pool : pool.filter(({ id }) => !used.includes(id));
  const index = Math.min(available.length - 1, Math.floor(Math.max(0, random()) * available.length));
  const message = available[index];
  const seen = { ...state.seen, [category]: [...(available === pool ? [] : used), message.id] };
  return { message, state: { ...state, seen } };
}

function periodMetrics(sales, expenses, periodKey, timeZone) {
  const matchingSales = (Array.isArray(sales) ? sales : []).filter((sale) =>
    sale.status === 'completed' && businessDateKey(sale.date, timeZone)?.startsWith(periodKey));
  const matchingExpenses = (Array.isArray(expenses) ? expenses : []).filter((expense) =>
    businessDateKey(expense.date, timeZone)?.startsWith(periodKey));
  const hasAmount = (value) => value !== null && value !== undefined
    && String(value).trim() !== '' && Number.isFinite(Number(value));
  const incompleteSales = matchingSales.some((sale) =>
    !hasAmount(sale.gross) || !hasAmount(sale.discount) || !hasAmount(sale.net)
    || !Array.isArray(sale.lines) || sale.lines.length === 0
    || sale.lines.some((line) => !hasAmount(line.qty) || !hasAmount(line.unitCost)));
  const incompleteExpenses = matchingExpenses.some((expense) => !hasAmount(expense.amount));
  if (incompleteSales || incompleteExpenses) return { hasData: false, operatingProfit: null };
  const result = totals(matchingSales);
  return {
    hasData: matchingSales.length > 0 || matchingExpenses.length > 0,
    operatingProfit: result.grossProfit - expenseTotal(matchingExpenses),
  };
}

function monthlyCategory(metrics, target) {
  if (!metrics.hasData) return null;
  if (metrics.operatingProfit < 0) return 'loss';
  if (target == null || target <= 0) return metrics.operatingProfit > 0 ? 'goodProfit' : 'lowProfit';
  if (metrics.operatingProfit < target * 0.5) return 'lowProfit';
  if (metrics.operatingProfit < target) return 'normal';
  return 'goodProfit';
}

function dailyCategory(metrics, target, dayCount) {
  if (!metrics.hasData) return null;
  if (metrics.operatingProfit < 0) return 'loss';
  if (target == null || target <= 0) return null;
  const halfDailyTarget = (target / dayCount) * 0.5;
  return metrics.operatingProfit < halfDailyTarget ? 'lowProfit' : null;
}

function displayed(messageId, category, kind, period, state, changed = false) {
  const message = MESSAGE_BY_ID.get(messageId);
  if (!message) return { message: null, category: null, kind: null, period: null, state, changed: false };
  return { message: message.text, messageId, category, kind, period, state, changed };
}

/** Select at most one message for the current business date and persistable rotation state. */
export function evaluateBusinessCompanion({
  sales,
  expenses,
  breakEvenTarget,
  now = new Date(),
  timeZone = 'Asia/Kolkata',
  savedState,
  random = Math.random,
}) {
  const state = normalizeState(savedState);
  const today = businessDateKey(now, timeZone);
  if (!today) return { message: null, category: null, kind: null, period: null, state, changed: false };
  const currentMonth = today.slice(0, 7);
  const targetValue = breakEvenTarget === null || breakEvenTarget === undefined || breakEvenTarget === ''
    ? null
    : Number(breakEvenTarget);
  const target = Number.isFinite(targetValue) && targetValue >= 0 ? targetValue : null;

  if (state.monthly?.forMonth === currentMonth && state.monthly.displayDate === today) {
    return displayed(state.monthly.messageId, state.monthly.category, 'monthly', state.monthly.closedMonth, state);
  }

  if (state.monthly?.forMonth !== currentMonth) {
    const closedMonth = previousMonthKey(currentMonth);
    const metrics = periodMetrics(sales, expenses, closedMonth, timeZone);
    const category = monthlyCategory(metrics, target);
    if (category) {
      const selection = chooseMessage(category, state, random);
      const nextState = {
        ...selection.state,
        monthly: { forMonth: currentMonth, closedMonth, displayDate: today, category, messageId: selection.message.id },
      };
      return displayed(selection.message.id, category, 'monthly', closedMonth, nextState, true);
    }
  }

  const metrics = periodMetrics(sales, expenses, today, timeZone);
  const category = dailyCategory(metrics, target, daysInMonth(currentMonth));
  if (!category) return { message: null, category: null, kind: null, period: null, state, changed: false };
  if (state.daily?.date === today && state.daily.category === category) {
    return displayed(state.daily.messageId, category, 'daily', today, state);
  }

  const selection = chooseMessage(category, state, random);
  const nextState = { ...selection.state, daily: { date: today, category, messageId: selection.message.id } };
  return displayed(selection.message.id, category, 'daily', today, nextState, true);
}
