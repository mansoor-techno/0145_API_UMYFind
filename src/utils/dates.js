// The campus time zone. The database stores moments in UTC (TIMESTAMPTZ).
const TIME_ZONE = 'Asia/Jakarta';

const dateTimeFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

// Date -> "2026-12-29 14:30:00"
const toLocalDateTime = (date) => dateTimeFormat.format(date);

// "2026-12-29"
const todayString = () => toLocalDateTime(new Date()).slice(0, 10);

module.exports = { TIME_ZONE, toLocalDateTime, todayString };
