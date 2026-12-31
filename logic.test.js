const test = require('node:test'), assert = require('node:assert');
const L = require('./logic.js');

test('email checks', () => {
  const s = e => L.checkEmail(e).status;
  assert.equal(s('hello@shop.com'), 'valid');
  assert.equal(s(''), 'missing');
  for (const bad of ['hello@shop', 'a b@shop.com', 'hello@@shop.com', 'x@gmial.com', 'x@mailinator.com', 'no-reply@shop.com', '.a@shop.com'])
    assert.equal(s(bad), 'invalid', bad);
});
test('duplicates merge by email, phone or name and fill gaps', () => {
  const r = L.mergeLeads([{ name: 'A Shop', city: 'Austin', phone: '+1 512-555-0101' }], [
    { name: 'Other name', phone: '(512) 555-0101', email: 'a@shop.com' },
    { name: 'New', email: 'A@SHOP.com' }, { name: 'a shop', city: 'austin' }, { name: 'B Shop', city: 'Austin' }]);
  assert.equal(r.duplicates, 3); assert.equal(r.added, 1); assert.equal(r.leads[0].email, 'a@shop.com');
});
test('classification', () => {
  assert.equal(L.classify({ name: 'Lotus Yoga Supply' }).fit, 'high');
  assert.equal(L.classify({ name: 'Corner Gifts' }).fit, 'medium');
  assert.equal(L.classify({ name: 'Jamie Rowe', email: 'jamie@gmail.com' }).type, 'individual');
});
test('typo of a free mail domain is not a business', () => assert.equal(L.classify({ name: 'Jamie Rowe', email: 'j@gmial.com' }).type, 'individual'));
test('CSV round trip, quotes and formula guard', () => {
  const csv = L.toCSV([{ name: 'A, "B"\nC', email: '=1+1', phone: '+1 512' }], ['name', 'email', 'phone']);
  const [r] = L.parseCSV(csv);
  assert.equal(r.name, 'A, "B"\nC'); assert.equal(r.email, "'=1+1"); assert.equal(r.phone, '+1 512');
  assert.equal(L.parseCSV('Company,Email ID\nX,x@y.com')[0].name, 'X');
});
test('email message carries the PDF and blocks header injection', () => {
  const bytes = new Uint8Array(20000).map((_, i) => i % 256);
  const m = L.buildMime({ to: 'a@b.com\r\nBcc: z@z.com', subject: 'नमस्ते', body: 'Hi', file: { name: 'c.pdf', bytes } });
  assert.ok(!/^Bcc:/m.test(m));
  const part = m.split('filename="c.pdf"\r\n\r\n')[1].split('\r\n--')[0].replace(/\s/g, '');
  assert.deepEqual(new Uint8Array(Buffer.from(part, 'base64')), bytes);
});
test('map results become leads', () => {
  const [l] = L.fromOverpass({ elements: [{ type: 'node', id: 1, tags: { name: 'X', shop: 'interior_decoration', 'contact:phone': '1;2' } }] }, 'Houston');
  assert.equal(l.phone, '1'); assert.equal(l.category, 'interior decoration');
});
