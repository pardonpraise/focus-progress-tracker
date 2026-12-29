(()=>{
const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pd=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ymd(d)};
const mins=t=>{const[h,m]=t.split(':').map(Number);return h*60+m};
const hhmm=m=>`${pad(Math.floor(m/60)%24)}:${pad(m%60)}`;
const DN=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],ORDER=[1,2,3,4,5,6,0],ICSD=['SU','MO','TU','WE','TH','FR','SA'];
const NOW=new Date().getFullYear(),FIRST=Math.min(2027,NOW),LAST=2050,clampY=y=>Math.max(FIRST,Math.min(LAST,y));
let S={blocks:[],logs:[],goals:[],prefs:null},view='today',cur=ymd(new Date()),range='year',year=clampY(NOW),LM=new Map();
const today=()=>ymd(new Date());
const cat=id=>S.prefs.cats.find(c=>c.id===id)||{name:'Other',color:'#888'};
const L=(b,d)=>LM.get(b+'_'+d);
const yearSel=()=>`<select id="year" style="width:auto">${Array.from({length:LAST-FIRST+1},(_,i)=>FIRST+i).map(y=>`<option value="${y}" ${y===year?'selected':''}>${y}${y<2027?' (test)':''}</option>`).join('')}</select>`;
function setYear(y){year=y;if(view==='today')cur=y===NOW?today():y+'-01-01';render()}
const dur=b=>(mins(b.end)-mins(b.start)+1440)%1440/60;

async function load(){
  const[b,l,g,p]=await Promise.all(DB.stores.map(DB.all));
  for(const x of b)if(!x.year){x.year=x.date?+x.date.slice(0,4):clampY(+(x.created||'0').slice(0,4));await DB.put('blocks',x)}
  for(const x of g)if(!x.year){x.year=clampY(NOW);await DB.put('goals',x)}
  S.blocks=b;S.logs=l;S.goals=g;LM=new Map(l.map(x=>[x.id,x]));
  S.prefs=p.find(x=>x.id==='prefs');
  if(!S.prefs){S.prefs={id:'prefs',theme:'dark',start:'2027-01-01',cats:[]};await DB.put('settings',S.prefs)}
  document.documentElement.dataset.theme=S.prefs.theme;
}
const savePrefs=()=>DB.put('settings',{...S.prefs,u:Date.now()});
const occ=d=>{const w=pd(d).getDay(),y=+d.slice(0,4);return S.blocks.filter(b=>b.date?b.date===d:(b.year===y&&b.days.includes(w)&&d>=b.created)).sort((a,b)=>mins(a.start)-mins(b.start))};
function overdue(){
  const n=new Date(),t=ymd(n),nm=n.getHours()*60+n.getMinutes(),out=[];
  let d=S.prefs.start>addD(t,-400)?S.prefs.start:addD(t,-400);
  for(;d<=t;d=addD(d,1))for(const b of occ(d))if(!L(b.id,d)&&(d<t||mins(b.end)<=nm))out.push({b,d});
  return out;
}
async function setLog(b,d,o){
  await DB.put('logs',{id:b.id+'_'+d,blockId:b.id,date:d,title:b.title,cat:b.cat,goalId:b.goalId||'',dur:dur(b),pct:0,note:'',reason:'',...o,ts:Date.now()});
  await load();render();
}
const goalName=b=>{const g=S.goals.find(x=>x.id===b.goalId);return g?` · 🎯 ${esc(g.title)}`:''};

