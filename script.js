/* ═══════════════════════════════════════════════════════
   CONSTANTS — comunes
═══════════════════════════════════════════════════════ */
const SCALE   = 4;          // px/mm vista principal
const MAX_MM  = 120;
const VN_D    = 10;         // divisiones del nonio
const VN_S    = 9;          // nonio abarca 9 mm / 0.9"

// Constantes modo MM
const VN_DPX  = VN_S / VN_D * SCALE;          // 3.6 px/div (mm)

// Constantes modo PULGADAS
const IN_UNIT = 25.4;                          // mm por pulgada
const IN_MPXU = 0.1 * IN_UNIT * SCALE;        // 10.16 px por 0.1" (tick principal)
const IN_VPXU = 0.09 * IN_UNIT * SCALE;       // 9.144 px por división nonio (")
const MBW_IN  = 102;                           // ancho cuerpo móvil en modo "

// Posiciones Y
const BY1 = 124, BY2 = 162;   // viga (beam)
const JTOP = 48, JBOT = 284;  // mordazas

// Posiciones X
const FL  = 14;   // borde izquierdo parte fija
const OX  = 188;  // cara de medición 0 mm / 0"
const MBW = 58;   // ancho cuerpo móvil modo mm
const MIW = 44;   // ancho mordaza interior móvil
const MOW = 54;   // ancho mordaza exterior móvil
const BR  = 900;  // borde derecho de la viga

const CW = 920, CH = 452;
const ZT = 312, ZH = 138, ZB = 450;
const ZS = 26;   // px/mm en el zoom

/* ═══════════════════════════════════════════════════════
   STATE
═══════════════════════════════════════════════════════ */
let mm        = 0;
let unitMode  = 'mm';        // 'mm' | 'in'
let dragSX    = null, dragSM = null;
let lockInput = false;
let pActive   = false, pTarget = 0;

/* ═══════════════════════════════════════════════════════
   CANVAS
═══════════════════════════════════════════════════════ */
const canvas = document.getElementById('c');
const ctx    = canvas.getContext('2d');

const getMX  = () => OX + mm * SCALE;
const getMBW = () => unitMode === 'mm' ? MBW : MBW_IN;
const clamp  = (v,a,b) => Math.max(a, Math.min(b, v));
const $      = id => document.getElementById(id);

/* ─── LECTURA (mm o pulgadas) ─────────────────────────── */
function getReading() {
  if (unitMode === 'mm') {
    let ip = Math.floor(mm);
    const frac = mm - ip;
    let cl = Math.round(frac * VN_D);
    if (cl === VN_D) { ip++; cl = 0; }
    return {
      ip,                        // parte entera mm
      cl,                        // línea nonio (0-9)
      dec: cl / 10,              // fracción mm  (0.0–0.9)
      mainStr:  ip + '.0',       // "13.0"
      decStr:   (cl/10).toFixed(1), // "0.7"
      totalStr: mm.toFixed(1),   // "13.7"
      coinMM: ip + cl,           // posición marca coincidente desde OX (en mm)
      unit: 'mm'
    };
  } else {
    // Modo pulgadas: medida ya está ajustada a 0.01" (= 0.254 mm múltiplo)
    const inVal = mm / IN_UNIT;
    let ipT = Math.floor(inVal * 10);   // décimas de pulgada enteras  ej: 18 para 1.8"
    const fracT = inVal * 10 - ipT;
    let cl = Math.round(fracT * VN_D);
    if (cl === VN_D) { ipT++; cl = 0; }
    const mainIn  = ipT * 0.1;          // 1.8"
    const decIn   = cl  * 0.01;         // 0.06"
    const totalIn = mainIn + decIn;     // 1.86"
    return {
      ip:  ipT,                          // décimas enteras (18)
      cl,                                // línea nonio (0-9)
      dec: decIn,                        // fracción " (0.06)
      mainStr:  mainIn.toFixed(1),       // "1.8"
      decStr:   decIn.toFixed(2),        // "0.06"
      totalStr: totalIn.toFixed(2),      // "1.86"
      coinMM: (ipT + cl) * 0.1 * IN_UNIT, // posición en mm desde OX de la marca coincidente
      unit: 'in'
    };
  }
}

/* ─── setMM: ajusta precisión según modo ─────────────── */
function setMM(v, noSlider) {
  if (unitMode === 'mm') {
    mm = clamp(Math.round(v * 10) / 10, 0, MAX_MM);
  } else {
    // ajusta al 0.01" más cercano (= múltiplo de 0.254 mm)
    const inches = v / IN_UNIT;
    mm = clamp(Math.round(inches * 100) / 100 * IN_UNIT, 0, MAX_MM);
  }
  if (!noSlider) updateSlider();
  updateDisplay();
  draw();
}

function updateSlider() {
  const sl = $('slider');
  sl.value = unitMode === 'mm' ? mm : (mm / IN_UNIT).toFixed(2);
}

function sliderInput(slVal) {
  if (lockInput) return;
  const mmVal = unitMode === 'mm' ? slVal : slVal * IN_UNIT;
  setMM(mmVal, true);
}

