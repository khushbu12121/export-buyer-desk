// Pure functions: no page access, so they can be tested with `node --test`.
const FREE = new Set(['gmail.com','yahoo.com','hotmail.com','outlook.com','icloud.com','aol.com','proton.me','mail.example']);
const THROWAWAY = new Set(['mailinator.com','tempmail.com','10minutemail.com','guerrillamail.com','yopmail.com']);
const TYPOS = {'gmial.com':'gmail.com','gmai.com':'gmail.com','gamil.com':'gmail.com','yaho.com':'yahoo.com','hotmial.com':'hotmail.com','outlok.com':'outlook.com'};
const TRADE = /\b(import\w*|wholesal\w*|distribut\w*|trading|supply|supplies)\b/i;
const NICHE = /\b(sound|singing|bowls?|yoga|meditation|wellness|healing|zen|spa|esoteric|new.?age|crystal\w*)\b/i;
const SHOP = /\b(shop|store|showroom|gallery|decor|gifts?|home|interiors?|interior.decoration|furniture|studio|co|company|llc|inc|boutique|market|emporium|lighting|imports?)\b/i;

const clean = s => String(s ?? '').trim();
const domainOf = e => clean(e).toLowerCase().split('@')[1] || '';

function checkEmail(raw) {
  const e = clean(raw).toLowerCase().replace(/^mailto:/, '');
  if (!e) return { status: 'missing', why: 'No email found' };
  if (!/^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(e) || e.length > 254)
    return { status: 'invalid', why: 'Wrong format' };
  const d = domainOf(e);
  if (TYPOS[d]) return { status: 'invalid', why: `Typo, maybe ${TYPOS[d]}` };
  if (THROWAWAY.has(d)) return { status: 'invalid', why: 'Throwaway address' };
  if (/^(no-?reply|do-?not-?reply)@/.test(e)) return { status: 'invalid', why: 'Nobody reads this inbox' };
  return { status: 'valid', why: 'Format is correct' };
}

const phoneKey = p => { const d = clean(p).split(/[;,]/)[0].replace(/\D/g, ''); return d.length >= 7 ? d.slice(-10) : ''; };
const nameKey = l => (clean(l.name) + '|' + clean(l.city)).toLowerCase().replace(/[^\p{L}\p{N}|]/gu, '');
const keysOf = l => [
  clean(l.email) && 'e:' + clean(l.email).toLowerCase(),
  phoneKey(l.phone) && 'p:' + phoneKey(l.phone),
  clean(l.name) && 'n:' + nameKey(l)
].filter(Boolean);

// Adds `incoming` to `existing`. A repeat fills gaps in the first record instead of adding a row.
function mergeLeads(existing, incoming) {
  const leads = existing.map(l => ({ ...l })), seen = new Map();
  leads.forEach(l => keysOf(l).forEach(k => seen.set(k, l)));
  let added = 0, duplicates = 0;
  for (const l of incoming) {
    const hit = keysOf(l).map(k => seen.get(k)).find(Boolean);
    const row = hit || { ...l };
    if (hit) {
      duplicates++;
      for (const f of ['email', 'phone', 'website', 'contact', 'category', 'city']) if (!clean(hit[f]) && clean(l[f])) hit[f] = l[f];
    } else { leads.push(row); added++; }
    keysOf(row).forEach(k => seen.set(k, row));
  }
  return { leads, added, duplicates };
}

function classify(l) {
  const text = [l.name, l.category].map(clean).join(' '), d = domainOf(l.email);
  const ownDomain = d && !FREE.has(d) && !TYPOS[d];
  const trade = TRADE.test(text), niche = NICHE.test(text), shop = SHOP.test(text);
  const business = trade || shop || !!clean(l.website) || ownDomain;
  if (!business) return { type: 'individual', fit: 'low', why: 'No shop name or website' };
  const fit = trade || niche ? 'high' : /decor|gift|interior/i.test(text) ? 'medium' : 'low';
  const why = trade ? 'Buys in bulk' : niche ? 'Sells wellness or sound items' : fit === 'medium' ? 'Sells decor or gifts' : 'Business, but not a clear match';
  return { type: 'business', fit, why };
}

function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head = [], ...body] = rows.filter(r => r.some(c => c.trim()));
  const alias = { company: 'name', 'company name': 'name', business: 'name', 'email id': 'email', 'e-mail': 'email', 'contact number': 'phone', mobile: 'phone', url: 'website', person: 'contact', 'contact name': 'contact', type: 'category' };
  const cols = head.map(h => { const k = h.trim().toLowerCase(); return alias[k] || k; });
  return body.map(r => Object.fromEntries(cols.map((c, i) => [c, clean(r[i])]))).filter(l => l.name || l.email);
}

// A leading = + - @ would run as a formula in Excel, so it gets an apostrophe.
const csvCell = v => { let s = clean(v); if (/^[=+\-@]/.test(s) && !/^\+[\d\s().-]+$/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const toCSV = (rows, cols) => [cols.join(','), ...rows.map(r => cols.map(c => csvCell(r[c])).join(','))].join('\r\n');

const fill = (t, l, s) => t.replace(/\{(\w+)\}/g, (m, k) => ({
  company: l.name, contact: clean(l.contact) || 'there', city: clean(l.city) || 'your city',
  product: s.product, sender: s.sender, my_company: s.company
})[k] ?? m);

const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 8190) s += btoa(String.fromCharCode(...bytes.subarray(i, i + 8190))); return s; };
const utf8 = s => b64(new TextEncoder().encode(s));
const wrap = s => s.replace(/.{1,76}/g, '$&\r\n').trimEnd();
const header = s => clean(s).replace(/[\r\n]+/g, ' ');

function buildMime({ to, subject, body, file }) {
  const cut = 'desk_' + Math.random().toString(36).slice(2);
  const top = [`To: ${header(to)}`, `Subject: =?UTF-8?B?${utf8(header(subject))}?=`, 'X-Unsent: 1', 'MIME-Version: 1.0'];
  const text = ['Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', wrap(utf8(body))];
  if (!file) return [...top, ...text].join('\r\n');
  const name = header(file.name).replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '');
  return [...top, `Content-Type: multipart/mixed; boundary="${cut}"`, '', `--${cut}`, ...text, `--${cut}`,
    `Content-Type: application/pdf; name="${name}"`, 'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="${name}"`, '', wrap(b64(file.bytes)), `--${cut}--`, ''].join('\r\n');
}

const overpassQuery = (lat, lon, km, shops) =>
  `[out:json][timeout:25];nwr["shop"~"^(${shops})$"]["name"](around:${km * 1000},${lat},${lon});out center tags 200;`;

const fromOverpass = (json, city) => (json.elements || []).map(({ type, id, tags: t = {} }) => ({
  name: t.name, email: (t.email || t['contact:email'] || '').split(';')[0].trim(),
  phone: (t.phone || t['contact:phone'] || '').split(';')[0].trim(),
  website: t.website || t['contact:website'] || '', category: clean(t.shop).replace(/_/g, ' '),
  city, source: 'OpenStreetMap', ref: `${type}/${id}`
}));

if (typeof module !== 'undefined') module.exports = { checkEmail, mergeLeads, classify, parseCSV, toCSV, fill, buildMime, overpassQuery, fromOverpass };