/* ---------- Views ---------- */
const NM='<svg class="nm" viewBox="0 0 24 24" role="img" aria-label="Not marked yet"><title>Not marked yet. Mark it Done, Partial or Missed.</title><circle cx="12" cy="12" r="11" fill="#ff9f43"/><rect x="10.8" y="5.5" width="2.4" height="8" rx="1.2" fill="#fff"/><circle cx="12" cy="17.6" r="1.5" fill="#fff"/></svg>';
function card(b,d,od){
  const l=L(b.id,d),c=cat(b.cat),a=`data-id="${b.id}" data-d="${d}"`;
  const st=l?`<span class="tag ${l.status}">${l.status==='partial'?l.pct+'%':l.status}</span>`:'';
  const btn=l?`<button data-a="undo" ${a}>Undo</button>`:od
    ?`<button class="pri" data-a="done" ${a}>Mark Done Late</button><button data-a="resched" ${a}>Reschedule</button><button data-a="miss" ${a}>Log Reason Missed</button>`
    :`<button class="pri" data-a="done" ${a}>Done</button><button data-a="part" ${a}>Partial</button><button data-a="miss" ${a}>Missed</button>`;
  return `<article class="card" style="--c:${c.color}"><div class="meta"><b>${esc(b.title)}</b> ${st}<br><small>${od?d+' · ':''}${b.start}–${b.end} · ${esc(c.name)}${b.priority!=='med'?' · '+b.priority+' priority':''}${goalName(b)}</small>${l&&(l.note||l.reason)?`<p class="note">${esc(l.note||l.reason)}</p>`:''}</div><div class="acts">${btn}${l?'':`<button data-a="edit" ${a}>Edit</button><button data-a="bell" ${a}>${b.nag?'🔔 '+b.nag+'m':'🔕'}</button><button class="dng" data-a="bdel" ${a}>🗑</button>`}<button data-a="ics" data-id="${b.id}">⏰ Set Phone Alarm / Calendar (.ics)</button></div>${l?'':NM}</article>`;
}
const HOUR=56,NMs=NM.replace('class="nm"','class="nm sm"');
function timeline(items){
  const evs=items.filter(b=>{const l=L(b.id,cur);return!(l&&l.status==='rescheduled')}).map(b=>{const s=mins(b.start);let e=mins(b.end);if(e<=s)e=1440;return{b,s,e}}).sort((a,b)=>a.s-b.s||a.e-b.e),groups=[];let end=0;
  for(const ev of evs){if(!groups.length||ev.s>=end){groups.push([ev]);end=ev.e}else{groups[groups.length-1].push(ev);end=Math.max(end,ev.e)}}
  for(const g of groups){const cols=[];for(const ev of g){let c=cols.findIndex(x=>x<=ev.s);if(c<0){c=cols.length;cols.push(0)}cols[c]=ev.e;ev.c=c}g.forEach(ev=>ev.n=cols.length)}
  const t=today(),n=new Date(),nowm=n.getHours()*60+n.getMinutes();
  const blocks=evs.map(ev=>{const b=ev.b,l=L(b.id,cur),c=cat(b.cat),h=Math.max((ev.e-ev.s)/60*HOUR,28),w=100/ev.n;
    const ic=l?(l.status==='done'?'✅':l.status==='partial'?'🌗':'❌'):((cur<t||(cur===t&&ev.e<=nowm))?NMs:'');
    return `<button class="tb" data-a="blk" data-id="${b.id}" data-d="${cur}" style="top:${ev.s/60*HOUR}px;height:${h-2}px;left:calc(${ev.c*w}% + 2px);width:calc(${w}% - 4px);--c:${c.color}"><b>${esc(b.title)}</b><small>${b.start}–${b.end}</small><span class="si">${ic}</span></button>`}).join('');
  const rows=[...Array(24)].map((_,i)=>`<div class="hr" style="top:${i*HOUR}px"><span>${pad(i)}:00</span></div>`).join('');
  const focus=cur===t?nowm:(evs.length?evs[0].s:480);
  return `<div class="tl" id="tl" data-sc="${Math.max(0,(focus/60-1)*HOUR)}"><div class="tlg" data-a="slot" style="height:${24*HOUR}px">${rows}<div class="tlb">${blocks}</div>${cur===t?`<div class="nowl" style="top:${nowm/60*HOUR}px"></div>`:''}</div></div><small>Tap an empty space to add a plan at that time. Tap a block to mark it, edit it, or set a reminder.</small>`;
}
function vToday(){
  year=+cur.slice(0,4);const t=today(),od=cur===t?overdue():[],odk=new Set(od.map(o=>o.b.id+o.d));
  const items=occ(cur).filter(b=>!odk.has(b.id+cur)&&!(L(b.id,cur)&&L(b.id,cur).status==='rescheduled'));
  let h=`<header class="top"><button class="ghost" data-a="prev">‹</button><div><h1>${cur===t?'Today':'Day view'}<small>${pd(cur).toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</small></h1></div><button class="ghost" data-a="next">›</button>${cur!==t?'<button data-a="goto">Today</button>':''}<button class="ghost" data-a="tv">${S.prefs.tv==='list'?'🗓 Timeline':'☰ List'}</button>${yearSel()}<button class="pri" data-a="addx">+ Task</button></header>`;
  if(!S.prefs.cats.length)h+='<section class="banner info"><h2>Welcome 👋</h2><p class="note">Start by choosing what you want to track.</p><button class="pri" data-a="addc">Choose categories</button></section>';if(cur===t)h+=revBanner();if(od.length)h+=`<section class="banner"><h2>⚠ Overdue / Missed Tasks (${od.length})</h2>${od.map(o=>card(o.b,o.d,true)).join('')}</section>`;
  h+=S.prefs.tv!=='list'?timeline(occ(cur)):items.length?items.map(b=>card(b,cur,false)).join(''):(od.length?'':'<p class="note">Nothing scheduled. Add a block in Timetable or tap + Task for a one-off.</p>');
  const r=dayRate(cur);
  return h+(r!==null?`<div class="sec"><small>Completion today</small><div class="bar"><i style="width:${r*100}%"></i></div>${Math.round(r*100)}%</div>`:'');
}
function vTime(){
  let h=`<header class="top"><div><h1>${year} Timetable<small>Weekly blocks for ${year} only. Each year is its own fresh plan.</small></h1></div>${yearSel()}<button class="pri" data-a="addb">+ Block</button></header>`;
  const row=b=>`<article class="card" style="--c:${cat(b.cat).color}"><div class="meta"><b>${esc(b.title)}</b><br><small>${b.start}–${b.end} · ${esc(cat(b.cat).name)} · ${b.priority}${goalName(b)}${b.date?' · '+b.date:''}</small></div><div class="acts"><button data-a="ics" data-id="${b.id}">⏰ .ics</button><button data-a="edit" data-id="${b.id}">Edit</button><button class="dng" data-a="delb" data-id="${b.id}">Delete</button></div></article>`;
  for(const w of ORDER){const bs=S.blocks.filter(b=>!b.date&&b.year===year&&b.days.includes(w)).sort((a,b)=>mins(a.start)-mins(b.start));h+=`<div class="sec"><h2>${DN[w]}</h2>${bs.map(row).join('')||'<small>No blocks</small>'}</div>`}
  const one=S.blocks.filter(b=>b.date&&b.date.startsWith(year)).sort((a,b)=>a.date.localeCompare(b.date)||mins(a.start)-mins(b.start));
  return h+`<div class="sec"><h2>One-off tasks & overrides</h2>${one.map(row).join('')||'<small>None upcoming</small>'}</div>`;
}
function bounds(){const t=new Date();if(range==='week'){const x=new Date(t);x.setDate(t.getDate()-((t.getDay()+6)%7));return[ymd(x),'9999']}if(range==='month')return[ymd(new Date(t.getFullYear(),t.getMonth(),1)),'9999'];if(range==='all')return['0000','9999'];return[year+'-01-01',year+'-12-31']}
function rangeStartOld(){const t=new Date();if(range==='week'){const x=new Date(t);x.setDate(t.getDate()-((t.getDay()+6)%7));return ymd(x)}if(range==='month')return ymd(new Date(t.getFullYear(),t.getMonth(),1));return S.prefs.start}
const done=l=>l.status==='done'||l.status==='partial';
function dayRate(d){const o=occ(d);if(!o.length)return null;return o.reduce((s,b)=>{const l=L(b.id,d);return s+(l&&done(l)?l.pct/100:0)},0)/o.length}
function streak(){let s=0,d=today(),first=true;for(let i=0;i<800&&d>=S.prefs.start;i++,d=addD(d,-1)){const r=dayRate(d);if(r===null)continue;if(r>=(S.prefs.streakPct||70)/100)s++;else if(first&&d===today()){}else break;first=false}return s}
function journal(q){q=(q||'').toLowerCase();return S.logs.filter(l=>l.status!=='rescheduled'&&(range==='all'||l.date.slice(0,4)==year)&&(!q||[l.title,l.note,l.reason,l.date,l.status,cat(l.cat).name].join(' ').toLowerCase().includes(q))).sort((a,b)=>b.date.localeCompare(a.date)||b.ts-a.ts).slice(0,200).map(l=>`<div class="card" style="--c:${cat(l.cat).color}"><div class="meta"><b>${esc(l.title)}</b> <span class="tag ${l.status}">${l.status==='partial'?l.pct+'%':l.status}</span><br><small>${l.date} · ${esc(cat(l.cat).name)}</small>${l.note||l.reason?`<p class="note">${esc(l.note||l.reason)}</p>`:''}</div><div class="acts"><button data-a="jedit" data-lid="${l.id}">Edit</button><button class="dng" data-a="jdel" data-lid="${l.id}">Delete</button></div></div>`).join('')||'<small>No entries</small>'}
function monthRates(y){
  const a=[...Array(12)].map(()=>({s:0,c:0})),t=today(),n=new Date(),nm=n.getHours()*60+n.getMinutes();
  for(let d=y+'-01-01';d<=y+'-12-31'&&d<=t;d=addD(d,1)){const m=+d.slice(5,7)-1;
    for(const b of occ(d)){if(d===t&&mins(b.end)>nm)continue;const l=L(b.id,d);if(l&&l.status==='rescheduled')continue;a[m].s++;if(l&&done(l))a[m].c+=l.pct/100}}
  return a.map(x=>x.s?Math.round(x.c/x.s*100):null)}
