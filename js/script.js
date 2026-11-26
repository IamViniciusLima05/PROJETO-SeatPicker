/* SeatPicker — sessões geradas, ocupação determinística, tipos de ingresso e ingresso com código */

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const banco = {
  ler(k, padrao) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? padrao; } catch { return padrao; } },
  salvar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem storage */ } }
};
const brl = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const hash = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };

const FILME = { titulo: 'O Último Farol', classif: '12', dur: '1h58', generos: ['Aventura', 'Mistério'], grad: 'linear-gradient(160deg, #1d3557 0%, #e76f51 70%, #f4a261 100%)' };
const FILAS = 'ABCDEFGHIJ'.split(''), POR_FILA = 14, CORREDORES = [3, 11]; // corredor depois dessas colunas
const PRECO = { '2D': 3200, '3D': 3800, 'VIP': 5600 }, TAXA = 300, MAX = 8;
const TIPOS = { inteira: ['Inteira', 1], meia: ['Meia', 0.5], idoso: ['Meia (60+)', 0.5] };
const reservados = banco.ler('sp_reservas', {}); // assentos que você já comprou, por sessão

// próximos 5 dias e horários; algumas sessões esgotadas ou já passadas
const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
const DIAS = Array.from({ length: 5 }, (_, i) => { const d = new Date(hoje); d.setDate(d.getDate() + i); return d; });
const HORARIOS = [['13:30', '2D', 'Dublado'], ['16:10', '2D', 'Legendado'], ['18:40', '3D', 'Dublado'], ['21:00', 'VIP', 'Legendado'], ['22:20', '2D', 'Legendado']];
let dia = 0, sessao = null, escolhidos = [];

const chaveSessao = () => `${DIAS[dia].toDateString()}|${sessao[0]}`;
function ocupado(f, c) {
  if ((reservados[chaveSessao()] || []).includes(f + c)) return true;
  const lot = { '13:30': 0.25, '16:10': 0.35, '18:40': 0.55, '21:00': 0.7, '22:20': 0.45 }[sessao[0]] + (DIAS[dia].getDay() % 6 === 0 ? 0.15 : 0);
  // fileiras do meio enchem mais rápido
  const meio = 1 - Math.abs(FILAS.indexOf(f) - 5.5) / 8;
  return hash(chaveSessao() + f + c) < lot * (0.6 + meio * 0.6);
}
const tipoAssento = (f, c) => (f === 'J' ? 'vip' : f === 'A' && (c === 1 || c === 2 || c === POR_FILA - 1 || c === POR_FILA) ? 'pcd' : 'livre');
const precoBase = () => PRECO[sessao[1]] + 0;
const precoAssento = (e) => Math.round((precoBase() + (tipoAssento(e.f, e.c) === 'vip' && sessao[1] !== 'VIP' ? 1000 : 0)) * TIPOS[e.tipo][1]);

/* ---------- Filme e sessões ---------- */
$('#poster').style.setProperty('--g', FILME.grad); $('#poster').dataset.t = FILME.titulo;
$('#f-titulo').textContent = FILME.titulo;
$('#f-tags').innerHTML = `<span class="ci">${FILME.classif}</span><span>${FILME.dur}</span>${FILME.generos.map((g) => `<span>${g}</span>`).join('')}`;
function renderSessoes() {
  $('#datas').innerHTML = DIAS.map((d, i) => `<button role="tab" data-dia="${i}" aria-selected="${i === dia}"><small>${i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}</small><b>${d.getDate()}</b></button>`).join('');
  const agora = new Date();
  $('#sessoes').innerHTML = HORARIOS.map((h, i) => {
    const [hh, mm] = h[0].split(':').map(Number), inicio = new Date(DIAS[dia]); inicio.setHours(hh, mm);
    const passou = inicio < agora;
    return `<button data-s="${i}" aria-pressed="${sessao === h}" ${passou ? 'disabled title="Sessão já começou"' : ''}><b>${h[0]}</b><small>${h[1]} · ${h[2]}</small></button>`;
  }).join('');
}
function escolherSessao(i) { sessao = HORARIOS[i]; escolhidos = []; renderSessoes(); renderMapa(); renderPedido(); }

