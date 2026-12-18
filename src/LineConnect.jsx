import React,{useState} from 'react';
import {supabase} from './supabaseClient';
export default function LineConnect(){
 const [open,setOpen]=useState(false),[linked,setLinked]=useState(false),[id,setId]=useState(''),[qr,setQr]=useState(''),[pin,setPin]=useState(''),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false);
 async function call(path,body){
  const {data}=await supabase.auth.getSession(); if(!data.session) throw Error('กรุณาเข้าสู่ระบบ');
  const r=await fetch((import.meta.env.VITE_LINE_BACKEND_URL||'http://localhost:3000').replace(/\/$/,'')+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+data.session.access_token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const j=await r.json(); if(!r.ok) throw Error(j.error||'เชื่อมต่อไม่สำเร็จ'); return j;
 }
 async function run(fn){setBusy(true);setMsg('');try{await fn()}catch(e){setMsg(e.message)}finally{setBusy(false)}}
 return <><button className="btn btn-sm" style={{background:'#06c755',color:'white'}} onClick={()=>{setOpen(true);run(async()=>setLinked((await call('/line/connect/status')).linked))}}>LINE Connect</button>{open&&<div style={{position:'fixed',inset:0,zIndex:9999,background:'#0008',display:'grid',placeItems:'center'}}><section role="dialog" aria-label="LINE Connect" style={{background:'white',color:'#12365b',padding:24,borderRadius:16,width:'min(380px,92vw)',textAlign:'center'}}><h2>LINE Connect</h2>{linked?<p>เชื่อม LINE แล้ว</p>:<><p>สแกน QR ด้วยมือถือ แล้วนำรหัส 6 หลักกลับมากรอกที่นี่</p><button disabled={busy} className="btn btn-primary" onClick={()=>run(async()=>{const r=await call('/line/connect/create',{});setId(r.id);setQr(r.qr);setPin('')})}>สร้าง QR Code</button>{qr&&<><img src={qr} alt="LINE Login QR" style={{display:'block',width:220,margin:'12px auto'}}/><p>QR มีอายุ 5 นาที</p><input className="form-control" placeholder="รหัส 6 หลัก" inputMode="numeric" maxLength={6} value={pin} onChange={e=>setPin(e.target.value)}/><button className="btn btn-primary" disabled={busy||!/^\d{6}$/.test(pin)} onClick={()=>run(async()=>{await call('/line/connect/confirm',{id,pin});setLinked(true);setQr('');setPin('')})}>ยืนยันการเชื่อมบัญชี</button></>}</>}{msg&&<p role="alert">{msg}</p>}<button className="btn" disabled={busy} onClick={()=>{setOpen(false);setQr('');setPin('');setId('')}}>ปิด</button></section></div>}</>;
}
