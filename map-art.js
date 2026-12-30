// Illustrated Diu map: hand-drawn SVG pieces placed on the real coastline (GEO comes from geo.js, © OpenStreetMap contributors)
const ART = {
  palm:`<path d="M48 96q-3-32 6-58" stroke="#b9793f" stroke-width="7" fill="none" stroke-linecap="round"/><g fill="#4f9a52"><path d="M54 38Q30 14 8 34q24-4 46 4z"/><path d="M54 38Q36 34 18 62q20-16 36-24z"/><path d="M54 38Q58 8 90 18 68 22 54 38z"/><path d="M54 38Q82 28 95 54 76 40 54 38z"/><path d="M54 38Q72 48 70 74 62 52 54 38z"/></g><path d="M54 38Q46 12 58 4q4 16-4 34z" fill="#6cb768"/><circle cx="52" cy="42" r="5" fill="#8a5a2b"/>`,
  boat:`<path d="M6 62h88l-14 24H22z" fill="#d9583b"/><path d="M6 62h88l-4 7H10z" fill="#fff"/><path d="M34 62V44h26v18z" fill="#f6d27a"/><path d="M39 49h7v7h-7zm11 0h7v7h-7z" fill="#4f97a8"/><path d="M68 62V16M24 62V26" stroke="#6b4b2c" stroke-width="3"/><path d="M68 17l18 7-18 7z" fill="#e2913c"/><path d="M24 27L68 18" stroke="#6b4b2c" stroke-width="1.5"/><path d="M2 90q12-8 24 0t24 0 24 0 24 0" stroke="#5fb0cc" stroke-width="4" fill="none"/>`,
  sail:`<path d="M10 70h80L76 88H24z" fill="#a8693a"/><path d="M50 68V8" stroke="#6b4b2c" stroke-width="4"/><path d="M54 10q34 26 32 52H54z" fill="#fff" stroke="#d8c9a5" stroke-width="2"/><path d="M46 18Q20 40 16 62h30z" fill="#f4b860"/>`,
  ship:`<path d="M2 62h96L86 82H12z" fill="#5d6f7c"/><path d="M4 62h92l-3 5H6z" fill="#8fa1ad"/><path d="M30 62V48h40v14zM40 48V36h20v12z" fill="#9fb0bb"/><path d="M50 36V12M42 20h16M70 54h18M30 56H14" stroke="#4a5963" stroke-width="3"/><path d="M50 12l13 4-13 5z" fill="#e2913c"/><path d="M2 88q12-7 24 0t24 0 24 0 24 0" stroke="#5fb0cc" stroke-width="4" fill="none"/>`,
  fort:`<path d="M6 88V44h8v-8h8v8h8v-8h8v8h24v-8h8v8h8v-8h8v8h8v44z" fill="#dcb98a" stroke="#97713f" stroke-width="2.5"/><path d="M32 88V24h6v-7h7v7h10v-7h7v7h6v64z" fill="#ecd0a4" stroke="#97713f" stroke-width="2.5"/><path d="M42 88V70a8 8 0 0116 0v18z" fill="#6f4f2b"/><path d="M46 36h8v12h-8zM16 58h7v10h-7zM77 58h7v10h-7z" fill="#97713f"/><path d="M50 17V2" stroke="#6b4b2c" stroke-width="2.5"/><path d="M51 2l17 5-17 6z" fill="#e2913c"/>`,
  church:`<path d="M18 92V42l32-28 32 28v50z" fill="#fffdf5" stroke="#b79d6f" stroke-width="2.5"/><path d="M12 92V34h14v58zM74 92V34h14v58z" fill="#f7e8c6" stroke="#b79d6f" stroke-width="2.5"/><path d="M11 34l8-14 8 14zM73 34l8-14 8 14z" fill="#d9583b"/><path d="M42 92V72a8 8 0 0116 0v20z" fill="#8a5a2b"/><circle cx="50" cy="48" r="8" fill="#7fc3d6" stroke="#b79d6f" stroke-width="2"/><path d="M50 14V2M45 6h10" stroke="#8a5a2b" stroke-width="3"/>`,
  gate:`<path d="M10 92V34h80v58H66V68a16 16 0 00-32 0v24z" fill="#d98e6a" stroke="#93512f" stroke-width="3"/><path d="M6 26h88v10H6z" fill="#f0b48f" stroke="#93512f" stroke-width="2"/><path d="M18 26v-8h10v8zM45 26V12h10v14zM72 26v-8h10v8z" fill="#d98e6a" stroke="#93512f" stroke-width="2"/>`,
  temple:`<path d="M18 92h64V70H18z" fill="#f4b860" stroke="#a5662a" stroke-width="2.5"/><path d="M28 70Q30 34 50 16q20 18 22 54z" fill="#e8894b" stroke="#a5662a" stroke-width="2.5"/><path d="M34 54h32M39 40h22" stroke="#a5662a" stroke-width="2.5"/><path d="M42 92V78h16v14z" fill="#7a431d"/><path d="M50 16V2" stroke="#7a431d" stroke-width="2.5"/><path d="M50 2l15 4-15 6z" fill="#d9583b"/>`,
  cave:`<path d="M4 88Q8 40 34 34q22-24 42 2 22 14 20 52z" fill="#c9a679" stroke="#8d6b42" stroke-width="2.5"/><path d="M24 88q2-34 18-32 12 2 12 32zM60 88q2-26 14-24 10 4 10 24z" fill="#5f4527"/><path d="M34 34l14 30M76 36l-8 24" stroke="#ffe59a" stroke-width="5" opacity=".9"/>`,
  umbrella:`<path d="M52 24l12 66" stroke="#8a5a2b" stroke-width="4"/><path d="M8 48Q18 8 52 16q34 2 42 30-22-10-42-4-22 0-44 6z" fill="#e8574a"/><path d="M34 44Q36 20 52 16q16 6 20 26-20-6-38 2z" fill="#fff3d6"/><path d="M4 90h92" stroke="#eccf8e" stroke-width="9" stroke-linecap="round"/><path d="M12 82l28-3 8-10" stroke="#4f97a8" stroke-width="5" fill="none"/>`,
  parasail:`<path d="M8 34Q50-14 92 34 50 18 8 34z" fill="#58b368"/><path d="M32 23Q50-6 68 23 50 17 32 23z" fill="#ffd166"/><path d="M10 34l38 36M90 34L52 70M50 20v50" stroke="#7b7b7b" stroke-width="1.5"/><circle cx="50" cy="71" r="5" fill="#c98755"/><path d="M50 76v12M50 80l-7-6M50 80l7-6M50 88l-5 9M50 88l5 9" stroke="#e8574a" stroke-width="4"/>`,
  dolphin:`<path d="M6 66Q22 22 62 28q18 2 32 18-14 0-22 2Q46 46 26 72l4 14-12-9-14 3z" fill="#6f9fc4"/><path d="M50 28q4-14 16-16-4 10-2 18z" fill="#5b89ad"/><path d="M80 45Q52 44 34 62q22-10 46-17z" fill="#dcebf5"/><circle cx="76" cy="38" r="2.4" fill="#223"/>`,
  turtle:`<ellipse cx="48" cy="52" rx="28" ry="21" fill="#4f9a52"/><path d="M34 44l14-8 14 8v16l-14 8-14-8z" fill="#7cc06f"/><circle cx="83" cy="50" r="9" fill="#8fce82"/><path d="M62 34l14-15-4 21zM62 70l14 15-4-21zM30 36L16 24l5 19zM30 68L16 80l5-19z" fill="#8fce82"/><circle cx="86" cy="48" r="1.8" fill="#223"/>`,
  fish:`<g fill="#4c9fc0"><path d="M10 30q14-12 28 0-14 12-28 0zm28 0l9-7v14z"/><path d="M48 52q14-12 28 0-14 12-28 0zm28 0l9-7v14z"/><path d="M12 72q14-12 28 0-14 12-28 0zm28 0l9-7v14z"/></g>`,
  wave:`<g stroke="#79c3dc" stroke-width="5" fill="none" stroke-linecap="round"><path d="M4 38q11-13 22 0t22 0 22 0 22 0"/><path d="M18 58q11-13 22 0t22 0 22 0"/></g>`,
  mangrove:`<path d="M10 82q40-12 80 0-40 14-80 0z" fill="#8fd0e4"/><path d="M50 52L30 82M50 52l-6 32M50 52l8 32M50 52l22 30" stroke="#a8693a" stroke-width="4"/><path d="M10 50q-2-16 16-18 6-16 24-13 18-4 24 12 18 2 16 18-40 12-80 1z" fill="#7dba4c"/><path d="M26 34q8-10 20-7M56 30q12-3 18 6" stroke="#a5d56f" stroke-width="4" fill="none"/>`,
  flamingo:`<path d="M46 56l-3 36M56 56l3 36" stroke="#e5738a" stroke-width="3"/><path d="M20 50q18-24 48-8 4 20-22 20-18 0-26-12z" fill="#f59bb0"/><path d="M62 46Q84 40 72 26 62 12 78 10" stroke="#f59bb0" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M80 8l12 8-8 3-6-6z" fill="#333"/>`,
  birds:`<g stroke="#4a4a4a" stroke-width="4" fill="none" stroke-linecap="round"><path d="M8 34q10-14 18 0 10-14 18 0"/><path d="M50 20q8-11 15 0 8-11 15 0"/><path d="M44 62q8-11 15 0 8-11 15 0"/></g>`,
  plane:`<g transform="rotate(48 50 50)"><path d="M44 12q6-16 12 0v24l36 22v9L56 56v22l12 9v6l-18-5-18 5v-6l12-9V56L8 67v-9l36-22z" fill="#ef7fa0" stroke="#b34f70" stroke-width="2"/></g>`,
  bridge:`<path d="M2 72h96v7H2z" fill="#c4553a"/><path d="M22 90V24h7v66zM71 90V24h7v66z" fill="#d9694c"/><path d="M2 68Q16 58 25 26 50 84 75 26q9 32 23 42" stroke="#d9694c" stroke-width="4" fill="none"/><path d="M38 48v24M50 56v16M62 48v24" stroke="#d9694c" stroke-width="2"/>`,
  crab:`<ellipse cx="50" cy="56" rx="25" ry="17" fill="#e8574a"/><path d="M27 48L12 32M73 48l15-16M28 66L12 78M72 66l16 12M34 71l-9 15M66 71l9 15" stroke="#e8574a" stroke-width="5"/><circle cx="11" cy="28" r="9" fill="#e8574a"/><circle cx="89" cy="28" r="9" fill="#e8574a"/><circle cx="42" cy="48" r="3" fill="#fff"/><circle cx="58" cy="48" r="3" fill="#fff"/>`,
  compass:`<circle cx="50" cy="50" r="31" fill="#fffaf0" stroke="#2b2a26" stroke-width="3"/><path d="M50 12l8 30 30 8-30 8-8 30-8-30-30-8 30-8z" fill="#2b2a26"/><path d="M50 12v38h38l-30-8zM50 88V50H12l30 8z" fill="#e2913c"/><g font-family="Georgia,serif" font-weight="700" font-size="12" text-anchor="middle" fill="#2b2a26"><text x="50" y="9">N</text><text x="50" y="100">S</text><text x="94" y="54">E</text><text x="6" y="54">W</text></g>`,
  title:`<path d="M2 40l12 10-12 10h18V40zM98 40L86 50l12 10H80V40z" fill="#c98a3f"/><path d="M12 32h76v30H12z" fill="#fff3d6" stroke="#c98a3f" stroke-width="2"/><text x="50" y="50" font-family="Marcellus,Georgia,serif" font-size="19" text-anchor="middle" fill="#3e684e">DIU</text><text x="50" y="58.5" font-family="Georgia,serif" font-style="italic" font-size="6.5" text-anchor="middle" fill="#8a6a35">Ilha de Calma</text>`,
};
// [drawing, lat, lon, width in degrees]
const ART_AT = [
  ['compass',20.7665,70.8900,.022],['title',20.655,70.942,.06],
  ['fort',20.7158,70.9995,.0062],['church',20.7128,70.9922,.0028],['gate',20.7155,70.9790,.0024],['cave',20.7096,70.9835,.0028],
  ['temple',20.7098,70.9650,.0040],['ship',20.6968,70.9800,.0120],['ship',20.7218,70.9925,.0040],
  ['umbrella',20.7100,70.9245,.0070],['parasail',20.6960,70.9200,.0110],['umbrella',20.7385,71.0125,.0080],
  ['plane',20.7165,70.9245,.0090],['bridge',20.7232,70.9855,.0060],['bridge',20.7385,70.9330,.0110],
  ['boat',20.7100,70.8655,.0110],['boat',20.7290,70.8820,.0080],['sail',20.6870,70.8900,.0110],['boat',20.6800,70.9560,.0120],
  ['sail',20.7180,71.0150,.0090],['boat',20.7265,71.0020,.0050],
  ['palm',20.7165,70.8950,.0060],['palm',20.7125,70.9010,.0050],['palm',20.7185,70.9040,.0060],['palm',20.7140,70.9075,.0050],['palm',20.7240,70.8990,.0055],
  ['palm',20.7120,70.9420,.0050],['palm',20.7105,70.9560,.0040],['palm',20.7205,70.9430,.0055],['palm',20.7245,70.9250,.0050],['palm',20.7345,71.0010,.0050],
  ['mangrove',20.7285,70.9560,.0070],['mangrove',20.7245,70.9640,.0070],['mangrove',20.7215,70.9540,.0060],['mangrove',20.7275,70.9470,.0060],['mangrove',20.7228,70.9725,.0055],
  ['flamingo',20.7260,70.9690,.0050],['birds',20.7330,70.9620,.0090],['birds',20.7320,70.9790,.0070],['crab',20.7012,70.9560,.0050],
  ['dolphin',20.6900,70.9080,.0110],['dolphin',20.6740,70.9120,.0100],['dolphin',20.7070,71.0120,.0090],['turtle',20.6960,70.8780,.0070],['turtle',20.6790,70.9790,.0070],
  ['fish',20.6930,70.9420,.0100],['fish',20.7020,71.0010,.0080],['fish',20.6720,70.8850,.0100],
  ['wave',20.6990,70.9400,.0110],['wave',20.6860,70.9330,.0120],['wave',20.6850,70.9720,.0120],['wave',20.6920,70.9960,.0110],['wave',20.6640,70.9020,.0130],['wave',20.6660,70.9760,.0130],['wave',20.7010,70.8650,.0110],['wave',20.7260,71.0160,.0100],['wave',20.6820,70.8700,.0110],['wave',20.6800,71.0060,.0120],['wave',20.6400,70.9150,.0140],['wave',20.6380,70.9700,.0140],
];
const PLACE_NAMES = [['Vanakbara',20.7215,70.8830],['Nagoa',20.7125,70.9120],['Dangarwadi',20.7235,70.9345],['Fudam',20.7130,70.9585],['Fudam Bird Sanctuary',20.7365,70.9620],
  ['Ghoghla',20.7300,70.9930],['Diu town',20.7200,70.9800],['Diu Airport',20.7120,70.9330],['Burchawada',20.7300,70.9130],['Arabian Sea',20.6720,70.9420]];