function adjBtn(d) {
  if (lockInput) return;
  // d viene en la unidad actual
  setMM(mm + (unitMode === 'mm' ? d : d * IN_UNIT));
}

function randomize() {
  if (lockInput) return;
  if (unitMode === 'mm') {
    setMM(Math.round((5 + Math.random() * 110) * 10) / 10);
  } else {
    // 0.20" a 4.50" en pasos de 0.01"
    const rnd = Math.round((0.20 + Math.random() * 4.30) * 100) / 100;
    setMM(rnd * IN_UNIT);
  }
}

/* ─── TOGGLE DE UNIDAD ────────────────────────────────── */
function toggleUnit() {
  if (unitMode === 'mm') {
    unitMode = 'in';
    // ajustar al 0.01" más cercano
    const inches = Math.round(mm / IN_UNIT * 100) / 100;
    mm = clamp(inches * IN_UNIT, 0, MAX_MM);
  } else {
    unitMode = 'mm';
    mm = clamp(Math.round(mm * 10) / 10, 0, MAX_MM);
  }
  updateModeUI();
  updateDisplay();
  draw();
}

function updateModeUI() {
  const isMM = unitMode === 'mm';

  /* ── colores de modo ── */
  $('header-reading').classList.toggle('in-mode', !isMM);
  $('bignum-disp').classList.toggle('in-mode', !isMM);
  const tog = $('unit-toggle');
  tog.classList.toggle('in-mode', !isMM);
  tog.textContent = isMM ? '🔄 Cambiar a pulgadas (in)' : '🔄 Cambiar a milímetros (mm)';
  $('slider').classList.toggle('in-mode', !isMM);

  /* ── slider ── */
  const sl = $('slider');
  sl.min  = 0;
  sl.max  = isMM ? 120 : (MAX_MM / IN_UNIT).toFixed(2);
  sl.step = isMM ? 0.1 : 0.01;
  $('sl-min').textContent = '0';
  $('sl-max').textContent = isMM ? '120 mm' : '4.72"';

  /* ── botones de ajuste ── */
  const mm_cfg  = [[-5,'−5 mm'],[-1,'−1 mm'],[-0.1,'−0.1'],[0.1,'+0.1'],[1,'+1 mm'],[5,'+5 mm']];
  const in_cfg  = [[-0.5,'−0.5"'],[-0.1,'−0.1"'],[-0.01,'−0.01"'],[0.01,'+0.01"'],[0.1,'+0.1"'],[0.5,'+0.5"']];
  const cfg = isMM ? mm_cfg : in_cfg;
  const btns = $('adj-btns').querySelectorAll('button');
  btns.forEach((b,i) => {
    b.textContent = cfg[i][1];
    b.onclick = () => adjBtn(cfg[i][0]);
  });

  /* ── etiquetas de unidad ── */
  const ulbl = isMM ? 'mm' : '"';
  document.querySelectorAll('.ulbl').forEach(el => el.textContent = ulbl);
  $('br-unit').textContent = ulbl;
  $('hr-unit').textContent = ulbl;

  /* ── hint de teclado ── */
  $('kbhint').innerHTML = isMM
    ? '<strong>Teclado:</strong> <kbd>←</kbd><kbd>→</kbd> ±0.1 mm &nbsp;·&nbsp; <kbd>Shift</kbd>+<kbd>←</kbd><kbd>→</kbd> ±1 mm<br><strong>Mouse / Táctil:</strong> arrastra el instrumento'
    : '<strong>Teclado:</strong> <kbd>←</kbd><kbd>→</kbd> ±0.01" &nbsp;·&nbsp; <kbd>Shift</kbd>+<kbd>←</kbd><kbd>→</kbd> ±0.1"<br><strong>Mouse / Táctil:</strong> arrastra el instrumento';

  /* ── formulario de práctica ── */
  $('pform-label').textContent = isMM ? 'Escribe tu lectura (mm):' : 'Escribe tu lectura (in):';
  const ans = $('ans');
  ans.step        = isMM ? 0.1  : 0.01;
  ans.placeholder = isMM ? 'ej. 47.3' : 'ej. 1.86';
  ans.max         = isMM ? 120  : 4.72;
}

/* ─── DISPLAY ─────────────────────────────────────────── */
function updateDisplay() {
  const r = getReading();
  const hidden = lockInput && pActive;

  if (hidden) {
    ['hr-int','br-int'].forEach(id => $(id).textContent = '??');
    ['hr-dec','br-dec'].forEach(id => $(id).textContent = '?');
    $('bv-int').textContent = '??';
    $('bv-dec').textContent = '?.??';
    $('bv-tot').textContent = '?.??';
  } else {
    if (unitMode === 'mm') {
      const is = String(r.ip).padStart(2, '0');
      $('hr-int').textContent = is;   $('hr-dec').textContent = r.cl;
      $('br-int').textContent = is;   $('br-dec').textContent = r.cl;
      $('bv-int').textContent = r.ip;
      $('bv-dec').textContent = r.dec.toFixed(1);
      $('bv-tot').textContent = mm.toFixed(1);
    } else {
      const inStr = (mm / IN_UNIT).toFixed(2);   // "1.86"
      const [iP, dP] = inStr.split('.');          // ["1","86"]
      $('hr-int').textContent = iP;   $('hr-dec').textContent = dP;
      $('br-int').textContent = iP;   $('br-dec').textContent = dP;
      $('bv-int').textContent = r.mainStr;   // "1.8"
      $('bv-dec').textContent = r.decStr;    // "0.06"
      $('bv-tot').textContent = r.totalStr;  // "1.86"
    }
  }
  $('pbadge').style.display = (lockInput && pActive) ? 'flex' : 'none';
  updateSlider();
}

