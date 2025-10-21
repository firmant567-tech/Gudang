import React, { useEffect, useState } from 'react'
import { API } from './api'
import { io } from 'socket.io-client'

const api = API(process.env.REACT_APP_API_BASE || 'http://localhost:4000')
const socket = io(process.env.REACT_APP_API_BASE || 'http://localhost:4000')

export default function App(){
  const [token, setToken] = useState(localStorage.getItem('token'))
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')||'null'))
  const [parts, setParts] = useState([])
  const [alert, setAlert] = useState(null)

  useEffect(()=>{
    if (token) loadParts()
    socket.on('parts:update', (p)=>{
      setParts(prev=>{
        const idx = prev.findIndex(x=>x.id===p.id)
        if (idx>=0){
          const copy = [...prev]; copy[idx]=p; return copy;
        }
        return [...prev, p].sort((a,b)=>a.name.localeCompare(b.name))
      })
    })
    socket.on('alert:low_stock', ({part})=>{
      setAlert(`Stok rendah: ${part.name} (sisa ${part.stock})`)
      setTimeout(()=>setAlert(null), 10000)
    })
    return ()=>{ socket.off('parts:update'); socket.off('alert:low_stock'); }
  }, [token])

  async function loadParts(){
    const r = await api.getParts(token)
    setParts(Array.isArray(r)? r : [])
  }

  async function doLogin(e){
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target))
    const r = await api.login(fd)
    if (r.token){ setToken(r.token); setUser(r.user); localStorage.setItem('token', r.token); localStorage.setItem('user', JSON.stringify(r.user)); loadParts(); }
    else alert('Login gagal')
  }

  async function addPart(e){
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target))
    const r = await api.createPart(token, { code: fd.code, name: fd.name, stock: Number(fd.stock||0), min_stock: Number(fd.min_stock||0), unit: fd.unit })
    if (r.error) alert(r.error)
    else e.target.reset()
  }

  async function recordMove(part_id, type){
    const qty = Number(prompt('Masukkan jumlah:'))
    if (!qty) return
    const note = prompt('Catatan (opsional)')
    const r = await api.move(token, { part_id, qty, type, note })
    if (r.error) alert(r.error)
  }

  if (!token) return (
    <div style={{padding:20}}>
      <h2>Login Aplikasi Gudang</h2>
      <form onSubmit={doLogin}>
        <input name="username" placeholder="username" required /> <br />
        <input name="password" type="password" placeholder="password" required /> <br />
        <button>Login</button>
      </form>
      <p>Untuk tes, gunakan Username: <b>admin</b> Password: <b>admin</b></p>
    </div>
  )

  return (
    <div style={{padding:20}}>
      <h2>Aplikasi Gudang</h2>
      <div>Halo, {user?.username} <button onClick={()=>{localStorage.clear(); setToken(null); setUser(null)}}>Logout</button></div>
      {alert && <div style={{background:'#ffd', padding:8, margin:'8px 0'}}>{alert}</div>}

      <section style={{marginTop:12}}>
        <h3>Tambah Part</h3>
        <form onSubmit={addPart}>
          <input name="code" placeholder="Kode" required />
          <input name="name" placeholder="Nama" required />
          <input name="stock" placeholder="Stock awal" type="number" />
          <input name="min_stock" placeholder="Min stock" type="number" />
          <input name="unit" placeholder="Unit" defaultValue="pcs" />
          <button>Tambah</button>
        </form>
      </section>

      <section style={{marginTop:20}}>
        <h3>Daftar Part</h3>
        <table border="1" cellPadding="6">
          <thead><tr><th>Kode</th><th>Nama</th><th>Stock</th><th>Min</th><th>Unit</th><th>Aksi</th></tr></thead>
          <tbody>
            {parts.map(p=> (
              <tr key={p.id} style={{background: p.stock <= p.min_stock ? '#ffdddd' : 'transparent'}}>
                <td>{p.code}</td>
                <td>{p.name}</td>
                <td>{p.stock}</td>
                <td>{p.min_stock}</td>
                <td>{p.unit}</td>
                <td>
                  <button onClick={()=>recordMove(p.id,'in')}>Masuk</button>
                  <button onClick={()=>recordMove(p.id,'out')}>Keluar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

    </div>
  )
}
