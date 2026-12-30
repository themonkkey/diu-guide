'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const load = (k,d) => { try { return JSON.parse(localStorage.getItem('diug:'+k)) ?? d; } catch { return d; } };
const save = (k,v) => { try { localStorage.setItem('diug:'+k, JSON.stringify(v)); } catch {} };
const esc = t => t.replace(/[&<>"]/g, c => '&#'+c.charCodeAt(0)+';');
const ico = k => `<svg aria-hidden="true"><use href="#i-${k}"/></svg>`;
const tile = (art,laid) => laid ? `<svg class="az" viewBox="0 0 40 40" aria-hidden="true"><use href="#frame"/><g class="m"><use href="#a-${art}"/></g></svg>` : `<svg class="az blank" viewBox="0 0 40 40" aria-hidden="true"><g class="m"><use href="#a-${art}"/></g></svg>`;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const buzz = p => { if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(p); };

// ---------- time, always Diu time ----------
const split = h => { const m = ((Math.round(h*60)%1440)+1440)%1440, H = Math.floor(m/60); return [`${H%12||12}:${String(m%60).padStart(2,'0')}`, H<12?'AM':'PM']; };
const hr = h => tf(h).replace(':00','');
const tf = h => split(h).join(' ');
const dur = m => { m = Math.max(1,Math.round(m)); const H = Math.floor(m/60); return H ? `${H} hr${m%60?' '+m%60+' min':''}` : `${m} min`; };
const today = () => Planner.local(Date.now()).date;
const dayName = (date,long) => { const t = today(); if (date===t) return 'Today'; if (date===Planner.addDays(t,1)) return 'Tomorrow'; return new Date(date+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:long?'long':'short',day:'numeric',month:'short',timeZone:'UTC'}); };

// ---------- the trip ----------
let trip = load('trip',null), done = load('done',{}), pack = load('pack',{}), custom = load('custom',[]);
let cur = null, st = {state:'empty'}, flying = false, scene = null, tab = '';
const now = () => Planner.since(trip.date,Date.now());
const items = () => trip ? trip.plan.items : [];
const stops = () => items().filter(x => x.id!=='night');                                       // a night's sleep is not a tile
const isDone = x => done[x.key]!==undefined;
function info(x){ const id = x.id, m = trip ? trip.move : 'scooty';                             // everything the screens need to know about one stop
  if (PLACES[id]){ const p = PLACES[id], dawn = p.dawn && x.start!==undefined && !x.extra && Math.abs(x.start+.25-x.day*24-Planner.sun(Planner.addDays(trip.date,x.day)).rise)<.45; return {...p, title:dawn?p.dawn:p.title}; }
  if (MEALS[id]) return MEALS[id];
  const home = {ll:HOME_LL, q:HOME_Q, home:true};
  if (id==='start') return {...home, ...BASE.start, ...BASE.start[m]};
  if (id==='night'){ const n = items()[items().indexOf(x)+1]; return {...home, ...BASE.night, note:`${m==='scooty'?'Lock the scooty, parking is not supervised. ':''}Quiet hours start at 11 PM.${n?` Tomorrow, leave at ${tf(n.leave)}.`:''}`}; }
  return {...home, ...BASE.end, note:m==='scooty'?'Agree the drop-off spot with your rental before you hand the scooty back.':'That is the last stop of your plan.'}; }
const hoursOf = p => p.hours ? (p.listed?'Listed ':'Open ')+p.hours.map(([a,b]) => `${tf(a).replace(':00','')} to ${tf(b).replace(':00','')}`).join(', ') : '';
const dirs = (q,move=trip?.move) => `https://www.google.com/maps/dir/?api=1&travelmode=${move==='auto'?'driving':'two-wheeler'}&destination=${encodeURIComponent(q)}`;
const planOpts = t => ({places:PLACES, meals:MEALS, base:BASE, ride:rider(t.move), date:t.date, start:t.start, len:t.len, move:t.move, skip:t.skip, add:t.add});

// Build the plan again. Finished stops keep their tiles and their times; everything else is planned from this moment if the trip has begun.
function replan(t, here){ const old = items().filter(isDone), n = Planner.since(t.date,Date.now()), o = planOpts(t), wins = Planner.windows(t.len,t.start), end = wins[wins.length-1][1];
  o.done = Object.keys(done); let from = null;
  if (n>t.start && n<end && (old.length || here)){ const open = items().filter(x => !isDone(x) && x.id!=='night')[0], last = old[old.length-1], picked = done.start!==undefined;
    let at = last ? last.at : 'home'; if (open && n>=open.start && open.id!=='start') at = open.at;
    if (near()){ let best = .4; for (const p of [...Object.entries(PLACES).map(([id,v]) => [id,v.ll]),['home',HOME_LL]]){ const k = kmTo(p[1]); if (k<best){ best = k; at = p[0]; } } }
    from = {at, h:Planner.up(n), fresh:!picked}; o.from = from; }
  const plan = Planner.plan(o);
  if (old.length){ old.forEach(x => { if (from && x.end>n){ x.end = Math.min(x.end,Math.max(n,x.start)); if (x.start>n) x.start = x.end = n; } }); old.sort((a,b) => a.start-b.start); plan.items = [...old,...plan.items]; }
  return {...t, plan}; }
function setTrip(t){ trip = t; save('trip',trip); save('done',done); if (scene) dress(); }
function moveTo(t){                                                                              // new settings, maybe a new date
  if (trip && t.date!==trip.date){ const shift = (Date.parse(t.date)-Date.parse(trip.date))/36e5, keep = {}; for (const k in done) if (PLACES[k]) keep[k] = done[k]-shift;
    trip.plan.items = items().filter(x => keep[x.key]!==undefined).map(x => ({...x, start:x.start-shift, end:x.end-shift, leave:x.leave-shift, day:x.day-shift/24})); done = keep; }
  setTrip(replan(t)); }
const change = (patch,here=true) => { delete done.end; const t = {...trip,...patch}; const k = cur && cur.key; setTrip(replan(t,here)); refresh(); cur = items().find(x => x.key===k) || items()[st.i] || items()[0]; if (scene && !flying) scene.jump(sc(cur)); paint(); if (tab==='list') rows(); if (map) drawPlan(); };
function refresh(){ st = trip ? Planner.status(stops(),done,now()) : {state:'empty'}; if (st.i===undefined) return; const x = stops()[st.i], i = items().indexOf(x), p = items()[i-1];
  if (p && p.id==='night' && now()>=p.start && now()<x.leave-.75) st = {state:'rest', i:i-1, mins:0}; else st = {...st,i}; }

// ---------- 3D trip view ----------
const clockB = $('#clock b'), clockI = $('#clock i'); let shown = '', nightOn = null;
function setClock(h){ const [a,b] = split(h); if (shown===a+b) return; shown = a+b; clockB.textContent = a; clockI.textContent = b; }
function setNight(){ const t = scene.tint(); if (t!==nightOn){ nightOn = t; $('#tour').style.setProperty('--tint',t); } }
let pinK = null, pinEls = [], mePin = null;
function onFrame(s,isFlying,night){ if (isFlying && !cur?.extra && !document.body.classList.contains('introing')) setClock(s.h); setNight(night);
  (mePin?[...pinEls,mePin]:pinEls).forEach(({el,ll}) => { const p = scene.project(ll,.9); el.style.display = p.ok ? '' : 'none'; el.style.transform = `translate(${p.x}px,${p.y}px)`; }); }
const sc = x => ({id:x.view, ll:info(x).ll, h:x.start, day:x.day});
function dress(){ const s = trip.plan.suns[0]; scene.sun(s.rise,s.set); scene.vehicle(trip.move); }
const frame = () => { if (scene && !$('#sheet').closest('[hidden]')) scene.frame($('#sheet').offsetHeight,76); };

function liveText(x){ const i = items().indexOf(x), here = i===st.i, d = dayName(Planner.addDays(trip.date,x.day));
  if (x.extra) return 'Not in your plan'; if (st.state==='over') return isDone(x)?'Done':d; if (isDone(x)) return 'Done';
  if (here) switch (st.state){ case 'now': return x.end>x.start ? `On now, until ${tf(x.end)}` : 'Welcome back'; case 'go': return `Time to go. Arrive by ${tf(x.start)}`; case 'next': return st.mins<=90 ? `Next. Leave in ${dur(st.mins)}` : `Next. Leave at ${tf(x.leave)}`;
    case 'before': return st.mins<=90 ? `Starts in ${dur(st.mins)}` : `Starts ${d.toLowerCase()==='today'?'later today':d==='Tomorrow'?'tomorrow':d}`; case 'rest': return `Rest well. Leave at ${tf(items()[i+1].leave)}`; case 'late': return 'This was the plan'; }
  return d!=='Today' ? d : i<st.i || now()>x.end ? 'Earlier today' : 'Later today'; }
function paint(){ if (!trip || !cur) return; const x = cur, p = info(x), i = items().indexOf(x), here = i===st.i;
  if (!flying || calm){ if (x.extra){ clockB.textContent = 'Extra'; clockI.textContent = 'stop'; shown = ''; } else setClock(x.start); }
  const live = $('#live p'), t = liveText(x); if (live.textContent!==t) live.textContent = t; $('#live').classList.toggle('on', here && ['now','go'].includes(st.state));
  $('#live button').hidden = here || st.i===undefined || ['over','done','late'].includes(st.state);
  const al = $('#alert'), late = st.state==='late', over = st.state==='over'; al.hidden = !(late||over); $('#live').hidden = late && here;
  if (late||over){ al.querySelector('p').textContent = late ? `Running ${dur(st.mins)} late` : 'This trip has ended'; const b = al.querySelector('button'); b.textContent = late?'Re-plan':'New trip'; b.onclick = late ? fromNow : () => openSetup(true); }
  const meta = [p.hours&&hoursOf(p), !p.hours&&p.tip, x.ride&&x.ride.km ? `${x.ride.km} km, ${x.ride.min} min ride` : ''].filter(Boolean).slice(0,2);
  $('#words').innerHTML = `<b class="h1">${p.title}</b><span class="note">${p.note}</span>${meta.length?`<span class="meta">${meta.map(m => `<i>${m}</i>`).join('')}</span>`:''}<span class="sr">More about this stop</span>`;
  $('#prev').disabled = x.extra ? false : i<=0; $('#next').disabled = x.extra ? false : i>=items().length-1; acts(); track(); heroArt(); frame(); }
function acts(lay){ const x = cur, p = info(x), d = isDone(x), here = items().indexOf(x)===st.i, a = $('#acts');
  const go = (cls,t='Directions') => `<a class="${cls}" target="_blank" rel="noopener" href="${dirs(p.q)}">${t}</a>`;
  const dn = cls => `<button class="${cls} done" aria-pressed="${d}"><span class="seal ${d&&lay?'lay':''}">${d?tile(p.art,true):''}</span>Done</button>`;
  $('#tour').classList.toggle('isdone',d);
  if (x.extra) a.innerHTML = `<button class="big light" data-a="add">Add to my plan</button>${go('ghost')}`;
  else if (x.id==='night') a.innerHTML = '<button class="big light" data-a="next">See the morning</button>';
  else if (x.id==='start') a.innerHTML = d ? dn('ghost')+'<button class="big light" data-a="next">Next stop</button>' : `<button class="big light" data-a="calls">Phone numbers</button>${dn('ghost')}`;
  else if (d) a.innerHTML = x.id==='end' ? '<button class="big light" data-a="wall">See my tile wall</button>'+dn('ghost') : '<button class="big light" data-a="next">Next stop</button>'+dn('ghost');
  else a.innerHTML = here && now()>=x.start-.02 && st.state!=='rest' ? dn('big light')+go('ghost') : go('big light')+dn('ghost');
  const el = a.querySelector('.done'); if (el) el.onclick = () => finish(x);
  a.querySelectorAll('[data-a]').forEach(b => b.onclick = () => ({add:() => addPlace(x.id), next:() => step(1), calls:() => { kitTab = 'calls'; show('kit'); }, wall})[b.dataset.a]()); }
function track(){ const l = stops(), n = l.filter(isDone).length, w = $('#track'); w.setAttribute('aria-label',`${n} of ${l.length} stops done`);
  w.innerHTML = l.map((x,i) => `<i class="${i&&l[i-1].day!==x.day?'gap ':''}${x===cur?'here ':''}${isDone(x)?'on':''}"></i>`).join(''); }
const heroArt = () => { if (!scene && !document.body.classList.contains('wait') && cur) $('#hero').innerHTML = tile(info(cur).art,true); };

function visit(x){ if (flying || x===cur) return; const from = cur; cur = x; closeSpot();
  if (!scene || calm || tab!=='tour'){ scene && scene.jump(sc(x)); paint(); return; }
  const path = roadPath(from.at,x.at), same = from.at===x.at, km = path ? rider('scooty')(from.at,x.at).km : 0;
  flying = true; $('#tour').classList.add('flying'); paint();
  scene.go(sc(from),sc(x),same?null:path,same?2200:Math.min(6500,3000+km*300), () => { flying = false; $('#tour').classList.remove('flying'); if (!cur.extra) setClock(cur.start); }); }
const step = d => { if (!trip) return; const i = cur.extra ? (st.i??0)-d : items().indexOf(cur), x = items()[i+d]; if (x) visit(x); };
$('#next').onclick = () => step(1); $('#prev').onclick = () => step(-1);
$('#live button').onclick = () => { const x = items()[st.i]; x && visit(x); };
function toggle(x){ if (isDone(x)) delete done[x.key]; else done[x.key] = Math.max(0,Math.round(now()*100)/100); save('done',done); buzz(isDone(x)?[12,40,25]:10); refresh(); if (map) drawPlan(); }
const complete = () => stops().every(isDone);
function finish(x){ if (flying) return; toggle(x); paint(); acts(true); if (isDone(x)){ if (complete()) setTimeout(wall,900); else if (x===cur) setTimeout(() => { if (cur===x && isDone(x) && tab==='tour' && !$('dialog[open]')) step(1); },1100); } }
function fromNow(){ change({}); const n = items().filter(x => !isDone(x) && x.id!=='end').length; cur = items()[st.i] || cur; if (scene) scene.jump(sc(cur)); paint(); say(n ? `New plan from ${tf(now())}. ${n} ${n===1?'stop':'stops'} left.` : 'Nothing more fits today. Time to head back.'); }
let sx = 0, sy = 0; $('#sheet').addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; }); $('#sheet').addEventListener('pointerup', e => { const x = e.clientX-sx, y = e.clientY-sy; if (Math.abs(x)>60 && Math.abs(x)>Math.abs(y)*1.6){ swiped = Date.now(); step(x<0?1:-1); } }); let swiped = 0;
$('#words').onclick = () => { if (!flying && Date.now()-swiped>400) openPlace(cur); };
addEventListener('keydown', e => { if (tab!=='tour' || !trip || $('dialog[open]') || !$('#setup').hidden || !$('#intro').hidden || !$('#fin').hidden) return; if (e.key==='ArrowRight') step(1); if (e.key==='ArrowLeft') step(-1); });

