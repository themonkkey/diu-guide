'use strict';
// Trip planner. Pure: same input, same plan. No DOM, no clock, no network. Hours are decimals counted from midnight (Diu time) of the trip's first day.
const Planner = (() => {
  const LAT = 20.714, LON = 70.98, TZ = 5.5, GRID = 1/12;                                   // 5 minute steps
  const up = h => Math.ceil(h/GRID-1e-6)*GRID, D2R = Math.PI/180;
  const addDays = (d,n) => new Date(Date.parse(d+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
  // clock in Diu, whatever the phone's own time zone says
  const local = ms => { const t = new Date(ms+TZ*36e5); return {date:t.toISOString().slice(0,10), h:t.getUTCHours()+t.getUTCMinutes()/60}; };
  const since = (date,ms) => (ms-Date.parse(date+'T00:00:00Z'))/36e5+TZ;

  // NOAA sunrise equation, good to a minute or two at this latitude
  function sun(date){ const jc = (Date.parse(date+'T12:00:00Z')/864e5+2440587.5-TZ/24-2451545)/36525, sin = x => Math.sin(x*D2R), cos = x => Math.cos(x*D2R);
    const L = (280.46646+jc*(36000.76983+jc*.0003032))%360, M = 357.52911+jc*(35999.05029-.0001537*jc), e = .016708634-jc*(.000042037+.0000001267*jc);
    const C = sin(M)*(1.914602-jc*(.004817+.000014*jc))+sin(2*M)*(.019993-.000101*jc)+sin(3*M)*.000289, om = 125.04-1934.136*jc, lam = L+C-.00569-.00478*sin(om);
    const eps = 23+(26+(21.448-jc*(46.815+jc*(.00059-jc*.001813)))/60)/60+.00256*cos(om), dec = Math.asin(sin(eps)*sin(lam))/D2R, y = Math.tan(eps/2*D2R)**2;
    const eq = 4/D2R*(y*sin(2*L)-2*e*sin(M)+4*e*y*sin(M)*cos(2*L)-.5*y*y*sin(4*L)-1.25*e*e*sin(2*M));
    const ha = Math.acos(cos(90.833)/(cos(LAT)*cos(dec))-Math.tan(LAT*D2R)*Math.tan(dec*D2R))/D2R, noon = (720-4*LON-eq+TZ*60)/60;
    return {rise:noon-ha/15, set:noon+ha/15}; }

  const LEN = {half:'Half day', day:'One day', night:'One night and morning', two:'Two days'};
  const NIGHT = 22;                                                                          // back by 10 PM
  // hours the guest is out, one [from,to] per day
  function windows(len, start){ const end = {half:Math.min(start+5,NIGHT), day:Math.min(start+15,NIGHT)}[len];
    if (len==='half' || len==='day') return [[start,Math.max(start,end)]];
    return [[start,Math.max(start,NIGHT)], [24+5.25, 24+(len==='night'?11:NIGHT)]]; }

  // times a visit may begin and must end by, for one place on one day: [earliest start, latest start, latest end, bonus]
  function slots(id, p, d, sn, asked){ const o = d*24, R = o+sn.rise, S = o+sn.set, st = p.stay/60, W = [];
    if (id==='sunset') return [[S-35/60, S-20/60, S+45/60, 0]];
    if (id==='vanakbara') return [[o+6, o+7, o+8, 0]];
    if (id==='lunch' || id==='lunchTown') return [[o+12.25, o+14.25, o+21, 0]];
    if (id==='dinner' || id==='dinnerTown') return [[o+19, o+20.75, o+NIGHT, 0]];
    if (id==='breakfast') return [[o+7.5, o+9, o+10, 1], [o+7.5, o+10, o+11, 0]];
    if (id==='heritage') return [[R, S-.25, S+4, -1.5], [S-.25, o+20.75, o+21.5, 0]];           // nicest once the lamps are on
    if (p.hours) p.hours.forEach(([a,b]) => W.push([o+a, o+b-st, o+b, 0]));
    else { const a = id==='ghoghla' ? Math.max(R,o+8) : id==='nagoa' && !asked ? o+13.5 : R, b = S+(p.light||0);
      if (id==='gomtimata') W.push([R-.35, R+.05, b, 2]);
      if (id==='jallandhar') W.push([S-.5, S+.5, b, .6]);
      if (id==='nagoa') W.push([S-st-.25, S-st, b, 2.5], [o+15, S-st, b, 1]);
      W.push([a, b-st, b, 0]); }
    return W; }

  const WEST = ['nagoa','fudam'], DAWN = ['vanakbara','gomtimata','ghoghla'], WIDTH = 700, SLACK = 1/12;   // five easy minutes at every stop
  /* opts: places, meals, base  from data.js
           ride(a,b) -> {km,min}
           date 'YYYY-MM-DD', start hour, len, move 'scooty'|'auto'
           skip [ids], add [ids], done [keys]        done places are never planned again
           from {at, h, fresh}                       re-plan: begin here at this hour; fresh = the pick-up is still to do
     returns {items, left, suns, windows, short} */
  function plan(o){ const {places, meals, base, ride, len, move='scooty', skip=[], add=[], done=[], from} = o;
    const wins = windows(len, o.start), suns = wins.map((_,d) => sun(addDays(o.date,d))), gone = new Set([...skip,...done]), items = [], used = new Set();
    let begun = from ? !from.fresh : done.includes('start'), at = from ? from.at : 'home';
    const last = wins.length-1, put = x => items.push(x);
    wins.forEach(([w0,w1],d) => {
      let t0 = up(d===0 && from ? Math.max(from.h, w0) : from && from.h>w0 ? from.h : w0); const o24 = d*24;
      if (from && from.h>=w1) return;
      const fresh = d>0 && !(from && from.h>w0);                                               // morning after a night's sleep
      if (fresh) at = 'home';
      if (fresh && !(['vanakbara','gomtimata'].some(id => !gone.has(id) && !used.has(id)))) t0 = Math.max(t0,o24+8);
      let first = null; if (!begun){ first = {key:'start', id:'start', at:'home', view:'start', day:d, start:t0, end:t0+base.start.stay/60}; t0 = first.end; }
      const early = t0-o24<7.25, pool = [];
      for (const id in places) if (!gone.has(id) && !used.has(id)){ const asked = add.includes(id); if (len==='two' && d===0 && WEST.includes(id) && !asked && o.start<14) continue; if (last>0 && d===0 && DAWN.includes(id) && !asked) continue;
        pool.push({id, key:id, at:id, view:id, p:places[id], w:places[id].w+(asked?30:0), s:slots(id,places[id],d,suns[d],asked)}); }
      const meal = (id,key) => { if (!gone.has(key) && !skip.includes(id)) pool.push({id, key, at:meals[id].at, view:meals[id].at, p:meals[id], w:meals[id].w, s:slots(id,meals[id],d,suns[d])}); };
      const n = d ? '-'+(d+1) : ''; if (early) meal('breakfast','breakfast'+n);
      const ate = k => items.some(x => x.id===k) || done.includes(k); meal(ate('lunch')?'lunchTown':'lunch','lunch'+n); meal(ate('dinner')?'dinnerTown':'dinner','dinner'+n);
      // beam search over visiting orders
      let beam = [{t:t0, at, m:0, v:0, prev:null, x:null, n:0}], best = {v:0, node:beam[0]};
      while (beam.length){ const next = new Map();
        for (const s of beam) for (let i=0;i<pool.length;i++){ if (s.m>>i&1) continue; const c = pool[i], r = ride(s.at,c.at).min, arr = s.t+r/60+(s.prev?SLACK:0), hold = fresh && !s.prev;
          for (const [a,b,e,bonus] of c.s){ const go = up(Math.max(arr,a)); if (go>b+1e-6) continue; const fin = go+c.p.stay/60, home = ride(c.at,'home').min; if (fin>e+1e-6 || fin+home/60>w1+1e-6) continue;
            const wait = go-arr, v = s.v+c.w+bonus-r*.07-(hold?0:(wait<1/3?0:Math.min(wait,3)*1.2)), m = s.m|1<<i, k = m*32+i, old = next.get(k), node = {t:fin, at:c.at, m, v, prev:s, x:{c, start:go, end:fin, ride:r}, n:s.n+1};
            const rank = v-(fin-t0)*3.2; node.rank = rank; if (!old || rank>old.rank) next.set(k,node);
            const total = v-home*.07; if (total>best.v+1e-9) best = {v:total, node}; } }
        beam = [...next.values()].sort((a,b) => b.rank-a.rank).slice(0,WIDTH); }
      const seq = []; for (let s=best.node;s.prev;s=s.prev) seq.unshift(s.x);
      if (!seq.length) return;                                                                  // nothing fits today
      if (first){ if (fresh){ const go = up(seq[0].start-seq[0].ride/60-.25-GRID/2); if (go>first.start){ first.start = go; first.end = go+.25; } } put(first); begun = true; }
      seq.forEach(({c,start,end}) => { used.add(c.id); put({key:c.key, id:c.id, at:c.at, view:c.view, day:d, start, end}); }); at = seq[seq.length-1].c.at;
      const back = up(seq[seq.length-1].end+ride(at,'home').min/60);
      if (d<last) put({key:'night', id:'night', at:'home', view:'park', day:d, start:back, end:back}); else put({key:'end', id:'end', at:'home', view:'return', day:d, start:back, end:back});
      at = 'home'; });
    if (items.length && items[items.length-1].id==='night') Object.assign(items[items.length-1],{id:'end',key:'end',view:'return'});
    link(items, ride, from);
    // why a place is not in the plan
    const why = id => { const p = places[id]; if (skip.includes(id)) return 'skipped'; const t0 = from ? from.h : o.start;
      const open = wins.some(([a,b],d) => slots(id,p,d,suns[d],true).some(([s,l,e]) => Math.max(s,a,t0)<=l && Math.max(s,a,t0)+p.stay/60<=Math.min(e,b)));
      return open ? 'time' : id==='vanakbara' ? 'dawn' : id==='sunset' ? 'sunset' : 'closed'; };
    const left = Object.keys(places).filter(id => !used.has(id) && !done.includes(id)).map(id => ({id, why:why(id)}));
    const sights = items.filter(x => places[x.id]).length;
    return {items, left, suns, windows:wins, sights, short:sights<2}; }

  // ride into each stop, and the time to leave for the next one
  function link(items, ride, from){ items.forEach((x,i) => { const p = items[i-1], a = p ? p.at : from ? from.at : null; x.from = a; x.ride = a && a!==x.at ? ride(a,x.at) : null; x.leave = x.start-(x.ride?x.ride.min/60:0); }); return items; }

  // what is on now. done: {key: hour it was ticked}
  function status(items, done, now){ if (!items.length) return {state:'empty'};
    const i = items.findIndex(x => done[x.key]===undefined); if (i<0) return {state:'done', i:items.length-1};
    const x = items[i], fin = items[items.length-1], mins = h => Math.round(h*60), ticks = Object.values(done).filter(h => h<=now);
    if (now>Math.max(fin.start,fin.end)+1) return {state:'over', i};
    if (i===0 && now<x.start) return {state:'before', i, mins:mins(x.start-now)};
    const last = ticks.length ? Math.max(...ticks) : -1, arrive = last>x.leave ? last+(x.start-x.leave) : x.start;  // left the last stop late, so arrives late
    const late = mins(Math.max(x.end>x.start ? now-x.end : now-x.start, arrive-x.start));
    if (late>=15) return {state:'late', i, mins:late, here:now>=x.start};
    if (now>=x.start) return {state:'now', i, mins:mins(x.end-now)};
    return {state:now>=x.leave?'go':'next', i, mins:mins(x.leave-now)}; }

  return {plan, sun, status, link, local, since, addDays, windows, slots, LEN, up};
})();
if (typeof module !== 'undefined') module.exports = Planner;