/* ═══════════════════════════════════════════════════════
   GRADIENTES METÁLICOS
═══════════════════════════════════════════════════════ */
function gV(y1, y2, dark) {
  const g = ctx.createLinearGradient(0, y1, 0, y2);
  if (dark) {
    g.addColorStop(0,'#6878a0'); g.addColorStop(.3,'#9aa8c4');
    g.addColorStop(.7,'#b4c0d8'); g.addColorStop(1,'#606880');
  } else {
    g.addColorStop(0,'#b4c4dc'); g.addColorStop(.2,'#d8e8f8');
    g.addColorStop(.5,'#eaf4ff'); g.addColorStop(.8,'#ccdaee');
    g.addColorStop(1,'#a0aec4');
  }
  return g;
}

/* ═══════════════════════════════════════════════════════
   DRAW: fondo
═══════════════════════════════════════════════════════ */
function drawBg() {
  ctx.fillStyle = '#050d1a'; ctx.fillRect(0,0,CW,ZT);
  ctx.fillStyle = '#030b14'; ctx.fillRect(0,ZT,CW,ZH);
  ctx.fillStyle = 'rgba(22,44,70,0.55)';
  for (let x=40;x<CW;x+=40) for (let y=40;y<ZT;y+=40) {
    ctx.beginPath(); ctx.arc(x,y,0.7,0,2*Math.PI); ctx.fill();
  }
  ctx.strokeStyle='#162840'; ctx.lineWidth=1;
  ctx.setLineDash([6,4]);
  ctx.beginPath(); ctx.moveTo(0,ZT); ctx.lineTo(CW,ZT); ctx.stroke();
  ctx.setLineDash([]);

  // indicador de modo en canvas
  const isMM = unitMode === 'mm';
  const modeColor = isMM ? '#3dc8f0' : '#c060e8';
  ctx.fillStyle = modeColor + '18';
  ctx.fillRect(CW-86, 8, 78, 22);
  ctx.strokeStyle = modeColor + '60'; ctx.lineWidth=1;
  ctx.strokeRect(CW-86, 8, 78, 22);
  ctx.fillStyle = modeColor; ctx.font='bold 11px monospace'; ctx.textAlign='right';
  ctx.fillText(isMM ? '● mm MODE' : '● in MODE', CW-14, 23);
}

/* ═══════════════════════════════════════════════════════
   DRAW: viga (beam)
═══════════════════════════════════════════════════════ */
function drawBeam() {
  ctx.fillStyle = gV(BY1,BY2,false);
  ctx.fillRect(OX,BY1,BR-OX,BY2-BY1);
  ctx.fillStyle='rgba(255,255,255,0.22)'; ctx.fillRect(OX,BY1,BR-OX,2);
  ctx.fillStyle='rgba(0,0,0,0.28)'; ctx.fillRect(OX,BY2-2,BR-OX,2);
}

/* ═══════════════════════════════════════════════════════
   DRAW: escala principal (ticks sobre la viga)
═══════════════════════════════════════════════════════ */
function drawMainScale() {
  if (unitMode === 'mm') {
    for (let i=0; i<=MAX_MM; i++) {
      const x = OX + i*SCALE;
      if (x > BR+2) break;
      let h,w,c;
      if      (i%10===0){h=17;w=1.5;c='#16223a';}
      else if (i%5===0) {h=11;w=1.0;c='#141e38';}
      else              {h=6; w=0.6;c='#121c34';}
      ctx.fillStyle=c; ctx.fillRect(x-w/2,BY1+1,w,h);
    }
  } else {
    // Pulgadas: ticks cada 1/10" = 2.54 mm = IN_MPXU px
    const maxT = Math.ceil(MAX_MM / IN_MPXU * SCALE) + 2; // max ticks ≈ 47
    for (let t=0; t<=50; t++) {
      const x = OX + t * IN_MPXU;
      if (x > BR+2) break;
      let h,w,c;
      if      (t%10===0){h=17;w=1.5;c='#16223a';}  // 1"
      else if (t%5===0) {h=11;w=1.0;c='#141e38';}  // 0.5"
      else              {h=6; w=0.6;c='#121c34';}   // 0.1"
      ctx.fillStyle=c; ctx.fillRect(x-w/2,BY1+1,w,h);
    }
  }
}