// food, cash, fuel pins inside the 3D view
function closeSpot(){ $('#spotCard').hidden = true; frame(); }
$('#nearBtn').onclick = () => { const o = $('#spotBtns').hidden; $('#spotBtns').hidden = !o; $('#nearBtn').setAttribute('aria-expanded',o); $('#nearBtn').textContent = o?'Close':'Nearby'; if (!o && pinK) $(`[data-k=${pinK}]`).click(); };
$$('#spotBtns button').forEach(b => b.onclick = () => { if (flying) return; const k = b.dataset.k; if (!scene){ show('map2d'); layer(k,true); return; } pinK = pinK===k?null:k; closeSpot(); $$('#spotBtns button').forEach(x => x.setAttribute('aria-pressed', x.dataset.k===pinK));
  $('#pins').innerHTML = ''; pinEls = !pinK ? [] : SPOTS.filter(s => s.k===pinK && s.ll).map(s => { const el = document.createElement('button'); el.className = 'p3'; el.setAttribute('aria-label',s.name); el.innerHTML = `<span>${ico(s.k)}</span>`;
    el.onclick = () => { const c = $('#spotCard'); c.innerHTML = `<div><b>${s.name}</b><small>${s.note}</small></div><a target="_blank" rel="noopener" href="${dirs(s.q||s.name+' Diu')}">Go</a><button aria-label="Close">${ico('x')}</button>`; c.hidden = false; c.querySelector('button').onclick = closeSpot; }; $('#pins').append(el); return {el, ll:s.ll}; });
  if (!pinK) scene.jump(sc(cur)); else { const [lo,la,d] = pinK==='fuel' ? [70.956,20.7125,32] : [70.9875,20.7160,15]; scene.look({tx:(lo-70.937)*1041.3, tz:-(la-20.712)*1105.7, az:0, d, el:44, uAz:0,uEl:0,uZ:1}); } });

