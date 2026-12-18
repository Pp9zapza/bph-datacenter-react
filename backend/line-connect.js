const crypto = require('crypto');
const QR = require('qrcode');
const hash = s => crypto.createHash('sha256').update(s).digest('hex');
const random = () => crypto.randomBytes(32).toString('hex');
module.exports = function(app, db) {
 const callback = process.env.LINE_LOGIN_CALLBACK_URL;
 const channel = process.env.LINE_LOGIN_CHANNEL_ID;
 const secret = process.env.LINE_LOGIN_CHANNEL_SECRET;
 const wrap = fn => async (req,res) => { res.set('Cache-Control','no-store'); res.set('Referrer-Policy','no-referrer'); try { await fn(req,res); } catch { res.status(400).json({error:'LINE Connect failed or expired'}); } };
 const check = r => { if(r.error) throw r.error; return r.data; };
 async function owner(req) {
  const token = /^Bearer (\S+)$/.exec(req.get('authorization') || '')?.[1];
  if(!token) throw Error();
  const {data,error}=await db.auth.getUser(token); if(error || !data.user) throw Error();
  return check(await db.from('users').select('user_id,line_user_id').eq('auth_user_id',data.user.id).single());
 }
 const table = () => db.from('line_link_sessions');
 const live = q => q.gt('expires_at',new Date().toISOString());
 app.post('/line/connect/create',wrap(async(req,res)=>{
  const u=await owner(req); if(u.line_user_id) return res.status(409).json({error:'LINE already linked'});
  if(!channel || !secret || !callback || new URL(callback).protocol!=='https:') throw Error();
  const token=random();
  const id=check(await db.rpc('create_line_link_session',{p_user:u.user_id,p_hash:hash(token)}));
  const url=new URL('/line/connect/start',callback); url.searchParams.set('token',token);
  res.json({id,qr:await QR.toDataURL(url.href)});
 }));
 app.get('/line/connect/start',wrap(async(req,res)=>{
  if(typeof req.query.token!=='string' || !/^[a-f0-9]{64}$/.test(req.query.token)) throw Error();
  const state=random();
  check(await live(table().update({status:'PROCESSING',oauth_state_hash:hash(state)}).eq('token_hash',hash(req.query.token)).eq('status','PENDING')).select('id').single());
  const url=new URL('https://access.line.me/oauth2/v2.1/authorize');
  url.search=new URLSearchParams({response_type:'code',client_id:channel,redirect_uri:callback,state,scope:'profile',bot_prompt:'aggressive'}).toString();
  res.redirect(url.href);
 }));
 app.get('/line/callback',wrap(async(req,res)=>{
  const {state,code}=req.query; if(typeof state!=='string'||typeof code!=='string') throw Error();
  const row=check(await live(table().update({oauth_state_hash:null}).eq('oauth_state_hash',hash(state)).eq('status','PROCESSING')).select('id').single());
  const response=await fetch('https://api.line.me/oauth2/v2.1/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:callback,client_id:channel,client_secret:secret}),signal:AbortSignal.timeout(10000)});
  if(!response.ok) throw Error(); const t=await response.json();
  const profile=await fetch('https://api.line.me/v2/profile',{headers:{Authorization:`Bearer ${t.access_token}`},signal:AbortSignal.timeout(10000)});
  if(!profile.ok) throw Error(); const p=await profile.json(); if(!/^U[a-f0-9]{32}$/i.test(p.userId)) throw Error();
  const pin=crypto.randomInt(100000,1000000).toString();
  check(await live(table().update({candidate_line_id:p.userId,confirm_hash:hash(row.id+':'+pin)}).eq('id',row.id).eq('status','PROCESSING')).select('id').single());
  res.type('html').send(`<meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><h2>LINE Connect</h2><p>กรอกรหัสนี้ในเว็บไซต์ที่คุณเข้าสู่ระบบเองเท่านั้น</p><h1>${pin}</h1><p>ห้ามส่งรหัสให้ผู้อื่น</p>`);
 }));
 app.get('/line/connect/status',wrap(async(req,res)=>{
  const u=await owner(req); if(!req.query.id) return res.json({linked:!!u.line_user_id});
  const row=check(await table().select('status,expires_at,confirm_hash').eq('id',req.query.id).eq('user_id',u.user_id).single());
  res.json({linked:!!u.line_user_id,status:Date.parse(row.expires_at)<Date.now()?'EXPIRED':row.status,ready:!!row.confirm_hash});
 }));
 app.post('/line/connect/confirm',wrap(async(req,res)=>{
  const u=await owner(req); const {id,pin}=req.body||{}; if(typeof id!=='string'||typeof pin!=='string'||!/^\d{6}$/.test(pin)) throw Error();
  const ok=check(await db.rpc('confirm_line_link',{p_user:u.user_id,p_id:id,p_hash:hash(id+':'+pin)}));
  if(!ok) return res.status(400).json({error:'รหัสผิด หมดอายุ หรือ LINE ถูกผูกแล้ว'}); res.json({linked:true});
 }));
};