/* ─── etiquetas de escala (encima de la viga) ─────────── */
function drawScaleLabels() {
  const mx  = getMX();
  const mbw = getMBW();
  ctx.font='bold 8px monospace'; ctx.textAlign='center';

  if (unitMode === 'mm') {
    for (let i=0; i<=MAX_MM; i+=10) {
      const x = OX + i*SCALE;
      if (x > BR) break;
      if (x >= mx-1 && x <= mx+mbw+1) continue;
      const lbl = String(i);
      const tw = ctx.measureText(lbl).width;
      ctx.fillStyle='rgba(4,10,20,0.82)'; ctx.fillRect(x-tw/2-3,BY1-16,tw+6,12);
      ctx.fillStyle='#485e78'; ctx.fillText(lbl,x,BY1-6);
    }
  } else {
    // etiquetas cada 0.5" (cada 5 décimas)
    for (let t=0; t<=50; t+=5) {
      const x = OX + t * IN_MPXU;
      if (x > BR) break;
      if (x >= mx-1 && x <= mx+mbw+1) continue;
      const lbl = (t*0.1).toFixed(1) + '"';
      const tw = ctx.measureText(lbl).width;
      ctx.fillStyle='rgba(10,4,22,0.85)'; ctx.fillRect(x-tw/2-3,BY1-16,tw+6,12);
      ctx.fillStyle='#7848a8'; ctx.fillText(lbl,x,BY1-6);
    }
  }
}

/* ═══════════════════════════════════════════════════════
   DRAW: parte fija (mordazas + cuerpo)
═══════════════════════════════════════════════════════ */
function drawFixedBody() {
  ctx.fillStyle=gV(JTOP,BY1,false); ctx.fillRect(FL,JTOP,OX-FL,BY1-JTOP);
  ctx.fillStyle=gV(BY1,BY2,true);   ctx.fillRect(FL,BY1,OX-FL,BY2-BY1);
  ctx.fillStyle=gV(BY2,JBOT,false); ctx.fillRect(FL,BY2,OX-FL,JBOT-BY2);

  ctx.fillStyle='rgba(255,255,255,0.17)'; ctx.fillRect(FL,JTOP,2,JBOT-JTOP);

  ctx.strokeStyle='#486070'; ctx.lineWidth=0.8;
  ctx.beginPath();
  ctx.moveTo(FL,BY1); ctx.lineTo(OX,BY1);
  ctx.moveTo(FL,BY2); ctx.lineTo(OX,BY2);
  ctx.stroke();

  ctx.strokeStyle='#cc1e30'; ctx.lineWidth=2.5;
  ctx.beginPath(); ctx.moveTo(OX,JTOP); ctx.lineTo(OX,JBOT); ctx.stroke();

  ctx.strokeStyle='rgba(70,90,120,0.35)'; ctx.lineWidth=0.5;
  ctx.strokeRect(FL,JTOP,OX-FL,BY1-JTOP);
  ctx.strokeRect(FL,BY2,OX-FL,JBOT-BY2);

  [[FL+12,JTOP+14],[FL+12,(JTOP+BY1)*0.5],[FL+12,BY2+16],[FL+12,JBOT-16]].forEach(([rx,ry])=>{
    ctx.fillStyle='#566882'; ctx.beginPath(); ctx.arc(rx,ry,3.5,0,2*Math.PI); ctx.fill();
    ctx.fillStyle='rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.arc(rx-1.2,ry-1.2,1.3,0,2*Math.PI); ctx.fill();
  });
}

/* ═══════════════════════════════════════════════════════
   DRAW: parte móvil (slider + mordazas)
═══════════════════════════════════════════════════════ */
function drawMovableBody() {
  const mx  = getMX();
  const mbw = getMBW();

  ctx.fillStyle=gV(JTOP,BY1,false); ctx.fillRect(mx,JTOP,MIW,BY1-JTOP);
  ctx.fillStyle=gV(BY2,JBOT,false); ctx.fillRect(mx,BY2,MOW,JBOT-BY2);
  ctx.fillStyle=gV(BY1,BY2,false);  ctx.fillRect(mx,BY1,mbw,BY2-BY1);

  ctx.fillStyle='rgba(255,255,255,0.17)'; ctx.fillRect(mx,JTOP,2,JBOT-JTOP);

  ctx.strokeStyle='#486070'; ctx.lineWidth=0.8;
  ctx.beginPath();
  ctx.moveTo(mx,BY1); ctx.lineTo(mx+mbw,BY1);
  ctx.moveTo(mx,BY2); ctx.lineTo(mx+mbw,BY2);
  ctx.stroke();

  ctx.strokeStyle='#cc1e30'; ctx.lineWidth=2.5;
  ctx.beginPath(); ctx.moveTo(mx,JTOP); ctx.lineTo(mx,JBOT); ctx.stroke();

  // tornillo de bloqueo
  const sx=mx+mbw*0.62, sy=(BY1+BY2)/2+5;
  ctx.fillStyle='#556890'; ctx.beginPath(); ctx.arc(sx,sy,5.5,0,2*Math.PI); ctx.fill();
  ctx.strokeStyle='#385078'; ctx.lineWidth=0.8;
  ctx.beginPath();
  ctx.moveTo(sx-3.8,sy); ctx.lineTo(sx+3.8,sy);
  ctx.moveTo(sx,sy-3.8); ctx.lineTo(sx,sy+3.8);
  ctx.stroke();
  ctx.fillStyle='rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.arc(sx-1.5,sy-1.5,1.5,0,2*Math.PI); ctx.fill();

  ctx.strokeStyle='rgba(68,90,120,0.38)'; ctx.lineWidth=0.5;
  ctx.strokeRect(mx,JTOP,MIW,BY1-JTOP);
  ctx.strokeRect(mx,BY2,MOW,JBOT-BY2);
  ctx.strokeRect(mx,BY1,mbw,BY2-BY1);
}

