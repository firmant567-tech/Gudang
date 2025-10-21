const Database = require('better-sqlite3');
const db = new Database('./gudang.db');
const fs = require('fs');
const migrations = fs.readFileSync('./migrations.sql', 'utf8');
db.exec(migrations);
module.exports = db;
