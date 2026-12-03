function text(value, max = 500) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function positiveNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

module.exports = { text, positiveNumber };