function chart(y){
  const r=monthRates(y),M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],W=600,H=220,pl=38,pr=12,pt=14,pb=28;
  const X=i=>pl+i*(W-pl-pr)/11,Y=v=>pt+(100-v)*(H-pt-pb)/100,f=v=>v.toFixed(1);
  const pts=r.map((v,i)=>v===null?null:{i,v}).filter(Boolean);
  if(!pts.length)return '<p class="note">No data yet for '+y+'. Schedule tasks and mark them Done, Partial or Missed, and your monthly line will appear here.</p>';
  let path='';r.forEach((v,i)=>{if(v!==null)path+=(i>0&&r[i-1]!==null?'L':'M')+f(X(i))+' '+f(Y(v))+' '});
  let proj='',pe=null,area='',run=[];const flush=()=>{if(run.length>1)area+=`M${f(X(run[0].i))} ${f(Y(0))} `+run.map(p=>`L${f(X(p.i))} ${f(Y(p.v))} `).join('')+`L${f(X(run[run.length-1].i))} ${f(Y(0))} Z `;run=[]};
  r.forEach((v,i)=>{if(v===null)flush();else run.push({i,v})});flush();
  if(y===NOW&&pts.length>=3){const n=pts.length,sx=pts.reduce((a,p)=>a+p.i,0),sy=pts.reduce((a,p)=>a+p.v,0),sxy=pts.reduce((a,p)=>a+p.i*p.v,0),sxx=pts.reduce((a,p)=>a+p.i*p.i,0),den=n*sxx-sx*sx,sl=den?(n*sxy-sx*sy)/den:0,last=pts[n-1];
    if(last.i<11){proj=`M${f(X(last.i))} ${f(Y(last.v))} `;for(let i=last.i+1;i<12;i++){const pv=Math.max(0,Math.min(100,last.v+sl*(i-last.i)));pe=Math.round(pv);proj+=`L${f(X(i))} ${f(Y(pv))} `}}}
  const tx='style="font-size:11px;fill:var(--mu)"',T=S.prefs.target||80,lv=pts[pts.length-1],dd=lv.v-T,
    sum=`<p><b>${M[lv.i]}: ${lv.v}%</b> — ${dd>0?dd+' points above':dd<0?(-dd)+' points below':'right on'} your ${T}% target. ${dd>=0?'On track, keep going!':'A small push can close the gap.'}${pe!==null?' If this trend continues, you are heading toward about '+pe+'% by December.':''}</p>`;
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Monthly performance for ${y}">`
   +[0,25,50,75,100].map(v=>`<line x1="${pl}" x2="${W-pr}" y1="${f(Y(v))}" y2="${f(Y(v))}" style="stroke:var(--bd)"/><text x="${pl-6}" y="${f(Y(v)+4)}" text-anchor="end" ${tx}>${v}%</text>`).join('')
   +M.map((m,i)=>`<text x="${f(X(i))}" y="${H-8}" text-anchor="middle" ${tx}>${m}</text>`).join('')
   +`<line x1="${pl}" x2="${W-pr}" y1="${f(Y(T))}" y2="${f(Y(T))}" stroke="#2ecc71" stroke-width="2" stroke-dasharray="3 5"/><text x="${W-pr}" y="${f(Y(T)-5)}" text-anchor="end" style="font-size:11px;fill:#2ecc71">Target ${T}%</text>`+(proj?`<path d="${proj}" fill="none" stroke="#4da3ff" stroke-width="2.5" stroke-dasharray="6 5"/>`:'')
   +(area?`<path d="${area}" style="fill:var(--ac);opacity:.15"/>`:'')+`<path d="${path}" fill="none" style="stroke:var(--ac)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`
   +pts.map(p=>`<circle cx="${f(X(p.i))}" cy="${f(Y(p.v))}" r="4.5" style="fill:var(--ac)"><title>${M[p.i]}: ${p.v}%</title></circle>`).join('')
   +`</svg><div class="row l"><small><b style="color:var(--ac)">●</b> Actual</small>${proj?'<small><b style="color:#4da3ff">┅</b> Projected</small>':''}<small><b style="color:#2ecc71">┅</b> Target ${T}%</small></div>${sum}<small>Each point is the % of that month's scheduled tasks you completed.${proj?' The dashed line is a rough projection from your trend so far, not a promise.':' A projected trend appears once you have 3 months of data.'}</small>`}