// ---------- place card ----------
const WHY = {skipped:'You skipped this one.', time:'No time left for it in this plan.', dawn:'Only good from 6 to 7 AM. Pick a trip with a morning.', closed:'Closed during your trip hours.'};
const whyText = l => l.why==='sunset' ? `Sunset is at ${tf(trip.plan.suns[0].set)}, outside your trip hours.` : WHY[l.why];
function openPlace(x){ const p = info(x), d = !x.extra && isDone(x), left = trip.plan.left.find(l => l.id===x.id), sight = PLACES[x.id], el = $('#place'), k = near() ? kmTo(p.ll) : null, nx = items()[items().indexOf(x)+1];
  const facts = x.extra ? [['Plan',left?whyText(left):'Not in your plan']] : [['Time',x.end>x.start ? `${tf(x.start)} to ${tf(x.end)}` : tf(x.start)], nx&&x.id!=='night'&&nx.leave>x.end+.1&&['Leave by',tf(nx.leave)]];
  facts.push(p.hours&&['Hours',hoursOf(p).replace('Open ','')], p.tip&&['Good to know',p.tip], p.stay&&!x.extra&&x.ride&&x.ride.km&&['Ride here',`${x.ride.km} km, about ${x.ride.min} min`], x.extra&&['Visit',dur(p.stay)], k!==null&&['From you',k<.1?'You are here':k<1?Math.round(k*100)*10+' m':k.toFixed(1)+' km']);
  const on = tab==='tour' && cur===x, note = p.listed ? 'From public listings, not checked by the guest house. Call or look before you ride.' : '';
  el.innerHTML = `<button class="x" aria-label="Close">${ico('x')}</button><div class="phead">${tile(p.art,d)}<h2 id="placeT">${p.title}</h2></div><p>${p.note}</p><dl>${facts.filter(Boolean).map(([a,b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>${note?`<p class="fine">${note}</p>`:''}
    ${x.extra ? '<button class="big" data-a="add">Add to my plan</button>' : p.home ? '' : `<a class="big" target="_blank" rel="noopener" href="${dirs(p.q)}">Directions</a>`}
    <div class="minor">${x.id!=='night'&&!x.extra?`<button data-a="done">${d?'Undo done':'Mark done'}</button>`:''}${on?'':'<button data-a="see">See it in 3D</button>'}${(sight||MEALS[x.id])&&!x.extra&&!d?'<button data-a="skip">Skip</button>':''}${x.extra?`<a target="_blank" rel="noopener" href="${dirs(p.q)}">Directions</a>`:''}</div>`;
  if (!scene) el.querySelector('[data-a=see]')?.remove();
  const act = {add:() => addPlace(x.id), done:() => { finish(x); if (tab==='list') rows(x.key); }, see:() => { show('tour'); setTimeout(() => visit(x),60); }, skip:() => skipPlace(x)};
  el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { el.close(); act[b.dataset.a](); }); el.querySelector('.x').onclick = () => el.close(); el.showModal(); }