/* ---------- Mapa ---------- */
function renderMapa() {
  if (!sessao) { $('#mapa').innerHTML = '<p class="vazio">Escolha um horário.</p>'; return; }
  $('#mapa').innerHTML = FILAS.map((f) => `<div class="fila" role="row"><span class="rot">${f}</span>${Array.from({ length: POR_FILA }, (_, k) => {
    const c = k + 1, oc = ocupado(f, c), sel = escolhidos.some((e) => e.f === f && e.c === c), tipo = tipoAssento(f, c);
    const cls = oc ? 'ocup' : sel ? 'sel' : tipo;
    const desc = `${f}${c}${tipo === 'pcd' ? ', para cadeirante' : tipo === 'vip' ? ', VIP' : ''}${oc ? ', ocupado' : sel ? ', escolhido' : ''}`;
    return `<button class="s ${cls}" data-f="${f}" data-c="${c}" role="gridcell" aria-label="${desc}" aria-pressed="${sel}" ${oc ? 'aria-disabled="true"' : ''}>${tipo === 'pcd' && !oc && !sel ? '♿' : sel ? c : ''}</button>${CORREDORES.includes(c) ? '<span class="corredor"></span>' : ''}`;
  }).join('')}<span class="rot">${f}</span></div>`).join('');
}
$('#mapa').addEventListener('click', (e) => {
  const b = e.target.closest('.s'); if (!b || b.classList.contains('ocup')) return;
  const f = b.dataset.f, c = +b.dataset.c, i = escolhidos.findIndex((x) => x.f === f && x.c === c);
  if (i >= 0) escolhidos.splice(i, 1);
  else {
    if (escolhidos.length >= MAX) return toast(`Máximo de ${MAX} assentos por compra`);
    escolhidos.push({ f, c, tipo: 'inteira' });
  }
  // aviso de assento isolado (deixar um lugar vazio sozinho entre ocupados)
  renderMapa(); renderPedido(); avisarIsolado(f);
  if (i < 0 && tipoAssento(f, c) === 'pcd') toast('♿ Assento reservado para pessoa em cadeira de rodas e acompanhante');
  $(`.s[data-f="${f}"][data-c="${c}"]`)?.focus();
});
function avisarIsolado(f) {
  const sel = (c) => escolhidos.some((x) => x.f === f && x.c === c);
  const livre = (c) => c >= 1 && c <= POR_FILA && !ocupado(f, c) && !sel(c);
  const fechado = (c, lado) => c < 1 || c > POR_FILA || !livre(c) || CORREDORES.includes(lado < 0 ? c : c - 1);
  // uma poltrona livre sozinha, presa entre lugares ocupados/escolhidos, com pelo menos um vizinho escolhido por você
  for (let c = 1; c <= POR_FILA; c++) {
    if (!livre(c)) continue;
    const esq = c - 1, dir = c + 1;
    if (fechado(esq, -1) && fechado(dir, 1) && (sel(esq) || sel(dir))) { toast(`Dica: a poltrona ${f}${c} vai ficar vazia sozinha`); return; }
  }
}

/* ---------- Pedido ---------- */
function renderPedido() {
  const ord = [...escolhidos].sort((a, b) => (a.f + String(a.c).padStart(2, '0')).localeCompare(b.f + String(b.c).padStart(2, '0')));
  $('#vazio').hidden = ord.length > 0; $('#totais').hidden = !ord.length;
  $('#ingressos').innerHTML = ord.map((e) => `<li><span class="lugar">${e.f}${e.c}</span>
    <select data-tipo="${e.f}${e.c}" aria-label="Tipo de ingresso do assento ${e.f}${e.c}">${Object.entries(TIPOS).map(([k, [n]]) => `<option value="${k}"${e.tipo === k ? ' selected' : ''}>${n}</option>`).join('')}</select>
    <span class="preco">${brl(precoAssento(e))}</span><button class="tirar" data-tirar="${e.f}${e.c}" aria-label="Remover ${e.f}${e.c}">✕</button></li>`).join('');
  const sub = ord.reduce((s, e) => s + precoAssento(e), 0), taxa = ord.length * TAXA;
  $('#t-ing').textContent = brl(sub); $('#t-taxa').textContent = brl(taxa); $('#t-total').textContent = brl(sub + taxa);
  $('#aviso-meia').hidden = !ord.some((e) => e.tipo !== 'inteira');
  $('#continuar').disabled = !ord.length;
  $('#continuar').textContent = ord.length ? `Comprar ${ord.length} ${ord.length === 1 ? 'ingresso' : 'ingressos'}` : 'Continuar';
  $('#p-assentos').className = 'atual'; $('#p-ingressos').className = ord.length ? 'feito' : '';
}
$('#ingressos').addEventListener('change', (e) => { const s = e.target.closest('[data-tipo]'); if (!s) return; escolhidos.find((x) => x.f + x.c === s.dataset.tipo).tipo = s.value; renderPedido(); });
$('#ingressos').addEventListener('click', (e) => { const b = e.target.closest('[data-tirar]'); if (!b) return; escolhidos = escolhidos.filter((x) => x.f + x.c !== b.dataset.tirar); renderMapa(); renderPedido(); });

