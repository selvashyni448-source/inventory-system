const express = require('express');
const path = require('path');
const db = require('./database');
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const all = sql => db.prepare(sql).all();
const get = (sql, ...a) => db.prepare(sql).get(...a);
const run = (sql, ...a) => db.prepare(sql).run(...a);
const text = v => String(v ?? '').trim();
const num = v => (text(v) === '' ? NaN : Number(v));
const whole = v => Number.isInteger(v) && v > 0;
const today = () => new Date().toLocaleDateString('en-IN');
const fail = (res, msg) => res.status(400).json({ error: msg });
const done = res => res.json({ ok: true });

app.get('/api/data', (req, res) => res.json({
  p: all('SELECT id, name n, sku s, qty q, price pr, demand d, supplier_id - 1 v FROM products ORDER BY id'),
  v: all('SELECT id, name n, email c, lead l FROM suppliers ORDER BY id'),
  po: all('SELECT id, sku s, product n, qty q, supplier v, date t, status st FROM purchase_orders ORDER BY id'),
  so: all('SELECT customer c, product n, qty q, amount a, date t FROM sales_orders ORDER BY id')
}));

app.post('/api/products', (req, res) => {
  const b = req.body, n = text(b.n), s = text(b.s), q = num(b.q), pr = num(b.pr), d = num(b.d);
  if (!n || !s || !(Number.isInteger(q) && q >= 0 && pr >= 0 && d >= 0)) return fail(res, 'Fill every field correctly.');
  if (!get('SELECT id FROM suppliers WHERE id=?', num(b.supplier))) return fail(res, 'Choose a supplier.');
  if (get('SELECT id FROM products WHERE sku=?', s)) return fail(res, 'That SKU already exists.');
  run('INSERT INTO products(name,sku,qty,price,demand,supplier_id) VALUES (?,?,?,?,?,?)', n, s, q, pr, d, num(b.supplier));
  done(res);
});

app.delete('/api/products/:id', (req, res) => {
  if (get("SELECT o.id FROM purchase_orders o JOIN products p ON p.sku=o.sku WHERE p.id=? AND o.status='Ordered'", +req.params.id))
    return fail(res, 'Receive its open purchase order first.');
  run('DELETE FROM products WHERE id=?', +req.params.id);
  done(res);
});

app.post('/api/suppliers', (req, res) => {
  const n = text(req.body.n), l = num(req.body.l);
  if (!n || !(Number.isInteger(l) && l >= 0)) return fail(res, 'Enter a name and lead time.');
  run('INSERT INTO suppliers(name,email,lead) VALUES (?,?,?)', n, text(req.body.c), l);
  done(res);
});

app.post('/api/purchase-orders', (req, res) => {
  const q = num(req.body.q);
  const p = get('SELECT p.*, s.name supplier FROM products p JOIN suppliers s ON s.id=p.supplier_id WHERE p.id=?', num(req.body.product));
  if (!p || !whole(q)) return fail(res, 'Choose a product and a whole quantity.');
  run("INSERT INTO purchase_orders(sku,product,qty,supplier,date,status) VALUES (?,?,?,?,?,'Ordered')", p.sku, p.name, q, p.supplier, today());
  done(res);
});

app.post('/api/purchase-orders/:id/receive', (req, res) => {
  const o = get("SELECT * FROM purchase_orders WHERE id=? AND status='Ordered'", +req.params.id);
  if (!o) return fail(res, 'Order not found or already received.');
  run('UPDATE products SET qty=qty+? WHERE sku=?', o.qty, o.sku);
  run("UPDATE purchase_orders SET status='Received' WHERE id=?", o.id);
  done(res);
});

app.post('/api/sales-orders', (req, res) => {
  const c = text(req.body.c), q = num(req.body.q);
  const p = get('SELECT * FROM products WHERE id=?', num(req.body.product));
  if (!c || !p || !whole(q)) return fail(res, 'Enter a customer, product and whole quantity.');
  if (q > p.qty) return fail(res, `Only ${p.qty} in stock.`);
  run('UPDATE products SET qty=qty-? WHERE id=?', q, p.id);
  run('INSERT INTO sales_orders(customer,product,qty,amount,date) VALUES (?,?,?,?,?)', c, p.name, q, q * p.price, today());
  done(res);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Running at http://localhost:${PORT}`));