const extra = id => ({key:'x-'+id, id, at:id, view:id, day:0, extra:true, start:{vanakbara:6.5, sunset:trip.plan.suns[0].set-.3, heritage:19}[id]||11, end:12});
function skipPlace(x){ const id = PLACES[x.id] ? x.id : x.key, was = JSON.stringify([trip,done]); change({skip:[...trip.skip,id], add:trip.add.filter(a => a!==id)}); say(`${info(x).title} skipped. Times updated.`,'Undo',() => { [trip,done] = JSON.parse(was); save('trip',trip); save('done',done); refresh(); cur = items().find(i => i.key===x.key) || items()[st.i]; if (scene && !flying) scene.jump(sc(cur)); paint(); if (tab==='list') rows(); if (map) drawPlan(); }); }
function addPlace(id){ const t = PLACES[id].title; change({skip:trip.skip.filter(s => s!==id), add:[...trip.add.filter(a => a!==id),id]}); const x = items().find(i => i.id===id);
  if (x){ say(`${t} added at ${tf(x.start)}, ${dayName(Planner.addDays(trip.date,x.day)).toLowerCase()}.`); if (tab==='tour') visit(x); } else { trip.add = trip.add.filter(a => a!==id); save('trip',trip); const l = trip.plan.left.find(l => l.id===id); say(`${t} does not fit. ${l?whyText(l):''}`); } }

// ---------- plan ----------
const MOVE = {scooty:'scooty', auto:'auto or taxi'};
function rows(pop){ const y = $('#list').scrollTop, l = stops(), n = l.filter(isDone).length, by = {}; items().forEach(x => (by[x.day] = by[x.day]||[]).push(x));
  const s0 = items()[st.i]; let card = '';
  if (st.state==='late') card = `<div class="now warn"><div><b>Running ${dur(st.mins)} late</b><small>${info(s0).title} was set for ${tf(s0.start)}.</small></div><button class="big" id="planNow">Re-plan from now</button></div>`;
  else if (st.state==='over') card = '<div class="now warn"><div><b>This trip has ended</b><small>Your tiles are saved on this phone.</small></div><button class="big" id="planNew">Plan a new trip</button></div>';
  else if (complete() && l.length) card = `<div class="now"><div><b>Every tile laid</b><small>${l.length} of ${l.length} stops done.</small></div><button class="big" id="planWall">See my tile wall</button></div>`;
  else if (s0) card = `<button class="now" data-see="${s0.key}">${tile(info(s0).art,true)}<div><small>${liveText(s0)}</small><b>${info(s0).title}</b></div>${ico('next')}</button>`;
  const row = x => { const p = info(x), d = isDone(x), i = items().indexOf(x), nx = items()[i+1], gap = nx && nx.day===x.day ? Math.round((nx.leave-Math.max(x.end,x.start))*60) : 0, sub = [x.id!=='night'&&hoursOf(p), !p.hours&&p.tip, p.stay&&x.id!=='start'&&dur(p.stay)+' visit'].filter(Boolean);
    return `${x.ride&&x.ride.km&&x.from&&i ? `<li class="hop"><span>${x.ride.km} km, about ${x.ride.min} min</span></li>`:''}<li class="row ${d?'on':''} ${i===st.i?'cur':''}">${x.id==='night'?`<span class="slot">${tile(p.art)}</span>`:`<button class="slot ${pop===x.key?'pop':''}" data-id="${x.key}" aria-pressed="${d}" aria-label="${d?'Undo':'Mark done'}: ${esc(p.title)}">${tile(p.art,d)}</button>`}
      <button class="txt" data-see="${x.key}"><time>${tf(x.start)}</time><b>${p.title}</b>${sub.length?`<small>${sub.slice(0,2).join('. ')}</small>`:''}</button></li>${gap>=30?`<li class="hop free"><span>${dur(gap)} free. Leave by ${tf(nx.leave)}</span></li>`:''}`; };
  const S = trip.plan.suns, left = trip.plan.left;
  $('#list').innerHTML = `<header><h1>Plan</h1><button class="chip" id="edit">Change trip</button></header><p class="lead">${Planner.LEN[trip.len]} by ${MOVE[trip.move]}.<br>${n} of ${l.length} tiles laid.</p>${card}
    ${items().length?'':`<div class="empty"><b>Too late for anything today</b><p>Places are closed for now. Start fresh in the morning.</p><button class="big" id="planNew">Change trip</button></div>`}
    ${trip.plan.short&&items().length&&st.state!=='over'?'<p class="fine">Little time is left, so this plan is short. Pick a longer trip to see more.</p>':''}
    ${Object.keys(by).map(Number).sort((a,b) => a-b).map(d => `<div class="day"><h2>${dayName(Planner.addDays(trip.date,d),true)}</h2>${S[d]?`<small>${d===0&&by[d][0].start<12||d>0?`Sunrise ${tf(S[d].rise)}. `:''}Sunset ${tf(S[d].set)}</small>`:''}</div><ol class="line-up">${by[d].map(row).join('')}</ol>`).join('')}
    ${left.length?`<h2>Not in this plan</h2><ul class="spare">${left.map(l => `<li><button class="txt" data-extra="${l.id}">${tile(PLACES[l.id].art)}<span><b>${PLACES[l.id].title}</b><small>${whyText(l)}</small></span></button>${['skipped','time'].includes(l.why)?`<button class="chip" data-add="${l.id}" aria-label="Add ${esc(PLACES[l.id].title)}">Add</button>`:''}</li>`).join('')}</ul>`:''}
    ${n?'<button class="quiet" id="clearPlan">Clear all tiles</button>':''}`;
  $('#list').scrollTop = y; $('#edit').onclick = () => openSetup(); if ($('#planNow')) $('#planNow').onclick = () => { fromNow(); $('#list').scrollTop = 0; }; if ($('#planNew')) $('#planNew').onclick = () => openSetup(true); if ($('#planWall')) $('#planWall').onclick = wall;
  if ($('#clearPlan')) $('#clearPlan').onclick = () => { if (confirm('Clear every finished stop?')){ done = {}; save('done',done); change({},false); } }; }