/* ═══════════════════════════════════════════════════════
   DRAW: escala nonio (sobre el cuerpo móvil)
═══════════════════════════════════════════════════════ */
function drawVernierScale() {
  const mx  = getMX();
  const mbw = getMBW();
  const { cl } = getReading();
  const vpx = unitMode === 'mm' ? VN_DPX : IN_VPXU;

  for (let j=0; j<VN_D; j++) {
    const x = mx + j*vpx;
    if (x < OX-1 || x > mx+mbw+1) continue;
    const isCoin=j===cl, isZero=j===0;
    const h  = isCoin ? 20 : isZero ? 14 : 9;
    const w  = isCoin ? 2.0 : isZero ? 1.5 : 0.8;
    const c  = isCoin ? (unitMode==='mm'?'#d07820':'#b040e8')
                      : isZero ? '#1a3a8a' : '#1e2e70';
    ctx.fillStyle=c; ctx.fillRect(x-w/2,BY1+1,w,h);
    if (isZero) {
      ctx.fillStyle='#2848a8'; ctx.font='bold 7px monospace';
      ctx.textAlign='center'; ctx.fillText('0',x,BY1+22);
    }
  }
}

/* ═══════════════════════════════════════════════════════
   DRAW: brecha con anotación de medida
═══════════════════════════════════════════════════════ */
function drawGap() {
  const mx = getMX();
  if (mx <= OX+3) return;
  const gy = JBOT-20;

  ctx.strokeStyle='rgba(61,200,240,0.65)'; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(OX+5,gy); ctx.lineTo(mx-5,gy); ctx.stroke();

  ctx.fillStyle='rgba(61,200,240,0.78)';
  [[OX,1],[mx,-1]].forEach(([fx,dir])=>{
    ctx.beginPath(); ctx.moveTo(fx,gy);
    ctx.lineTo(fx+dir*6,gy-3); ctx.lineTo(fx+dir*6,gy+3);
    ctx.closePath(); ctx.fill();
  });

  ctx.strokeStyle='rgba(61,200,240,0.18)'; ctx.lineWidth=0.6;
  ctx.setLineDash([3,3]);
  ctx.beginPath();
  ctx.moveTo(OX,BY2+4); ctx.lineTo(OX,gy-3);
  ctx.moveTo(mx,BY2+4); ctx.lineTo(mx,gy-3);
  ctx.stroke(); ctx.setLineDash([]);

  if (!(lockInput && pActive)) {
    const r   = getReading();
    const lbl = r.totalStr + ' ' + r.unit;
    const cx  = (OX+mx)/2;
    ctx.font='bold 10px monospace'; ctx.textAlign='center';
    const tw = ctx.measureText(lbl).width;
    ctx.fillStyle='rgba(3,9,18,0.82)'; ctx.fillRect(cx-tw/2-5,gy-13,tw+10,13);
    const col = unitMode==='mm' ? 'rgba(61,200,240,0.95)' : 'rgba(192,96,232,0.95)';
    ctx.fillStyle=col; ctx.fillText(lbl,cx,gy-2);
  }
}