function vProg(){
  if((range==='week'||range==='month')&&year!==NOW)range='year';const[rs,re]=bounds(),ls=S.logs.filter(l=>l.date>=rs&&l.date<=re&&done(l)),hrs={};
  const cnt={};ls.forEach(l=>{hrs[l.cat]=(hrs[l.cat]||0)+l.dur*l.pct/100;cnt[l.cat]=(cnt[l.cat]||0)+1});
  const tot=Object.values(hrs).reduce((a,b)=>a+b,0),mx=Math.max(1,...Object.values(hrs));
  const wk=[...Array(7)].map((_,i)=>dayRate(addD(today(),-i))).filter(x=>x!==null),avg=wk.length?wk.reduce((a,b)=>a+b,0)/wk.length:0,tr=dayRate(today());
  let h=`<header class="top"><div><h1>${year} Progress</h1></div>${yearSel()}<select id="range" style="width:auto">${[['year','This year'],...(year===NOW?[['week','This week'],['month','This month']]:[]),['all','All time']].map(([v,n])=>`<option value="${v}" ${v===range?'selected':''}>${n}</option>`).join('')}</select></header>`;
  const T0=today(),tl=occ(T0),dn=tl.filter(b=>{const l=L(b.id,T0);return l&&done(l)}).length,pw=[...Array(7)].map((_,i)=>dayRate(addD(T0,-7-i))).filter(x=>x!==null),pav=pw.length?pw.reduce((a,b)=>a+b,0)/pw.length:null,dlt=pav===null?null:Math.round((avg-pav)*100),stv=streak();
  h+=`<div class="stats"><div class="sc" style="--k:#7c5cff"><span class="ico">⏱</span><small>Hours done</small><b>${tot.toFixed(1)} h</b><span class="sub">${{week:'this week',month:'this month',year:'in '+year,all:'all time'}[range]}</span></div>
  <div class="sc" style="--k:#2ecc71"><span class="ico">✅</span><small>Today's performance</small><b>${tr===null?'–':Math.round(tr*100)+'%'}</b><span class="sub">${tl.length?(dn===tl.length?'All tasks completed!':dn+' of '+tl.length+' tasks done'):'Nothing scheduled'}</span></div>
  <div class="sc" style="--k:#4da3ff"><span class="ico">📊</span><small>7-day rate</small><b>${Math.round(avg*100)}%</b><span class="sub">${dlt===null?'average of last 7 days':(dlt>=0?'↑ +':'↓ ')+dlt+'% vs previous week'}</span></div>
  <div class="sc" style="--k:#ff9f43"><span class="ico">🔥</span><small>Streak</small><b>${stv} day${stv===1?'':'s'}</b><span class="sub">in a row · ${S.prefs.streakPct||70}%+ done${stv?' · Keep going!':''}</span></div></div>`;
  h+=`<div class="sec chartsec"><h2>📈 Monthly performance</h2>${chart(year)}</div>`;
  const mr=monthRates(year).map((v,i)=>({i,v})).filter(p=>p.v!==null),ins=[],TG=S.prefs.target||80,lastv=mr.length?mr[mr.length-1].v:null,qn='Q'+(Math.floor(new Date().getMonth()/3)+1);
  if(mr.length>=2){const a=mr[mr.length-2].v,b=mr[mr.length-1].v;ins.push(b>a+2?'Your performance is improving.':b<a-2?'Last month dipped a little. A small reset can fix it.':'Your performance is steady.')}
  const top=Object.entries(hrs).sort((a,b)=>b[1]-a[1])[0];if(top&&top[1]>0)ins.push(`Most time invested: ${cat(top[0]).name} (${top[1].toFixed(1)}h).`);
  const idle=S.prefs.cats.filter(c=>!(hrs[c.id]>0)).slice(0,2).map(c=>c.name);if(idle.length&&top)ins.push(`No time logged yet in: ${idle.join(', ')}.`);
  if(!ins.length)ins.push('Log a few tasks and your insights will appear here.');
  const ng=[{t:`Maintain ${TG}%+ monthly rate`,d:lastv!==null&&lastv>=TG},...S.goals.filter(g=>g.year===year&&g.quarter===qn).slice(0,3).map(g=>({t:g.title,d:S.logs.filter(l=>l.goalId===g.id&&done(l)).reduce((a,l)=>a+l.dur*l.pct/100,0)>=g.target}))];
  h+=`<div class="trio"><div class="sec pn" style="--k:#f5a524"><h3>💡 Insights</h3><ul>${ins.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div><div class="sec pn" style="--k:#4da3ff"><h3>🎯 Next goals</h3>${ng.map(x=>`<div class="ng">${x.d?'☑':'☐'} ${esc(x.t)}</div>`).join('')}</div></div>`;
  h+=`<div class="sec"><h2>My categories</h2><div class="row l">${S.prefs.cats.map(c=>`<span class="tag" style="background:${c.color};color:#111">${esc(c.name)}</span>`).join('')||'<small>No categories yet. Add the ones you want to track.</small>'}</div><div class="row l"><select id="addcat" style="width:auto;max-width:100%">${catDrop()}</select></div></div>`;
  h+=`<div class="sec"><h2>Hours by category</h2>${S.prefs.cats.map(c=>`<div><span class="dot" style="background:${c.color}"></span>${esc(c.name)} — ${(hrs[c.id]||0).toFixed(1)}h · ${cnt[c.id]||0} session${(cnt[c.id]||0)===1?'':'s'}<div class="bar" style="--c:${c.color}"><i style="width:${(hrs[c.id]||0)/mx*100}%"></i></div></div>`).join('')}</div>`;
  h+=`<div class="sec"><div class="row l"><h2 style="flex:1">${year} Milestones</h2><button class="pri" data-a="addg">+ Goal</button></div>`;
  for(const q of['Q1','Q2','Q3','Q4']){const gs=S.goals.filter(g=>g.quarter===q&&g.year===year);h+=`<h3>${q}</h3>`+(gs.map(g=>{const d=S.logs.filter(l=>l.goalId===g.id&&done(l)).reduce((s,l)=>s+l.dur*l.pct/100,0),p=Math.min(100,d/(g.target||1)*100);return `<div class="card"><div class="meta"><b>${esc(g.title)}</b><br><small>${d.toFixed(1)} / ${g.target}h · ${Math.round(p)}%</small><div class="bar"><i style="width:${p}%"></i></div></div><div class="acts"><button data-a="editg" data-id="${g.id}">Edit</button><button class="dng" data-a="delg" data-id="${g.id}">Delete</button></div></div>`}).join('')||'<small>No goals</small>')}
  h+=`</div><div class="sec"><h2>Quarter reviews</h2><small>See your score and suggestions any time.</small><div class="row l">${[1,2,3,4].map(n=>`<button data-a="rview" data-k="${year}-Q${n}">Q${n} ${year}</button>`).join('')}</div></div><div class="sec"><h2>Journal</h2><input id="q" type="search" placeholder="Search tasks, notes, reasons, dates…"><div id="jr">${journal('')}</div></div>`;
  return h;
}
function vSet(){
  const np='Notification' in window?Notification.permission:'unsupported';
  return `<header class="top"><div><h1>Settings / Backup</h1></div></header>
<div class="sec"><h2>Appearance</h2><select id="theme"><option value="dark">Dark</option><option value="light">Light</option></select>
<label>Your name (shown on reviews)</label><input id="uname" value="${esc(S.prefs.name||'')}" placeholder="e.g. Pardon"><label>Track missed tasks from (date)</label><input type="date" id="start" value="${S.prefs.start}"><label>A streak day needs at least this much of the day's plan done</label><select id="spct">${[50,70,100].map(p=>`<option value="${p}" ${p===(S.prefs.streakPct||70)?'selected':''}>${p}%</option>`).join('')}</select><label>Monthly performance target (the green line on your graph)</label><select id="tgt">${[60,70,75,80,85,90,95,100].map(p=>`<option value="${p}" ${p===(S.prefs.target||80)?'selected':''}>${p}%</option>`).join('')}</select></div>
<div class="sec"><h2>Categories</h2>${S.prefs.cats.length?'':'<small>No categories yet. Add the ones you want to track.</small>'}${S.prefs.cats.map(c=>`<div class="row l"><input type="color" data-cc="${c.id}" value="${c.color}" style="width:50px;padding:2px"><input data-cn="${c.id}" value="${esc(c.name)}" style="flex:1"><button class="dng" data-a="delc" data-id="${c.id}">✕</button></div>`).join('')}<div class="row l"><button class="pri" data-a="addc">+ Add categories</button></div></div>
<div class="sec"><h2>Alerts</h2><small>Notifications: ${np}. Alerts only fire while the app is open; use the .ics button for alarms when it's closed.</small><div class="row l"><button data-a="notif">Enable notifications</button><button data-a="test">Test chime</button></div></div>
<div class="sec"><h2>Backup & device sync</h2><small>Export on one device, import on the other. Import merges; newer items win.</small><div class="row l"><button class="pri" data-a="export">Export Full Backup (.json)</button><button data-a="import">Import / Merge Backup (.json)</button><input type="file" id="file" accept=".json,application/json" hidden></div><p id="msg"></p></div>`;
}
function render(){
  $$('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===view));
  const old=$('#tl'),keep=old?old.scrollTop:null;
  $('#app').innerHTML={today:vToday,time:vTime,prog:vProg,set:vSet}[view]();
  const tl=$('#tl');if(tl)tl.scrollTop=keep!==null?keep:(+tl.dataset.sc||0);
  if(view==='set')$('#theme').value=S.prefs.theme;
}

/* ---------- Category picker ---------- */
const SUGG={'Health & Body':['Physical Fitness & Exercise','Health & Sleep','Health & Nutrition','Health & Energy'],
'Mind & Learning':['Education & Study','Reading & Intellectual Growth','Skill Building & Practice','Deep Work & Focus','Communication Skills','Language Learning','Mindfulness & Meditation'],
'Spirit':['Spiritual Growth','Prayer & Scripture','Gratitude & Reflection','Service & Giving'],
'Work & Money':['Career & Work','Career & Business','Finance & Wealth','Trading & Investing','Side Projects'],
'Relationships & Life':['Relationships & Social Life','Family Time','Personal Discipline','Time Management','Household & Chores','Hobbies & Fun'],
'Creative':['Design & Creativity','Video Editing & Animation','Music & Art','Writing & Journaling','Coding & Software']};
const PAL=['#4da3ff','#7c5cff','#2ecc71','#ff7ab6','#f5a524','#1fd1c0','#ff6b6b','#c3e04d','#ff9f5a','#9b8cff'];
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||DB.uid();
async function addCats(names){const have=new Set(S.prefs.cats.map(c=>c.name.toLowerCase()));
  for(const n of names){if(!n||have.has(n.toLowerCase()))continue;have.add(n.toLowerCase());let id=slug(n);while(S.prefs.cats.some(c=>c.id===id))id+='-2';S.prefs.cats.push({id,name:n,color:PAL[S.prefs.cats.length%PAL.length]})}
  await savePrefs()}
const catDrop=()=>{const have=new Set(S.prefs.cats.map(c=>c.name.toLowerCase()));return '<option value="">+ Add a category…</option>'+Object.entries(SUGG).map(([g,a])=>{const o=a.filter(n=>!have.has(n.toLowerCase()));return o.length?`<optgroup label="${esc(g)}">${o.map(n=>`<option>${esc(n)}</option>`).join('')}</optgroup>`:''}).join('')+'<option value="__custom">✏️ My own category…</option>'};
function pickCats(){
  const have=new Set(S.prefs.cats.map(c=>c.name.toLowerCase()));
  modal('Choose your categories',`<small>Pick only what you want to track. You can change this any time.</small>`+Object.entries(SUGG).map(([g,a])=>`<h4 style="margin:.9em 0 .3em">${g}</h4><div class="days">${a.map(n=>`<label><input type="checkbox" name="c" value="${esc(n)}" ${have.has(n.toLowerCase())?'checked disabled':''}> ${esc(n)}</label>`).join('')}</div>`).join('')+`<label>Or add your own (separate with commas)</label><input name="custom" placeholder="e.g. Gardening">`,
  async(v,fd)=>{const names=[...fd.getAll('c'),...(v.custom||'').split(',').map(x=>x.trim()).filter(Boolean)];
    for(const n of names){if(have.has(n.toLowerCase()))continue;have.add(n.toLowerCase());let id=slug(n);while(S.prefs.cats.some(c=>c.id===id))id+='-2';S.prefs.cats.push({id,name:n,color:PAL[S.prefs.cats.length%PAL.length]})}
    await savePrefs()},'Add');
}

/* ---------- Dialogs ---------- */
const dlg=$('#dlg');
function modal(title,body,ok,label='Save'){
  dlg.innerHTML=`<form><h3>${title}</h3>${body}<div class="row"><button type="button" class="ghost" data-x>Cancel</button><button class="pri">${label}</button></div></form>`;
  const f=$('form',dlg);$('[data-x]',dlg).onclick=()=>dlg.close();
  f.onsubmit=async e=>{e.preventDefault();await ok(Object.fromEntries(new FormData(f)),new FormData(f));dlg.close();await load();render()};
  dlg.showModal();
}
const catOpts=sel=>S.prefs.cats.map(c=>`<option value="${c.id}" ${c.id===sel?'selected':''}>${esc(c.name)}</option>`).join('');
const goalOpts=(sel,y)=>`<option value="">— none —</option>`+S.goals.filter(g=>!y||g.year===y).map(g=>`<option value="${g.id}" ${g.id===sel?'selected':''}>${g.quarter}: ${esc(g.title)}</option>`).join('');
function blockForm(id,oneOffDate,ctx,pre){
  if(!S.prefs.cats.length){pickCats();return}
  const b=S.blocks.find(x=>x.id===id)||{title:'',start:pre?pre.start:'09:00',end:pre?pre.end:'10:00',cat:(S.prefs.cats[0]||{}).id,goalId:'',priority:'med',days:[],date:oneOffDate||''};
  const one=!!b.date;
  modal(id?'Edit block':(one?'Add one-off task':'Add '+year+' weekly block'),
  `<label>Title</label><input name="title" required value="${esc(b.title)}">${ctx&&!one?`<label>Apply change to</label><select name="scope"><option value="just">Only ${ctx} (this day only)</option><option value="all">Every ${DN[pd(ctx).getDay()]} this year (whole routine)</option></select>`:''}<div class="row l"><div style="flex:1"><label>Start</label><input type="time" name="start" required value="${b.start}"></div><div style="flex:1"><label>End</label><input type="time" name="end" required value="${b.end}"></div></div>
  <label>Category</label><select name="cat">${catOpts(b.cat)}</select><label>Linked goal (optional)</label><select name="goalId">${goalOpts(b.goalId,b.year||year)}</select>
  <label>Priority</label><select name="priority">${['high','med','low'].map(p=>`<option ${p===b.priority?'selected':''}>${p}</option>`).join('')}</select>
  ${one?`<label>Date</label><input type="date" name="date" required value="${b.date}">`:`<label>Days</label><div class="days">${ORDER.map(w=>`<label><input type="checkbox" name="days" value="${w}" ${b.days.includes(w)?'checked':''}> ${DN[w]}</label>`).join('')}</div>`}`,
  async(v,fd)=>{const days=fd.getAll('days').map(Number);
    if(ctx&&!one&&v.scope==='just'){await DB.put('blocks',{...b,id:DB.uid(),title:v.title.trim(),start:v.start,end:v.end,cat:v.cat,goalId:v.goalId,priority:v.priority,days:[],date:ctx,year:+ctx.slice(0,4),created:today(),u:Date.now()});
      await DB.put('logs',{id:b.id+'_'+ctx,blockId:b.id,date:ctx,title:b.title,cat:b.cat,goalId:b.goalId||'',dur:0,status:'rescheduled',pct:0,note:'Changed for this day only',reason:'',ts:Date.now()});return}
    await DB.put('blocks',{...b,id:id||DB.uid(),title:v.title.trim(),start:v.start,end:v.end,cat:v.cat,goalId:v.goalId,priority:v.priority,days:one?[]:(days.length?days:[1,2,3,4,5]),date:one?v.date:'',year:one?+v.date.slice(0,4):(b.year||year),created:b.created||today(),u:Date.now()})});
}
function goalForm(id){
  const g=S.goals.find(x=>x.id===id)||{title:'',quarter:'Q1',target:50};
  modal(id?'Edit goal':'New 2027 goal',`<label>Goal</label><input name="title" required value="${esc(g.title)}"><label>Quarter</label><select name="quarter">${['Q1','Q2','Q3','Q4'].map(q=>`<option ${q===g.quarter?'selected':''}>${q}</option>`).join('')}</select><label>Target hours</label><input type="number" name="target" min="1" required value="${g.target}">`,
  v=>DB.put('goals',{...g,id:id||DB.uid(),title:v.title.trim(),quarter:v.quarter,target:+v.target,year:g.year||year,u:Date.now()}));
}

/* ---------- ICS ---------- */
function ics(b){
  const t=today(),y1=`${b.year||2027}-01-01`,base=t>y1?t:y1;let d=b.date||base;
  if(!b.date)for(let i=0;i<7;i++)if(b.days.includes(pd(addD(base,i)).getDay())){d=addD(base,i);break}
  const dt=(x,m)=>x.replace(/-/g,'')+'T'+m.replace(':','')+'00',e=s=>s.replace(/[\\;,]/g,'\\$&').replace(/\n/g,'\\n'),n=new Date().toISOString().replace(/[-:]|\.\d+/g,'');
  const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//2027 Focus Tracker//EN','BEGIN:VEVENT',`UID:${b.id}@focus2027`,`DTSTAMP:${n}`,`DTSTART:${dt(d,b.start)}`,`DTEND:${dt(mins(b.end)>mins(b.start)?d:addD(d,1),b.end)}`];
  if(!b.date)L.push(`RRULE:FREQ=WEEKLY;BYDAY=${b.days.map(x=>ICSD[x]).join(',')};UNTIL=${b.year||2027}1231T235959`);
  L.push(`SUMMARY:${e(b.title)}`,`DESCRIPTION:${e(cat(b.cat).name+' · priority '+b.priority)}`,'BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:${e(b.title)}`,'TRIGGER:-PT5M','END:VALARM','BEGIN:VALARM','ACTION:AUDIO','TRIGGER:-PT5M','END:VALARM','END:VEVENT','END:VCALENDAR');
  dl(L.join('\r\n'),(b.title.replace(/\W+/g,'_')||'task')+'.ics','text/calendar');
}
function dl(text,name,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}

/* ---------- Actions ---------- */
document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-a],[data-v]');if(!el||Date.now()<noClick)return;chimeInit();if(el.dataset.a&&el.closest('#dlg'))dlg.close();
  if(el.dataset.v){view=el.dataset.v;render();return}
  const{a,id,d}=el.dataset,b=S.blocks.find(x=>x.id===id);
  switch(a){
    case'prev':cur=addD(cur,-1);render();break;case'next':cur=addD(cur,1);render();break;case'goto':cur=today();render();break;
    case'addx':blockForm(null,cur);break;case'addb':blockForm();break;case'edit':blockForm(id,null,d);break;
    case'delb':if(confirm('Delete this block? Past logs are kept.')){await DB.del('blocks',id);await load();render()}break;
    case'done':setLog(b,d,{status:'done',pct:100});break;
    case'undo':await DB.del('logs',id+'_'+d);await load();render();break;
    case'part':modal('Partial progress',`<b>${esc(b.title)}</b><label>How much did you finish?</label><input type="range" name="pct" min="10" max="90" step="5" value="50" oninput="this.nextElementSibling.textContent=this.value+'%'"><output>50%</output><label>Progress note</label><textarea name="note" rows="3"></textarea>`,v=>DB.put('logs',{id:b.id+'_'+d,blockId:b.id,date:d,title:b.title,cat:b.cat,goalId:b.goalId||'',dur:dur(b),status:'partial',pct:+v.pct,note:v.note,reason:'',ts:Date.now()}));break;
    case'miss':modal('Log reason missed',`<b>${esc(b.title)}</b><label>Why was it missed?</label><textarea name="reason" rows="3" required></textarea>`,v=>DB.put('logs',{id:b.id+'_'+d,blockId:b.id,date:d,title:b.title,cat:b.cat,goalId:b.goalId||'',dur:dur(b),status:'missed',pct:0,note:'',reason:v.reason,ts:Date.now()}));break;
    case'resched':{const n=new Date(),later=hhmm(Math.min(1380,Math.ceil((n.getHours()*60+n.getMinutes()+30)/15)*15));
      modal('Reschedule',`<b>${esc(b.title)}</b><label>When</label><select name="when"><option value="today">Later today</option><option value="tomorrow">Tomorrow</option></select><label>Start time</label><input type="time" name="start" value="${later}" required>`,async v=>{
        const len=Math.round(dur(b)*60)||60,nd=v.when==='today'?today():addD(today(),1);
        await DB.put('blocks',{...b,id:DB.uid(),days:[],date:nd,year:+nd.slice(0,4),start:v.start,end:hhmm(mins(v.start)+len),created:today(),u:Date.now()});
        await DB.put('logs',{id:b.id+'_'+d,blockId:b.id,date:d,title:b.title,cat:b.cat,goalId:b.goalId||'',dur:0,status:'rescheduled',pct:0,note:'Rescheduled to '+nd,reason:'',ts:Date.now()});},'Reschedule');break}
    case'bell':if('Notification' in window&&Notification.permission==='default')Notification.requestPermission();
      modal('Repeat reminder',`<b>${esc(b.title)}</b><label>Remind me every</label><select name="n">${[['0','Off'],['1','1 min'],['2.5','2.5 min'],['5','5 min'],['10','10 min'],['15','15 min'],['30','30 min']].map(([v,n])=>`<option value="${v}" ${+v===(b.nag||0)?'selected':''}>${n}</option>`).join('')}</select><small>Repeats from the start time until you mark it Done, Partial or Missed (and stops 1 hour after it ends). Applies to this block every time it repeats. Works while the app is open.</small>`,v=>DB.put('blocks',{...b,nag:+v.n,u:Date.now()}));break;
    case'jdel':if(confirm('Delete this journal entry? The task will become unmarked again. To remove the task itself, delete its block in Timetable.')){await DB.del('logs',el.dataset.lid);await load();render()}break;
    case'jedit':{const l=LM.get(el.dataset.lid);if(!l)break;const pv=l.status==='partial'?l.pct:50;
      modal('Edit entry',`<b>${esc(l.title)}</b> <small>${l.date}</small><label>Status</label><select name="status">${['done','partial','missed'].map(x=>`<option ${x===l.status?'selected':''}>${x}</option>`).join('')}</select><label>If partial, how much? (10–90%)</label><input type="range" name="pct" min="10" max="90" step="5" value="${pv}" oninput="this.nextElementSibling.textContent=this.value+'%'"><output>${pv}%</output><label>Category</label><select name="cat">${catOpts(l.cat)}</select><label>Note or reason</label><textarea name="note" rows="3">${esc(l.note||l.reason)}</textarea>`,
      v=>DB.put('logs',{...l,status:v.status,pct:v.status==='done'?100:v.status==='partial'?+v.pct:0,cat:v.cat||l.cat,note:v.status==='missed'?'':v.note,reason:v.status==='missed'?v.note:'',ts:Date.now()}));break}
    case'bdel':{
      if(b.date){if(confirm('Delete this task? Any mark on it is removed too.')){await DB.del('blocks',b.id);await DB.del('logs',b.id+'_'+d);await load();render()}break}
      modal('Delete task',`<b>${esc(b.title)}</b><label>Delete</label><select name="w"><option value="day">Only ${d} (this day)</option><option value="all">The whole weekly routine for ${b.year} (every week)</option></select><small>Any mark on this day is removed. Journal entries from other days are kept.</small>`,
        async v=>{if(v.w==='all')await DB.del('blocks',b.id);else await DB.put('logs',{id:b.id+'_'+d,blockId:b.id,date:d,title:b.title,cat:b.cat,goalId:b.goalId||'',dur:0,status:'rescheduled',pct:0,note:'Removed for this day',reason:'',ts:Date.now()})},'Delete');break}
    case'qt':{const s1=$('#qs').value,e1=$('#qe').value;if(s1&&e1)await applyTime(b,d,s1,e1);break}
    case'tv':S.prefs.tv=S.prefs.tv==='list'?'time':'list';await savePrefs();render();break;
    case'slot':{const y=e.clientY-el.getBoundingClientRect().top,m=Math.max(0,Math.min(1380,Math.floor(y/HOUR*2)*30));blockForm(null,cur,null,{start:hhmm(m),end:hhmm(m+60)});break}
    case'blk':{const l=L(b.id,d),x=`data-id="${b.id}" data-d="${d}"`;
      dlg.innerHTML=`<div><h3>${esc(b.title)}</h3><small>${d} · ${b.start}–${b.end} · ${esc(cat(b.cat).name)}</small>${l?'':`<div class="row l"><input type="time" id="qs" value="${b.start}" style="width:auto"><span>–</span><input type="time" id="qe" value="${b.end}" style="width:auto"><button class="pri" data-a="qt" ${x}>Change time</button></div><small>Changes this day only. Use Edit to change every week.</small>`}${l?`<p class="note">Marked: ${l.status}${l.status==='partial'?' '+l.pct+'%':''}${l.note||l.reason?' · '+esc(l.note||l.reason):''}</p>`:''}<div class="acts" style="margin-top:12px">${l?`<button data-a="undo" ${x}>Undo mark</button>`:`<button class="pri" data-a="done" ${x}>Done</button><button data-a="part" ${x}>Partial</button><button data-a="miss" ${x}>Missed</button><button data-a="edit" ${x}>Edit</button><button data-a="bell" ${x}>🔔 Reminder</button>`}<button data-a="ics" data-id="${b.id}">⏰ .ics</button><button class="dng" data-a="bdel" ${x}>🗑 Delete</button></div><div class="row"><button class="ghost" data-x>Close</button></div></div>`;
      $('[data-x]',dlg).onclick=()=>dlg.close();dlg.showModal();break}
    case'ics':ics(b);break;
    case'addg':goalForm();break;case'editg':goalForm(id);break;
    case'delg':if(confirm('Delete goal?')){await DB.del('goals',id);await load();render()}break;
    case'addc':pickCats();break;
    case'delc':{const used=S.blocks.some(x=>x.cat===id)||S.logs.some(x=>x.cat===id);if(used&&!confirm('Blocks and records using this category will show as "Other". Remove it anyway?'))break;S.prefs.cats=S.prefs.cats.filter(c=>c.id!==id);await savePrefs();render();break}
    case'notif':if('Notification' in window)await Notification.requestPermission();render();break;
    case'test':chime();notify('Test alert','Alerts are working.');break;
    case'racc':case'rdec':{const k=el.dataset.k;S.prefs.reviews={...(S.prefs.reviews||{}),[k]:a==='racc'?'accepted':'declined'};await savePrefs();render();break}
    case'rview':{const[y,q]=el.dataset.k.split('-Q');showReview(+y,+q);break}
    case'export':exportAll();break;case'import':$('#file').click();break;
  }
});
document.addEventListener('change',async e=>{
  const t=e.target;
  if(t.id==='range'){range=t.value;render()}
  else if(t.id==='addcat'&&t.value){if(t.value==='__custom')modal('New category','<label>Name</label><input name="n" required>',v=>addCats([v.n.trim()]),'Add');else{await addCats([t.value]);await load();render()}}
  else if(t.id==='year')setYear(+t.value);
  else if(t.id==='tgt'){S.prefs.target=+t.value;await savePrefs()}
  else if(t.id==='spct'){S.prefs.streakPct=+t.value;await savePrefs()}
  else if(t.id==='uname'){S.prefs.name=t.value.trim();await savePrefs()}
  else if(t.id==='theme'){S.prefs.theme=t.value;document.documentElement.dataset.theme=t.value;await savePrefs()}
  else if(t.id==='start'&&t.value){S.prefs.start=t.value;await savePrefs()}
  else if(t.dataset.cn){S.prefs.cats.find(c=>c.id===t.dataset.cn).name=t.value.trim()||'Category';await savePrefs()}
  else if(t.dataset.cc){S.prefs.cats.find(c=>c.id===t.dataset.cc).color=t.value;await savePrefs()}
  else if(t.id==='file'&&t.files[0])importAll(t.files[0]);
});
document.addEventListener('input',e=>{if(e.target.id==='q')$('#jr').innerHTML=journal(e.target.value)});