$('#list').onclick = e => { const t = e.target.closest('[data-id]'), v = e.target.closest('[data-see]'), a = e.target.closest('[data-add]'), x = e.target.closest('[data-extra]'), find = k => items().find(i => i.key===k);
  if (t){ const k = t.dataset.id; toggle(find(k)); rows(isDone(find(k))?k:null); paint(); $(`[data-id="${k}"]`).focus({preventScroll:true}); if (complete() && isDone(find(k))) setTimeout(wall,900); }
  if (v) openPlace(find(v.dataset.see)); if (a) addPlace(a.dataset.add); if (x) openPlace(extra(x.dataset.extra)); };

// ---------- the finished wall ----------
function wall(){ const l = stops().filter(isDone), sights = l.filter(x => PLACES[x.id]).length, km = l.reduce((s,x) => s+(x.ride?x.ride.km:0),0), cols = 4, cells = Math.max(16,Math.ceil(l.length/cols)*cols), out = l.map(x => tile(info(x).art,true)); while (out.length<cells) out.push('<svg class="az" viewBox="0 0 40 40"><use href="#tile"/></svg>');
  $('#wall').innerHTML = out.map((t,i) => `<span style="animation-delay:${.15+i*.09}s">${t}</span>`).join(''); $('#wall').style.setProperty('--rows',cells/cols); $('#finP').textContent = `${sights} ${sights===1?'place':'places'}, ${Math.round(km)} km on the road. Your tile wall is complete.`; $('#fin').hidden = false; scene && scene.stop(); buzz([15,60,15,60,40]); $('#finX').focus({preventScroll:true}); }
const closeWall = () => { $('#fin').hidden = true; if (scene && tab==='tour') scene.start(); };
$('#finX').onclick = () => { closeWall(); show('list'); }; $('#finNew').onclick = () => { closeWall(); openSetup(true); };

// ---------- flat map ----------
let map, drawn, street, meDot, planLayer; const layers = {};
function drawPlan(){ planLayer.clearLayers(); const l = items(), seen = {};
  l.forEach((x,i) => { const p = i && l[i-1]; if (p && p.at!==x.at){ const path = roadPath(p.at,x.at); if (path) L.polyline(path,{color:x.day?'#a3531b':'#1b3fb8',weight:4,opacity:isDone(x)?.25:x.day===(l[st.i]?.day??x.day)?.9:.3,dashArray:x.day?'1 8':'9 7'}).addTo(planLayer); } });
  l.forEach((x,i) => { const k = info(x).ll.join(); if (seen[k] || (info(x).home && x.id!=='start')) return; seen[k] = 1; const p = info(x), here = i===st.i; L.marker(p.ll,{title:p.title,alt:p.title,zIndexOffset:here?800:0,icon:L.divIcon({className:'',html:`<div class="pin ${isDone(x)?'done':''} ${here?'here':''}">${tile(p.home?'home':p.art)}</div>`,iconSize:[44,44],iconAnchor:[22,22]})}).on('click',() => openPlace(x)).addTo(planLayer); });
  const x = l[st.i], c = $('#mapCard'); c.hidden = !x; if (x){ const p = info(x); c.innerHTML = `<button><small>${liveText(x)}</small><b>${p.title}</b></button>${p.home&&x.id==='start'?'':`<a class="chip dark" target="_blank" rel="noopener" href="${dirs(p.q)}">Directions</a>`}`; c.querySelector('button').onclick = () => openPlace(x); } }
const fitAll = () => { const d = items()[st.i]?.day, l = items().filter(x => d===undefined || x.day===d); map.fitBounds(L.latLngBounds((l.length?l:[{id:'start'}]).map(x => info(x).ll)),{paddingTopLeft:[34,120],paddingBottomRight:[78,130],animate:false}); }, fitTown = () => map.fitBounds([[20.7095,70.979],[20.7195,70.998]],{paddingTopLeft:[14,70],paddingBottomRight:[70,100],animate:false});
function setStyle(v){ const d = v!=='street'; map.removeLayer(d?street:drawn); (d?drawn:street).addTo(map); map.getContainer().classList.toggle('street',!d); $('#style').setAttribute('aria-label',d?'Show street map':'Show drawn map'); save('style',d?'drawn':'street'); }
function layer(k,on){ const l = layers[k]; on ? l.addTo(map) : map.removeLayer(l); $(`[data-layer=${k}]`).setAttribute('aria-pressed',on); if (on && map.getZoom()<13.5) k==='fuel' ? map.setView([20.7143,70.958],14,{animate:false}) : fitTown(); }
function initMap(){ map = L.map('map',{zoomControl:false,preferCanvas:true,zoomSnap:.25,minZoom:10,maxZoom:18}).setView([20.714,70.95],13);
  map.createPane('drawn').style.zIndex = 210; const art = map.createPane('art'); art.style.zIndex = 220; art.style.pointerEvents = 'none';
  map.attributionControl.setPrefix(false).addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>');
  drawn = drawnMap(map); street = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19}); setStyle(load('style','drawn'));
  const far = () => map.getContainer().classList.toggle('far',map.getZoom()<13.5); map.on('zoomend',far); far();
  ['food','cash','fuel'].forEach(k => { layers[k] = L.layerGroup(SPOTS.filter(s => s.k===k && s.ll).map(s => L.marker(s.ll,{zIndexOffset:-500,title:s.name,alt:s.name,icon:L.divIcon({className:'',html:`<div class="pin sm">${ico(k)}</div>`,iconSize:[40,40],iconAnchor:[20,20],popupAnchor:[0,-14]})}).bindPopup(`<b>${s.name}</b>${s.note}<br><a class="chip dark" target="_blank" rel="noopener" href="${dirs(s.q||s.name+' Diu')}">Directions</a>`))); });
  planLayer = L.layerGroup().addTo(map); drawPlan(); drawMe(); }
let fitN = 0; const fitLabel = () => $('#fit').setAttribute('aria-label',fitN%2?'Show the day’s route':'Show Diu town');
$('#fit').onclick = () => { fitN++; fitN%2 ? fitTown() : fitAll(); fitLabel(); }; fitLabel(); $('#style').onclick = () => setStyle(map.hasLayer(drawn)?'street':'drawn');
$$('[data-layer]').forEach(b => b.onclick = () => layer(b.dataset.layer,!map.hasLayer(layers[b.dataset.layer])));