/* ═══════════════════════════════════════════════════════
   DRAW: vista ampliada (zoom)
═══════════════════════════════════════════════════════ */
function drawZoom() {
  const isMM = unitMode === 'mm';
  const r    = getReading();

  // Rango visible en mm
  const vis   = CW / ZS;               // ≈35.4 mm visibles
  const vsOff = isMM ? 6 : 2;          // offset de inicio desde mm actual
  // En pulgadas el nonio abarca 9 × 0.09" × 25.4 = 20.57 mm
  const effEnd = isMM ? MAX_MM+VN_S : MAX_MM + 9*0.09*IN_UNIT;
  let vs = Math.max(0, mm - vsOff);
  vs = Math.min(vs, Math.max(0, effEnd - vis + 1));

  const zx = p => (p - vs) * ZS;    // mm → zoom-px

  // Colores según modo
  const acCol   = isMM ? '#3dc8f0' : '#c060e8';   // acento del modo
  const coinCol = isMM ? '#d07828' : '#c060e8';    // marca coincidente

  /* ── fondo ── */
  ctx.fillStyle='#040c18'; ctx.fillRect(0,ZT,CW,ZH);

  const msB = ZT+30;    // baseline escala principal (ticks DOWN)
  const vsB = ZB-34;    // baseline nonio (ticks UP)

  ctx.fillStyle='#09182c'; ctx.fillRect(0,ZT+2,CW,msB+26-(ZT+2));
  ctx.fillStyle='#070e20'; ctx.fillRect(0,vsB-22,CW,ZB-2-(vsB-22));

  ctx.lineWidth=1;
  ctx.strokeStyle='#1e3854'; ctx.beginPath(); ctx.moveTo(0,msB); ctx.lineTo(CW,msB); ctx.stroke();
  ctx.strokeStyle='#162640'; ctx.beginPath(); ctx.moveTo(0,vsB); ctx.lineTo(CW,vsB); ctx.stroke();

  /* ── Escala principal ── */
  if (isMM) {
    // ticks en mm enteros
    for (let i=Math.floor(vs); i<=Math.ceil(vs+vis)+1; i++) {
      if (i<0||i>MAX_MM+VN_S+2) continue;
      const x=zx(i); if (x<-5||x>CW+5) continue;
      const isCoin=(i===r.coinMM);
      let h,sw,c;
      if (i%10===0){h=24;sw=2.0;c='#7888a8';}
      else if(i%5===0){h=16;sw=1.2;c='#546270';}
      else{h=8;sw=0.7;c='#2e4055';}
      if (isCoin){h+=5;sw=2.8;c=coinCol;}
      ctx.strokeStyle=c; ctx.lineWidth=sw;
      ctx.beginPath(); ctx.moveTo(x,msB); ctx.lineTo(x,msB+h); ctx.stroke();
      if (i%5===0) {
        ctx.fillStyle=isCoin?coinCol:'#4e6278';
        ctx.font=(i%10===0?'bold ':'')+' 10px monospace'; ctx.textAlign='center';
        ctx.fillText(i,x,msB-5);
      }
    }
  } else {
    // pulgadas: ticks cada 0.1" = 2.54 mm
    const startT = Math.floor(vs / IN_UNIT * 10);  // décima inicial
    for (let t=startT; t<=startT+Math.ceil(vis/(0.1*IN_UNIT))+2; t++) {
      if (t<0) continue;
      const posMM = t*0.1*IN_UNIT;
      const x = zx(posMM); if (x<-5||x>CW+5) continue;
      const isCoin = (t === r.ip + r.cl);
      let h,sw,c;
      if (t%10===0){h=24;sw=2.0;c='#8070b0';}      // 1"
      else if(t%5===0){h=16;sw=1.2;c='#604880';}   // 0.5"
      else{h=8;sw=0.7;c='#3a2860';}                 // 0.1"
      if (isCoin){h+=5;sw=2.8;c=coinCol;}
      ctx.strokeStyle=c; ctx.lineWidth=sw;
      ctx.beginPath(); ctx.moveTo(x,msB); ctx.lineTo(x,msB+h); ctx.stroke();
      if (t%5===0) {
        ctx.fillStyle=isCoin?coinCol:'#604878';
        ctx.font=(t%10===0?'bold ':'')+'10px monospace'; ctx.textAlign='center';
        ctx.fillText((t*0.1).toFixed(1)+'"',x,msB-5);
      }
    }
  }

  /* ── Escala nonio (zoom) ── */
  const vzX = zx(mm);
  const vdZ = isMM
    ? VN_S/VN_D*ZS          // 0.9 × 26 = 23.4 px/div
    : 0.09*IN_UNIT*ZS;       // 2.286 × 26 = 59.4 px/div
  const cl = r.cl;

  for (let j=0; j<VN_D; j++) {
    const x=vzX+j*vdZ; if (x<-5||x>CW+5) continue;
    const isCoin=j===cl, isZero=j===0;
    const h  = isCoin?22:isZero?16:10;
    const sw = isCoin?2.8:isZero?1.8:0.9;
    const c  = isCoin?coinCol:isZero?'#3a6ac0':'#1c3068';
    ctx.strokeStyle=c; ctx.lineWidth=sw;
    ctx.beginPath(); ctx.moveTo(x,vsB); ctx.lineTo(x,vsB-h); ctx.stroke();
    ctx.fillStyle=c; ctx.font=(isCoin||isZero?'bold ':'')+' 9px monospace'; ctx.textAlign='center';
    ctx.fillText(j,x,vsB+14);
  }

  /* ── Línea guía del cero del nonio ── */
  ctx.strokeStyle=`rgba(50,100,192,0.5)`; ctx.lineWidth=1;
  ctx.setLineDash([3,3]);
  ctx.beginPath(); ctx.moveTo(vzX,msB+5); ctx.lineTo(vzX,vsB-4); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle='rgba(50,100,192,0.55)';
  ctx.font='8px monospace'; ctx.textAlign='center';
  ctx.fillText('▼ 0',vzX,msB-16);

  /* ── Línea de coincidencia ── */
  const cxMS = zx(r.coinMM);          // posición en zoom de la marca principal
  const cxVS = vzX + cl * vdZ;        // posición en zoom de la marca del nonio
  const cxM  = (cxMS + cxVS) / 2;
  if (Math.abs(cxM - vzX) > 3) {
    ctx.strokeStyle=coinCol+'cc'; ctx.lineWidth=1.5;
    ctx.setLineDash([4,3]);
    ctx.beginPath(); ctx.moveTo(cxM,msB+26); ctx.lineTo(cxM,vsB-22); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle=coinCol;
    ctx.beginPath(); ctx.arc(cxMS,msB+26,3.5,0,2*Math.PI); ctx.fill();
    ctx.beginPath(); ctx.arc(cxVS,vsB-22,3.5,0,2*Math.PI); ctx.fill();
  }

  /* ── Etiquetas de zona ── */
  ctx.fillStyle='rgba(36,60,90,0.7)'; ctx.font='9px monospace'; ctx.textAlign='left';
  ctx.fillText('ESCALA PRINCIPAL',6,msB-9);
  ctx.fillText(isMM
    ? 'NONIO (VERNIER) — apreciación 0.1 mm'
    : 'NONIO (VERNIER) — apreciación 0.01"',
    6, vsB+25);

  /* ── Panel de lectura (derecha) ── */
  const rx=CW-6, ry=ZT+4, rw=210, rh=ZH-8;
  ctx.fillStyle='rgba(3,10,22,0.90)'; ctx.fillRect(rx-rw,ry,rw,rh);
  ctx.strokeStyle='rgba(26,50,82,0.85)'; ctx.lineWidth=1; ctx.strokeRect(rx-rw,ry,rw,rh);

  if (lockInput && pActive) {
    ctx.fillStyle='#c09020'; ctx.font='bold 12px monospace'; ctx.textAlign='center';
    ctx.fillText('⚠ MODO PRÁCTICA',rx-rw/2,ry+26);
    ctx.fillStyle='#706020'; ctx.font='10px monospace';
    ctx.fillText('Lee el instrumento y',rx-rw/2,ry+44);
    ctx.fillText('escribe tu respuesta',rx-rw/2,ry+60);
  } else {
    ctx.textAlign='right';
    // ① Escala principal
    ctx.fillStyle='#486080'; ctx.font='9px monospace';
    ctx.fillText('① ESCALA PRINCIPAL',rx-8,ry+18);
    ctx.fillStyle=isMM?'#6888a8':'#9060b8'; ctx.font='bold 14px monospace';
    ctx.fillText(r.mainStr + ' ' + r.unit, rx-8, ry+36);
    // ② Nonio
    ctx.fillStyle=isMM?'#384878':'#583070'; ctx.font='9px monospace';
    ctx.fillText('② NONIO  (+)',rx-8,ry+56);
    ctx.fillStyle=isMM?'#5070a8':'#8048b0'; ctx.font='bold 14px monospace';
    ctx.fillText('+' + r.decStr + ' ' + r.unit, rx-8, ry+74);
    // divisor
    ctx.strokeStyle='#1a3050'; ctx.lineWidth=0.5;
    ctx.beginPath(); ctx.moveTo(rx-rw+10,ry+82); ctx.lineTo(rx-10,ry+82); ctx.stroke();
    // ∑ Total
    ctx.fillStyle=isMM?'#34e8a0':'#c060e8'; ctx.font='bold 17px monospace';
    ctx.fillText('∑ ' + r.totalStr + ' ' + r.unit, rx-8, ry+105);
  }
}