/* ---------- Move blocks ---------- */
let drag=null,noClick=0;
const toast=t=>{const x=document.createElement('div');x.className='toast';x.textContent=t;document.body.append(x);setTimeout(()=>x.remove(),3500)};
async function applyTime(b,d,start,end){
  if(b.date)await DB.put('blocks',{...b,start,end,u:Date.now()});
  else{await DB.put('blocks',{...b,id:DB.uid(),days:[],date:d,year:+d.slice(0,4),start,end,created:today(),u:Date.now()});
    await DB.put('logs',{id:b.id+'_'+d,blockId:b.id,date:d,title:b.title,cat:b.cat,goalId:b.goalId||'',dur:0,status:'rescheduled',pct:0,note:'Moved for this day only',reason:'',ts:Date.now()});
    toast('Moved for this day only. To change every week, tap the block, then Edit.')}
  await load();render()}
document.addEventListener('pointerdown',e=>{
  const el=e.target.closest('.tb');if(!el||e.button>0)return;
  const b=S.blocks.find(x=>x.id===el.dataset.id),d=el.dataset.d;if(!b||L(b.id,d))return;
  const s0=mins(b.start),dur=Math.max(15,(mins(b.end)-s0+1440)%1440||60);
  drag={el,b,d,dur,y0:e.clientY,top0:parseFloat(el.style.top),s0,m:s0,active:false,touch:e.pointerType!=='mouse'};
  if(drag.touch)drag.timer=setTimeout(()=>{if(drag){drag.active=true;el.classList.add('drag');navigator.vibrate&&navigator.vibrate(25)}},450)});