// ---------- live location (stays on this phone) ----------
let me = null, watch = null, wantMe = false, centre = false, sayT;
function say(t,act,fn){ const e = $('#say'); e.innerHTML = `<span>${esc(t)}</span>${act?`<button>${act}</button>`:''}`; if (act) e.querySelector('button').onclick = () => { e.hidden = true; fn(); }; e.hidden = false; clearTimeout(sayT); sayT = setTimeout(() => e.hidden = true,act?7000:4500); }
const kmTo = ll => { const r = Math.PI/180, x = (ll[1]-me[1])*r*Math.cos((ll[0]+me[0])/2*r), y = (ll[0]-me[0])*r; return 6371*Math.hypot(x,y); };
const near = () => !!me && kmTo([20.714,70.95])<30;
function drawMe(){ const on = near();
  if (on && scene && !mePin){ const el = document.createElement('div'); el.className = 'me3'; el.textContent = 'You'; $('#tour').insertBefore(el,$('#sheet')); mePin = {el,ll:me}; } if (mePin){ if (on) mePin.ll = me; else { mePin.el.remove(); mePin = null; } }
  if (!map) return; if (!on){ if (meDot){ meDot.remove(); meDot = null; } return; }
  if (meDot) meDot.setLatLng(me); else meDot = L.marker(me,{interactive:false,zIndexOffset:1000,icon:L.divIcon({className:'',html:'<div class="me"></div>',iconSize:[22,22],iconAnchor:[11,11]})}).addTo(map); }
function lit(v){ $$('.gps').forEach(b => b.setAttribute('aria-pressed',v)); }
function watchOff(){ if (watch!==null) navigator.geolocation.clearWatch(watch); watch = null; }
function watchOn(){ if (watch!==null) return; watch = navigator.geolocation.watchPosition(p => { if (!wantMe) return; me = [p.coords.latitude,p.coords.longitude]; drawMe();
    if (centre){ centre = false; if (!near()) say(`You are ${Math.round(kmTo([20.714,70.95])).toLocaleString('en-IN')} km from Diu. Your dot shows once you arrive.`); else { if (tab==='map2d') map.setView(me,15); else if (cur){ const k = kmTo(info(cur).ll); say(k<.15?`You are at ${info(cur).title}.`:`${k<1?Math.round(k*100)*10+' m':k.toFixed(1)+' km'} from you to ${info(cur).title}.`); } } } },
  e => { if (e.code===1){ wantMe = false; watchOff(); lit(false); say('Location is off. Allow it for this app in phone settings.'); } else if (centre) say('Still looking for GPS. Step into the open.'); }, {enableHighAccuracy:true,timeout:15000,maximumAge:5000}); }
$$('.gps').forEach(b => b.onclick = () => { if (!navigator.geolocation) return say('This phone does not share location.');
  if (wantMe){ if (tab==='map2d' && near() && !map.getBounds().contains(me)) return map.setView(me,15); wantMe = false; me = null; watchOff(); lit(false); drawMe(); return; }
  wantMe = centre = true; lit(true); watchOn(); });

// ---------- download: the phone's own install prompt when it has one, else clear steps ----------
let installEvt = null, installed = matchMedia('(display-mode: standalone)').matches || !!navigator.standalone, saved = false;
const getBtns = () => $$('[data-get]').forEach(b => { b.hidden = installed; b.onclick = getApp; });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
addEventListener('appinstalled', () => { installed = true; installEvt = null; $('#how').close(); getBtns(); if (tab==='kit') kit(); say('Downloaded. Find Diu Guide on your home screen.'); });
function savedNote(){ $('#howO').textContent = saved ? 'Saved on this phone. It opens without internet.' : 'Still saving for offline use. Stay on internet a moment.'; }
async function getApp(){ if (installEvt){ const e = installEvt; installEvt = null; try { await e.prompt(); await e.userChoice; return; } catch {} }
  const ua = navigator.userAgent, ios = /iphone|ipad|ipod/i.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints>1), chrome = /CriOS/.test(ua), other = ios && !/Safari/.test(ua);
  $('#howS').innerHTML = (ios ? [...(other?['Open this page in <b>Chrome</b> or <b>Safari</b> first.']:[]),chrome?'Tap <b>Share</b>, the square with an up arrow, beside the web address.':'Tap <b>Share</b>, the square with an up arrow. On newer iPhones it is inside the <b>•••</b> button.','Scroll down and tap <b>Add to Home Screen</b>.','Tap <b>Add</b>, then open Diu Guide once from its new icon.'] : ['Open this page in <b>Chrome</b>.','Tap the <b>⋮</b> menu at the top right.','Tap <b>Install app</b> or <b>Add to Home screen</b>.','Open Diu Guide once from its new icon.']).map(x => `<li><span>${x}</span></li>`).join('');
  savedNote(); $('#how').showModal(); }
$('#howX').onclick = () => $('#how').close();
$$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target===d) d.close(); }));