/* ═══════════════════════════════════════════════════════
   DRAW: principal
═══════════════════════════════════════════════════════ */
function draw() {
  ctx.clearRect(0,0,CW,CH);
  drawBg();
  drawBeam();
  drawMainScale();
  drawFixedBody();
  drawMovableBody();
  drawVernierScale();
  drawGap();
  drawScaleLabels();
  drawZoom();
}

/* ═══════════════════════════════════════════════════════
   INTERACCIÓN — mouse
═══════════════════════════════════════════════════════ */
function canvasX(e) {
  const r=canvas.getBoundingClientRect();
  return (e.clientX-r.left)*(CW/r.width);
}
canvas.addEventListener('mousedown',e=>{ if(lockInput)return; dragSX=canvasX(e); dragSM=mm; });
canvas.addEventListener('mousemove',e=>{ if(dragSX===null)return; setMM(dragSM+(canvasX(e)-dragSX)/SCALE); });
canvas.addEventListener('mouseup',  ()=>{ dragSX=null; });
canvas.addEventListener('mouseleave',()=>{ dragSX=null; });

canvas.addEventListener('touchstart',e=>{ e.preventDefault(); if(lockInput)return;
  const r=canvas.getBoundingClientRect();
  dragSX=(e.touches[0].clientX-r.left)*(CW/r.width); dragSM=mm; },{passive:false});
canvas.addEventListener('touchmove',e=>{ e.preventDefault(); if(dragSX===null)return;
  const r=canvas.getBoundingClientRect();
  setMM(dragSM+(( e.touches[0].clientX-r.left)*(CW/r.width)-dragSX)/SCALE); },{passive:false});
canvas.addEventListener('touchend',()=>{ dragSX=null; });