document.addEventListener('pointermove',e=>{
  if(!drag)return;const dy=e.clientY-drag.y0;
  if(!drag.active){if(Math.abs(dy)>6){if(drag.touch){clearTimeout(drag.timer);drag=null}else{drag.active=true;drag.el.classList.add('drag')}}if(!drag||!drag.active)return}
  e.preventDefault();let m=Math.round((drag.top0+dy)/HOUR*4)*15;m=Math.max(0,Math.min(1440-drag.dur,m));drag.m=m;
  drag.el.style.top=m/60*HOUR+'px';const sm=drag.el.querySelector('small');if(sm)sm.textContent=hhmm(m)+'–'+hhmm(m+drag.dur)});
document.addEventListener('pointerup',async()=>{
  if(!drag)return;clearTimeout(drag.timer);const g=drag;drag=null;if(!g.active)return;noClick=Date.now()+400;
  if(g.m===g.s0){render();return}
  await applyTime(g.b,g.d,hhmm(g.m),hhmm(g.m+g.dur))});
document.addEventListener('pointercancel',()=>{if(drag){clearTimeout(drag.timer);if(drag.active)render();drag=null}});
document.addEventListener('touchmove',e=>{if(drag&&drag.active)e.preventDefault()},{passive:false});

/* ---------- Backup ---------- */
async function exportAll(){
  const data={app:'focus2027',version:1,exported:new Date().toISOString()};
  for(const s of DB.stores)data[s]=await DB.all(s);
  dl(JSON.stringify(data,null,1),`focus-backup-${today()}.json`,'application/json');
  $('#msg').textContent='Backup downloaded.';
}
async function importAll(file){
  const m=$('#msg');
  try{
    const j=JSON.parse(await file.text());if(j.app!=='focus2027')throw Error('Not a 2027 Focus backup file');
    let add=0,upd=0;
    for(const s of['blocks','logs','goals']){
      const have=new Map((await DB.all(s)).map(x=>[x.id,x]));
      for(const r of j[s]||[]){const o=have.get(r.id),nv=r.ts||r.u||0;
        if(!o){await DB.put(s,r);add++}else if(nv>(o.ts||o.u||0)){await DB.put(s,r);upd++}}
    }
    const ip=(j.settings||[]).find(x=>x.id==='prefs');
    if(ip){const ids=new Set(S.prefs.cats.map(c=>c.id));ip.cats.forEach(c=>{if(!ids.has(c.id))S.prefs.cats.push(c)});await savePrefs()}
    await load();render();$('#msg').textContent=`Merged: ${add} added, ${upd} updated.`;
  }catch(err){m.textContent='Import failed: '+err.message}
}

