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
.ob{backdrop-filter:blur(3px)}.ob .gl-box{display:flex;flex-direction:column;gap:12px;text-align:center;border-radius:24px}
.ob h2{margin:0;font-size:23px;color:#0b2147}.ob p{margin:0;color:#475569;line-height:1.55}
.ob-top{display:flex;justify-content:space-between;align-items:center}.ob-dots i{display:inline-block;width:9px;height:9px;margin:0 4px;border-radius:9px;background:#cbd5e1}.ob-dots i.on{background:#38bdf8}
.ob-art{height:min(230px,30vh);flex:none;display:grid;place-items:center}.ob-art img,.ob-art svg{max-width:100%;height:min(230px,30vh);object-fit:contain}
.ob-main{border:0;border-radius:14px;padding:15px;background:#0b2147;color:#fff;font-weight:700;font-size:16px;cursor:pointer}
.ob-link{border:0;background:none;color:#475569;padding:8px;cursor:pointer;font:inherit}
.gl-box .ob-opt{display:flex;gap:10px;align-items:center;text-align:left;border:2px solid #e2e8f0;border-radius:14px;padding:12px}.ob-opt:has(:checked){border-color:#38bdf8;background:#f0f9ff}
.gl-box .ob-opt input{width:auto;margin:0}.ob-opt span{flex:1}.ob-opt small{display:block;color:#64748b}.ob-opt strong{font-size:13px}
.ag-gs{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;margin-top:16px}
.ag-g{margin:0;padding:16px;border:1px solid var(--line,#e2e8f0);border-radius:12px;background:var(--surface,#fff);color:var(--ink,#0f172a)}.ag-g figcaption{font-weight:700;margin-bottom:10px}
.ag-g div{display:grid;grid-template-columns:minmax(70px,35%) 1fr auto;gap:8px;align-items:center;margin:7px 0;font-size:13px}.ag-g span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ag-g em{height:10px;border-radius:9px;background:rgba(100,116,139,.18)}.ag-g em i{display:block;height:100%;border-radius:9px;background:#0ea5e9}
@media print{.ag-gs{display:none}body.gl-sandbox::after{content:"SANDBOX PREVIEW";position:fixed;top:45%;left:0;right:0;text-align:center;transform:rotate(-35deg);font:800 56px sans-serif;color:rgba(220,38,38,.22);z-index:99999}#glBar{display:none}}</style>`);
function modal(html){const m=document.createElement('div');m.className='gl-bg';m.innerHTML='<div class="gl-box" role="dialog" aria-modal="true">'+html+'</div>';document.body.appendChild(m);return m;}
async function call(fn,args){const r=await db().rpc(fn,args);if(r.error){alert(r.error.message);throw r.error;}return r.data;}
const SCHOOL_ART='<svg viewBox="0 0 200 140" aria-hidden="true" fill="#dbeafe" stroke="#0b2147" stroke-width="3" stroke-linejoin="round"><path d="M40 70h120v60H40z"/><path d="M65 70 100 36l35 34v60H65z"/><circle cx="100" cy="68" r="11" fill="#fff"/><path d="M100 61v7h6M100 36V14h22l-5 7 5 7h-22M88 130v-30h24v30M48 84h9v12h-9zM143 84h9v12h-9z" fill="#38bdf8"/></svg>';
function tour(s,done){
 const live=s.school_status==='LIVE', open=s.school_status==='SANDBOX';
 const art=f=>`<img src="${f}" alt="">`;
 const opt=(v,t,d,p,on)=>`<label class="ob-opt"><input type="radio" name="obpath" value="${v}"${on?' checked':''}><span><b>${t}</b><small>${d}</small></span><strong>UGX ${p}</strong></label>`;
 const cards=[
  [SCHOOL_ART,`Welcome, ${esc(s.name)}`,s.students?'Your students and records are saved. Continue exactly where you stopped.':'Your workspace is ready. Add your classes and students to begin.'],
  [art('ob-import.jpg'),'Bulk import students and staff','Upload your Excel or CSV class lists to add students and staff without typing them one by one.'],
  [art('ob-tools.jpg'),'Smart tools and Access AI','Make report cards, follow fee balances, track attendance and get help from Access AI.'],
  [art('ob-help.jpg'),live?'Your school is active':open?'Activate your school':'Your request is being reviewed',
   live?'Everything is switched on. Need training for new staff? Contact the Access UG admin.':open?'Choose how you want to be set up. The admin activates your school after checking.':'The Access UG admin will activate your school. Your records stay safe while you wait.']];
 const options=open?opt('online','Online setup (Zoom or Meet)','Data import and teacher training','100,000',true)+opt('onsite','School visit','Price is agreed with the admin first','about 200,000'):'';
 const m=modal('');m.classList.add('ob');const box=$('.gl-box',m);let i=0;
 const paint=()=>{const c=cards[i],last=i===3;
  box.innerHTML=`<div class="ob-top"><button class="ob-link" data-back${i?'':' style="visibility:hidden"'}>Back</button><span class="ob-dots">${cards.map((_,n)=>`<i class="${n===i?'on':''}"></i>`).join('')}</span><button class="ob-link" data-skip${last?' style="visibility:hidden"':''}>Skip</button></div>
  <div class="ob-art">${c[0]}</div><h2>${c[1]}</h2><p>${c[2]}</p>${last?options:''}
  <button class="ob-main" data-next>${!last?'Continue':open?'Pay UGX 100,000':'Go to school dashboard'}</button>
  ${last&&open?'<button class="ob-link" data-self>Set up ourselves and request activation</button><button class="ob-link" data-close>Continue without setup</button>':''}`;
  const on=(q,f)=>{const e=$(q,box);if(e)e.onclick=f;};
  const close=()=>{m.remove();done();};
  const path=()=>$('input[name=obpath]:checked',box)?.value;
  on('[data-back]',()=>{i--;paint();});on('[data-skip]',()=>{i=3;paint();});on('[data-close]',close);
  on('[data-self]',()=>{close();form(true);});
  on('[data-next]',()=>{if(!last){i++;paint();return;}const p=path();close();if(open)form(false,p);});
  box.querySelectorAll('input[name=obpath]').forEach(r=>r.onchange=()=>$('[data-next]',box).textContent=r.value==='online'?'Pay UGX 100,000':'Request school visit');
 };
 paint();
}
function chart(title,data){
 const max=Math.max(1,...data.map(d=>d[1]));
 return `<figure class="ag-g"><figcaption>${title}</figcaption>${data.length?data.map(([k,v])=>`<div><span>${esc(k)}</span><em><i style="width:${v/max*100}%"></i></em><b>${v}</b></div>`).join(''):'<p>No records yet.</p>'}</figure>`;
}
const tally=(rows,key)=>Object.entries(rows.reduce((o,r)=>{const k=key(r)||'Not set';o[k]=(o[k]||0)+1;return o;},{}));
async function all(table,cols,school){
 let out=[];
 for(let from=0;;from+=1000){let q=db().from(table).select(cols).order('id').range(from,from+999);if(school)q=q.eq('school_id',school);
  const r=await q;if(r.error)throw r.error;out=out.concat(r.data);if(r.data.length<1000)return out;}
}
function mount(html){const host=document.getElementById('dashboard');if(host)host.insertAdjacentHTML('beforeend','<div class="ag-gs">'+html+'</div>');}
async function schoolGraphs(id){
 const st=await all('students','id,class_level,created_at',id);
 mount(chart('Students per class',tally(st,r=>r.class_level).sort((a,b)=>a[0].localeCompare(b[0],undefined,{numeric:true})))+chart('Students added by month',tally(st,r=>r.created_at?.slice(0,7)).sort().slice(-6)));
 return st.length;
}
async function adminGraphs(){
 const [sc,st]=await Promise.all([all('schools','id,name,school_status,created_at'),all('students','id,school_id')]);
 const name=Object.fromEntries(sc.map(s=>[s.id,s.name]));
 mount(chart('Students per school (top 8)',tally(st,r=>name[r.school_id]).sort((a,b)=>b[1]-a[1]).slice(0,8))+chart('Schools by status',tally(sc,r=>r.school_status))+chart('Schools registered by month',tally(sc,r=>r.created_at?.slice(0,7)).sort().slice(-6)));
}
function form(self,path){
 const m=modal(`<h2>${self?'Self-Setup Activation':'Guided Setup'}</h2>${self?'':'<p><b>Online: UGX 100,000</b>, paid now by mobile money.<br><b>On-site: about UGX 200,000.</b> Send the request without paying; the admin will call you to agree the fee (kuteesa).</p><select name="path"><option value="online">Online Guided Setup</option><option value="onsite">On-Site Campus Setup</option></select><select name="method"><option value="mtn">MTN MoMo</option><option value="airtel">Airtel Money</option></select><input name="when" type="datetime-local"><input name="campus" placeholder="Campus location">'}
 <input name="person" placeholder="Person in charge and role (IT, DOS, Bursar)"><input name="phone" placeholder="Phone / WhatsApp *">${self?'<input name="students" type="number" placeholder="Estimated students"><input name="modules" placeholder="Modules needed">':''}<button class="gl-b" data-send>Submit</button> <button class="gl-b alt" data-x>Cancel</button>`);
 if(path&&!self)$('select[name=path]',m).value=path;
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
 const real=s.students>0;
 if(s.school_status==='SANDBOX'&&(await pay({action:'check'}).catch(()=>({}))).paid)return location.reload();
 const key='agTour3:'+s.id;
 let seen=false;try{seen=!!localStorage.getItem(key);}catch(e){}
 const done=()=>{try{localStorage.setItem(key,'1');}catch(e){}db().rpc('mark_onboarding_seen').then(()=>{},()=>{});};
 if(s.school_status==='LIVE'){
  const wipe=async()=>{if(!s.sample_wiped_at&&prompt('Your school is LIVE. To delete the practice "Sample" students and start fresh, type WIPE')==='WIPE'){await call('wipe_sample_data');location.reload();}};
  if(seen)return wipe();
  return tour(s,()=>{done();wipe();});}
 document.body.classList.add('gl-sandbox');
 const open=s.school_status==='SANDBOX';
 const b=document.createElement('div');b.id='glBar';
 b.innerHTML=(open?`<span>${real?'You are in Sandbox Mode. Your saved records are safe. Activate to continue fully live.':'You are in Sandbox Mode (Sample Data). Ready to launch with your real students and official report cards?'}</span>`+'<button class="gl-b" data-pay>Pay for Guided Setup</button><button class="gl-b" data-self>Request Self-Setup Activation</button>':`<span><b>${s.school_status==='PENDING_APPROVAL'?'Self-Setup Request Under Review':'Setup request received'}</b></span>`)+'<button class="gl-b alt" data-tour>Replay Tour</button>';
 document.body.prepend(b);
 $('[data-tour]',b).onclick=()=>tour(s,done);if(open){$('[data-pay]',b).onclick=()=>form(false);$('[data-self]',b).onclick=()=>form(true);}
 if(!seen)tour(s,done);
}
async function queue(){
 const b=document.createElement('button');b.className='gl-b';b.textContent='Requests & Payments';b.style.cssText='position:fixed;left:12px;bottom:90px;z-index:9000';document.body.appendChild(b);
 b.onclick=async()=>{
  const r=await db().from('schools').select('id,name,school_status,activation_requests(path,details,created_at)').in('school_status',['PENDING_APPROVAL','SETUP_SCHEDULED']);
  const paid=await db().from('flw_payments').select('amount_ugx,status,method,purpose,flw_id,created_at,schools(name)').not('flw_id','is',null).order('created_at',{ascending:false}).limit(20);
  const rows=paid.error?esc(paid.error.message):paid.data.map(p=>`<p><b>${esc(p.schools?.name)}</b> · UGX ${Number(p.amount_ugx).toLocaleString()} · ${p.status==='paid'?'Paid':'Not confirmed'}<br><small>${esc(p.method)} · ${esc(p.purpose)} · ${esc(new Date(p.created_at).toLocaleString('en-GB',{timeZone:'Africa/Kampala'}))} · ${esc(p.flw_id)}</small></p>`).join('')||'<p>No payments yet.</p>';
  const m=modal('<h2>Activation Requests</h2>'+(r.error?esc(r.error.message):r.data.map(s=>{const q=s.activation_requests.at(-1)||{};return `<p><b>${esc(s.name)}</b> · ${esc(s.school_status)}<br><small>${esc(q.path)} · ${esc(Object.values(q.details||{}).filter(Boolean).join(' · '))}</small><br><button class="gl-b" data-id="${s.id}">Approve &amp; Activate Live Mode</button></p>`}).join('')||'<p>No requests waiting.</p>')+'<h2>Mobile money payments</h2>'+rows+'<button class="gl-b alt" data-x>Close</button>');
  $('[data-x]',m).onclick=()=>m.remove();
  m.querySelectorAll('[data-id]').forEach(x=>x.onclick=async()=>{if(confirm('Activate this school? Check any payment first.')){await call('activate_school',{p_school:x.dataset.id});m.remove();}});
 };
}
let tries=0;const timer=setInterval(async()=>{
 if(++tries>500)return clearInterval(timer);
 const u=db()&&(await db().auth.getSession()).data.session?.user;if(!u)return;
 clearInterval(timer);
 const p=(await db().from('profiles').select('role,school_id,is_admin').eq('id',u.id).maybeSingle()).data;if(!p)return;
 if(p.is_admin||/admin/i.test(p.role)){queue();return adminGraphs().catch(e=>console.warn('graphs',e.message));}
 if(String(p.role).toLowerCase()!=='school')return;
 const s=(await db().from('schools').select('id,name,created_at,school_status,sample_wiped_at').eq('id',p.school_id).maybeSingle()).data;
 if(!s)return;
 s.students=await schoolGraphs(s.id).catch(()=>1);
 school(s);
},600);
})();