function drawnMap(map){
  const g = L.layerGroup(), cvs = L.canvas({padding:.6, pane:'drawn'}), o = x => Object.assign({renderer:cvs, interactive:false}, x);
  const land = o({color:'#e3cf9f', weight:3, fillColor:'#fdf8ea', fillOpacity:1});
  L.polygon(GEO.main, land).addTo(g); L.polygon(GEO.island, land).addTo(g); L.polygon(GEO.fortim, land).addTo(g);
  L.polygon(GEO.wls, o({stroke:false, fillColor:'#d3ebc0', fillOpacity:.9})).addTo(g);
  GEO.roads.filter(r => !r[1].every(q => q[0] > 20.742)).forEach(([big,p]) => L.polyline(p, o({color:big?'#eabf73':'#ead9b4', weight:big?4:2.5})).addTo(g));
  L.polyline(GEO.runway, o({color:'#a9a9a9', weight:7})).addTo(g);
  ART_AT.forEach(([k,lat,lon,w0]) => { const w = /fort|church|gate|cave|title|compass|wave/.test(k) || w0 <= .004 ? w0 : w0*1.4, h = w*.935;
    L.imageOverlay('data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 100 100">${ART[k]}</svg>`),
      [[lat-h/2,lon-w/2],[lat+h/2,lon+w/2]], {pane:'art'}).addTo(g); });
  PLACE_NAMES.forEach(([t,lat,lon]) => L.marker([lat,lon], {pane:'art', interactive:false, keyboard:false,
    icon:L.divIcon({className:'pname'+(/Sea/.test(t)?' sea':/Vanak|Nagoa|Ghogh|Sanct/.test(t)?'':' near-only'), html:`<span>${t}</span>`, iconSize:[0,0]})}).addTo(g));
  return g;
}
