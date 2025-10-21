export const API = (base = 'http://localhost:4000') => ({
  login: (u) => fetch(base + '/api/login', {
    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(u)
  }).then(r=>r.json()),
  register: (u) => fetch(base + '/api/register', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(u)}).then(r=>r.json()),
  getParts: (token) => fetch(base + '/api/parts', { headers: { Authorization: 'Bearer '+token }}).then(r=>r.json()),
  createPart: (token, data) => fetch(base + '/api/parts', { method: 'POST', headers: { 'Content-Type':'application/json', Authorization: 'Bearer '+token }, body: JSON.stringify(data)}).then(r=>r.json()),
  move: (token, data) => fetch(base + '/api/movements', { method: 'POST', headers: { 'Content-Type':'application/json', Authorization: 'Bearer '+token }, body: JSON.stringify(data)}).then(r=>r.json()),
  getMovements: (token, id) => fetch(base + `/api/parts/${id}/movements`, { headers: { Authorization: 'Bearer '+token }}).then(r=>r.json()),
});
