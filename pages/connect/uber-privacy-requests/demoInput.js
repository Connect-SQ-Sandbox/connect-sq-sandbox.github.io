export const MAX_MEMBERSHIP_CHECK_COUNT = 1000;

export function normalizeMobilePhone(value = '') {
  let number = String(value).replace(/\D/g, '');
  if (number.startsWith('82')) number = number.slice(2);
  if (number.startsWith('1')) number = '0' + number;
  return /^01\d{8,9}$/.test(number) ? number : null;
}

function readColumns(line) {
  if (line.includes('\t')) return line.split('\t').map(cell => cell.trim());
  if (line.includes(',')) {
    const cells = line.match(/("(?:[^"]|"")*"|[^,]+|(?<=,)(?=,))/g) || [];
    if (line.startsWith(',')) cells.unshift('');
    return cells.map(cell => cell.trim().replace(/^"(.*)"$/, '$1').replace(/""/g, '"'));
  }
  const nameFirst = line.match(/^(\D+?)\s*([+\d(][\d\s().+-]*)$/);
  if (nameFirst) return [nameFirst[1].trim(), nameFirst[2]];
  const phoneFirst = line.match(/^([+\d(][\d\s().+-]*)\s+(\D.+)$/);
  if (phoneFirst) return [phoneFirst[1], phoneFirst[2].trim()];
  return [line, ''];
}

export function parseMembershipInput(input) {
  const lines = input.trim().split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const records = [];
  for (const [index, line] of lines.entries()) {
    let [name = '', phone = ''] = readColumns(line);
    if (!index && /^(이름|성명|name|phone|전화번호|휴대전화번호)$/i.test(name) && !/\d/.test(phone)) continue;
    if (normalizeMobilePhone(name) && !normalizeMobilePhone(phone)) [name, phone] = [phone, name];
    records.push({ name, phone });
  }
  return records;
}

export function findOverusedPhoneLines(records) {
  const lines = new Map();
  records.forEach(({ phone }, index) => {
    const normalized = normalizeMobilePhone(phone);
    if (!normalized) return;
    if (!lines.has(normalized)) lines.set(normalized, []);
    lines.get(normalized).push(index + 1);
  });
  return [...lines.values()].filter(group => group.length > 3).flat();
}
