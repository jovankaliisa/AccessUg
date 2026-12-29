(function(){
const db=()=>window.supabaseClient, $=(q,e=document)=>e.querySelector(q);
const esc=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
document.head.insertAdjacentHTML('beforeend',`<style>
#glBar{position:sticky;top:0;z-index:9000;background:#fef3c7;color:#713f12;padding:10px 14px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;font-size:14px}
.gl-bg{position:fixed;inset:0;z-index:100000;background:rgba(7,26,61,.7);display:grid;place-items:center;padding:16px}
.gl-box{background:#fff;color:#0f172a;border-radius:18px;padding:22px;width:100%;max-width:440px;max-height:90vh;overflow:auto}
.gl-b{border:0;border-radius:9px;padding:10px 14px;background:#071a3d;color:#fff;font-weight:600;cursor:pointer}.gl-b.alt{background:#e2e8f0;color:#0f172a}
.gl-box input,.gl-box select{width:100%;box-sizing:border-box;margin:5px 0;padding:10px;border:1px solid #cbd5e1;border-radius:8px}
.gl-track{display:flex;overflow-x:auto;scroll-snap-type:x mandatory}.gl-track section{flex:0 0 100%;scroll-snap-align:start}
@media print{body.gl-sandbox::after{content:"SANDBOX PREVIEW";position:fixed;top:45%;left:0;right:0;text-align:center;transform:rotate(-35deg);font:800 56px sans-serif;color:rgba(220,38,38,.22);z-index:99999}#glBar{display:none}}</style>`);
function modal(html){const m=document.createElement('div');m.className='gl-bg';m.innerHTML='<div class="gl-box" role="dialog" aria-modal="true">'+html+'</div>';document.body.appendChild(m);return m;}
async function call(fn,args){const r=await db().rpc(fn,args);if(r.error){alert(r.error.message);throw r.error;}return r.data;}
function tour(real){
 const cards=[['Welcome to your free Sandbox','Your workspace has sample students so you can practise safely. Add test fees and marks to try receipts and report cards.'],
 ['Explore key modules','Try Admissions, Fee Collection & Receipts, Exams & Report Cards, and Staff Roles.'],
 ['Need help setting up?','Our team imports your students, configures fees and report cards, and trains staff. Online (Zoom/Meet) is UGX 100,000. A school visit is about UGX 200,000, agreed with the admin first.'],
 ['Have an in-house IT team?','Choose Request Self-Setup Activation. Our admin reviews it and approves your live workspace.']];
 if(real)cards[0]=['New: activate your school','Your students and records are still here. Your school is in Sandbox until you activate it, then you continue where you stopped.'];
 const m=modal('<div class="gl-track">'+cards.map(c=>`<section><h2>${c[0]}</h2><p>${c[1]}</p></section>`).join('')+'</div><p data-dots style="text-align:center"></p><div style="display:flex;justify-content:space-between;gap:8px"><button class="gl-b alt" data-back>Back</button><button class="gl-b alt" data-skip>Skip</button><button class="gl-b" data-next></button></div>');
 const t=$('.gl-track',m),at=()=>Math.round(t.scrollLeft/t.clientWidth)||0,go=i=>t.scrollTo({left:i*t.clientWidth,behavior:'smooth'});
 const paint=()=>{const i=at();$('[data-dots]',m).textContent=cards.map((_,n)=>n===i?'●':'○').join(' ');$('[data-next]',m).textContent=i===3?'Get Started in Sandbox':'Continue';$('[data-back]',m).disabled=!i;};
 const done=()=>{m.remove();call('mark_onboarding_seen');};
 t.onscroll=paint;$('[data-back]',m).onclick=()=>go(at()-1);$('[data-skip]',m).onclick=done;$('[data-next]',m).onclick=()=>at()===3?done():go(at()+1);paint();
}
function form(self){
 const m=modal(`<h2>${self?'Self-Setup Activation':'Guided Setup'}</h2>${self?'':'<p><b>Online: UGX 100,000</b>, paid now by mobile money.<br><b>On-site: about UGX 200,000.</b> Send the request without paying; the admin will call you to agree the fee (kuteesa).</p><select name="path"><option value="online">Online Guided Setup</option><option value="onsite">On-Site Campus Setup</option></select><select name="method"><option value="mtn">MTN MoMo</option><option value="airtel">Airtel Money</option></select><input name="when" type="datetime-local"><input name="campus" placeholder="Campus location">'}
 <input name="person" placeholder="Person in charge and role (IT, DOS, Bursar)"><input name="phone" placeholder="Phone / WhatsApp *">${self?'<input name="students" type="number" placeholder="Estimated students"><input name="modules" placeholder="Modules needed">':''}<button class="gl-b" data-send>Submit</button> <button class="gl-b alt" data-x>Cancel</button>`);
 $('[data-x]',m).onclick=()=>m.remove();
 $('[data-send]',m).onclick=async()=>{const d={};m.querySelectorAll('input,select').forEach(e=>d[e.name]=e.value.trim());const btn=$('[data-send]',m);btn.disabled=true;
  try{
   if(self||d.path==='onsite')await call('request_activation',{p_path:self?'self':'onsite',p_details:d});
   else{
    let r=await pay({action:'start',purpose:'setup',method:d.method,phone:d.phone,details:d});
    const ref=r.tx_ref;btn.textContent='Enter your PIN on your phone. Do not pay again...';
    for(let i=0;i<24&&!r.paid&&!r.failed&&ref;i++){await new Promise(x=>setTimeout(x,5000));r=await pay({action:'status',tx_ref:ref}).catch(()=>({}));}
    if(!r.paid)throw new Error(r.failed?'The payment was declined.':'Payment not confirmed yet. If money left your phone, do not pay again. Reopen this page shortly.');
   }
   location.reload();
  }catch(e){alert(e.message);btn.disabled=false;btn.textContent='Submit';}};
}
async function pay(body){const r=await db().functions.invoke('flw-pay',{body});if(r.error){const j=await r.error.context?.json?.().catch(()=>null);throw new Error(j?.error||r.error.message);}return r.data||{};}
async function school(s){
 const real=!!s.sample_wiped_at;
 if(s.school_status==='SANDBOX'&&(await pay({action:'check'}).catch(()=>({}))).paid)return location.reload();
 if(s.school_status==='LIVE'){
  if(!s.sample_wiped_at&&prompt('Your school is LIVE. To delete ALL practice students, fees and marks and start fresh, type WIPE')==='WIPE'){await call('wipe_sample_data');location.reload();}
  return;}
 document.body.classList.add('gl-sandbox');
 const open=s.school_status==='SANDBOX';
 const b=document.createElement('div');b.id='glBar';
 b.innerHTML=(open?`<span>${real?'You are in Sandbox Mode. Your saved records are safe. Activate to continue fully live.':'You are in Sandbox Mode (Sample Data). Ready to launch with your real students and official report cards?'}</span>`+'<button class="gl-b" data-pay>Pay for Guided Setup</button><button class="gl-b" data-self>Request Self-Setup Activation</button>':`<span><b>${s.school_status==='PENDING_APPROVAL'?'Self-Setup Request Under Review':'Setup request received'}</b></span>`)+'<button class="gl-b alt" data-tour>Replay Tour</button>';
 document.body.prepend(b);
 $('[data-tour]',b).onclick=()=>tour(real);if(open){$('[data-pay]',b).onclick=()=>form(false);$('[data-self]',b).onclick=()=>form(true);}
 if(!s.has_seen_onboarding)tour(real);
}
async function queue(){
 const b=document.createElement('button');b.className='gl-b';b.textContent='Activation Requests';b.style.cssText='position:fixed;left:12px;bottom:90px;z-index:9000';document.body.appendChild(b);
 b.onclick=async()=>{
  const r=await db().from('schools').select('id,name,school_status,activation_requests(path,details,created_at)').in('school_status',['PENDING_APPROVAL','SETUP_SCHEDULED']);
  const m=modal('<h2>Activation Requests</h2>'+(r.error?esc(r.error.message):r.data.map(s=>{const q=s.activation_requests.at(-1)||{};return `<p><b>${esc(s.name)}</b> · ${esc(s.school_status)}<br><small>${esc(q.path)} · ${esc(Object.values(q.details||{}).filter(Boolean).join(' · '))}</small><br><button class="gl-b" data-id="${s.id}">Approve &amp; Activate Live Mode</button></p>`}).join('')||'<p>No requests waiting.</p>')+'<button class="gl-b alt" data-x>Close</button>');
  $('[data-x]',m).onclick=()=>m.remove();
  m.querySelectorAll('[data-id]').forEach(x=>x.onclick=async()=>{if(confirm('Activate this school? Check any payment first.')){await call('activate_school',{p_school:x.dataset.id});m.remove();}});
 };
}
let tries=0;const timer=setInterval(async()=>{
 if(++tries>150)return clearInterval(timer);
 const u=db()&&(await db().auth.getSession()).data.session?.user;if(!u)return;
 clearInterval(timer);
 const p=(await db().from('profiles').select('role,school_id,is_admin').eq('id',u.id).maybeSingle()).data;if(!p)return;
 if(p.is_admin||/admin/i.test(p.role))return queue();
 if(String(p.role).toLowerCase()!=='school')return;
 const s=(await db().from('schools').select('school_status,has_seen_onboarding,sample_wiped_at').eq('id',p.school_id).maybeSingle()).data;
 if(s)school(s);
},2000);
})();