/* ---------- Quarter reviews ---------- */
const qEnd=(y,q)=>ymd(new Date(y,q*3,0));
function activeReview(){const t=today(),ny=+t.slice(0,4);for(const y of[ny,ny-1])for(let q=1;q<=4;q++){if(y<FIRST||y>LAST)continue;const end=qEnd(y,q);if(t>=addD(end,-2)&&t<=addD(end,14))return{y,q,end,key:`${y}-Q${q}`}}return null}
function revBanner(){const r=activeReview();if(!r)return'';const st=(S.prefs.reviews||{})[r.key];if(st==='declined'||st==='seen'||today()>=r.end)return'';
  if(st==='accepted')return `<section class="banner info"><h2>📊 Q${r.q} review on ${r.end}</h2><small>You accepted. It will open when you use the app that day.</small></section>`;
  return `<section class="banner info"><h2>📊 Your Q${r.q} review arrives on ${r.end}</h2><p class="note">See your score, what went well, and what to focus on next quarter. Would you like it?</p><div class="acts"><button class="pri" data-a="racc" data-k="${r.key}">Accept</button><button data-a="rdec" data-k="${r.key}">Decline</button></div></section>`}
function checkReview(){const r=activeReview();if(!r||dlg.open)return;const st=(S.prefs.reviews||{})[r.key];
  if(today()>=r.end&&st!=='declined'&&st!=='seen'){S.prefs.reviews={...(S.prefs.reviews||{}),[r.key]:'seen'};savePrefs();showReview(r.y,r.q)}}
function reviewData(y,q){
  const sm=(q-1)*3+1,start=`${y}-${pad(sm)}-01`,end=qEnd(y,q),t=today(),to=end<t?end:t,n=new Date(),nm=n.getHours()*60+n.getMinutes();
  let sched=0,comp=0,miss=0,unl=0;const cs={},wd={},wk={},reasons={},hrs={};
  for(let d=start;d<=to;d=addD(d,1)){const w=pd(d).getDay(),mon=addD(d,-((w+6)%7));
    for(const b of occ(d)){if(d===t&&mins(b.end)>nm)continue;const l=L(b.id,d);if(l&&l.status==='rescheduled')continue;
      sched++;const c=cs[b.cat]=cs[b.cat]||{s:0,c:0},wv=wd[w]=wd[w]||{s:0,c:0},kv=wk[mon]=wk[mon]||{s:0,c:0},v=l&&done(l)?l.pct/100:0;
      c.s++;wv.s++;kv.s++;c.c+=v;wv.c+=v;kv.c+=v;comp+=v;
      if(l&&l.status==='missed'){miss++;const r=(l.reason||'').trim().toLowerCase();if(r)reasons[r]=(reasons[r]||0)+1}else if(!l)unl++}}
  S.logs.filter(l=>l.date>=start&&l.date<=to&&done(l)).forEach(l=>hrs[l.cat]=(hrs[l.cat]||0)+l.dur*l.pct/100);
  const rate=sched?comp/sched:0,wks=Object.values(wk),cons=wks.length?wks.filter(x=>x.c/x.s>=.6).length/wks.length:0;
  const goals=S.goals.filter(g=>g.year===y&&g.quarter==='Q'+q).map(g=>{const h=S.logs.filter(l=>l.goalId===g.id&&done(l)).reduce((s,l)=>s+l.dur*l.pct/100,0);return{g,h,p:Math.min(1,h/(g.target||1))}});
  const ga=goals.length?goals.reduce((s,x)=>s+x.p,0)/goals.length:null;
  const score=sched?Math.round(100*(ga===null?.7*rate+.3*cons:.5*rate+.25*ga+.25*cons)):null;
  return{y,q,start,end,sched,miss,unl,cs,wd,rate,cons,goals,score,reasons,hrs}}