// ---------- kit ----------
let kitTab = 'calls'; const KT = {calls:'Calls',house:'House',near:'Nearby',pack:'Pack'};
const phone = ([n,t]) => `<div class="line"><div><b>${esc(n)}</b><small>${t}</small></div><a class="chip dark" href="tel:${t.replace(/ /g,'')}" aria-label="Call ${esc(n)}">${ico('call')}Call</a></div>`;
const spot = s => `<div class="line"><div><b>${s.name}</b><small>${s.note}</small></div><a class="chip" target="_blank" rel="noopener" href="${dirs(s.q||s.name+' Diu')}" aria-label="Directions to ${esc(s.name)}">Go</a></div>`;
const packList = () => { const t = trip||{move:'scooty',len:'day'}; return [...PACK[t.move],...PACK.all,...(t.len==='night'||t.len==='two'?PACK.dawn:[]),...custom]; };
function kit(){ const y = $('#kit').scrollTop, of = k => SPOTS.filter(s => s.k===k).map(spot).join(''), auto = trip?.move==='auto', a = `<h2>Autos, taxis, tours</h2>${CONTACTS.auto.map(phone).join('')}`, b = `<h2>Scooty and bikes</h2>${CONTACTS.scooty.map(phone).join('')}`, l = packList(), n = l.filter(t => pack[t]).length;
  const body = {calls:() => `<h2>Dream Vision Guest House</h2>${CONTACTS.desk.map(phone).join('')}${auto?a+b:b+a}`,
    house:() => `<h2>Dream Vision Guest House</h2><div class="line"><div><b>Dr. Kelkar Road</b><small>Opposite Telephone Exchange (BSNL), Diu 362520</small></div><a class="chip" target="_blank" rel="noopener" href="${dirs(HOME_Q)}">Go</a></div><dl><div><dt>Check in</dt><dd>From 12 PM</dd></div><div><dt>Check out</dt><dd>By 10 AM</dd></div><div><dt>Quiet hours</dt><dd>11 PM to 7 AM</dd></div><div><dt>Water and Wi-Fi</dt><dd>Free in the common area</dd></div><div><dt>Food</dt><dd>No meals, plates or cutlery. Swiggy delivers.</dd></div><div><dt>Parking</dt><dd>Not supervised, so lock your scooty</dd></div></dl>`,
    near:() => `<p class="fine">Food picks are public listings, not from the guest house. All listings here can be out of date. Check Google Maps before you ride.</p><h2>Food</h2>${of('food')}<h2>Cash</h2>${of('cash')}<h2>Fuel</h2>${of('fuel')}`,
    pack:() => `<p class="lead">${n===l.length?'All packed.':`${n} of ${l.length} packed.`}</p>${l.map((t,i) => `<button class="pack ${pack[t]?'on':''}" data-i="${i}" aria-pressed="${!!pack[t]}"><span class="slot">${pack[t]?'<svg><use href="#tile"/></svg>':''}</span>${esc(t)}</button>`).join('')}<div class="add"><input id="newItem" aria-label="Add an item" placeholder="Something else"><button class="chip dark" id="addItem">Add</button></div>${n?'<button class="quiet" id="clearPack">Clear packing</button>':''}`}[kitTab]();
  $('#kit').innerHTML = `<header><h1>Kit</h1></header><div class="tabs" role="tablist">${Object.entries(KT).map(([k,t]) => `<button role="tab" aria-selected="${k===kitTab}" data-kt="${k}">${t}</button>`).join('')}</div>${body}
    <section class="about">${installed?'<p>The app is on this phone and opens without internet.</p>':`<button class="getapp big" data-get>${ico('get')}Download app</button>`}
    <p>Based on the Dream Vision Guest House guide. Ride times are estimates. Map data © OpenStreetMap contributors, routes by OSRM.</p><p>This app counts installs and first opens. It does not collect your name, location or trip.</p><button class="quiet" id="replay">Replay the opening</button></section>`;
  $('#kit').scrollTop = y; if (kitTab==='pack'){ $('#addItem').onclick = () => { const v = $('#newItem').value.trim(); if (!v) return; if (!packList().includes(v)) custom.push(v); save('custom',custom); kit(); }; $('#newItem').onkeydown = e => { if (e.key==='Enter') $('#addItem').click(); }; if ($('#clearPack')) $('#clearPack').onclick = () => { pack = {}; save('pack',pack); kit(); }; }
  $('#replay').onclick = () => { show('tour'); intro(); }; getBtns(); }
$('#kit').addEventListener('click', e => { const t = e.target.closest('[data-kt]'), b = e.target.closest('[data-i]'); if (t){ kitTab = t.dataset.kt; kit(); $('#kit').scrollTop = 0; $(`[data-kt=${kitTab}]`).focus({preventScroll:true}); } if (b){ const k = packList()[b.dataset.i], i = b.dataset.i; pack[k] ? delete pack[k] : pack[k] = true; save('pack',pack); kit(); $(`[data-i="${i}"]`).focus({preventScroll:true}); } });

// ---------- trip setup ----------
let draft = null, clean = false;
const quarter = h => Math.ceil(h*4-1e-6)/4;
function defaults(){ const n = Planner.local(Date.now()), t = quarter(n.h+1/60);                // sensible first guess from the clock
  if (n.h<5) return {date:n.date, start:9, len:'day', move:'scooty'};
  if (n.h<13) return {date:n.date, start:t, len:'day', move:'scooty'};
  if (n.h<15.5) return {date:n.date, start:t, len:'half', move:'scooty'};
  if (n.h<20) return {date:n.date, start:t, len:'night', move:'scooty'};
  return {date:Planner.addDays(n.date,1), start:9, len:'day', move:'scooty'}; }
function openSetup(fresh){ clean = !!fresh || !trip; draft = trip && !fresh ? {date:trip.date,start:trip.start,len:trip.len,move:trip.move} : {...defaults(), ...(trip?{move:trip.move}:{})}; $('#setX').hidden = !trip; $('#setT').textContent = trip && !fresh ? 'Change trip' : 'Your trip'; const e = $('#setup'); e.hidden = false; e.classList.remove('bye'); drawSetup(); e.querySelector('.body').scrollTop = 0; $('#setT').tabIndex = -1; $('#setT').focus({preventScroll:true}); if (scene && trip) scene.stop(); }
const radio = (n,v,on,t,s) => `<label class="opt"><input type="radio" name="${n}" value="${v}" ${on?'checked':''}><span><b>${t}</b>${s?`<small>${s}</small>`:''}</span></label>`;
function drawSetup(){ const t = today(), tm = Planner.addDays(t,1), other = draft.date!==t && draft.date!==tm, e = Planner.windows(draft.len,draft.start);
  $('#lens').innerHTML = radio('len','half',draft.len==='half','Half day','5 hours')+radio('len','day',draft.len==='day','One day','Until '+hr(Math.min(draft.start+15,22)))+radio('len','night',draft.len==='night','One night','And a morning')+radio('len','two',draft.len==='two','Two days','And a night');
  $('#days').innerHTML = radio('day',t,draft.date===t,'Today')+radio('day',tm,draft.date===tm,'Tomorrow')+`<label class="opt date"><input type="date" id="date" min="${t}" value="${other?draft.date:''}" aria-label="Another date"><span ${other?'class="sel"':''}><b>${other?dayName(draft.date):'Date'}</b></span></label>`;
  $('#moves').innerHTML = radio('move','scooty',draft.move==='scooty','Scooty')+radio('move','auto',draft.move==='auto','Auto or taxi');
  $('#date').onchange = ev => { if (ev.target.value && ev.target.value>=t){ draft.date = ev.target.value; drawSetup(); } }; $('#date').onclick = ev => { try { ev.target.showPicker(); } catch {} };
  const m = Math.round(draft.start*60); $('#at').value = `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`; sum(); }