/* ---------- Ingresso ---------- */
function codigoBarras(txt) {
  let x = 4, bars = '';
  for (const ch of txt) { const n = ch.charCodeAt(0); for (let k = 0; k < 4; k++) { const w = 1 + ((n >> k) & 1) * 2; bars += `<rect x="${x}" y="0" width="${w}" height="56"/>`; x += w + 2; } }
  return `<svg viewBox="0 0 ${x + 4} 56" preserveAspectRatio="none" aria-hidden="true"><g fill="#1b1305">${bars}</g></svg>`;
}
$('#continuar').addEventListener('click', () => {
  if (!escolhidos.length) return;
  const chave = chaveSessao(), lugares = escolhidos.map((e) => e.f + e.c);
  reservados[chave] = [...(reservados[chave] || []), ...lugares]; banco.salvar('sp_reservas', reservados);
  const total = escolhidos.reduce((s, e) => s + precoAssento(e) + TAXA, 0), cod = 'CL' + Date.now().toString(36).toUpperCase().slice(-6);
  const d = DIAS[dia].toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
  $('#ticket').innerHTML = `<div class="t-topo"><h2 id="dlg-t">${FILME.titulo}</h2><p>${sessao[1]} · ${sessao[2]} · classificação ${FILME.classif}</p></div>
    <div class="t-corpo"><div><small>Data</small><b>${d}</b></div><div><small>Horário</small><b>${sessao[0]}</b></div>
    <div><small>Sala</small><b>${sessao[1] === 'VIP' ? 'VIP 1' : sessao[1] === '3D' ? 'Sala 3' : 'Sala 5'}</b></div><div><small>Assentos</small><b>${lugares.sort().join(', ')}</b></div>
    <div><small>Ingressos</small><b>${escolhidos.length}</b></div><div><small>Total pago</small><b>${brl(total)}</b></div></div>
    <div class="t-cod">${codigoBarras(cod)}<span>${cod} · apresente na entrada</span></div>`;
  $('#p-pronto').className = 'atual'; $('#p-assentos').className = 'feito';
  $('#dlg').returnValue = ''; $('#dlg').showModal();
  escolhidos = []; renderMapa(); renderPedido();
});
$('#dlg').addEventListener('close', () => { $('#p-pronto').className = ''; if ($('#dlg').returnValue === 'nova') { scrollTo({ top: 0, behavior: 'smooth' }); } });

/* ---------- Eventos ---------- */
$('#datas').addEventListener('click', (e) => { const b = e.target.closest('[data-dia]'); if (!b) return; dia = +b.dataset.dia; sessao = null; escolhidos = []; renderSessoes(); const prim = $('#sessoes button:not(:disabled)'); if (prim) escolherSessao(+prim.dataset.s); else { renderMapa(); renderPedido(); } });
$('#sessoes').addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (!b || b.disabled) return; if (escolhidos.length && sessao !== HORARIOS[+b.dataset.s]) toast('Seus assentos foram liberados ao trocar de sessão'); escolherSessao(+b.dataset.s); });
// setas navegam entre as poltronas
$('#mapa').addEventListener('keydown', (e) => {
  const b = e.target.closest('.s'); if (!b) return;
  const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]; if (!d) return;
  e.preventDefault(); const f = FILAS[FILAS.indexOf(b.dataset.f) + d[0]], c = +b.dataset.c + d[1];
  $(`.s[data-f="${f}"][data-c="${c}"]`)?.focus();
});
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }

renderSessoes();
const primeira = $('#sessoes button:not(:disabled)');
if (primeira) escolherSessao(+primeira.dataset.s); else { dia = 1; renderSessoes(); escolherSessao(0); }