const grade=s=>s>=85?['Outstanding quarter','You showed up with real discipline. Be proud of this.']:s>=70?['Great work','Strong, steady progress. You are building something real.']:s>=50?['Solid effort','There is real progress here, and clear room to grow.']:s>=30?['You kept going','Showing up matters. A few small changes can lift the next quarter.']:['A tough quarter','Every journey has these. What counts is the fresh start you have now.'];
function insights(r){
  const good=[],bad=[],focus=[],P=o=>o.s?o.c/o.s:0,pc=o=>Math.round(P(o)*100),DF=['Sundays','Mondays','Tuesdays','Wednesdays','Thursdays','Fridays','Saturdays'];
  if(r.rate>=.7)good.push(`You completed ${Math.round(r.rate*100)}% of your scheduled blocks.`);
  if(r.cons>=.7)good.push(`${Math.round(r.cons*100)}% of your weeks were consistent (60% or more done).`);
  const cats=Object.entries(r.cs).filter(([,o])=>o.s>=3).sort((a,b)=>P(b[1])-P(a[1]));
  if(cats.length){const[bi,bo]=cats[0];if(P(bo)>=.6)good.push(`Strongest area: ${cat(bi).name} (${pc(bo)}% done).`);
    const[wi,wo]=cats[cats.length-1];if(cats.length>1&&P(wo)<.7){bad.push(`${cat(wi).name} was done only ${pc(wo)}% of the time.`);focus.push(`Give ${cat(wi).name} a smaller, easier daily block so it becomes a habit.`)}}
  const days=Object.entries(r.wd).filter(([,o])=>o.s>=3).sort((a,b)=>P(a[1])-P(b[1]));
  if(days.length>1&&P(days[0][1])<.6){bad.push(`${DF[days[0][0]]} were your hardest day (${pc(days[0][1])}% done).`);focus.push(`Plan fewer blocks on ${DF[days[0][0]]}, or move them to a better time.`)}
  const rs=Object.entries(r.reasons).sort((a,b)=>b[1]-a[1])[0];
  if(rs&&rs[1]>=2){bad.push(`Most repeated reason for missing: "${rs[0]}" (${rs[1]} times).`);focus.push(`Plan around "${rs[0]}" so it stops costing you blocks.`)}
  for(const x of r.goals){if(x.p>=1)good.push(`Goal reached: ${x.g.title}.`);else if(x.p<.5){bad.push(`Goal behind: ${x.g.title} (${Math.round(x.p*100)}%).`);focus.push(`Break "${x.g.title}" into smaller weekly blocks.`)}}
  if(r.unl>0){bad.push(`${r.unl} block${r.unl>1?'s were':' was'} never logged.`);focus.push('Log each block the same day so your score stays accurate.')}
  if(!good.length)good.push('You started tracking. That is the foundation everything else is built on.');
  if(!bad.length)bad.push('Nothing major stood out. Keep an eye on your hardest days.');
  if(!focus.length)focus.push('Keep your routine and raise one target slightly.');
  return{good,bad,focus}}
function showReview(y,q){
  const r=reviewData(y,q),nm=S.prefs.name?esc(S.prefs.name)+"'s ":'',ul=a=>'<ul>'+a.map(x=>`<li>${esc(x)}</li>`).join('')+'</ul>';
  let b=`<h3>${nm}${y} Q${q} Review</h3><small>${r.start} to ${r.end}${r.end>today()?' (so far)':''}</small>`;
  if(r.score===null)b+='<p>No scheduled blocks to score in this quarter yet. Add blocks to the timetable and log them, then come back.</p>';
  else{const[gt,gm]=grade(r.score),i=insights(r),mx=Math.max(1,...Object.values(r.hrs));
    b+=`<div class="sec" style="text-align:center"><b style="font-size:3rem;color:var(--ac)">${r.score}</b><small> / 100</small><h3>${gt}</h3><p class="note">${gm}</p></div>
    <div class="grid"><div class="stat"><small>Blocks completed</small><b>${Math.round(r.rate*100)}%</b></div><div class="stat"><small>Consistent weeks</small><b>${Math.round(r.cons*100)}%</b></div><div class="stat"><small>Missed / unlogged</small><b>${r.miss} / ${r.unl}</b></div></div>
    <div class="sec"><h3>Hours by category</h3>${S.prefs.cats.map(c=>`<div><span class="dot" style="background:${c.color}"></span>${esc(c.name)}: ${(r.hrs[c.id]||0).toFixed(1)}h<div class="bar" style="--c:${c.color}"><i style="width:${(r.hrs[c.id]||0)/mx*100}%"></i></div></div>`).join('')}</div>`
    +(r.goals.length?`<div class="sec"><h3>Goals</h3>${r.goals.map(x=>`<div>${esc(x.g.title)}: ${x.h.toFixed(1)} / ${x.g.target}h<div class="bar"><i style="width:${x.p*100}%"></i></div></div>`).join('')}</div>`:'')
    +`<div class="sec"><h3>✅ What went well</h3>${ul(i.good)}</div><div class="sec"><h3>🔧 What to improve</h3>${ul(i.bad)}</div><div class="sec"><h3>🎯 Focus for next quarter</h3>${ul(i.focus)}</div>`}
  dlg.innerHTML=`<div>${b}<div class="row"><button class="pri" data-x>Close</button></div></div>`;$('[data-x]',dlg).onclick=()=>dlg.close();dlg.showModal()}

/* ---------- Alerts ---------- */
let ac;const notified=new Set(),nagLast=new Map();
function chimeInit(){try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume()}catch{}}
function chime(){if(!ac)return;[880,1175].forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.setValueAtTime(.2,ac.currentTime+i*.2);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+i*.2+.35);o.connect(g).connect(ac.destination);o.start(ac.currentTime+i*.2);o.stop(ac.currentTime+i*.2+.4)})}
async function notify(t,body){
  chime();if(!('Notification' in window)||Notification.permission!=='granted')return;
  try{const r=await navigator.serviceWorker.getRegistration();r?r.showNotification(t,{body,icon:'icon-192.png',tag:t+body}):new Notification(t,{body})}catch{}
}
function tick(){
  if(!S.prefs)return;const n=new Date(),t=ymd(n),nm=n.getHours()*60+n.getMinutes();
  for(const b of occ(t)){if(L(b.id,t))continue;
    const s=mins(b.start),e=mins(b.end);
    if(nm>=s&&nm<s+3&&!notified.has('s'+b.id+t)){notified.add('s'+b.id+t);notify('Starting now: '+b.title,`${b.start}–${b.end}`)}
    if(nm>=e&&nm<e+10&&!notified.has('o'+b.id+t)){notified.add('o'+b.id+t);notify('Overdue: '+b.title,'Mark it done, reschedule, or log why.')}
    if(b.nag>0&&nm>=s&&nm<e+60){const k=b.id+t,last=nagLast.get(k)||0;if(Date.now()-last>=b.nag*60000){nagLast.set(k,Date.now());if(last||!notified.has('s'+k))notify('Reminder: '+b.title,`Scheduled ${b.start}–${b.end}. Mark it Done, Partial or Missed to stop reminders.`)}}}
  checkReview();if(view==='today'&&cur===t&&!dlg.open&&!drag)render();
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!dlg.open){cur=cur||today();load().then(()=>{render();checkReview()})}});

(async()=>{await load();render();checkReview();setInterval(tick,30000);tick();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});})();
})();