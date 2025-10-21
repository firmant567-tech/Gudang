const bcrypt = require('bcrypt');
const db = require('./db');

(async () => {
  const username = 'admin';
  const password = 'admin';
  const full_name = 'Administrator';
  const hash = await bcrypt.hash(password, 10);
  try {
    db.prepare('INSERT INTO users (username, password_hash, full_name) VALUES (?, ?, ?)').run(username, hash, full_name);
    console.log('✅ User sample dibuat: admin / admin');
  } catch (e) {
    console.log('ℹ️  User admin sudah ada.');
  }
})();
