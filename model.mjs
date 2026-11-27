const maxCents = 99_999_999_999;

export function parseAmount(raw) {
  const value = raw.trim().replace(/[０-９．]/g, (character) =>
    String.fromCharCode(character.charCodeAt(0) - 0xfee0));
  if (!value) return { error: '请输入金额。' };
  if (!/^(?:[0-9]+(?:\.[0-9]{0,2})?|\.[0-9]{1,2})$/.test(value)) {
    return { error: '请输入非负金额，最多保留两位小数。' };
  }
  const [whole, fraction = ''] = value.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!isAmount(cents)) return { error: '金额不能超过 999,999,999.99 元。' };
  return { cents };
}

export function isAmount(cents) {
  return Number.isSafeInteger(cents) && cents >= 0 && cents <= maxCents;
}

export function amountInput(cents) {
  return (cents / 100).toFixed(2);
}

const formatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function money(cents, signed = false) {
  const sign = cents < 0 ? '−' : signed && cents > 0 ? '+' : '';
  return sign + '¥' + formatter.format(Math.abs(cents) / 100);
}

export function calculate({ planned, actual, discount }) {
  const difference = actual - planned;
  const state = difference > 0 ? '多支出' : difference < 0 ? '少支出' : '与计划持平';
  return { planned, actual, discount, difference, state };
}