document.addEventListener('keydown',e=>{
  if(lockInput||e.target.tagName==='INPUT')return;
  const isMM = unitMode==='mm';
  const d   = e.shiftKey ? (isMM?1:0.1) : (isMM?0.1:0.01);
  const dmm = isMM ? d : d*IN_UNIT;
  if(e.key==='ArrowLeft') { e.preventDefault(); setMM(mm-dmm); }
  if(e.key==='ArrowRight'){ e.preventDefault(); setMM(mm+dmm); }
});

/* ═══════════════════════════════════════════════════════
   MODO PRÁCTICA
═══════════════════════════════════════════════════════ */
function newPractice() {
  if (unitMode === 'mm') {
    pTarget = Math.round((5 + Math.random()*110)*10)/10;
  } else {
    const rnd = Math.round((0.20 + Math.random()*4.30)*100)/100;
    pTarget = rnd * IN_UNIT;   // guardado en mm
  }
  pActive=true; lockInput=true;

  $('slider').disabled=true;
  document.querySelectorAll('.brow button, .baccent').forEach(b=>b.disabled=true);

  $('pform').style.display='block';
  $('pres').style.display='none';
  $('ans').value='';
  setMM(pTarget, true);
  setTimeout(()=>$('ans').focus(), 50);
}

function checkAns() {
  const val=parseFloat($('ans').value);
  const res=$('pres'); res.style.display='block';

  if(isNaN(val)){
    res.className='err'; res.textContent='⚠ Ingresa un número válido.'; return;
  }

  // Convertir pTarget y val a la unidad actual para comparar
  const targetDisp = unitMode==='mm' ? pTarget : pTarget/IN_UNIT;
  const tol        = unitMode==='mm' ? 0.05 : 0.005;
  const ok = Math.abs(val - targetDisp) < tol;

  lockInput=false; pActive=false;
  $('slider').disabled=false;
  document.querySelectorAll('.brow button, .baccent').forEach(b=>b.disabled=false);
  updateDisplay(); draw();

  const r = getReading();
  if(ok){
    res.className='ok';
    res.innerHTML=`✅ ¡CORRECTO!<br>Medida: <strong>${r.totalStr} ${r.unit}</strong>`;
  } else {
    res.className='err';
    res.innerHTML=`❌ INCORRECTO<br>Tu respuesta: ${val.toFixed(unitMode==='mm'?1:2)} ${r.unit}<br>
      Correcto: <strong>${r.totalStr} ${r.unit}</strong>`;
  }
}
$('ans').addEventListener('keydown',e=>{ if(e.key==='Enter') checkAns(); });

/* ═══════════════════════════════════════════════════════
   GUÍA DE PARTES
═══════════════════════════════════════════════════════ */
const PARTS=[
  {n:'01',c:'#e04848',name:'Mordaza exterior fija',
   d:'Parte estática de la mordaza inferior. Junto con la móvil permite medir dimensiones externas de objetos sólidos.',i:'Medición externa'},
  {n:'02',c:'#e07040',name:'Mordaza exterior móvil',
   d:'Parte deslizante de la mordaza inferior. Se desplaza al abrir el instrumento para acomodar el objeto a medir.',i:'Parte deslizante'},
  {n:'03',c:'#4888e0',name:'Mordaza interior',
   d:'Pequeñas espigas en la parte superior. Se usan para medir diámetros internos de orificios o ranuras.',i:'Medición interna'},
  {n:'04',c:'#36a8d8',name:'Escala principal',
   d:'Regla graduada en mm o en décimas de pulgada. Proporciona la parte entera de la medida.',i:'Resolución: 1 mm / 0.1"'},
  {n:'05',c:'#d08820',name:'Escala nonio / Vernier',
   d:'10 divisiones que abarcan 9 unidades de la escala principal. La línea coincidente da la fracción de la medida.',i:'mm: ±0.1 mm · in: ±0.01"'},
  {n:'06',c:'#d0a830',name:'Tornillo de bloqueo',
   d:'Fija la mordaza móvil en su posición para evitar desplazamientos involuntarios durante la lectura.',i:'Fijación de posición'},
  {n:'07',c:'#38b860',name:'Vástago de profundidad',
   d:'Varilla delgada en el extremo posterior. Mide profundidad de ranuras, huecos o escalones.',i:'Medición de profundidad'},
  {n:'08',c:'#68b840',name:'Precisión del instrumento',
   d:'Con 10 divisiones del nonio = 9 unidades principales: apreciación = 1/10 unidad por cada línea del nonio.',i:'0.1 mm ó 0.01 pulgada'},
];
const pg=$('pgrid');
PARTS.forEach(p=>{
  pg.innerHTML+=`<div class="pc">
    <div class="ph"><div class="pdot" style="background:${p.c}"></div><div class="pnum">${p.n}</div></div>
    <div class="pname">${p.name}</div>
    <div class="pdesc2">${p.d}</div>
    <div class="pinfo">${p.i}</div>
  </div>`;
});

/* ═══════════════════════════════════════════════════════
   INIT
═══════════════════════════════════════════════════════ */
updateModeUI();
setMM(0);
