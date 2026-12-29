const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const db = new DatabaseSync(path.join(__dirname, 'inventory.db'));
db.exec(`
CREATE TABLE IF NOT EXISTS suppliers(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT, lead INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, name TEXT NOT NULL, sku TEXT UNIQUE NOT NULL, qty INTEGER NOT NULL, price REAL NOT NULL, demand REAL NOT NULL, supplier_id INTEGER NOT NULL REFERENCES suppliers(id));
CREATE TABLE IF NOT EXISTS purchase_orders(id INTEGER PRIMARY KEY, sku TEXT, product TEXT, qty INTEGER, supplier TEXT, date TEXT, status TEXT);
CREATE TABLE IF NOT EXISTS sales_orders(id INTEGER PRIMARY KEY, customer TEXT, product TEXT, qty INTEGER, amount REAL, date TEXT);
`);
// Sample data, added only when the database is empty
if (!db.prepare('SELECT COUNT(*) AS c FROM suppliers').get().c) {
  db.exec(`
  INSERT INTO suppliers(name,email,lead) VALUES ('Techline Distributors','sales@techline.example',10),('PackRight Supplies','orders@packright.example',7),('SafeWorks Co','hello@safeworks.example',5);
  INSERT INTO products(name,sku,qty,price,demand,supplier_id) VALUES ('Barcode scanner','EL-101',14,2400,1.5,1),('Thermal labels (roll)','PK-204',420,90,18,2),('Packing tape','PK-310',95,45,12,2),('Safety gloves (pair)','SF-052',300,60,5,3);
  `);
}
module.exports = db;
