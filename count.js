'use strict';
// Anonymous counter. Each phone asks GitHub for one tiny file, once per event; GitHub counts how often each file is fetched.
// Nothing about the guest is put in the request.
(() => {
  const BASE = 'https://github.com/themonkkey/diu-guide/releases/download/count/';
  if (location.hostname !== 'themonkkey.github.io' && !window.DIU_COUNT_TEST) return;            // never count test runs
  const get = k => { try { return localStorage.getItem('diug:count:'+k); } catch { return 'blocked'; } };
  const set = (k,v) => { try { localStorage.setItem('diug:count:'+k,v); } catch {} };
  const busy = {};
  async function hit(k){
    if (busy[k] || get(k)==='sent' || get(k)==='blocked') return;
    set(k,'due'); if (!navigator.onLine) return; busy[k] = true;                                  // offline: stays due, sent later
    // GitHub counts at its first reply; the file itself may never finish loading in a browser, so 5 quiet seconds means sent. No connection fails at once.
    const wait = new Promise(r => setTimeout(r,5000));
    try { await Promise.race([fetch((window.DIU_COUNT_TEST||BASE)+k+'.txt', {mode:'no-cors', cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer'}), wait]); set(k,'sent'); } catch {}
    busy[k] = false;
  }
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const run = () => { ['open','qr','install'].forEach(k => get(k)==='due' && hit(k)); };
  if (new URLSearchParams(location.search).get('s')==='qr') hit('qr');
  if (standalone) hit('install'); else hit('open');                                              // iPhone gives no install event, so first launch from the icon counts
  addEventListener('appinstalled', () => hit('install'));
  addEventListener('online', run); run();
})();
