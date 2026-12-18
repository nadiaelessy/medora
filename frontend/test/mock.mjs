import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const dist = path.resolve('dist'); let logged = false; let stock = { 1: [{ b: 'B1', e: '2027-01-10', q: 5 }, { b: 'B2', e: '2027-06-01', q: 20 }] };
const items = () => [{ item_id: 1, name: 'أدرينالين', barcode: '111', category: 'أدوية', unit: 'amp', quantity: stock[1].reduce((a, x) => a + x.q, 0), earliest_expiry: '2027-01-10', status: 'OK', is_emergency: true }];
const me = { user: { id: 1, name: 'محمد العتيبي', hospital: 'مستشفى الشفاء', subscription: { ends_at: '2026-12-18', days_left: 5 }, role: 'Hospital Administrator' }, permissions: ['INVENTORY_VIEW', 'INVENTORY_EDIT', 'DISPENSE', 'EMERGENCY_DISPENSE', 'DONATION_MANAGE', 'MOVEMENT_LOG_VIEW', 'REPORT_VIEW', 'USER_MANAGE', 'DEPARTMENT_MANAGE', 'AUDIT_VIEW'] };
const depts = [{ department_id: 1, name: 'الطوارئ', is_visible: true }, { department_id: 2, name: 'الصيدلية', is_visible: true }];
const seen = new Set(); globalThis.log = [];
const json = (res, d, s = 200) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(d)); };
http.createServer((req, res) => {
  let b = ''; req.on('data', c => b += c); req.on('end', () => {
    const u = new URL(req.url, 'http://x'); const p = u.pathname; const body = b ? (() => { try { return JSON.parse(b); } catch { return {}; } })() : {};
    if (!p.startsWith('/api/')) { let f = path.join(dist, p === '/' ? 'index.html' : p); if (!fs.existsSync(f)) f = path.join(dist, 'index.html'); const ext = path.extname(f); res.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json' }[ext] || 'application/octet-stream' }); return res.end(fs.readFileSync(f)); }
    const r = p.slice(4); if (req.method !== 'GET') console.log(req.method, r, JSON.stringify(body));
    if (r === '/csrf') return json(res, { token: 't' }); if (r === '/ping') return json(res, { ok: 1 });
    if (r === '/auth/me') return logged ? json(res, me) : json(res, { message: 'x' }, 401);
    if (r === '/auth/hospital') return json(res, { hospital: { name: 'مستشفى الشفاء', subscription_expired: /expired/.test(body.email) } });
    if (r === '/auth/login') { if (/expired/.test(body.email)) return json(res, { message: 'انتهى اشتراك مستشفاكم بتاريخ 2026-12-01. يرجى التواصل مع إدارة منصة ميدورا لتجديد الاشتراك.', code: 'SUBSCRIPTION_EXPIRED' }, 403); logged = true; return json(res, me); } if (r === '/auth/logout') { logged = false; return json(res, {}); }
    if (!logged) return json(res, { message: 'x' }, 401);
    if (r === '/dashboard') return json(res, { total_items: 1, low_stock: [{ name: 'أدرينالين', quantity: 3, min: 10 }], near_expiry: 1, expired: 0, active_departments: 2, pending_donations: 0, movements_total: 842, monthly: [3,8,5,12,7,15,9,18,6,14,10,20].map((c, i) => ({ month: '2026-' + String(i + 1).padStart(2, '0'), count: c * 3 })), recent: [{ type: 'RECEIVE', item: 'أدرينالين', user: 'سارة أحمد', quantity: 40, at: new Date(Date.now() - 8 * 60000).toISOString().slice(0, 19).replace('T', ' ') }, { type: 'DISPENSE', item: 'شاش معقم', user: 'أحمد صالح', quantity: 5, at: new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 19).replace('T', ' ') }, { type: 'EMERGENCY', item: 'أدرينالين', user: 'علي محمد', quantity: 2, at: new Date(Date.now() - 86400000).toISOString().slice(0, 19).replace('T', ' ') }] });
    if (r === '/departments') return json(res, depts);
    if (r === '/inventory/1') return json(res, { ...items()[0], min_threshold: 10, stock_by_department: stock[1].map(x => ({ department: 'الطوارئ', batch_number: x.b, expiry_date: x.e, quantity: x.q })) });
    if (r === '/inventory') return json(res, items());
    if (r === '/emergency/items') return json(res, [{ item_id: 1, name: 'أدرينالين' }]);
    if (r === '/dispense/batches') return json(res, stock[1].map(x => ({ batch_number: x.b, expiry_date: x.e, days_left: 30, quantity: x.q, expiring_soon: x.b === 'B1' })));
    if (r === '/dispense' && req.method === 'POST') { stock[1][0].q -= body.quantity; return json(res, { ok: 1 }); }
    if (r === '/emergency/dispense') { stock[1][0].q -= body.lines[0].quantity; return json(res, { ok: 1 }); }
    if (r === '/sync') return json(res, { acks: body.operations.map(o => { const dup = seen.has(o.client_uuid); seen.add(o.client_uuid); if (!dup) stock[1][0].q -= o.quantity; return { client_uuid: o.client_uuid, status: dup ? 'duplicate' : 'applied' }; }) });
    if (r === '/notifications') return json(res, [{ notification_id: 1, message: 'مخزون منخفض', is_read: false, created_at: new Date().toISOString() }]);
    if (r === '/users') return json(res, [{ id: 1, name: 'مدير', email: 'a@shifa.ps', role: 'Hospital Administrator', active: true, permissions: [] }]);
    if (r === '/movements') return json(res, { data: [], current_page: 1, last_page: 1 });
    if (r === '/audit') return json(res, { data: [{ id: 1, created_at: new Date().toISOString(), user: 'مدير', action: 'LOGIN', entity: null, ip_address: '127.0.0.1' }], current_page: 1, last_page: 1 });
    if (r === '/donations') return json(res, []);
    json(res, {});
  });
}).listen(5199, () => console.log('mock on 5199'));