let preview = null, late = false;
function sum(){ const keep = trip && !clean, t = {...draft, skip:keep?trip.skip:[], add:keep?trip.add:[]}; const p = preview = Planner.plan({...planOpts(t), done:keep?Object.keys(done).filter(k => PLACES[k]):[]}), end = p.items[p.items.length-1]; late = !p.items.length; const sunset = p.items.find(x => x.id==='sunset');
  $('#setSum').textContent = late ? 'Nothing fits this late. Tomorrow morning is better.' : p.short ? `A short plan, back by ${tf(end.start)}. ${p.sights?'':'Only a meal fits. '}Longer trips show more.` : `${p.sights} places${sunset?`, sunset ${tf(p.suns[sunset.day].set)}`:''}, back by ${tf(end.start)}${end.day?' next day':''}.`;
  $('#make').textContent = late ? 'Start tomorrow at 9 AM' : trip && !clean ? 'Update my plan' : 'Make my plan'; }
$('#setup').addEventListener('change', e => { const {name,value} = e.target; if (name==='len') draft.len = value; if (name==='move') draft.move = value; if (name==='day') draft.date = value; if (e.target.id==='at' && value){ const [a,b] = value.split(':').map(Number); draft.start = Math.round((a+b/60)*12)/12; } if (name==='day'||e.target.id==='at') past(); if (name||e.target.id==='at'){ const f = name && `[name="${name}"][value="${value}"]`; drawSetup(); if (f) $(f)?.focus({preventScroll:true}); } });
function past(){ const n = Planner.local(Date.now()); if (draft.date===n.date && draft.start<n.h && !(trip && !clean && trip.date===n.date)) draft.start = Math.min(23.5,quarter(n.h)); }
const nudge = d => { const s = d>0 ? Math.floor(draft.start*2+1e-6)/2+.5 : Math.ceil(draft.start*2-1e-6)/2-.5; draft.start = Math.min(23.5,Math.max(0,s)); past(); drawSetup(); };
$('#less').onclick = () => nudge(-1); $('#more').onclick = () => nudge(1);
$('#setX').onclick = () => { $('#setup').hidden = true; if (scene && tab==='tour') scene.start(); };
$('#setup').onsubmit = e => { e.preventDefault(); if (late){ draft.date = Planner.addDays(today(),1); draft.start = 9; if (draft.len==='half') draft.len = 'day'; }
  const first = !trip; if (clean){ done = {}; trip = null; setTrip(replan({...draft,skip:[],add:[]})); } else moveTo({...draft, skip:trip.skip, add:trip.add});
  refresh(); cur = items()[st.i] || items()[0]; const s = $('#setup'); s.classList.add('bye'); setTimeout(() => s.hidden = true,calm?0:500); if (map){ drawPlan(); fitN = 0; fitLabel(); fitAll(); } $('#list').scrollTop = 0;
  if (first){ show('tour'); arrive(); } else { if (scene) scene.jump(sc(cur)); paint(); show('list'); } };

// ---------- tabs ----------
function show(t){ tab = t; $$('.view').forEach(v => v.hidden = v.id!==t); $$('nav button').forEach(b => b.dataset.tab===t ? b.setAttribute('aria-current','page') : b.removeAttribute('aria-current'));
  if (scene) t==='tour' ? scene.start() : scene.stop(); if (!trip) return; refresh(); if (t==='tour') paint(); if (t==='list') rows(); if (t==='kit') kit(); if (t==='map2d'){ const f = !map; if (f) initMap(); else drawPlan(); setTimeout(() => { map.invalidateSize(); if (f) fitAll(); },40); } }
$$('nav button').forEach(b => b.onclick = () => { if (flying && b.dataset.tab!=='tour') return; show(b.dataset.tab); });
function tickClock(){ if (!trip || document.hidden) return; const a = JSON.stringify(st); refresh(); if (a===JSON.stringify(st)) return; if (tab==='tour' && !flying) paint(); if (tab==='list') rows(); if (map) drawPlan(); }
setInterval(tickClock,20000);
document.addEventListener('visibilitychange', () => { if (wantMe) document.hidden ? watchOff() : watchOn(); if (scene) document.hidden ? scene.stop() : tab==='tour' && $('#setup').hidden && scene.start(); tickClock(); });
addEventListener('resize', frame);

// ---------- opening ----------
function intro(){ const el = $('#intro'); el.hidden = false; el.classList.remove('bye'); document.body.classList.add('introing'); if (scene){ scene.size(); scene.pose(); } $('#begin').textContent = trip ? 'Continue' : 'Plan my trip';
  $('#begin').onclick = () => { if (!trip) return openSetup(); arrive(); }; }
function arrive(){ const el = $('#intro'); el.classList.add('bye'); document.body.classList.remove('introing'); setTimeout(() => el.hidden = true,950); refresh(); paint(); if (!scene || !cur) return; scene.size(); frame();
  if (calm) return scene.jump(sc(cur)); flying = true; $('#tour').classList.add('flying'); scene.intro(sc(cur),4600,() => { flying = false; $('#tour').classList.remove('flying'); setClock(cur.start); }); }

// ---------- start: screens first, then the heavy 3D scene ----------
if (trip && !trip.plan?.suns) trip = null;
if (trip){ refresh(); cur = items()[st.i] || items()[0] || null; if (!cur){ trip = null; } }
if (trip) show('tour'); else { tab = 'tour'; intro(); }
getBtns();
window.DIU = {GEO, LEGS, STOPS:[...Object.entries(PLACES).map(([id,p]) => ({id,ll:p.ll})), {id:'start',ll:HOME_LL}, {id:'lunch',ll:MEALS.lunch.ll}, {id:'dinner',ll:MEALS.dinner.ll}, {id:'breakfast',ll:MEALS.breakfast.ll}]};
function ready(){ try { if (window.createDiuScene) scene = createDiuScene($('#scene'),{onFrame}); } catch (e) { console.warn('3D unavailable'); }
  document.body.classList.remove('wait'); if (!scene){ document.body.classList.add('flat'); if (cur) heroArt(); return; }
  if (trip){ dress(); scene.jump(sc(cur)); frame(); } else { const s = Planner.sun(today()); scene.sun(s.rise,s.set); scene.pose(); }
  if (tab==='tour' && ($('#setup').hidden || !trip)) scene.start(); requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('lit'))); }
requestAnimationFrame(() => setTimeout(() => { const s = document.createElement('script'); s.src = 'scene.js'; s.onload = s.onerror = ready; document.body.append(s); },60));
if ('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js').catch(() => {}); navigator.serviceWorker.ready.then(() => { saved = true; savedNote(); }); }
