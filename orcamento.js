(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Data de emissão e validade (o CRM manda e=AAAA-MM-DD; sem ela vale o dia de hoje) ---------- */
  function datas(esp) {
    var dias = (esp && Number(esp.validadeDias)) || (window.PRECOS && window.PRECOS.validadeDias) || 7;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((esp && esp.emissao) || new URLSearchParams(location.search).get('e') || '');
    var emissao = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date();
    emissao.setHours(0, 0, 0, 0);
    var valida = new Date(emissao.getTime());
    valida.setDate(valida.getDate() + dias);
    var fmt = function (x) { return x.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }); };
    var hojeZ = new Date(); hojeZ.setHours(0, 0, 0, 0);
    var vencida = hojeZ.getTime() > valida.getTime();
    var e = document.getElementById('pData'), v = document.getElementById('pValida'), c = document.getElementById('closingValid');
    if (e) e.textContent = fmt(emissao);
    if (v) { v.textContent = fmt(valida) + (vencida ? ' (expirada)' : ''); if (vencida) v.classList.add('pmeta-late'); }
    if (c) c.textContent = vencida
      ? 'Este orçamento expirou em ' + fmt(valida) + '. Fale com a gente para atualizar os valores.'
      : 'Orçamento válido até ' + fmt(valida) + ', para o escopo acima.';
  }

  /* ---------- Fundo: brilho que segue o mouse (computador) ou o dedo (celular) ---------- */
  var glow = document.getElementById('bgGlow');
  if (glow && !reduce) {
    var touchMode = !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var tx = window.innerWidth * (touchMode ? 0.5 : 0.6), ty = window.innerHeight * (touchMode ? 0.35 : 0.28), gx = tx, gy = ty;
    var ease = touchMode ? 0.22 : 0.08;
    if (touchMode) {
      var follow = function (e) { var t = e.touches[0]; if (t) { tx = t.clientX; ty = t.clientY; } };
      window.addEventListener('touchstart', follow, { passive: true });
      window.addEventListener('touchmove', follow, { passive: true });
    } else {
      window.addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; }, { passive: true });
    }
    (function glowLoop() {
      gx += (tx - gx) * ease; gy += (ty - gy) * ease;
      glow.style.setProperty('--mx', gx.toFixed(1) + 'px');
      glow.style.setProperty('--my', gy.toFixed(1) + 'px');
      requestAnimationFrame(glowLoop);
    })();
  }

  /* ---------- Cursor personalizado (só com mouse) ---------- */
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var root = document.documentElement;
    var dot = document.createElement('div'); dot.className = 'cur-dot'; dot.setAttribute('aria-hidden', 'true');
    var ring = document.createElement('div'); ring.className = 'cur-ring'; ring.setAttribute('aria-hidden', 'true');
    document.body.appendChild(ring); document.body.appendChild(dot);
    root.classList.add('has-cursor');
    var cx = -100, cy = -100, rx = -100, ry = -100;
    window.addEventListener('pointermove', function (e) {
      cx = e.clientX; cy = e.clientY; root.classList.add('cur-on');
      dot.style.transform = 'translate(' + cx + 'px,' + cy + 'px)';
      var t = e.target.closest ? e.target.closest('a, button, [role="button"]') : null;
      root.classList.toggle('cur-hover', !!t);
    }, { passive: true });
    document.addEventListener('mouseleave', function () { root.classList.remove('cur-on'); });
    window.addEventListener('pointerdown', function () { root.classList.add('cur-down'); });
    window.addEventListener('pointerup', function () { root.classList.remove('cur-down'); });
    (function ringLoop() {
      var k = reduce ? 1 : 0.18;
      rx += (cx - rx) * k; ry += (cy - ry) * k;
      ring.style.transform = 'translate(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px)';
      requestAnimationFrame(ringLoop);
    })();
  }

  /* ---------- Orçamento montado pelo link: ?n=Nome&s=site,identidade (valores vêm de precos.js) ---------- */
  // esp = condição especial vinda do CRM (?o=CODIGO); sem ela, monta pelo link normal
  function renderizar(esp) {
    var P = window.PRECOS;
    if (!P) return;
    var q = new URLSearchParams(location.search);
    var money = function (n) { return 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
    var nome = ((esp ? esp.nome : q.get('n')) || '').trim().slice(0, 60), S;
    if (esp) {
      S = (esp.itens || []).slice(0, 12).map(function (it) {
        var valor = Math.max(0, Number(it.valor) || 0), base = P.servicos[it.cod];
        if (base) return Object.assign({}, base, { total: valor, valorTexto: (esp.app && base.mensal) ? money(valor / 3) + ' por mês' : money(valor), totalNota: '' }, esp.app ? { cartao: 0, cartaoTexto: '', soAvista: false } : {});
        return { nome: String(it.nome || 'Serviço').slice(0, 60), desc: String(it.desc || '').slice(0, 200), icone: 'pagina', valorTexto: money(valor), total: valor, prazo: String(it.prazo || 'combinado').slice(0, 30), itens: (it.itens || []).slice(0, 8).map(function (x) { return String(x).slice(0, 120); }) };
      });
      if (!S.length) return;
    } else {
      var cods = (q.get('s') || 'landing').split(',').map(function (c) { return c.trim(); })
        .filter(function (c, i, a) { return P.servicos[c] && a.indexOf(c) === i; });
      if (!cods.length) cods = ['landing'];
      S = cods.map(function (c) { return P.servicos[c]; });
    }

    var el = function (tag, cls, txt) {
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      if (txt != null) e.textContent = txt;
      return e;
    };
    var byId = function (id) { return document.getElementById(id); };
    var ICONES = {
      pagina: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 14h5"/><path d="M8 17h8"/></svg>',
      site: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="M9 9v11"/></svg>',
      marca: '<svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/></svg>',
      posts: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/></svg>',
      slides: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
      check: '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>'
    };

    if (nome) {
      document.querySelectorAll('.js-nome').forEach(function (x) { x.textContent = nome; });
      document.title = 'Orçamento · ' + nome + ' · Studio Kairós';
    }

    // Social Media é mensal: não entra na soma dos projetos (para não assustar com o total dos 3 meses)
    var usaMensal = !esp || esp.app;
    var projS = !usaMensal ? S : S.filter(function (s) { return !s.mensal; });
    var recS = !usaMensal ? [] : S.filter(function (s) { return s.mensal; });
    var soloSocial = usaMensal && !projS.length && recS.length > 0;
    var base = soloSocial ? recS : projS;
    var soma = base.reduce(function (t, s) { return t + s.total; }, 0);
    var cred = Math.max(0, Math.min(Number(esp ? esp.credito : q.get("c")) || 0, Math.floor(soma * (P.limiteCredito || 50) / 100))); // crédito do Clube, no máximo 50% do projeto
    soma -= cred;
    // desconto de 5% no Pix à vista só vale para landing page e site (identidade, logo e design de posts pagam o preço cheio)
    var semDesc = base.filter(function (s) { return s.semDesconto; }).reduce(function (t, s) { return t + s.total; }, 0);
    var todosComDesc = base.every(function (s) { return !s.semDesconto; });
    var avista = Math.round((soma - semDesc) * (1 - P.descontoAvista / 100)) + semDesc;
    var temSocial = false;
    var cartaoDefinido = base.every(function (s) { return s.cartao; });
    var cartao = base.reduce(function (t, s) { return t + (s.cartao || s.total); }, 0) - cred;

    byId('escopoTitulo').textContent = S.length === 1 ? S[0].nome + '.' : 'Os seus serviços.';

    var offers = byId('offers');
    S.forEach(function (s) {
      var a = el('article', 'offer reveal');
      var top = el('div', 'offer-top');
      var ico = el('span', 'offer-ico');
      ico.setAttribute('aria-hidden', 'true');
      ico.innerHTML = ICONES[s.icone] || ICONES.pagina; // ícones fixos do código, sem texto vindo do link
      top.appendChild(ico);
      top.appendChild(el('span', 'offer-price', s.valorTexto));
      a.appendChild(top);
      a.appendChild(el('h3', 'offer-name', s.nome));
      a.appendChild(el('p', 'offer-desc', s.desc));
      var ul = el('ul', 'offer-list');
      s.itens.forEach(function (i) { ul.appendChild(el('li', null, i)); });
      a.appendChild(ul);
      a.appendChild(el('p', 'offer-chip', 'Prazo de entrega: ' + s.prazo + (/combinar/.test(s.prazo) ? '' : ' úteis')));
      if (s.destaque) {
        var hl = el('p', 'offer-hl');
        var ck = el('span', 'offer-hl-ico');
        ck.setAttribute('aria-hidden', 'true');
        ck.innerHTML = ICONES.check;
        hl.appendChild(ck);
        hl.appendChild(el('span', null, s.destaque));
        a.appendChild(hl);
      }
      offers.appendChild(a);
    });

    var facts = byId('facts');
    var f1 = el('div', 'fact');
    f1.appendChild(el('span', 'fact-k', 'Prazo de entrega'));
    f1.appendChild(el('span', 'fact-v', S.length === 1 ? S[0].prazo + (/combinar/.test(S[0].prazo) ? '' : ' úteis') : 'Conforme cada serviço'));
    f1.appendChild(el('span', 'fact-s', S.length === 1 ? (/combinar/.test(S[0].prazo) ? '' : 'A partir da aprovação do orçamento e da conversa de briefing.') : 'Cada serviço tem o seu prazo, indicado acima.'));
    var f2 = el('div', 'fact');
    if (soloSocial) {
      // só Social Media: mostra o valor do mês, não o total do contrato
      f2.appendChild(el('span', 'fact-k', 'Duração do contrato'));
      f2.appendChild(el('span', 'fact-v', 'Mínimo de 3 meses'));
      f2.appendChild(el('span', 'fact-s', 'Depois dos 3 meses, o contrato segue mês a mês. As formas de pagamento estão logo abaixo.'));
    } else {
      f2.appendChild(el('span', 'fact-k', 'Investimento total'));
      f2.appendChild(el('span', 'fact-v', money(soma)));
      f2.appendChild(el('span', 'fact-s', projS.map(function (s) { return s.nome + (s.totalNota ? ' (' + s.totalNota + ')' : ''); }).join(' + ') + (recS.length ? ' · mais Social Media: ' + money(recS[0].total / 3) + ' por mês' : '') + (cred ? ' · já com o crédito do Clube de ' + money(cred) + ' descontado' : '')));
    }
    facts.appendChild(f1); facts.appendChild(f2);

    var grid = byId('paygrid');
    var pay = function (hl, badge, k, big, small, off, note, riscar) {
      var c = el('div', 'pay reveal' + (hl ? ' pay-hl' : ''));
      if (badge) c.appendChild(el('span', 'pay-badge', badge));
      c.appendChild(el('span', 'pay-k', k));
      var v = el('div', 'pay-v');
      v.appendChild(el('b', null, big));
      if (small) v.appendChild(el(riscar ? 's' : 'span', null, small)); // só o preço antigo do desconto à vista fica riscado
      c.appendChild(v);
      if (off) c.appendChild(el('span', 'pay-off', off));
      if (note) c.appendChild(el('p', 'pay-note', note));
      grid.appendChild(c);
    };
    var pagEsp = esp && Array.isArray(esp.pagamentos) ? esp.pagamentos.slice(0, 4) : [];
    if (pagEsp.length) {
      // condição combinada só para este cliente: os cartões vêm prontos do CRM
      pagEsp.forEach(function (p, i) {
        var temNum = typeof p.valorNum === 'number';
        pay(i === 0, i === 0 ? 'Condição exclusiva' : '', String(p.titulo || '').slice(0, 60), temNum ? money(p.valorNum) : String(p.destaque || '').slice(0, 40), temNum ? (p.originalNum ? money(p.originalNum) : '') : String(p.pequeno || '').slice(0, 40), '', String(p.nota || '').slice(0, 200), temNum ? !!p.originalNum : p.riscado === true);
      });
      if (grid.children.length === 3) grid.classList.add('paygrid--3');
      // a observação da Gabi vira um destaque dentro do próprio cartão da condição combinada
      var primeiro = grid.firstElementChild;
      if (esp.obs && primeiro) {
        var ob = el('p', 'pay-obs');
        ob.appendChild(el('b', null, 'Exclusivo para você: '));
        ob.appendChild(document.createTextNode(String(esp.obs).slice(0, 300)));
        primeiro.appendChild(ob);
      }
      byId('payExtra').hidden = true;
      var fechar = document.querySelector('#fechar .lead');
      if (fechar) fechar.textContent = 'Condição exclusiva, criada especialmente para você. É só aprovar que a gente já começa.';
    } else if (soloSocial) {
      var mes = recS[0].total / 3;
      pay(false, '', 'Mês a mês', money(mes), 'por mês', '', 'Contrato mínimo de 3 meses. Depois, segue mês a mês.');
      pay(false, '', '3 meses à vista', money(soma), '', '', 'Pagamento único na aprovação do orçamento. Cobre os 3 meses do contrato.');
      byId('payExtra').hidden = true;
      var fecharS = document.querySelector('#fechar .lead');
      if (fecharS) fecharS.textContent = 'Social Media por ' + money(mes) + ' por mês, contrato mínimo de 3 meses. Ou ' + money(soma) + ' pagando os 3 meses de uma vez. É só aprovar que a gente já começa.';
    } else {
      pay(false, '', 'Valor do projeto', money(soma), '', '', 'Pagamento único na aprovação do orçamento.');
      pay(false, '', 'No cartão', money(cartao), cartaoDefinido ? (base.every(function (s) { return s.cartaoTexto; }) ? base[0].cartaoTexto : 'em até 5x') : '', '',
        cartaoDefinido ? 'Pagamento parcelado no cartão de crédito.' : 'Parcelado no cartão de crédito, com as taxas do link de pagamento.');
      if (grid.children.length === 3) grid.classList.add('paygrid--3');
      if (grid.children.length === 1) grid.classList.add('paygrid--1');
      var extra = recS.length ? 'O Social Media é à parte: ' + money(recS[0].total / 3) + ' por mês, com contrato mínimo de 3 meses.' : '';
      byId('payExtra').textContent = extra; byId('payExtra').hidden = !extra;
      var fecharP = document.querySelector('#fechar .lead');
      if (fecharP) fecharP.textContent = 'Projeto completo por ' + money(soma) + '. É só aprovar que a gente já começa.';
    }

    var host = S.filter(function (s) { return s.hospedagem; });
    if (host.length) {
      var r = byId('recurring');
      r.hidden = false;
      r.appendChild(el('h3', 'recurring-title', 'Depois que o projeto estiver no ar'));
      var rows = el('div', 'recurring-grid' + (host.length === 1 ? ' recurring-um' : ''));
      host.forEach(function (s) {
        var c = el('div', 'rec');
        c.appendChild(el('span', 'rec-k', 'Hospedagem · ' + s.nome));
        c.appendChild(el('b', 'rec-v', money(s.hospedagem) + ' por mês'));
        c.appendChild(el('p', null, s.hospTexto || 'Seu site no ar, com dados salvos e manutenção de servidor. O primeiro mês é grátis.'));
        rows.appendChild(c);
      });
      // quadro de valor mensal (usado na manutenção e no pacote)
      var quadro = function (k, v, sub) {
        var q2 = el('div', 'rec-price');
        q2.appendChild(el('span', 'rec-price-k', k));
        q2.appendChild(el('b', 'rec-price-v', v));
        q2.appendChild(el('span', 'rec-price-s', sub));
        return q2;
      };
      // manutenção geral (landing page e site institucional)
      var comMan = host.filter(function (s) { return !s.pacote; });
      if (comMan.length) {
        var m = el('div', 'rec rec-opt');
        m.appendChild(el('span', 'rec-k', 'Manutenção · opcional'));
        m.appendChild(el('b', 'rec-v', '+ ' + money(P.manutencao.valor) + ' por mês'));
        var ulm = el('ul', 'rec-list');
        P.manutencao.itens.forEach(function (t) { ulm.appendChild(el('li', null, t)); });
        m.appendChild(ulm);
        // valores mensais com manutenção: um quadro limpo por serviço
        var precos = el('div', 'rec-prices');
        comMan.forEach(function (s) { precos.appendChild(quadro(s.nome + ' com manutenção', money(s.manutencao) + ' por mês', 'Sem manutenção: ' + money(s.hospedagem) + ' por mês (só hospedagem)')); });
        m.appendChild(precos);
        rows.appendChild(m);
      }
      // pacote de hospedagem + manutenção (site com IA)
      host.filter(function (s) { return s.pacote; }).forEach(function (s) {
        var pk = el('div', 'rec rec-opt');
        pk.appendChild(el('span', 'rec-k', 'Manutenção · opcional' + (comMan.length ? ' · ' + s.nome : '')));
        pk.appendChild(el('b', 'rec-v', '+ ' + money(s.pacote.valor - s.hospedagem) + ' por mês'));
        var ulp = el('ul', 'rec-list');
        s.pacote.itens.forEach(function (t) { ulp.appendChild(el('li', null, t)); });
        pk.appendChild(ulp);
        var pp = el('div', 'rec-prices');
        pp.appendChild(quadro(s.nome + ' com manutenção', money(s.pacote.valor) + ' por mês', 'Sem manutenção: ' + money(s.hospedagem) + ' por mês (só hospedagem)'));
        pk.appendChild(pp);
        rows.appendChild(pk);
      });
      r.appendChild(rows);
    }
  }

  /* ---------- Link "Início" na barra: só aparece depois da capa, ao chegar nos clientes ---------- */
  (function () {
    var nav = document.querySelector('.nav');
    var alvo = document.getElementById('clientes');
    if (!nav || !alvo) return;
    var atualiza = function () {
      nav.classList.toggle('show-home', alvo.getBoundingClientRect().top <= window.innerHeight * 0.5);
    };
    atualiza();
    window.addEventListener('scroll', atualiza, { passive: true });
    window.addEventListener('resize', atualiza);
  })();

  /* ---------- Faixa de logos: duplica a lista para a esteira girar sem emenda ---------- */
  (function () {
    var track = document.querySelector('.logos-track');
    if (!track || reduce) return;
    Array.prototype.slice.call(track.children).forEach(function (li) {
      var c = li.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      c.querySelector('img').alt = '';
      track.appendChild(c);
    });
  })();

  /* ---------- Animação ao rolar ---------- */
  function revelar() {
    var els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      els.forEach(function (x) { x.classList.add('in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      els.forEach(function (x, i) { x.style.setProperty('--d', ((i % 3) * 80) + 'ms'); io.observe(x); });
    }
  }

  /* ---------- Começo: com ?o=CODIGO busca o orçamento no Kairós Central (e, se não achar, no CRM antigo); sem ele, monta direto ---------- */
  var APP_RPC = 'https://pnvorjqqgbvgucdntclr.supabase.co/rest/v1/rpc/';
  var APP_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBudm9yanFxZ2J2Z3VjZG50Y2xyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMzMDYyNzYsImV4cCI6MjEwODg4MjI3Nn0.-0is9MQLwvybuFJWodTPZN1oBC1J-5OqPCpP-qPhK0w';
  var CRM_API = 'https://crm-studio-kairos.vercel.app/api/orcamento/ver?c=';
  var codigoApp = null;
  function rpc(nome, corpo) {
    return fetch(APP_RPC + nome, { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'apikey': APP_KEY, 'Authorization': 'Bearer ' + APP_KEY }, body: JSON.stringify(corpo) })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function comecar(esp) { datas(esp); renderizar(esp); revelar(); }
  function naoDisponivel() {
    var h = document.querySelector('.phead-inner h1');
    if (h) h.textContent = 'Este orçamento não está disponível.';
    var l = document.querySelector('.phead-inner .lead');
    if (l) l.textContent = 'O link pode estar incorreto ou ter expirado. Fale com a gente pelo WhatsApp.';
    document.querySelectorAll('main > section:not(.phead)').forEach(function (s) { s.hidden = true; });
  }
  var codigo = new URLSearchParams(location.search).get('o');
  if (codigo && /^[a-z0-9]{10,24}$/i.test(codigo)) {
    rpc('kc_orcamento_esp', { p_codigo: codigo }).then(function (esp) {
      if (esp && esp.app) { codigoApp = codigo; return esp; }
      return fetch(CRM_API + encodeURIComponent(codigo), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('nao_encontrado'); return r.json(); });
    }).then(function (esp) { comecar(esp); }).catch(naoDisponivel);
  } else {
    comecar(null);
  }

  /* ---------- Aprovar orçamento: registra no Kairós Central e mostra a tela de obrigado, com o WhatsApp para o próximo passo ---------- */
  (function () {
    var tela = document.getElementById('aprovado');
    if (!tela) return;
    var zap = document.getElementById('apZap'), titulo = document.getElementById('apTitulo'), texto = document.getElementById('apTexto');
    var fone = '5511925045262';
    function abrir(ok, msgErro) {
      if (ok) {
        titulo.textContent = 'Tudo pronto para dar o start.';
        texto.textContent = 'Obrigado pela confiança, seu orçamento foi aprovado. Chame a gente no WhatsApp para combinar o pagamento e começar.';
        zap.hidden = false;
        zap.href = 'https://api.whatsapp.com/send/?phone=%2B' + fone + '&text=' + encodeURIComponent('Orçamento aprovado ✅ Pode me mandar o link de pagamento?') + '&type=phone_number&app_absent=0';
      } else {
        titulo.textContent = 'Não foi possível aprovar';
        texto.textContent = msgErro || 'Tente de novo ou fale com a gente pelo WhatsApp.';
        zap.hidden = false;
        zap.href = 'https://api.whatsapp.com/send/?phone=%2B' + fone + '&text=' + encodeURIComponent('Olá, quero aprovar o orçamento.') + '&type=phone_number&app_absent=0';
      }
      tela.hidden = false;
      zap.focus();
    }
    document.querySelectorAll('a[href*="Or%C3%A7amento+Aprovado"]').forEach(function (a) {
      a.addEventListener('click', function (ev) {
        if (!codigoApp) return; // sem orçamento do app: segue direto para o WhatsApp, como antes
        ev.preventDefault();
        rpc('kc_orcamento_aprovar', { p_codigo: codigoApp }).then(function (r) {
          if (r && r.ok) abrir(true); else abrir(false, r && r.erro === 'validade' ? 'Este orçamento expirou. Fale com a gente para atualizar os valores.' : '');
        });
      });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') tela.hidden = true; });
  })();
})();
