/*! Motor de respostas visuais v1.0.0 | MIT
 *  Uma resposta = um punhado de dados. O motor monta, anima e recompensa.
 *  Uso: Motor.render('id-do-elemento', { blocos:[...], acoes:[...] })
 */
(function (root) {
  'use strict';
  var VERSION = '1.0.0';
  var doc = root.document;
  var REDUCE = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var uid = 0;

  // rampas: [50, 100, 200, 400, 600, 800, 900]
  var RAMPS = {
    roxo: ['#EEEDFE', '#CECBF6', '#AFA9EC', '#7F77DD', '#534AB7', '#3C3489', '#26215C'],
    verde: ['#E1F5EE', '#9FE1CB', '#5DCAA5', '#1D9E75', '#0F6E56', '#085041', '#04342C'],
    coral: ['#FAECE7', '#F5C4B3', '#F0997B', '#D85A30', '#993C1D', '#712B13', '#4A1B0C'],
    rosa: ['#FBEAF0', '#F4C0D1', '#ED93B1', '#D4537E', '#993556', '#72243E', '#4B1528'],
    cinza: ['#EFEFEF', '#D1D1D1', '#B3B3B3', '#878787', '#5E5E5E', '#444444', '#2C2C2C'],
    azul: ['#E6F1FB', '#B5D4F4', '#85B7EB', '#378ADD', '#185FA5', '#0C447C', '#042C53'],
    lima: ['#EAF3DE', '#C0DD97', '#97C459', '#639922', '#3B6D11', '#27500A', '#173404'],
    ambar: ['#FAEEDA', '#FAC775', '#EF9F27', '#BA7517', '#854F0B', '#633806', '#412402'],
    vermelho: ['#FCEBEB', '#F7C1C1', '#F09595', '#E24B4A', '#A32D2D', '#791F1F', '#501313']
  };
  var TONS = { ok: 'verde', erro: 'vermelho', alerta: 'ambar', info: 'azul' };
  var TOM_IC = { ok: 'circle-check', erro: 'alert-circle', alerta: 'alert-triangle', info: 'info-circle' };

  /* ---------- utilitários ---------- */
  function h(tag, cls, text) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function sv(tag, attrs) {
    var e = doc.createElementNS('http://www.w3.org/2000/svg', tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function ic(name, cls) {
    var i = h('i', 'ti ti-' + name + (cls ? ' ' + cls : ''));
    i.setAttribute('aria-hidden', 'true');
    return i;
  }
  function ramp(c, d) { return RAMPS[c] ? c : (d || 'verde'); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, REDUCE ? Math.min(ms, 40) : ms); }); }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function easeIO(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function tween(ms, fn) {
    return new Promise(function (res) {
      if (REDUCE || ms <= 0) { fn(1); return res(); }
      var t0 = performance.now();
      function f(now) {
        var k = Math.max(0, Math.min(1, (now - t0) / ms));
        fn(k);
        if (k < 1) requestAnimationFrame(f); else res();
      }
      requestAnimationFrame(f);
    });
  }
  function decs(v) { var s = String(v).split('.')[1]; return s ? Math.min(2, s.length) : 0; }
  function fmt(v, d) {
    return Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  }
  function press(el, fn) {
    el.setAttribute('role', 'button');
    el.tabIndex = 0;
    el.addEventListener('click', fn);
    el.addEventListener('keydown', function (e) {
      if (e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); fn(e); }
    });
  }
  function replay(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  // posição de layout (não muda com transform/animação) relativa a um ancestral posicionado
  function off(el, anc) {
    var x = 0, y = 0, e = el;
    while (e && e !== anc) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
    return { x: x, y: y, w: el.offsetWidth, h: el.offsetHeight, cx: x + el.offsetWidth / 2, cy: y + el.offsetHeight / 2 };
  }
  function whenVisible(el, fn) {
    var done = false;
    function go() { if (done) return; done = true; fn(); }
    if (!('IntersectionObserver' in root)) { setTimeout(go, 250); return; }
    var io = new IntersectionObserver(function (es) {
      for (var i = 0; i < es.length; i++) if (es[i].isIntersecting) { io.disconnect(); go(); return; }
    }, { threshold: 0.15 });
    io.observe(el);
    setTimeout(function () { io.disconnect(); go(); }, 2600);
  }
  // 'nome|sub|detalhe' -> objeto
  function norm(it, keys) {
    if (typeof it !== 'string') return it || {};
    var p = it.split('|'), o = {};
    keys.forEach(function (k, i) {
      if (p[i] == null || p[i] === '') return;
      var v = p[i].trim();
      o[k] = (k === 'v' || k === 'de') && v !== '' && !isNaN(Number(v)) ? Number(v) : v;
    });
    return o;
  }

  /* ---------- estilo ---------- */
  function ensureCss() {
    if (doc.getElementById('mx-css')) return;
    var k, r, css = '';
    for (k in RAMPS) {
      r = RAMPS[k];
      css += '.mx .k-' + k + '{--f:' + r[0] + ';--s:' + r[4] + ';--t:' + r[5] + ';--u:' + r[4] + ';--m:' + r[3] + ';--sb:' + r[4] + ';--st:#fff}';
      css += '.mx.mx-dark .k-' + k + '{--f:' + r[5] + ';--s:' + r[2] + ';--t:' + r[1] + ';--u:' + r[2] + ';--m:' + r[3] + ';--sb:' + r[2] + ';--st:' + r[6] + '}';
    }
    css += [
      '.mx{--tp:var(--text-primary,#1f1f1f);--ts:var(--text-secondary,#6b6b6b);--bd:var(--border,rgba(0,0,0,.12));--bds:var(--border-strong,rgba(0,0,0,.26));--sf:var(--surface-2,#fff);--nt:var(--bg-neutral,rgba(0,0,0,.05));position:relative;width:100%;color:var(--tp);font-family:var(--font-sans,system-ui,-apple-system,"Segoe UI",sans-serif);font-size:14px;line-height:1.45;padding:4px 0}',
      '.mx.mx-dark{--tp:var(--text-primary,#ececec);--ts:var(--text-secondary,#a8a8a8);--bd:var(--border,rgba(255,255,255,.13));--bds:var(--border-strong,rgba(255,255,255,.3));--sf:var(--surface-2,#1f1f1f);--nt:var(--bg-neutral,rgba(255,255,255,.07))}',
      '.mx *{box-sizing:border-box}',
      '.mx-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
      '.mx-fx{position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;pointer-events:none;z-index:9}',
      '.mx-cf{position:absolute;left:0;top:0;width:7px;height:7px;border-radius:1px}',
      '.mx-p1{position:absolute;left:0;top:0;font-size:12px;font-weight:500;color:#1D9E75;white-space:nowrap}',
      '.mx-top{display:flex;align-items:center;gap:10px;margin:0 0 14px;font-size:12px;color:var(--ts)}',
      '.mx-top.mx-done{color:var(--text-success,#0F6E56)}',
      '.mx-xp{flex:1;height:6px;border-radius:3px;background:var(--nt);overflow:hidden}',
      '.mx-xp>i{display:block;height:100%;width:100%;background:#1D9E75;border-radius:3px;transform:scaleX(0);transform-origin:left center;transition:transform .6s cubic-bezier(.3,1.4,.5,1)}',
      '.mx-snd{cursor:pointer;font-size:16px;line-height:1;padding:3px;border-radius:4px;color:var(--ts);display:inline-flex}',
      '.mx-snd:hover{color:var(--tp)}',
      '.mx-bl{margin:0 0 18px}',
      '.mx-bl:last-child{margin-bottom:0}',
      '.mx-h{font-size:12px;font-weight:500;color:var(--ts);margin:0 0 8px}',
      '.mx-n{position:relative;display:flex;align-items:center;gap:9px;padding:9px 12px;border-radius:8px;border:.5px solid var(--s);background:var(--f);color:var(--t);cursor:pointer;min-width:0;transition:transform .15s,opacity .35s,background .3s,border-color .3s,color .3s}',
      '.mx-n:hover{transform:translateY(-1px)}',
      '.mx-n:focus-visible,.mx-op:focus-visible,.mx-cd:focus-visible,.mx-st-d:focus-visible,.mx-snd:focus-visible{outline:2px solid var(--text-accent,#378ADD);outline-offset:2px}',
      '.mx-nt{min-width:0;flex:1}',
      '.mx-n1{font-weight:500;font-size:14px;line-height:1.3;overflow-wrap:anywhere}',
      '.mx-n2{font-size:12px;color:var(--u,var(--ts));line-height:1.35;margin-top:1px;overflow-wrap:anywhere}',
      '.mx-ni{font-size:18px;flex:none}',
      '.mx-sel{outline:1.5px solid var(--s);outline-offset:-1px}',
      '.mx-ck{position:absolute;top:-7px;right:-7px;width:16px;height:16px;border-radius:50%;background:var(--sb);color:var(--st);font-size:11px;display:flex;align-items:center;justify-content:center;transform:scale(0);transition:transform .3s cubic-bezier(.3,1.7,.5,1)}',
      '.mx-seen>.mx-ck{transform:scale(1)}',
      /* mapa */
      '.mx-map{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:0 46px;align-items:center}',
      '.mx-ln{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:visible}',
      '.mx-ln path{stroke:var(--bds);fill:none;stroke-width:1}',
      '.mx-col{display:flex;flex-direction:column;gap:12px;position:relative;z-index:1;min-width:0}',
      '.mx-mid{position:relative;z-index:1}',
      '.mx-cen{cursor:default;padding:14px 18px;text-align:center;max-width:200px}',
      '.mx-cen:hover{transform:none}',
      '.mx-cen .mx-n1{font-size:16px}',
      '.mx-map.mx-nar{grid-template-columns:minmax(0,1fr);gap:14px 0}',
      '.mx-map.mx-nar .mx-mid{order:-1;justify-self:start}',
      '.mx-map.mx-nar .mx-col{padding-left:34px}',
      '.mx-map.mx-nar .mx-col:empty{display:none}',
      '.mx-det{margin-top:12px;padding:12px 14px;border-radius:8px;border:.5px solid var(--bd);background:var(--sf)}',
      '.mx-det-t{font-weight:500;color:var(--t);margin-bottom:2px}',
      '.mx-det-d{font-size:14px;color:var(--tp);line-height:1.55}',
      '.mx-det .mx-b{margin-top:10px}',
      /* cena */
      '.mx-cena{position:relative;display:grid;gap:28px 30px;align-items:stretch}',
      '.mx-cena.mx-hasg{gap:38px 30px;padding:28px 14px 14px}',
      '.mx-cn{cursor:default;z-index:1}',
      '.mx-cena.mx-flip{gap:28px 18px}',
      '.mx-cena.mx-hasg.mx-flip{gap:38px 26px}',
      '.mx-cena .mx-ln path{stroke:var(--ts)}',
      '.mx-cn:hover{transform:none}',
      '.mx-off{opacity:.26}',
      '.mx-grp{position:relative;margin:-27px -12px -12px;border:.5px dashed var(--s);border-radius:14px;pointer-events:none}',
      '.mx-grp-t{position:absolute;top:5px;left:12px;font-size:12px;color:var(--u)}',
      '.mx-mt{height:5px;border-radius:3px;background:var(--bd);overflow:hidden;margin-top:6px}',
      '.mx-mt>i{display:block;height:100%;width:100%;background:var(--m);border-radius:3px;transform:scaleX(0);transform-origin:left center;transition:transform .8s cubic-bezier(.2,.8,.2,1)}',
      '.mx-pk{fill:#EF9F27}',
      '.mx-ln path.mx-flow{stroke:#EF9F27;stroke-width:1.5;stroke-dasharray:5 5}',
      '.mx-msg{font-size:15px;font-weight:500;min-height:24px;margin-top:12px}',
      '.mx-msg.t-ok{color:var(--text-success,#0F6E56)}',
      '.mx-msg.t-erro{color:var(--text-danger,#A32D2D)}',
      '.mx-msg.t-alerta{color:var(--text-warning,#854F0B)}',
      '.mx-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}',
      '.mx button.mx-b{font:inherit;font-size:13px;line-height:1.3;padding:7px 12px;border-radius:var(--radius,8px);border:.5px solid var(--bds);background:transparent;color:var(--tp);cursor:pointer;display:inline-flex;align-items:center;gap:6px;transition:transform .1s,background .15s}',
      '.mx button.mx-b:hover{background:var(--fill-ghost-hover,rgba(128,128,128,.12))}',
      '.mx button.mx-b:active{transform:scale(.97)}',
      '.mx button.mx-b.mx-pri{background:var(--fill-primary,#191919);color:var(--on-primary,#fff);border-color:transparent}',
      '.mx.mx-dark button.mx-b.mx-pri{background:var(--fill-primary,#efefef);color:var(--on-primary,#191919)}',
      '.mx button.mx-b.mx-pri:hover{background:var(--fill-primary-hover,#3c3c3c)}',
      '.mx.mx-dark button.mx-b.mx-pri:hover{background:var(--fill-primary-hover,#d7d7d7)}',
      '.mx button.mx-b .ti{font-size:15px}',
      /* passos */
      '.mx-st-tr{display:flex;align-items:center;margin:4px 2px 14px}',
      '.mx-st-d{flex:none;position:relative;width:28px;height:28px;border-radius:50%;border:.5px solid var(--bds);background:var(--sf);color:var(--ts);font-size:12px;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .25s cubic-bezier(.3,1.7,.5,1),background .25s,color .25s,border-color .25s}',
      '.mx-st-d.mx-on{background:var(--f);border-color:var(--s);color:var(--t)}',
      '.mx-st-d.mx-cur{background:var(--sb);border-color:var(--sb);color:var(--st);transform:scale(1.18)}',
      '.mx-st-sg{flex:1;height:2px;margin:0 5px;background:var(--bd);border-radius:1px;overflow:hidden}',
      '.mx-st-sg>i{display:block;height:100%;background:var(--m);transform:scaleX(0);transform-origin:left center;transition:transform .45s}',
      '.mx-st-sg.mx-on>i{transform:scaleX(1)}',
      '.mx-st-c{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border-radius:8px;background:var(--f);border:.5px solid var(--s);color:var(--t)}',
      '.mx-st-i{font-size:24px;flex:none}',
      '.mx-st-x{font-size:14px;line-height:1.55;margin-top:4px}',
      /* corrida */
      '.mx-rc{display:grid;grid-template-columns:minmax(64px,auto) minmax(0,1fr) auto;gap:10px 12px;align-items:center}',
      '.mx-rc-r{display:contents}',
      '.mx-rc-n{font-size:14px;max-width:200px;overflow-wrap:anywhere}',
      '.mx-rc-t{height:14px;border-radius:7px;background:var(--nt);overflow:hidden}',
      '.mx-rc-t>i{display:block;height:100%;width:100%;border-radius:7px;background:var(--m);transform:scaleX(0);transform-origin:left center}',
      '.mx-rc-v{font-size:14px;font-variant-numeric:tabular-nums;min-width:58px;display:flex;align-items:center;justify-content:flex-end;gap:5px}',
      '.mx-win .mx-rc-n,.mx-win .mx-rc-v{font-weight:500}',
      '.mx-tr{color:#BA7517;font-size:16px;transform:scale(0);transition:transform .35s cubic-bezier(.3,1.8,.5,1)}',
      '.mx-win .mx-tr{transform:scale(1)}',
      '.mx-cap{font-size:12px;color:var(--ts);margin-top:8px}',
      /* numeros */
      '.mx-kp{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px}',
      '.mx-kc{background:var(--nt);border-radius:8px;padding:12px 14px;min-width:0}',
      '.mx-kl{font-size:13px;color:var(--ts)}',
      '.mx-kv{font-size:24px;font-weight:500;line-height:1.3;font-variant-numeric:tabular-nums}',
      '.mx-ku{font-size:14px;font-weight:400;color:var(--ts)}',
      '.mx-kc .mx-mt{margin-top:8px}',
      '.mx-kc .mx-n2{color:var(--ts);margin-top:4px}',
      /* cartoes */
      '.mx-cds{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;align-items:start}',
      '.mx-cd{position:relative;background:var(--sf);border:.5px solid var(--bd);border-radius:12px;padding:14px;min-width:0;transition:transform .15s,border-color .2s}',
      '.mx-cd.mx-cl{cursor:pointer}',
      '.mx-cd.mx-cl:hover{transform:translateY(-2px);border-color:var(--bds)}',
      '.mx-cd.mx-top1{border:2px solid var(--m)}',
      '.mx-cd-h{display:flex;gap:10px;align-items:flex-start}',
      '.mx-cd-i{font-size:20px;color:var(--m);flex:none;margin-top:1px}',
      '.mx-cd .mx-n2{color:var(--ts)}',
      '.mx-tag{display:inline-block;font-size:12px;padding:2px 10px;border-radius:8px;background:var(--f);color:var(--t);margin-bottom:8px}',
      '.mx-cd-b{display:grid;grid-template-rows:0fr;transition:grid-template-rows .35s}',
      '.mx-cd.mx-open .mx-cd-b{grid-template-rows:1fr}',
      '.mx-cd-b>div{overflow:hidden;min-height:0}',
      '.mx-cd-x{font-size:13px;line-height:1.55;color:var(--tp);padding-top:10px}',
      '.mx-cd-x .mx-b{margin-top:8px}',
      '.mx-cd-hint{font-size:12px;color:var(--ts);margin-top:8px;display:flex;align-items:center;gap:4px}',
      '.mx-cd.mx-open .mx-cd-hint{display:none}',
      /* quiz */
      '.mx-q{font-size:15px;font-weight:500;margin-bottom:10px}',
      '.mx-ops{display:grid;gap:8px}',
      '.mx-op{padding:10px 12px;border-radius:8px;border:.5px solid var(--bds);background:var(--sf);cursor:pointer;transition:transform .15s,background .2s,border-color .2s,color .2s}',
      '.mx-op:hover{transform:translateX(3px)}',
      '.mx-op.mx-ok{background:#E1F5EE;border-color:#0F6E56;color:#085041}',
      '.mx.mx-dark .mx-op.mx-ok{background:#085041;border-color:#5DCAA5;color:#9FE1CB}',
      '.mx-op.mx-no{background:#FCEBEB;border-color:#A32D2D;color:#791F1F}',
      '.mx.mx-dark .mx-op.mx-no{background:#791F1F;border-color:#F09595;color:#F7C1C1}',
      '.mx-fb{font-size:14px;margin-top:10px;min-height:21px;line-height:1.5}',
      /* nota */
      '.mx-nota{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:8px;background:var(--f);border:.5px solid var(--s);color:var(--t);font-size:14px;line-height:1.5}',
      '.mx-nota>i{font-size:18px;flex:none;margin-top:1px}',
      '.mx-ac{margin-top:4px}',
      /* movimento */
      '@keyframes mx-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}',
      '@keyframes mx-nin{0%{opacity:0;transform:scale(.8)}60%{opacity:1;transform:scale(1.04)}100%{opacity:1;transform:none}}',
      '@keyframes mx-pop{0%{transform:scale(.94)}55%{transform:scale(1.06)}100%{transform:scale(1)}}',
      '@keyframes mx-dash{to{stroke-dashoffset:-20}}',
      '@keyframes mx-shake{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}',
      '@media (prefers-reduced-motion:no-preference){',
      '.mx-bl{animation:mx-in .5s backwards;animation-delay:calc(var(--i,0)*110ms)}',
      '.mx-in{animation:mx-in .35s backwards}',
      '.mx-nin{animation:mx-nin .45s backwards}',
      '.mx-pop{animation:mx-pop .35s}',
      '.mx-shk{animation:mx-shake .35s}',
      '.mx-ln path.mx-flow{animation:mx-dash .7s linear infinite}',
      '}'
    ].join('');
    var st = h('style');
    st.id = 'mx-css';
    st.textContent = css;
    (doc.head || doc.documentElement).appendChild(st);
  }
  // fora do chat do Claude a fonte de ícones não vem pronta: carrega do CDN
  function ensureIcons() {
    if (doc.getElementById('mx-ti')) return;
    var t = h('i', 'ti ti-check');
    t.style.cssText = 'position:absolute;visibility:hidden';
    doc.body.appendChild(t);
    var ff = (getComputedStyle(t).fontFamily || '').toLowerCase();
    t.remove();
    if (ff.indexOf('tabler') >= 0) return;
    var l = h('link');
    l.id = 'mx-ti';
    l.rel = 'stylesheet';
    l.href = 'https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@3.31.0/dist/tabler-icons.min.css';
    doc.head.appendChild(l);
  }

  /* ---------- contexto: progresso, confete, som ---------- */
  function makeCtx(rootEl, spec) {
    var fx = h('div', 'mx-fx');
    var seen = {}, nSeen = 0, soundOn = !!spec.som, actx = null;
    var ctx = { root: rootEl, total: 0, top: null };

    function rel(el) {
      var a = el.getBoundingClientRect(), b = rootEl.getBoundingClientRect();
      return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2, r: a.right - b.left, t: a.top - b.top };
    }
    function tone(f, t0, dur, vol) {
      if (!soundOn) return;
      try {
        actx = actx || new (root.AudioContext || root.webkitAudioContext)();
        var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + (t0 || 0);
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol || 0.07, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(actx.destination);
        o.start(t); o.stop(t + dur + 0.03);
      } catch (e) { /* sem áudio, sem drama */ }
    }
    ctx.sfx = {
      tick: function () { tone(880, 0, 0.07, 0.05); },
      ok: function () { tone(660, 0, 0.1); tone(990, 0.08, 0.16); },
      no: function () { tone(196, 0, 0.16, 0.06); },
      win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.09, 0.2); }); }
    };
    ctx.burst = function (x, y, n) {
      if (REDUCE) return;
      var cols = ['#EF9F27', '#1D9E75', '#7F77DD', '#D85A30', '#378ADD', '#D4537E'];
      for (var i = 0; i < (n || 26); i++) (function (i) {
        var p = h('i', 'mx-cf');
        p.style.background = cols[i % cols.length];
        if (i % 3 === 0) p.style.borderRadius = '50%';
        fx.appendChild(p);
        var a = Math.random() * Math.PI * 2, d = 36 + Math.random() * 84, r = Math.random() * 360;
        tween(900 + Math.random() * 400, function (k) {
          var e = easeOut(k);
          p.style.transform = 'translate(' + (x + Math.cos(a) * d * e) + 'px,' + (y + Math.sin(a) * d * e + 70 * k * k) + 'px) rotate(' + (r + k * 320) + 'deg)';
          p.style.opacity = String(1 - k * k);
        }).then(function () { p.remove(); });
      })(i);
    };
    ctx.burstAt = function (el, n) { var p = rel(el); ctx.burst(p.x, p.y, n); };
    function plus(el) {
      if (REDUCE) return;
      var p = rel(el), s = h('span', 'mx-p1', '+1');
      fx.appendChild(s);
      tween(750, function (k) {
        s.style.transform = 'translate(' + (p.r - 6) + 'px,' + (p.t - 8 - 26 * easeOut(k)) + 'px)';
        s.style.opacity = String(1 - k * k);
      }).then(function () { s.remove(); });
    }
    function updateXp() {
      if (!ctx.top) return;
      ctx.top.bar.style.transform = 'scaleX(' + (ctx.total ? nSeen / ctx.total : 0) + ')';
      ctx.top.lab.textContent = nSeen >= ctx.total ? 'Tudo explorado' : nSeen + ' de ' + ctx.total + ' explorados';
    }
    ctx.mark = function (key, el) {
      if (seen[key]) return false;
      seen[key] = 1; nSeen++;
      updateXp();
      if (el) plus(el);
      ctx.sfx.tick();
      if (ctx.total && nSeen === ctx.total) setTimeout(function () {
        if (!ctx.top) return;
        ctx.top.el.classList.add('mx-done');
        var p = rel(ctx.top.xp);
        ctx.burst(p.x, p.y + 10, 34);
        ctx.burst(p.x * 0.4, p.y + 10, 16);
        ctx.burst(p.x * 1.6, p.y + 10, 16);
        ctx.sfx.win();
      }, 380);
      return true;
    };
    ctx.ask = function (p) {
      if (typeof root.sendPrompt === 'function') root.sendPrompt(p);
      else if (root.navigator && navigator.clipboard) navigator.clipboard.writeText(p).catch(function () {});
    };
    ctx.buildTop = function () {
      if (!ctx.total) return null;
      var el = h('div', 'mx-top'), lab = h('span'), xp = h('div', 'mx-xp'), bar = h('i'), snd = h('span', 'mx-snd');
      xp.appendChild(bar);
      snd.appendChild(ic(soundOn ? 'volume' : 'volume-off'));
      snd.setAttribute('aria-label', 'Ligar ou desligar o som');
      press(snd, function () {
        soundOn = !soundOn;
        snd.firstChild.className = 'ti ti-' + (soundOn ? 'volume' : 'volume-off');
        if (soundOn) ctx.sfx.ok();
      });
      el.appendChild(lab); el.appendChild(xp); el.appendChild(snd);
      ctx.top = { el: el, lab: lab, xp: xp, bar: bar };
      updateXp();
      return el;
    };
    ctx.fx = fx;
    return ctx;
  }

  function node(o, cor, extra) {
    var n = h('div', 'mx-n k-' + ramp(cor) + (extra ? ' ' + extra : ''));
    if (o.ic) n.appendChild(ic(o.ic, 'mx-ni'));
    var tx = h('div', 'mx-nt');
    tx.appendChild(h('div', 'mx-n1', o.n));
    var s = h('div', 'mx-n2', o.s || '');
    if (!o.s) s.hidden = true;
    tx.appendChild(s);
    n.appendChild(tx);
    n._tx = tx; n._s = s;
    return n;
  }
  function btn(label, icon, cls) {
    var e = h('button', 'mx-b' + (cls ? ' ' + cls : ''));
    e.type = 'button';
    if (icon) e.appendChild(ic(icon));
    e.appendChild(doc.createTextNode(label));
    return e;
  }

  /* ---------- bloco: mapa mental ---------- */
  function bMapa(b, ctx, bi, sec) {
    var ramos = (b.ramos || []).map(function (r) { return norm(r, ['n', 's', 'd']); });
    var wrap = h('div', 'mx-map'), layer = sv('svg', { 'class': 'mx-ln', 'aria-hidden': 'true' });
    var colL = h('div', 'mx-col'), colR = h('div', 'mx-col'), mid = h('div', 'mx-mid');
    var cen = node({ n: b.centro || '', s: b.sub, ic: b.ic }, b.cor || 'roxo', 'mx-cen mx-nin');
    var det = h('div', 'mx-det');
    det.hidden = true;
    mid.appendChild(cen);
    wrap.appendChild(layer); wrap.appendChild(colL); wrap.appendChild(mid); wrap.appendChild(colR);

    var paths = [], nodes = ramos.map(function (r, i) {
      var n = node(r, r.cor || 'verde', 'mx-nin');
      n.style.animationDelay = (120 + i * 70) + 'ms';
      n.appendChild(ic('check', 'mx-ck'));
      press(n, function () { select(i); });
      ctx.total++;
      var p = sv('path', {});
      layer.appendChild(p);
      paths.push(p);
      return n;
    });
    var narrow = null, first = true;

    function place() {
      nodes.forEach(function (n, i) { (narrow ? colR : (i % 2 ? colR : colL)).appendChild(n); });
      wrap.classList.toggle('mx-nar', narrow);
    }
    function draw() {
      var W = wrap.clientWidth;
      if (!W) return;
      var nar = W < 460;
      if (nar !== narrow) { narrow = nar; place(); }
      layer.setAttribute('viewBox', '0 0 ' + wrap.clientWidth + ' ' + wrap.clientHeight);
      var c = off(cen, wrap);
      nodes.forEach(function (n, i) {
        var r = off(n, wrap), d;
        if (narrow) {
          var x = c.x + 16;
          d = 'M' + x + ' ' + (c.y + c.h) + ' L' + x + ' ' + (r.cy - 8) + ' Q' + x + ' ' + r.cy + ' ' + (x + 8) + ' ' + r.cy + ' L' + r.x + ' ' + r.cy;
        } else {
          var left = r.cx < c.cx, x0 = left ? c.x : c.x + c.w, x1 = left ? r.x + r.w : r.x, mx = (x0 + x1) / 2;
          d = 'M' + x0 + ' ' + c.cy + ' C' + mx + ' ' + c.cy + ' ' + mx + ' ' + r.cy + ' ' + x1 + ' ' + r.cy;
        }
        paths[i].setAttribute('d', d);
      });
      if (first) { first = false; drawIn(); }
    }
    function drawIn() {
      if (REDUCE) return;
      setTimeout(function () { nodes.concat([cen]).forEach(function (n) { n.classList.remove('mx-nin'); n.style.animationDelay = ''; }); }, 1400);
      paths.forEach(function (p, i) {
        var len = p.getTotalLength();
        p.style.strokeDasharray = len;
        p.style.strokeDashoffset = len;
        void p.getBoundingClientRect();
        p.style.transition = 'stroke-dashoffset .6s ease ' + (100 + i * 70) + 'ms';
        p.style.strokeDashoffset = '0';
        setTimeout(function () { p.style.transition = ''; p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; }, 900 + i * 70);
      });
      // pulsos chamando para os ramos ainda não vistos
      var timer = setInterval(function () {
        if (!doc.body.contains(wrap)) return clearInterval(timer);
        var open = [];
        nodes.forEach(function (n, i) { if (!n.classList.contains('mx-seen')) open.push(i); });
        if (!open.length) return clearInterval(timer);
        var i = open[Math.floor(Math.random() * open.length)], p = paths[i], len = p.getTotalLength();
        var dot = sv('circle', { r: 3.5, 'class': 'mx-pk' });
        layer.appendChild(dot);
        tween(850, function (k) {
          var pt = p.getPointAtLength(len * easeIO(k));
          dot.setAttribute('cx', pt.x); dot.setAttribute('cy', pt.y);
          dot.setAttribute('opacity', k > 0.85 ? (1 - k) / 0.15 : 1);
        }).then(function () { dot.remove(); replay(nodes[i], 'mx-pop'); });
      }, 1900);
    }
    function select(i) {
      var r = ramos[i], n = nodes[i], cor = ramp(r.cor);
      nodes.forEach(function (m) { m.classList.remove('mx-sel'); });
      n.classList.add('mx-sel', 'mx-seen');
      n.classList.remove('mx-nin');
      n.style.animationDelay = '';
      replay(n, 'mx-pop');
      paths[i].style.stroke = RAMPS[cor][3];
      paths[i].style.strokeWidth = '1.5';
      ctx.mark('m' + bi + ':' + i, n);
      det.hidden = false;
      det.textContent = '';
      det.className = 'mx-det k-' + cor;
      det.appendChild(h('div', 'mx-det-t', r.n));
      det.appendChild(h('div', 'mx-det-d', r.d || r.s || ''));
      if (r.p !== false) {
        var bt = btn('Aprofundar \u2197');
        bt.addEventListener('click', function () { ctx.ask(r.p || ((b.centro ? b.centro + ': ' : '') + r.n + ' \u2014 aprofunda esse ponto')); });
        det.appendChild(bt);
      }
      replay(det, 'mx-in');
    }
    sec.appendChild(wrap);
    sec.appendChild(det);
    if ('ResizeObserver' in root) new ResizeObserver(draw).observe(wrap);
    else setTimeout(draw, 60);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(draw);
  }

  /* ---------- bloco: cena animada (mini simulador por roteiro) ---------- */
  function bCena(b, ctx, bi, sec) {
    var nos = b.nos || [], id = ++uid;
    var cols = b.cols || Math.max.apply(null, nos.map(function (n) { return (n.c || 1) + (n.w || 1) - 1; }).concat([1]));
    var rowsN = Math.max.apply(null, nos.map(function (n) { return (n.l || 1) + (n.a || 1) - 1; }).concat([1]));
    var grid = h('div', 'mx-cena' + (b.grupos && b.grupos.length ? ' mx-hasg' : ''));
    var flip = null, groups = [];
    var layer = sv('svg', { 'class': 'mx-ln', 'aria-hidden': 'true' });
    var defs = sv('defs', {}), mk = sv('marker', { id: 'mx-ar' + id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' });
    mk.appendChild(sv('path', { d: 'M2 1.5L8 5L2 8.5', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    defs.appendChild(mk); layer.appendChild(defs);
    grid.appendChild(layer);

    (b.grupos || []).forEach(function (g) {
      var e = h('div', 'mx-grp k-' + ramp(g.cor, 'roxo'));
      e.appendChild(h('span', 'mx-grp-t', g.n));
      grid.appendChild(e);
      groups.push({ el: e, g: g });
    });

    var N = {};
    nos.forEach(function (o, i) {
      var n = node(o, o.cor || 'verde', 'mx-cn mx-nin');
      n.style.animationDelay = (i * 60) + 'ms';
      var rec = { el: n, o: o, cor: ramp(o.cor), bar: null };
      if (o.barra != null) {
        var mt = h('div', 'mx-mt'), fill = h('i');
        mt.appendChild(fill); n._tx.appendChild(mt);
        rec.bar = fill;
      }
      grid.appendChild(n);
      N[o.id] = rec;
    });

    var L = {}, links = (b.elos || []).map(function (e) {
      var p = sv('path', { 'marker-end': 'url(#mx-ar' + id + ')' });
      layer.appendChild(p);
      L[e[0] + '>' + e[1]] = p;
      return { a: e[0], b: e[1], m: e[2], p: p };
    });

    // em tela estreita a grade troca linhas por colunas, pra caber sem espremer o texto
    function place(f) {
      flip = f;
      grid.classList.toggle('mx-flip', f);
      grid.style.gridTemplateColumns = 'repeat(' + (f ? rowsN : cols) + ',minmax(0,1fr))';
      for (var k in N) {
        var o = N[k].o, c = o.c || 1, l = o.l || 1, w = o.w || 1, a = o.a || 1;
        N[k].el.style.gridColumn = (f ? l : c) + ' / span ' + (f ? a : w);
        N[k].el.style.gridRow = (f ? c : l) + ' / span ' + (f ? w : a);
      }
      groups.forEach(function (x) {
        var d = x.g.de, t = x.g.ate;
        x.el.style.gridColumn = (f ? d[1] : d[0]) + ' / ' + ((f ? t[1] : t[0]) + 1);
        x.el.style.gridRow = (f ? d[0] : d[1]) + ' / ' + ((f ? t[0] : t[1]) + 1);
      });
    }
    function clip(r, tx, ty, pad) {
      var dx = tx - r.cx, dy = ty - r.cy;
      if (!dx && !dy) return [r.cx, r.cy];
      var sx = dx ? (r.w / 2 + pad) / Math.abs(dx) : Infinity, sy = dy ? (r.h / 2 + pad) / Math.abs(dy) : Infinity, s = Math.min(sx, sy);
      return [Math.round((r.cx + dx * s) * 10) / 10, Math.round((r.cy + dy * s) * 10) / 10];
    }
    function linkPath(a, c, mode) {
      if (!N[a] || !N[c]) return '';
      var A = off(N[a].el, grid), B = off(N[c].el, grid);
      if (flip && mode) mode = mode === 'hv' ? 'vh' : 'hv';
      if (!mode) {
        var y0 = Math.max(A.y, B.y), y1 = Math.min(A.y + A.h, B.y + B.h), x0 = Math.max(A.x, B.x), x1 = Math.min(A.x + A.w, B.x + B.w);
        if (y1 - y0 >= 12) { var y = (y0 + y1) / 2, rt = B.cx > A.cx; return 'M' + (rt ? A.x + A.w + 4 : A.x - 4) + ' ' + y + ' L' + (rt ? B.x - 6 : B.x + B.w + 6) + ' ' + y; }
        if (x1 - x0 >= 12) { var x = (x0 + x1) / 2, dn = B.cy > A.cy; return 'M' + x + ' ' + (dn ? A.y + A.h + 4 : A.y - 4) + ' L' + x + ' ' + (dn ? B.y - 6 : B.y + B.h + 6); }
      }
      if (mode === 'hv') return 'M' + clip(A, B.cx, A.cy, 4).join(' ') + ' L' + B.cx + ' ' + A.cy + ' L' + clip(B, B.cx, A.cy, 6).join(' ');
      if (mode === 'vh') return 'M' + clip(A, A.cx, B.cy, 4).join(' ') + ' L' + A.cx + ' ' + B.cy + ' L' + clip(B, A.cx, B.cy, 6).join(' ');
      return 'M' + clip(A, B.cx, B.cy, 4).join(' ') + ' L' + clip(B, A.cx, A.cy, 6).join(' ');
    }
    function draw() {
      if (!grid.clientWidth) return;
      var f = grid.clientWidth < 470 && cols > rowsN;
      if (f !== flip) place(f);
      layer.setAttribute('viewBox', '0 0 ' + grid.clientWidth + ' ' + grid.clientHeight);
      links.forEach(function (l) { l.p.setAttribute('d', linkPath(l.a, l.b, l.m)); });
    }
    function fly(a, c, ms) {
      if (!N[a] || !N[c]) return Promise.resolve();
      var p = L[a + '>' + c], rev = false, tmp = null;
      if (!p) { p = L[c + '>' + a]; rev = !!p; }
      if (!p) { tmp = sv('path', { d: linkPath(a, c), 'stroke-opacity': 0 }); layer.appendChild(tmp); p = tmp; }
      var len = p.getTotalLength(), dot = sv('circle', { r: 5, 'class': 'mx-pk' });
      layer.appendChild(dot);
      return tween(ms || 700, function (k) {
        var e = easeIO(k), pt = p.getPointAtLength(len * (rev ? 1 - e : e));
        dot.setAttribute('cx', pt.x); dot.setAttribute('cy', pt.y);
      }).then(function () {
        dot.remove();
        if (tmp) tmp.remove();
        replay(N[c].el, 'mx-pop');
      });
    }

    var msg = h('div', 'mx-msg');
    function say(t, tom) { msg.textContent = t || ''; msg.className = 'mx-msg' + (tom ? ' t-' + tom : ''); if (t) replay(msg, 'mx-in'); }
    function setBar(rec, v) { if (rec.bar) rec.bar.style.transform = 'scaleX(' + Math.max(0, Math.min(1, Number(v) || 0)) + ')'; }
    function setCor(rec, c) { rec.el.classList.remove('k-' + rec.cor); rec.cor = ramp(c); rec.el.classList.add('k-' + rec.cor); }
    function reset() {
      for (var k in N) {
        var r = N[k];
        r.el.classList.toggle('mx-off', !!r.o.off);
        r.el._s.textContent = r.o.s || ''; r.el._s.hidden = !r.o.s;
        setCor(r, r.o.cor || 'verde');
        setBar(r, r.o.barra === true ? 0 : r.o.barra);
      }
      links.forEach(function (l) { l.p.classList.remove('mx-flow'); });
    }
    function linkOf(a, c) { return L[a + '>' + c] || L[c + '>' + a]; }

    var tok = { dead: false };
    function act(st, t) {
      if (t.dead || !st) return Promise.resolve();
      var v = st[0], r = N[st[1]], i, p;
      switch (v) {
        case 'diz': say(st[1], st[2]); break;
        case 'espera': return sleep(st[1] || 600);
        case 'liga': for (i = 1; i < st.length; i++) if (N[st[i]]) { N[st[i]].el.classList.remove('mx-off'); replay(N[st[i]].el, 'mx-pop'); } break;
        case 'desliga': for (i = 1; i < st.length; i++) if (N[st[i]]) N[st[i]].el.classList.add('mx-off'); break;
        case 'pisca': if (r) replay(r.el, 'mx-pop'); break;
        case 'barra': if (r) setBar(r, st[2]); break;
        case 'txt': if (r) { r.el._s.textContent = st[2] || ''; r.el._s.hidden = !st[2]; } break;
        case 'cor': if (r) setCor(r, st[2]); break;
        case 'voa': return fly(st[1], st[2], st[3]);
        case 'flui': p = linkOf(st[1], st[2]); if (p) p.classList.add('mx-flow'); break;
        case 'para': p = linkOf(st[1], st[2]); if (p) p.classList.remove('mx-flow'); break;
        case 'festa': if (r) ctx.burstAt(r.el, 30); else ctx.burstAt(grid, 36); ctx.sfx.win(); break;
        case 'som': if (ctx.sfx[st[1]]) ctx.sfx[st[1]](); break;
        case 'zera': reset(); break;
        case 'junto': return Promise.all(st.slice(1).map(function (s) { return act(s, t); }));
      }
      return Promise.resolve();
    }
    function run(script) {
      tok.dead = true;
      var t = tok = { dead: false };
      return (script || []).reduce(function (pr, st) { return pr.then(function () { return act(st, t); }); }, Promise.resolve());
    }

    sec.appendChild(grid);
    sec.appendChild(msg);
    if (b.botoes && b.botoes.length) {
      var row = h('div', 'mx-row');
      b.botoes.forEach(function (bt, i) {
        var e = btn(bt.n, bt.ic);
        e.addEventListener('click', function () { ctx.mark('c' + bi + ':' + i, e); run(bt.faz); });
        ctx.total++;
        row.appendChild(e);
      });
      sec.appendChild(row);
    }
    place(false);
    reset();
    setTimeout(function () { for (var k in N) { N[k].el.classList.remove('mx-nin'); N[k].el.style.animationDelay = ''; } }, 1400);
    if (b.dica) say(b.dica);
    if ('ResizeObserver' in root) new ResizeObserver(draw).observe(grid);
    else setTimeout(draw, 60);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(draw);
    if (b.inicio) whenVisible(grid, function () { setTimeout(function () { run(b.inicio); }, 500); });
  }

  /* ---------- bloco: passos ---------- */
  function bPassos(b, ctx, bi, sec) {
    var its = (b.itens || []).map(function (it) { return norm(it, ['n', 's', 'd']); });
    var wrap = h('div', 'mx-st k-' + ramp(b.cor)), track = h('div', 'mx-st-tr'), pane = h('div'), nav = h('div', 'mx-row');
    var dots = [], segs = [], cur = -1, timer = null;
    its.forEach(function (it, i) {
      if (i) { var s = h('div', 'mx-st-sg'); s.appendChild(h('i')); track.appendChild(s); segs.push(s); }
      var d = h('div', 'mx-st-d', String(i + 1));
      d.setAttribute('aria-label', 'Passo ' + (i + 1) + ': ' + it.n);
      press(d, function () { stop(); go(i); });
      track.appendChild(d); dots.push(d);
      if (i) ctx.total++;
    });
    var prev = btn('Voltar', 'arrow-left'), next = btn('Pr\u00f3ximo', null);
    var nextIc = ic('arrow-right');
    next.appendChild(nextIc);
    prev.addEventListener('click', function () { stop(); if (cur > 0) go(cur - 1); });
    next.addEventListener('click', function () { stop(); go(cur >= its.length - 1 ? 0 : cur + 1); });
    nav.appendChild(prev); nav.appendChild(next);
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    function go(i) {
      var it = its[i];
      cur = i;
      dots.forEach(function (d, j) { d.classList.toggle('mx-on', j <= i); d.classList.toggle('mx-cur', j === i); });
      segs.forEach(function (s, j) { s.classList.toggle('mx-on', j < i); });
      pane.textContent = '';
      var c = h('div', 'mx-st-c mx-in'), tx = h('div', 'mx-nt');
      if (it.ic) c.appendChild(ic(it.ic, 'mx-st-i'));
      tx.appendChild(h('div', 'mx-n1', (i + 1) + '. ' + it.n));
      if (it.s) tx.appendChild(h('div', 'mx-n2', it.s));
      if (it.d) tx.appendChild(h('div', 'mx-st-x', it.d));
      c.appendChild(tx); pane.appendChild(c);
      prev.style.visibility = i === 0 ? 'hidden' : '';
      next.firstChild.nodeValue = i === its.length - 1 ? 'Do in\u00edcio' : 'Pr\u00f3ximo';
      nextIc.className = 'ti ti-' + (i === its.length - 1 ? 'rotate' : 'arrow-right');
      if (i && ctx.mark('p' + bi + ':' + i, dots[i]) && i === its.length - 1) setTimeout(function () { ctx.burstAt(dots[i], 14); }, 200);
    }
    wrap.appendChild(track); wrap.appendChild(pane); wrap.appendChild(nav);
    sec.appendChild(wrap);
    if (its.length) {
      go(0);
      if (b.auto) whenVisible(wrap, function () {
        timer = setInterval(function () { if (cur >= its.length - 1) return stop(); go(cur + 1); }, b.ritmo || 2200);
      });
    }
  }

  /* ---------- bloco: corrida de barras ---------- */
  function bCorrida(b, ctx, bi, sec) {
    var its = (b.itens || []).map(function (it) { return norm(it, ['n', 'v', 'cor']); });
    if (!its.length) return;
    var menor = !!b.menor, un = b.un ? ' ' + b.un : '', max = Math.max.apply(null, its.map(function (i) { return i.v; })) || 1;
    var best = 0, gen = 0;
    its.forEach(function (it, i) { if (menor ? it.v < its[best].v : it.v > its[best].v) best = i; });
    var grid = h('div', 'mx-rc'), rows = its.map(function (it, i) {
      var r = h('div', 'mx-rc-r k-' + ramp(it.cor || (i === best ? 'verde' : 'cinza')));
      var n = h('div', 'mx-rc-n', it.n), t = h('div', 'mx-rc-t'), f = h('i'), v = h('div', 'mx-rc-v'), num = h('span', null, '0' + un);
      t.appendChild(f);
      v.appendChild(ic('trophy', 'mx-tr')); v.appendChild(num);
      r.appendChild(n); r.appendChild(t); r.appendChild(v);
      grid.appendChild(r);
      return { el: r, f: f, num: num, v: v, d: decs(it.v) };
    });
    function race() {
      var my = ++gen, T = b.ms || 2000;
      rows.forEach(function (r) { r.el.classList.remove('mx-win'); r.f.style.transform = 'scaleX(0)'; r.num.textContent = '0' + un; });
      function win() {
        if (my !== gen) return;
        rows[best].el.classList.add('mx-win');
        ctx.burstAt(rows[best].v, 22);
        ctx.sfx.ok();
      }
      var all = its.map(function (it, i) {
        var frac = it.v / max, dur = menor ? T * frac : T;
        return tween(dur, function (k) {
          if (my !== gen) return;
          var e = menor ? k : easeOut(k);
          rows[i].f.style.transform = 'scaleX(' + (frac * e) + ')';
          rows[i].num.textContent = fmt(it.v * e, rows[i].d) + un;
        }).then(function () { if (menor && i === best) win(); });
      });
      if (!menor) Promise.all(all).then(win);
    }
    sec.appendChild(grid);
    var row = h('div', 'mx-row'), again = btn('Correr de novo', 'refresh');
    again.addEventListener('click', race);
    row.appendChild(again);
    sec.appendChild(row);
    if (b.nota) sec.appendChild(h('div', 'mx-cap', b.nota));
    whenVisible(grid, function () { setTimeout(race, 350); });
  }

  /* ---------- bloco: números ---------- */
  function bNumeros(b, ctx, bi, sec) {
    var g = h('div', 'mx-kp');
    (b.itens || []).forEach(function (raw) {
      var it = norm(raw, ['n', 'v', 'un', 'de']);
      var c = h('div', 'mx-kc k-' + ramp(it.cor)), v = h('div', 'mx-kv'), num = h('span'), fill = null;
      c.appendChild(h('div', 'mx-kl', it.n));
      if (it.pre) v.appendChild(doc.createTextNode(it.pre));
      v.appendChild(num);
      if (it.un) v.appendChild(h('span', 'mx-ku', ' ' + it.un));
      c.appendChild(v);
      var isNum = typeof it.v === 'number', d = isNum ? decs(it.v) : 0;
      num.textContent = isNum ? fmt(0, d) : String(it.v == null ? '' : it.v);
      if (it.de) {
        var mt = h('div', 'mx-mt');
        fill = h('i');
        mt.appendChild(fill); c.appendChild(mt);
        c.appendChild(h('div', 'mx-n2', 'de ' + fmt(it.de, decs(it.de)) + (it.un ? ' ' + it.un : '')));
      }
      if (it.s) c.appendChild(h('div', 'mx-n2', it.s));
      g.appendChild(c);
      whenVisible(c, function () {
        if (fill) fill.style.transform = 'scaleX(' + Math.max(0, Math.min(1, it.v / it.de)) + ')';
        if (isNum) tween(1100, function (k) { num.textContent = fmt(it.v * easeOut(k), d); });
        else replay(v, 'mx-pop');
      });
    });
    sec.appendChild(g);
  }

  /* ---------- bloco: cartões ---------- */
  function bCartoes(b, ctx, bi, sec) {
    var g = h('div', 'mx-cds');
    (b.itens || []).forEach(function (raw, i) {
      var it = norm(raw, ['n', 's', 'd']);
      var c = h('div', 'mx-cd k-' + ramp(it.cor) + (it.top ? ' mx-top1' : ''));
      if (it.tag) c.appendChild(h('span', 'mx-tag', it.tag));
      var hd = h('div', 'mx-cd-h'), tx = h('div', 'mx-nt');
      if (it.ic) hd.appendChild(ic(it.ic, 'mx-cd-i'));
      tx.appendChild(h('div', 'mx-n1', it.n));
      if (it.s) tx.appendChild(h('div', 'mx-n2', it.s));
      hd.appendChild(tx); c.appendChild(hd);
      if (it.d) {
        var body = h('div', 'mx-cd-b'), inner = h('div'), x = h('div', 'mx-cd-x', it.d), hint = h('div', 'mx-cd-hint');
        hint.appendChild(ic('chevron-down')); hint.appendChild(doc.createTextNode('ver mais'));
        if (it.p) {
          var bt = btn('Aprofundar \u2197');
          bt.style.display = 'flex';
          bt.addEventListener('click', function (e) { e.stopPropagation(); ctx.ask(it.p); });
          x.appendChild(bt);
        }
        inner.appendChild(x); body.appendChild(inner);
        c.appendChild(hint); c.appendChild(body);
        c.classList.add('mx-cl');
        c.setAttribute('aria-expanded', 'false');
        press(c, function () {
          var open = c.classList.toggle('mx-open');
          c.setAttribute('aria-expanded', String(open));
          if (open) { replay(c, 'mx-pop'); ctx.mark('k' + bi + ':' + i, c); }
        });
        ctx.total++;
      }
      g.appendChild(c);
    });
    sec.appendChild(g);
  }

  /* ---------- bloco: quiz ---------- */
  function bQuiz(b, ctx, bi, sec) {
    var done = false, ops = h('div', 'mx-ops'), fb = h('div', 'mx-fb');
    sec.appendChild(h('div', 'mx-q', b.q || ''));
    (b.ops || []).forEach(function (o, i) {
      var e = h('div', 'mx-op', o);
      press(e, function () {
        if (done) return;
        if (i === b.certa) {
          done = true;
          e.classList.add('mx-ok');
          replay(e, 'mx-pop');
          fb.textContent = b.ex || 'Isso!';
          ctx.sfx.ok();
          ctx.burstAt(e, 30);
          ctx.mark('q' + bi, e);
        } else {
          e.classList.add('mx-no');
          replay(e, 'mx-shk');
          fb.textContent = 'Quase. Tenta outra.';
          ctx.sfx.no();
        }
      });
      ops.appendChild(e);
    });
    ctx.total++;
    sec.appendChild(ops);
    sec.appendChild(fb);
  }

  /* ---------- bloco: nota ---------- */
  function bNota(b, ctx, bi, sec) {
    var tom = TONS[b.tom] ? b.tom : 'info', n = h('div', 'mx-nota k-' + TONS[tom]);
    n.appendChild(ic(b.ic || TOM_IC[tom]));
    n.appendChild(h('div', null, b.x || ''));
    sec.appendChild(n);
  }

  var BLOCOS = { mapa: bMapa, cena: bCena, passos: bPassos, corrida: bCorrida, numeros: bNumeros, cartoes: bCartoes, quiz: bQuiz, nota: bNota };

  /* ---------- entrada ---------- */
  function render(target, spec) {
    var host = typeof target === 'string' ? doc.getElementById(target) : target;
    if (!host) throw new Error('Motor: elemento alvo n\u00e3o encontrado');
    if (Array.isArray(spec)) spec = { blocos: spec };
    spec = spec || {};
    ensureCss();
    ensureIcons();
    host.textContent = '';
    var rootEl = h('div', 'mx');
    host.appendChild(rootEl);

    function syncMode() {
      var m = doc.documentElement.getAttribute('data-mode');
      var dark = spec.tema ? spec.tema === 'escuro' : (m ? m === 'dark' : !!(root.matchMedia && root.matchMedia('(prefers-color-scheme: dark)').matches));
      rootEl.classList.toggle('mx-dark', dark);
    }
    syncMode();
    if ('MutationObserver' in root) new MutationObserver(syncMode).observe(doc.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
    if (root.matchMedia) {
      var mq = root.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', syncMode);
    }

    var ctx = makeCtx(rootEl, spec), frag = doc.createDocumentFragment();
    if (spec.resumo) frag.appendChild(h('h2', 'mx-sr', spec.resumo));
    (spec.blocos || []).forEach(function (b, i) {
      var sec = h('div', 'mx-bl');
      sec.style.setProperty('--i', i);
      if (b.h) sec.appendChild(h('div', 'mx-h', b.h));
      var fn = BLOCOS[b.t];
      try {
        if (!fn) throw new Error('tipo desconhecido');
        fn(b, ctx, i, sec);
      } catch (e) {
        sec.appendChild(h('div', 'mx-n2', 'Bloco "' + b.t + '": ' + e.message));
      }
      frag.appendChild(sec);
    });
    if (spec.acoes && spec.acoes.length) {
      var sec = h('div', 'mx-bl'), row = h('div', 'mx-row mx-ac');
      sec.style.setProperty('--i', (spec.blocos || []).length);
      spec.acoes.forEach(function (a) {
        a = norm(a, ['n', 'p']);
        var e = btn(a.n + ' \u2197', a.ic, a.top ? 'mx-pri' : '');
        e.addEventListener('click', function () { ctx.ask(a.p || a.n); });
        row.appendChild(e);
      });
      sec.appendChild(row);
      frag.appendChild(sec);
    }
    var top = spec.progresso === false ? null : ctx.buildTop();
    if (top) rootEl.appendChild(top);
    rootEl.appendChild(frag);
    rootEl.appendChild(ctx.fx);
    return { el: rootEl, festa: function () { ctx.burstAt(rootEl, 40); } };
  }

  root.Motor = { render: render, version: VERSION, cores: Object.keys(RAMPS) };
})(typeof window !== 'undefined' ? window : this);
