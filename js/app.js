/* Quitado — app de finanças pessoais.
   Dados: Supabase (com login) ou só neste aparelho (modo local).
   Tudo fica também no aparelho, e as mudanças feitas sem internet sobem depois. */
{
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r2 = v => Math.round((+v || 0) * 100) / 100;
const brl = v => (+v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const brl0 = v => (+v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const num = s => { s = String(s).trim().replace(/[^\d,.-]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const n = parseFloat(s); return isNaN(n) ? null : r2(n); };
const curtoV = v => (v < 0 ? '−' : '') + Math.round(Math.abs(v)).toLocaleString('pt-BR');
const fmtIn = v => (+v || 0).toFixed(2).replace('.', ',');
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const MS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const hoje = new Date();
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const mesDe = d => iso(d).slice(0, 7);
const addM = (m, n) => { const [y, mm] = m.split('-').map(Number); const d = new Date(y, mm - 1 + n, 1); return mesDe(d); };
const nomeMes = m => `${MESES[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
const curto = m => MS[+m.slice(5) - 1];
const dbr = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '';
const MES_HOJE = mesDe(hoje);

const GRUPOS = [
  ['entrada', 'Entradas', 'Recebi', 'Recebido'],
  ['meta', 'Separar primeiro', 'Separei', 'Separado'],
  ['impostos', 'Impostos', 'Paguei', 'Pago'],
  ['moradia', 'Moradia', 'Paguei', 'Pago'],
  ['cartoes', 'Faturas dos cartões', 'Paguei', 'Pago'],
  ['familia', 'Família e saúde', 'Paguei', 'Pago'],
  ['casa', 'Casa e serviços', 'Paguei', 'Pago'],
  ['dividas', 'Dívidas', 'Paguei', 'Pago'],
  ['outros', 'Outros', 'Paguei', 'Pago'],
];
const G = k => GRUPOS.find(g => g[0] === k) || GRUPOS[GRUPOS.length - 1];
const CATS = [
  ['combustivel', 'Combustível', ['posto', 'shell', 'ipiranga', 'petrobras', 'br mania', 'combust', 'gasolina', 'etanol', 'auto posto']],
  ['comida', 'Comida fora', ['ifood', 'rappi', 'restaurante', 'lanche', 'burger', 'pizza', 'padaria', 'cafe', 'bar ', 'mcdonald', 'subway', 'delivery', 'sushi', 'churrasc', 'aiqfome', 'bk ', 'lanchonete', 'sorvet', 'acai']],
  ['compras', 'Compras', ['shopee', 'amazon', 'mercadolivre', 'mercado livre', 'magalu', 'magazine', 'americanas', 'shein', 'renner', 'c&a', 'riachuelo', 'zara', 'centauro', 'netshoes', 'aliexpress', 'casas bahia', 'kabum', 'leroy']],
  ['mercado', 'Mercado', ['supermerc', 'mercado', 'atacad', 'assai', 'carrefour', 'hortifruti', 'acougue', 'pao de acucar', 'sams club', 'extra ']],
  ['saude', 'Saúde', ['farmacia', 'drogasil', 'droga', 'raia', 'pague menos', 'panvel', 'clinica', 'laborat', 'hospital', 'medic', 'odonto', 'otica']],
  ['transporte', 'Transporte', ['uber', '99app', '99 ', 'cabify', 'estacion', 'pedagio', 'sem parar', 'veloe', 'conectcar', 'onibus']],
  ['assinaturas', 'Assinaturas', ['netflix', 'spotify', 'prime video', 'amazon prime', 'disney', 'hbo', 'youtube', 'apple.com', 'google', 'icloud', 'deezer', 'globoplay', 'openai', 'chatgpt', 'claude', 'anthropic', 'paramount']],
  ['outros', 'Outros', []],
];
const CAT = k => CATS.find(c => c[0] === k) || CATS[CATS.length - 1];
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const chaveDesc = s => norm(s).replace(/[^a-z& ]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 2).join(' ');

/* ---------- dados ---------- */
const TABELAS = ['contas', 'pagamentos', 'cartoes', 'compras'];
let D = { contas: [], pagamentos: [], cartoes: [], compras: [], ajustes: {} };
let fila = [];
let sb = null, user = null, M = MES_HOJE, view = 'inicio';
const LS = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('quitado:' + k)); localStorage.setItem('quitado:' + k, JSON.stringify(v)); } catch (e) { return null; } };
const persist = () => { LS('dados:' + (user?.id || 'local'), D); LS('fila:' + (user?.id || 'local'), fila); };
const online = () => !!sb && !!user;

function aplica(op) {
  if (op.t === 'ajustes') { D.ajustes = op.dados; return; }
  const lst = D[op.tab];
  const i = lst.findIndex(x => x.id === (op.row?.id || op.id));
  if (op.t === 'del') { if (i >= 0) lst.splice(i, 1); }
  else if (i >= 0) lst[i] = op.row; else lst.push(op.row);
}
function grava(tab, row) { row = { ...row, updated_at: new Date().toISOString() }; const op = { t: 'up', tab, row }; aplica(op); fila.push(op); salvaTudo(); return row; }
function apaga(tab, id) { const op = { t: 'del', tab, id }; aplica(op); fila.push(op); salvaTudo(); }
function gravaAjustes(dados) { D.ajustes = dados; fila = fila.filter(o => o.t !== 'ajustes'); fila.push({ t: 'ajustes', dados }); salvaTudo(); }
function salvaTudo() { persist(); render(); envia(); }

let enviando = false;
async function envia() {
  if (!online() || enviando || !navigator.onLine) { statusSync(); return; }
  enviando = true; statusSync();
  try {
    while (fila.length) {
      const op = fila[0]; let r;
      if (op.t === 'up') r = await sb.from(op.tab).upsert({ ...op.row, user_id: user.id });
      else if (op.t === 'del') r = await sb.from(op.tab).delete().eq('id', op.id);
      else r = await sb.from('ajustes').upsert({ user_id: user.id, dados: op.dados, updated_at: new Date().toISOString() });
      if (r.error) { if (/fetch|network/i.test(r.error.message || '')) break; console.warn('Quitado: descartado', r.error); }
      fila.shift(); persist();
    }
  } catch (e) { console.warn(e); }
  enviando = false; statusSync();
}
async function baixa() {
  if (!online() || !navigator.onLine) return;
  try {
    const res = await Promise.all(TABELAS.map(t => sb.from(t).select('*')));
    const aj = await sb.from('ajustes').select('dados').maybeSingle();
    if (res.some(r => r.error)) return;
    TABELAS.forEach((t, i) => { D[t] = res[i].data.map(x => ({ ...x, valor: x.valor != null ? +x.valor : x.valor, estimativa: x.estimativa != null ? +x.estimativa : x.estimativa })); });
    D.ajustes = aj.data?.dados || {};
    fila.forEach(aplica);
    persist(); render();
  } catch (e) { console.warn(e); }
}
function statusSync() {
  const el = $('#sync'); if (!el) return;
  let c = '', t = 'Modo local';
  if (sb) { if (!navigator.onLine) { c = 'wait'; t = fila.length ? `Sem internet · ${fila.length} aguardando` : 'Sem internet'; } else if (fila.length) { c = 'wait'; t = `${fila.length} aguardando`; } else { c = 'ok'; t = 'Sincronizado'; } }
  el.className = 'sync ' + c; el.querySelector('span').textContent = t;
}

/* ---------- regras de negócio ---------- */
const ativa = (c, m) => c.inicio <= m && (!c.fim || m <= c.fim);
function valorDe(c, m) { let v = +c.valor, k = ''; for (const [km, x] of Object.entries(c.valores || {})) if (km <= m && km > k) { k = km; v = +x; } return v; }
const pagOf = (ref, m) => D.pagamentos.find(p => p.ref === ref && p.mes === m);
function faturaBase(cartao, data) {
  const [y, mm, dd] = data.split('-').map(Number);
  let fecha = mesDe(new Date(y, mm - 1, 1)); if (dd >= +cartao.fechamento) fecha = addM(fecha, 1);
  return +cartao.vencimento > +cartao.fechamento ? fecha : addM(fecha, 1);
}
function parcelasDe(compra) {
  const cart = D.cartoes.find(c => c.id === compra.cartao_id); if (!cart) return [];
  const n = Math.max(1, +compra.parcelas || 1), base = compra.fatura || faturaBase(cart, compra.data);
  const p = Math.floor(+compra.valor / n * 100) / 100, out = [];
  for (let i = 0; i < n; i++) out.push({ compra, i, n, mes: addM(base, i), valor: i === n - 1 ? r2(+compra.valor - p * (n - 1)) : p });
  return out;
}
const todasParcelas = () => D.compras.flatMap(parcelasDe);
const planoIni = () => D.contas.filter(c => c.fim !== c.inicio).map(c => c.inicio).sort()[0] || '';
function faturaDe(cartao, m) {
  const ps = todasParcelas().filter(p => p.compra.cartao_id === cartao.id && p.mes === m);
  const lancado = r2(ps.reduce((s, p) => s + p.valor, 0));
  const ini = planoIni(), prev = m >= MES_HOJE && (!ini || m >= ini) ? Math.max(lancado, +cartao.estimativa || 0) : lancado;
  return { ps, lancado, prev };
}
function itens(m) {
  const out = [];
  for (const c of D.contas) if (ativa(c, m)) {
    const ref = 'conta:' + c.id, p = pagOf(ref, m), prev = valorDe(c, m);
    out.push({ ref, c, nome: c.nome, grupo: c.grupo, dia: c.dia, prev, p, ef: p ? +p.valor : prev });
  }
  for (const k of D.cartoes) {
    const f = faturaDe(k, m), ref = 'fatura:' + k.id, p = pagOf(ref, m);
    if (!f.prev && !p) continue;
    out.push({ ref, k, f, nome: 'Fatura ' + k.nome, grupo: 'cartoes', dia: k.vencimento, prev: f.prev, p, ef: p ? +p.valor : f.prev });
  }
  return out;
}
function totais(m) {
  const r = { ent: 0, entOk: 0, sai: 0, saiOk: 0, met: 0, metOk: 0, falta: 0, pend: 0 };
  for (const i of itens(m)) {
    const k = i.grupo === 'entrada' ? 'ent' : i.grupo === 'meta' ? 'met' : 'sai';
    r[k] += i.ef; if (i.p) r[k + 'Ok'] += i.ef; else if (k === 'sai') { r.falta += i.prev; r.pend++; }
  }
  r.inv = r2((D.ajustes.investimentos || []).flatMap(i => i.movs || []).filter(x => x.data.slice(0, 7) === m).reduce((s, x) => s + (x.tipo === 'aplicar' ? +x.valor : x.tipo === 'resgatar' ? -x.valor : 0), 0));
  r.sobra = r.ent - r.sai - r.met - r.inv; return r;
}
const env = () => ({ ...SEED.envelopes, ...(D.ajustes.envelopes || {}) });
function sugereCat(desc) {
  const k = chaveDesc(desc); const apr = D.ajustes.regras || {};
  if (k && apr[k]) return apr[k];
  const n = ' ' + norm(desc) + ' ';
  for (const [key, , kws] of CATS) if (kws.some(w => n.includes(w))) return key;
  return 'outros';
}
function aprende(desc, cat) {
  const k = chaveDesc(desc); if (!k || sugereCat(desc) === cat) return;
  gravaAjustes({ ...D.ajustes, regras: { ...(D.ajustes.regras || {}), [k]: cat } });
}

/* ---------- navegação ---------- */
function rota() {
  const h = location.hash.slice(1);
  view = ['inicio', 'cartoes', 'invest', 'plano', 'ajustes'].includes(h) ? h : 'inicio';
  for (const v of ['inicio', 'cartoes', 'invest', 'plano', 'ajustes']) $('#v-' + v).hidden = v !== view;
  document.querySelectorAll('[data-v]').forEach(a => { if (a.dataset.v === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  render(); scrollTo(0, 0);
}
addEventListener('hashchange', rota);
$('#prev').onclick = () => { M = addM(M, -1); render(); };
$('#next').onclick = () => { M = addM(M, 1); render(); };
$('#mesBtn').onclick = () => { M = mesInicial(); render(); };
function mesInicial() { const ini = D.contas.map(c => c.inicio).sort()[0]; return ini && ini > MES_HOJE ? ini : MES_HOJE; }

const GUIA = [["A ordem do dinheiro", "<ul><li><b>No dia em que receber:</b> separe a reserva e o cofrinho antes de qualquer gasto.</li><li><b>Depois:</b> pague as contas pelos vencimentos.</li><li><b>Lazer:</b> é seu, sem culpa. Gastou, acabou até o mês seguinte.</li><li><b>Cartões:</b> respeite os envelopes. Estourou um, tire de outro, nunca da reserva.</li></ul>"], ["Onde dá para economizar", "<ul><li><b>Comida fora e delivery:</b> costuma ser o maior vazamento. Defina dias fixos.</li><li><b>Combustível:</b> agrupe deslocamentos e use os apps de desconto dos postos.</li><li><b>Parcelamentos:</b> veja o gráfico \"Já comprometido\" antes de parcelar algo novo.</li><li><b>Telefonia e internet:</b> peça combo ou oferta de retenção.</li><li><b>Empréstimos:</b> pergunte o valor para quitar antes; os juros restantes saem da conta.</li></ul>"], ["Onde guardar o dinheiro", "<ul><li><b>Reserva e cofrinho:</b> renda fixa com liquidez diária e 100% do CDI ou mais (caixinhas do banco, CDB coberto pelo FGC ou Tesouro Selic).</li><li><b>Duas caixinhas separadas</b>, para não misturar.</li><li><b>Nada de risco</b> enquanto a reserva não estiver formada.</li></ul>"]];
/* ---------- render ---------- */
const abertos = new Set();
document.addEventListener('toggle', e => { const d = e.target; if (d.dataset?.k) d.open ? abertos.add(d.dataset.k) : abertos.delete(d.dataset.k); }, true);
function render() {
  if ($('#app').hidden) return;
  $('#mes').innerHTML = `<span class="mlong">${esc(MESES[+M.slice(5) - 1])}</span><span class="mshort">${esc(curto(M))}</span> ${M.slice(0, 4)}`; statusSync();
  ({ inicio: vInicio, cartoes: vCartoes, invest: vInvest, plano: vPlano, ajustes: vAjustes })[view]();
}
const pct = (a, b) => b > 0 ? Math.min(100, a / b * 100) : 0;
function rowItem(i) {
  const g = G(i.grupo);
  const meta = i.p ? `${g[3]} ${dbr(i.p.data)}${Math.abs(i.ef - i.prev) > .005 ? ' · previsto ' + brl(i.prev) : ''}`
    : i.f ? `Vence dia ${i.dia} · ${brl(i.f.lancado)} lançados` : `Vence dia ${i.dia}`;
  return `<div class="row${i.p ? ' done' : ''}"><div><button class="n" data-act="editar" data-ref="${esc(i.ref)}">${esc(i.nome)}</button><div class="cap">${esc(meta)}</div></div><div class="v">${brl(i.ef)}</div>` +
    (i.p ? `<button class="tag" data-act="desfazer" data-ref="${esc(i.ref)}">${g[3]} ✓</button>` : `<button class="q-btn q-btn--primary sm" data-act="pagar" data-ref="${esc(i.ref)}">${g[2]}</button>`) + `</div>`;
}
function hero(r) {
  return `<div class="hero"><span class="lbl">Sobra ${r.inv > 0 ? 'livre' : 'prevista'} de ${esc(MESES[+M.slice(5) - 1].toLowerCase())}</span><span class="big${r.sobra < 0 ? '' : ''}">${brl(r.sobra)}</span>
  <span class="lbl">${r.pend ? `Faltam ${r.pend} contas · ${brl0(r.falta)} a pagar` : 'Todas as contas do mês pagas'}</span>
  ${(a => a ? `<div class="acum"><span>Saldo acumulado<br><small>soma das sobras de ${esc(curto(a.ini).toLowerCase())}/${a.ini.slice(2, 4)} até ${esc(curto(M).toLowerCase())}/${M.slice(2, 4)}</small></span><b>${brl(a.v)}</b></div>` : '')(saldoAcum())}
  ${r.inv ? `<span class="lbl">${r.inv > 0 ? `Já descontados ${brl(r.inv)} aplicados nos investimentos` : `Inclui ${brl(-r.inv)} resgatados dos investimentos`}</span>` : ''}
  <div class="stats">${[['Recebido', r.entOk, r.ent], ...(r.met ? [['Separado', r.metOk, r.met]] : []), ['Pago', r.saiOk, r.sai]].map(([t, a, b]) => `<div><span>${t}</span><b>${brl0(a)}</b><span>de ${brl0(b)}</span><div class="q-bar"><i style="width:${pct(a, b)}%"></i></div></div>`).join('')}</div></div>`;
}
function vencendo() {
  if (M !== MES_HOJE) return '';
  const v = itens(M).filter(i => !i.p && i.grupo !== 'entrada' && i.dia - hoje.getDate() <= 2);
  return v.length ? `<div class="alert"><h2>Vencendo agora</h2><p class="cap">Vencidas ou vencendo nos próximos 2 dias.</p>${v.map(rowItem).join('')}</div>` : '';
}
function grafCategorias() {
  const por = m => { const o = {}; for (const i of itens(m)) if (!['entrada', 'meta'].includes(i.grupo)) o[i.grupo] = (o[i.grupo] || 0) + i.ef; return o; };
  const a = por(M), b = por(addM(M, -1)), l = Object.entries(a).sort((x, y) => y[1] - x[1]), mx = Math.max(1, ...l.map(x => x[1]));
  if (!l.length) return '';
  return `<div class="q-card"><h2>Para onde foi o dinheiro</h2><p class="sub">Saídas de ${esc(MESES[+M.slice(5) - 1].toLowerCase())} por grupo${Object.keys(b).length ? ', comparadas com o mês anterior' : ''}. Toque num grupo para ver e pagar as contas.</p>${l.map(([k, v], i) => {
    const d = v - (b[k] || 0), temAnt = Object.keys(b).length > 0;
    return `<button type="button" class="hrow" data-act="grupo" data-g="${k}"><span class="l">${esc(G(k)[1])}</span><div class="q-bar"><i style="width:${v / mx * 100}%${i > 1 ? ';background:var(--accent-soft)' : ''}"></i></div><span class="r">${brl0(v)}<span class="d${d > 0.5 ? ' neg' : ''}">${!temAnt ? '' : Math.abs(d) < .5 ? 'igual' : (d > 0 ? '+' : '−') + brl0(Math.abs(d)).replace('R$', 'R$')}</span></span><span class="ch">›</span></button>`;
  }).join('')}${entradasLinha()}</div>`;
}
function entradasLinha() {
  const l = itens(M).filter(i => i.grupo === 'entrada'); if (!l.length) return '';
  const ok = l.filter(i => i.p).length;
  return `<button type="button" class="hrow ent" data-act="grupo" data-g="entrada"><span class="l">Entradas</span><span class="cap">${ok === l.length ? 'Tudo recebido' : `${ok} de ${l.length} recebidas`}</span><span class="r">${brl0(l.reduce((s, i) => s + i.ef, 0))}</span><span class="ch">›</span></button>`;
}
let voltar = null;
function abreGrupo(k) {
  const g = G(k), l = itens(M).filter(i => G(i.grupo) === g).sort((a, b) => (a.p ? 1 : 0) - (b.p ? 1 : 0) || a.dia - b.dia);
  const ok = l.filter(i => i.p).length;
  abre(`<h2>${esc(g[1])}</h2><p class="cap">${esc(nomeMes(M))} · ${brl(l.reduce((s, i) => s + i.ef, 0))} · ${ok === l.length ? 'tudo ' + g[3].toLowerCase() : `${ok} de ${l.length} ${g[3].toLowerCase()}`}</p><div class="lista">${l.length ? l.map(rowItem).join('') : '<p class="empty">Nada neste mês.</p>'}</div>`,
    null, '', `<button type="button" class="q-btn" data-act="novaConta" data-g="${k}" style="margin-right:auto">Adicionar</button>`);
  sform.dataset.grupo = k; voltar = k;
}
function saldoAcum(m = M) {
  const ini = D.contas.map(c => c.inicio).sort()[0]; if (!ini || m < ini) return null;
  let s = 0; for (let x = ini; x <= m; x = addM(x, 1)) s += totais(x).sobra; return { ini, v: r2(s) };
}
function grafSobra(meses) {
  const vs = meses.map(m => [m, totais(m).sobra]), mx = Math.max(1, ...vs.map(x => Math.abs(x[1])));
  return `<div class="q-card"><h2>Sobrou ou faltou</h2><p class="sub">Sobra de cada mês${(a => a ? ` · acumulado até ${esc(curto(M).toLowerCase())}: <b>${brl0(a.v)}</b>` : '')(saldoAcum())}</p><div class="colchart">${vs.map(([m, v]) => `<div class="col${m === M ? ' cur' : ''}" title="${esc(nomeMes(m))}: ${esc(brl(v))}"><span class="t${v < 0 ? ' neg' : ''}">${curtoV(v)}</span><div class="pn"><div>${v > 0 ? `<i style="height:${v / mx * 56}px"></i>` : ''}</div><div>${v < 0 ? `<i style="height:${-v / mx * 56}px"></i>` : ''}</div></div><span class="m">${curto(m)}</span></div>`).join('')}</div></div>`;
}
function grafFaturas() {
  const meses = Array.from({ length: 6 }, (_, i) => addM(M, i)), cores = ['var(--accent)', 'var(--ink)', 'var(--accent-soft)', 'var(--ink-secondary)'];
  const ps = todasParcelas(), dados = meses.map(m => D.cartoes.map(k => r2(ps.filter(p => p.mes === m && p.compra.cartao_id === k.id).reduce((s, p) => s + p.valor, 0))));
  const mx = Math.max(1, ...dados.map(a => a.reduce((s, x) => s + x, 0)));
  if (!D.cartoes.length) return '';
  const total = dados.flat().reduce((s, x) => s + x, 0);
  return `<div class="q-card"><h2>Já comprometido nas faturas</h2><p class="sub">${total ? 'Compras e parcelas lançadas, por mês de vencimento' : 'Lance compras no cartão para ver as faturas dos próximos meses'}</p><div class="colchart">${meses.map((m, j) => { const t = dados[j].reduce((s, x) => s + x, 0); return `<div class="col${m === M ? ' cur' : ''}"><span class="t">${curtoV(t)}</span><div class="stk">${dados[j].map((v, k) => v ? `<i style="height:${v / mx * 110}px;background:${cores[k % 4]}"></i>` : '').join('')}</div><span class="m">${curto(m)}</span></div>`; }).join('')}</div><div class="legend">${D.cartoes.map((k, i) => `<span><i style="background:${cores[i % 4]}"></i>${esc(k.nome)}</span>`).join('')}</div></div>`;
}
function metas() {
  const ms = D.contas.filter(c => c.grupo === 'meta' && !/lazer/i.test(c.nome));
  if (!ms.length) return '';
  const ano = M.slice(0, 4);
  return `<div class="q-card"><h2>Metas</h2>${ms.map(c => {
    const meses = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`).filter(m => ativa(c, m));
    const alvo = meses.reduce((s, m) => s + valorDe(c, m), 0), feito = meses.reduce((s, m) => s + (+pagOf('conta:' + c.id, m)?.valor || 0), 0);
    const passados = meses.filter(m => m <= MES_HOJE), devia = passados.reduce((s, m) => s + valorDe(c, m), 0);
    const ritmo = devia > 0 ? Math.min(100, feito / devia * 100) : 100;
    return `<div class="goal"><div class="h"><b>${esc(c.nome)}</b><span class="cap">${brl0(feito)} de ${brl0(alvo)}</span></div><div class="q-bar"><i class="soft" style="width:${Math.round(ritmo)}%"></i><i style="width:${pct(feito, alvo)}%"></i></div><span class="cap">${feito >= alvo ? 'Meta do ano completa' : passados.length ? `No ritmo atual chega a ${Math.round(ritmo)}% em dezembro` : `Começa em ${esc(nomeMes(meses[0] || M).toLowerCase())}`}</span></div>`;
  }).join('')}</div>`;
}
const COR_NOTA = { balao: 'var(--accent)', reserva: 'var(--ink)', lazer: 'var(--accent-soft)' };
function notaSobra(m = M) {
  const n = (D.ajustes.notas || {})[m]; if (!n) return '';
  const pos = n.itens.filter(i => i.v > 0);
  return `<div class="q-card nota"><h2>O que fazer com a sobra</h2><p class="sub">${esc(n.sub)}</p>` +
    (pos.length ? `<div class="split">${pos.map(i => `<i style="flex:${i.v};background:${COR_NOTA[i.k] || 'var(--ink-secondary)'}"></i>`).join('')}</div>` : '') +
    n.itens.map(i => `<div class="row"><div><b class="lg"><i style="background:${COR_NOTA[i.k] || 'var(--ink-secondary)'}"></i>${esc(i.t)}</b><div class="cap">${esc(i.d)}</div></div><div class="v${i.v < 0 ? ' neg' : ''}">${brl(i.v)}</div><span></span></div>`).join('') +
    (n.texto ? `<p class="cap">${esc(n.texto)}</p>` : '') + `</div>`;
}
function planoSobra(ano) {
  const N = D.ajustes.notas || {}, ks = Object.keys(N).filter(k => k <= `${ano}-12`).sort(); if (!ks.length) return '';
  const alvo = +D.ajustes.alvoBalao || 0, ult = N[ks[ks.length - 1]], ate = ks.filter(k => k <= (M < ks[0] ? ks[0] : M)).pop(), at = N[ate] || {};
  const lin = ks.filter(k => k.startsWith(ano) || k < `${ano}-01`).map(k => { const n = N[k], g = t => (n.itens.find(i => i.k === t) || {}).v || 0; return `<div class="set" style="grid-template-columns:52px repeat(3,minmax(0,1fr))"><b>${curto(k)}${k.slice(2, 4) !== ano.slice(2) ? '/' + k.slice(2, 4) : ''}</b><span class="v">${brl0(g('reserva'))}</span><span class="v">${brl0(g('balao'))}</span><span class="v">${brl0(g('lazer'))}</span></div>`; }).join('');
  return `<div class="q-card"><h2>Reserva e fundo do balão</h2>
  <div class="goal"><div class="h"><b>Reserva de emergência</b><span class="cap">${brl0(at.reserva || 0)} até ${esc(nomeMes(ate || ks[0]).toLowerCase())} · ${brl0(ult.reserva || 0)} em dezembro</span></div><div class="q-bar"><i style="width:${pct(at.reserva || 0, ult.reserva || 1)}%;background:var(--ink)"></i></div></div>
  <div class="goal"><div class="h"><b>Fundo do balão</b><span class="cap">${brl0(at.fundo || 0)} até ${esc(nomeMes(ate || ks[0]).toLowerCase())} · precisa de ${brl0(alvo)} em novembro</span></div><div class="q-bar"><i style="width:${pct(at.fundo || 0, alvo)}%"></i></div></div></div>
  <div class="q-card span"><h2>Divisão da sobra mês a mês</h2><div class="set" style="grid-template-columns:52px repeat(3,minmax(0,1fr));border:0"><span></span><span class="cap v">Reserva</span><span class="cap v">Balão</span><span class="cap v">Lazer</span></div>${lin}</div>`;
}
function vInicio() {
  const el = $('#v-inicio');
  if (!D.contas.length && !D.cartoes.length) {
    el.innerHTML = `<div class="info"><h2 style="font:var(--text-title);font-size:22px">Bem-vindo ao Quitado</h2><p>Carregue o arquivo do seu plano (meu-plano-2027.json, na pasta do Quitado no computador) ou comece do zero.</p><div class="acts" style="justify-content:flex-start"><label class="q-btn q-btn--primary" for="planoArq">Carregar meu plano</label><input type="file" id="planoArq" class="planoArq" accept=".json,application/json" hidden><button class="q-btn" data-act="zero">Começar do zero</button></div><p class="cap err" id="planoErr"></p></div>`;
    return;
  }
  const r = totais(M), ult = [...D.compras].sort((a, b) => (b.data + b.updated_at).localeCompare(a.data + a.updated_at)).slice(0, 5);
  const ini = planoIni(), m0 = ini && addM(M, -2) < ini ? (ini > M ? M : ini) : addM(M, -2), meses = Array.from({ length: 6 }, (_, i) => addM(m0, i));
  el.innerHTML = hero(r) + vencendo() + notaSobra() + `<div class="cols">${grafCategorias()}${grafSobra(meses)}${grafFaturas()}${metas()}` +
    `<div class="q-card span"><h2>Últimas compras</h2>${ult.length ? ult.map(rowCompra).join('') : '<p class="cap">Nenhuma compra lançada. Toque no + para lançar a primeira.</p>'}</div></div>`;
}
function rowCompra(c) {
  const k = D.cartoes.find(x => x.id === c.cartao_id);
  return `<div class="row"><div><button class="n" data-act="compra" data-id="${esc(c.id)}">${esc(c.descricao || CAT(c.categoria)[1])}</button><div class="cap">${esc(dbr(c.data))} · ${esc(CAT(c.categoria)[1])} · ${esc(k?.nome || '')}${+c.parcelas > 1 ? ` · ${c.parcelas}x de ${brl(+c.valor / c.parcelas)}${(() => { const p = parcelasDe(c).find(x => x.mes === M); return p ? ` (parcela ${p.i + 1} em ${curto(M).toLowerCase()})` : ''; })()}` : ''}</div></div><div class="v">${brl(c.valor)}</div><span></span></div>`;
}
let filtroCartao = '', filtroCat = '', busca = '';
function vCartoes() {
  const el = $('#v-cartoes'), e = env();
  if (!D.cartoes.length) { el.innerHTML = `<p class="empty">Nenhum cartão cadastrado.</p><div class="acts" style="justify-content:center"><button class="q-btn q-btn--primary" data-act="novoCartao">Cadastrar cartão</button></div>`; return; }
  const faturas = D.cartoes.map(k => { const f = faturaDe(k, M), p = pagOf('fatura:' + k.id, M); return `<div class="q-card"><div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><div><h2>${esc(k.nome)}</h2><p class="cap">Fatura de ${esc(MESES[+M.slice(5) - 1].toLowerCase())} · vence dia ${k.vencimento} · fecha dia ${k.fechamento}</p></div><button class="q-btn q-btn--ghost sm" data-act="cartao" data-id="${esc(k.id)}">Editar</button></div><div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><span style="font:700 30px/1 var(--font-sans)" class="num">${brl(p ? p.valor : f.lancado)}</span><span class="cap">${p ? 'pago em ' + dbr(p.data) : `lançados · previsto ${brl0(f.prev)}`}</span></div><div class="q-bar"><i class="${f.lancado > (+k.estimativa || Infinity) ? 'over' : ''}" style="width:${pct(f.lancado, +k.estimativa || f.lancado)}%"></i></div>${p ? `<button class="q-btn sm" data-act="desfazer" data-ref="fatura:${esc(k.id)}">Desfazer pagamento</button>` : `<button class="q-btn q-btn--primary sm" data-act="pagar" data-ref="fatura:${esc(k.id)}">Paguei a fatura</button>`}</div>`; }).join('');
  const pm = todasParcelas().filter(p => p.mes === M), cm = [...new Set(pm.map(p => p.compra))], usado = {}; pm.forEach(p => usado[p.compra.categoria] = (usado[p.compra.categoria] || 0) + p.valor);
  const envs = CATS.filter(([k]) => (e[k] || 0) > 0 || usado[k]).map(([k, n]) => { const u = usado[k] || 0, t = +e[k] || 0; return `<div class="hrow"><span class="l">${n}</span><div class="q-bar"><i class="${t ? (u > t ? 'over' : '') : 'soft'}" style="width:${t ? pct(u, t) : 100}%"></i></div><span class="r${t && u > t ? ' neg' : ''}">${brl0(u)}<span class="d">${t ? (u > t ? 'estourou ' + brl0(u - t) : 'de ' + brl0(t)) : 'sem teto'}</span></span></div>`; }).join('');
  const tot = Object.values(e).reduce((s, x) => s + +x, 0), soma = pm.reduce((s, p) => s + p.valor, 0);
  let lst = cm.filter(c => (!filtroCartao || c.cartao_id === filtroCartao) && (!filtroCat || c.categoria === filtroCat) && (!busca || norm(c.descricao).includes(norm(busca))));
  lst.sort((a, b) => (b.data + b.updated_at).localeCompare(a.data + a.updated_at));
  el.innerHTML = `<button class="q-card imp-cta" data-act="importar"><span class="imp-ic" aria-hidden="true">⇪</span><span><b>Importar fatura</b><span class="cap">Arquivo PDF ou CSV do banco: cada compra entra no cartão já com categoria</span></span><span class="ch" aria-hidden="true">›</span></button><div class="cols">${faturas}</div><div class="q-card"><h2>Envelopes do mês</h2><p class="sub">${brl0(soma)} de ${brl0(tot)} nas faturas de ${esc(MESES[+M.slice(5) - 1].toLowerCase())}</p>${envs || '<p class="cap">Sem compras ainda.</p>'}</div>
  <div class="q-card"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><h2>Compras nas faturas do mês</h2><button class="q-btn sm" data-act="importar">Importar PDF ou CSV</button></div>
  <input class="q-field" id="busca" type="search" placeholder="Buscar compra" value="${esc(busca)}" aria-label="Buscar compra">
  <div class="chips" id="fcart"><button class="q-chip" data-fc="" aria-pressed="${!filtroCartao}">Todos</button>${D.cartoes.map(k => `<button class="q-chip" data-fc="${esc(k.id)}" aria-pressed="${filtroCartao === k.id}">${esc(k.nome)}</button>`).join('')}</div>
  <div class="chips" id="fcat"><button class="q-chip" data-fk="" aria-pressed="${!filtroCat}">Todas</button>${CATS.map(([k, n]) => `<button class="q-chip" data-fk="${k}" aria-pressed="${filtroCat === k}">${n}</button>`).join('')}</div>
  <div id="lcompras">${lst.length ? lst.map(rowCompra).join('') : '<p class="empty">Nenhuma compra encontrada.</p>'}</div></div>`;
  const b = $('#busca'); b.oninput = () => { busca = b.value; const pos = b.selectionStart; vCartoes(); const nb = $('#busca'); nb.focus(); nb.setSelectionRange(pos, pos); };
}
function vPlano() {
  const ano = M.slice(0, 4), meses = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`);
  const saldo = meses.reduce((s, m) => s + totais(m).sobra, 0);
  $('#v-plano').innerHTML = `<div class="hero"><span class="lbl">Soma das sobras de ${ano}${D.ajustes.notas ? ' (novembro usa o fundo do balão)' : ' depois das metas'}</span><span class="big">${brl(saldo)}</span><span class="lbl">${D.ajustes.notas ? 'Veja abaixo quanto guardar para o balão e para a reserva' : saldo < 0 ? `Para empatar, faltam cerca de ${brl0(-saldo / 12)} por mês` : 'O ano fecha no azul'}</span></div>
  <div class="cols">${planoSobra(ano)}${metas()}${grafFaturas()}<div class="span">${grafSobra(meses)}</div></div>
  <p class="sec">Guia financeiro · toque para abrir</p>
  ${(D.ajustes.guia || GUIA).map(([t, h], i) => `<details class="q-card prose" data-k="guia${i}"${abertos.has('guia' + i) ? ' open' : ''}><summary><b>${t}</b><span></span></summary><div class="in">${h}</div></details>`).join('')}
  <div class="q-card"><h2>Planilha do ano</h2><p class="sub">Excel com painel de KPIs, mês a mês, gastos por grupo, todas as contas, compras no cartão e investimentos, nas cores do app.</p><div class="acts" style="justify-content:flex-start"><button class="q-btn q-btn--primary" data-act="excel">Baixar planilha</button></div></div>
  <p class="cap">Orientações gerais de organização financeira, não recomendação de investimento personalizada.</p>`;
}
function vAjustes() {
  const e = env(), tema = LS('tema') || 'auto';
  $('#v-ajustes').innerHTML = `<h1 style="font:var(--text-title)">Ajustes</h1>
  <div class="q-card"><h2>Cartões</h2><p class="sub">Fechamento e vencimento decidem em qual fatura cada compra cai</p>${D.cartoes.map(k => `<div class="row"><div><button class="n" data-act="cartao" data-id="${esc(k.id)}">${esc(k.nome)}</button><div class="cap">Fecha dia ${k.fechamento} · vence dia ${k.vencimento} · estimativa ${brl0(k.estimativa)}</div></div><span></span><button class="q-btn q-btn--ghost sm" data-act="cartao" data-id="${esc(k.id)}">Editar</button></div>`).join('')}<button class="q-btn sm" data-act="novoCartao">Adicionar cartão</button></div>
  <div class="q-card"><h2>Envelopes do cartão</h2><p class="sub">Teto por mês para cada categoria. Zero = sem teto.</p>${CATS.map(([k, n]) => `<div class="hrow" style="grid-template-columns:minmax(0,1fr) 130px"><label for="env-${k}" class="l">${n}</label><input class="q-field" id="env-${k}" data-env="${k}" inputmode="decimal" value="${fmtIn(e[k] || 0)}"></div>`).join('')}</div>
  <div class="q-card"><h2>Aparência</h2><div class="seg" id="tema">${[['papel', 'Papel'], ['light', 'Claro'], ['dark', 'Escuro'], ['auto', 'Automático']].map(([k, n]) => `<button type="button" data-tema="${k}" aria-pressed="${tema === k}">${n}</button>`).join('')}</div></div>
  <div class="q-card"><h2>Dados</h2><p class="sub">${sb ? (user ? 'Conectado como ' + esc(user.email) : '') : 'Modo local: os dados ficam só neste aparelho até o Supabase ser configurado.'}</p><div class="acts" style="justify-content:flex-start"><button class="q-btn q-btn--primary" data-act="excel">Baixar Excel</button><label class="q-btn" for="planoArq2">Adicionar meses de um arquivo</label><input type="file" id="planoArq2" class="planoArq" accept=".json,application/json" hidden>${user ? '<button class="q-btn" data-act="senha">Criar ou trocar senha</button><button class="q-btn" data-act="sair">Sair</button>' : ''}</div>${user ? '<p class="cap">Com uma senha você entra no celular ou em outro computador sem esperar o e-mail: na tela de entrada, digite o e-mail e a senha.</p>' : ''}<p class="cap">Categorias aprendidas: ${Object.keys(D.ajustes.regras || {}).length}</p></div>`;
}


/* ---------- investimentos ---------- */
const DEST = { reserva: 'Reserva de emergência', balao: 'Fundo do balão', livre: 'Livre' };
const invs = () => D.ajustes.investimentos || [];
const salvaInvs = l => gravaAjustes({ ...D.ajustes, investimentos: l });
function saldoAte(i, m) {
  let v = null; for (const x of (i.movs || []).filter(x => x.data.slice(0, 7) <= m)) v = x.tipo === 'saldo' ? +x.valor : (v || 0) + (x.tipo === 'aplicar' ? +x.valor : -x.valor);
  return v;
}
function saldoMes(i, m, P) {
  if (m < MES_HOJE) { const v = saldoAte(i, m); return { v: v === null ? 0 : v, tipo: 'real' }; }
  if (P) { const r = P.linhas.find(x => x.m === m) || (m > P.linhas[P.linhas.length - 1].m ? P.linhas[P.linhas.length - 1] : null); if (r && r.por[i.id]) return { v: r.por[i.id].bruto, tipo: m === MES_HOJE ? 'fim' : 'prev', rendAc: r.por[i.id].rendAc }; }
  return { v: +i.saldo || 0, tipo: 'hoje' };
}
function vInvest() {
  const P = projInv(), l = invs(), sm = Object.fromEntries(l.map(i => [i.id, saldoMes(i, M, P)])), hojeTot = l.reduce((s, i) => s + (+i.saldo || 0), 0);
  const tot = l.reduce((s, i) => s + sm[i.id].v, 0), porD = k => l.filter(i => i.destino === k).reduce((s, i) => s + sm[i.id].v, 0);
  const modo = M < MES_HOJE ? 'real' : M === MES_HOJE ? 'fim' : 'prev', nm = MESES[+M.slice(5) - 1].toLowerCase();
  const rendAte = l.reduce((s, i) => s + (sm[i.id].rendAc || 0), 0);
  const n = (D.ajustes.notas || {})[M], alvo = k => n ? (n.itens.find(x => x.k === k && !/^Resgatar/.test(x.t)) || {}).v || 0 : 0;
  const apl = k => l.filter(i => i.destino === k).flatMap(i => i.movs || []).filter(m => m.data.slice(0, 7) === M).reduce((s, m) => s + (m.tipo === 'aplicar' ? +m.valor : m.tipo === 'resgatar' ? -m.valor : 0), 0);
  const metaMes = ['reserva', 'balao'].filter(k => alvo(k) > 0).map(k => `<div class="goal"><div class="h"><b>${k === 'reserva' ? '1º ' : '2º '}${DEST[k]}</b><span class="cap">${brl0(Math.max(0, apl(k)))} de ${brl0(alvo(k))} aplicados em ${esc(curto(M).toLowerCase())}</span></div><div class="q-bar"><i style="width:${pct(apl(k), alvo(k))}%${k === 'reserva' ? ';background:var(--ink)' : ''}"></i></div></div>`).join('');
  $('#v-invest').innerHTML = `<div class="hero"><span class="lbl">${modo === 'real' ? `Total investido no fim de ${esc(nm)}` : modo === 'fim' ? `Previsto para o fim de ${esc(nm)}` : `Previsto para o fim de ${esc(nm)} de ${M.slice(0, 4)}`}</span><span class="big">${brl(tot)}</span>
    ${modo !== 'real' ? `<span class="lbl">Hoje nos bancos: ${brl(hojeTot)}${rendAte > .5 ? ` · rendimento previsto até lá: ${brl(rendAte)}` : ''} · com os aportes do plano</span>` : ''}
    <div class="stats">${['reserva', 'balao', 'livre'].filter(k => k !== 'livre' || porD('livre')).map(k => `<div><span>${DEST[k]}</span><b>${brl0(porD(k))}</b></div>`).join('')}</div></div>` +
    (metaMes ? `<div class="q-card"><h2>Quanto aplicar em ${esc(MESES[+M.slice(5) - 1].toLowerCase())}</h2><p class="sub">Pela divisão da sobra do mês. Conta como aplicado o que você registrar com o botão Aplicar.</p>${metaMes}</div>` : '') +
    `<div class="cols">${l.map(i => {
      const ms = (i.movs || []).slice().sort((a, b) => (b.data + b.id).localeCompare(a.data + a.id)), k = 'inv-' + i.id;
      return `<div class="q-card inv"><div class="row" style="border:0;padding:0"><div><button class="n" data-act="invEdit" data-id="${esc(i.id)}"><b style="font:var(--text-title);font-size:20px">${esc(i.nome)}</b></button><div class="cap">${esc(DEST[i.destino] || 'Sem destino')}${i.produto ? ' · ' + esc(i.produto) : ''}</div></div><span></span><span></span></div>
        <div class="saldo">${sm[i.id].tipo === 'hoje' ? `<span class="cap">Saldo</span><b>${brl(i.saldo)}</b>` : `<span class="cap">${sm[i.id].tipo === 'real' ? 'Saldo no fim de ' + esc(nm) : 'Previsto para o fim de ' + esc(nm)}</span><b>${brl(sm[i.id].v)}</b>`}<span class="cap">${sm[i.id].tipo === 'hoje' || sm[i.id].tipo === 'real' ? '' : 'Hoje: ' + brl(i.saldo) + ' · '}${i.atualizado ? 'Atualizado em ' + esc(dbr(i.atualizado)) + '/' + i.atualizado.slice(2, 4) : 'Informe o saldo atual'}</span></div>
        <div class="acts" style="justify-content:flex-start;flex-wrap:wrap"><button class="q-btn q-btn--primary sm" data-act="invMov" data-t="aplicar" data-id="${esc(i.id)}">Aplicar</button><button class="q-btn sm" data-act="invMov" data-t="resgatar" data-id="${esc(i.id)}">Resgatar</button><button class="q-btn sm" data-act="invMov" data-t="saldo" data-id="${esc(i.id)}">Atualizar saldo</button></div>
        ${ms.length ? `<details data-k="${k}"${abertos.has(k) ? ' open' : ''}><summary><span class="cap">Histórico (${ms.length})</span><span></span></summary><div class="in">${ms.slice(0, 12).map(m => `<div class="row"><div><b>${{ aplicar: 'Aplicação', resgatar: 'Resgate', saldo: 'Saldo informado' }[m.tipo]}</b><div class="cap">${esc(dbr(m.data))}/${m.data.slice(2, 4)}${m.tipo === 'saldo' && m.rend ? ` · rendeu ${brl(m.rend)}` : ''}</div></div><div class="v${m.tipo === 'resgatar' ? ' neg' : ''}">${m.tipo === 'resgatar' ? '−' : ''}${brl(m.valor)}</div><button class="tag" data-act="invDel" data-id="${esc(i.id)}" data-m="${esc(m.id)}" aria-label="Apagar">×</button></div>`).join('')}</div></details>` : ''}</div>`;
    }).join('')}</div>
    <div class="acts" style="justify-content:flex-start"><button class="q-btn" data-act="invNovo">Novo investimento</button></div>` + grafInv();
}

/* projeção dos investimentos: CDB 100% do CDI, aporte entra no começo do mês e rende a partir do mês seguinte */
const kV = v => { const a = Math.abs(v), t = a >= 1000 ? (a / 1000).toLocaleString('pt-BR', { maximumFractionDigits: a >= 10000 ? 0 : 1 }) + 'k' : Math.round(a).toString(); return (v < 0 ? '−' : '') + t; };
const cdiCfg = () => ({ ini: 13.65, fim: 12.9, ...(D.ajustes.cdi || {}) });
const aliqIR = meses => meses < 6 ? .225 : meses < 12 ? .2 : meses < 24 ? .175 : .15;
function projInv() {
  const N = D.ajustes.notas || {}, ks = Object.keys(N).sort(), l = invs(); if (!ks.length || !l.length) return null;
  const ini = MES_HOJE > ks[0] ? MES_HOJE : ks[0], fimM = ks[ks.length - 1], c = cdiCfg();
  const nM = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5) - +a.slice(5));
  const tot = Math.max(1, nM(ks[0], fimM)), taxaAno = m => c.ini + (c.fim - c.ini) * Math.min(1, Math.max(0, nM(ks[0], m) / tot));
  const taxa = m => Math.pow(1 + taxaAno(m) / 100, 1 / 12) - 1;
  const aplicado = (i, m) => (i.movs || []).filter(x => x.data.slice(0, 7) === m).reduce((s, x) => s + (x.tipo === 'aplicar' ? +x.valor : 0), 0);
  const plan = (k, m) => { const n = N[m]; if (!n) return { ap: 0, rg: 0 }; const it = n.itens.filter(x => x.k === k); return { ap: it.filter(x => !/^Resgatar/.test(x.t)).reduce((s, x) => s + x.v, 0), rg: it.filter(x => /^Resgatar/.test(x.t)).reduce((s, x) => s + x.v, 0) }; };
  const st = l.map(i => ({ i, lots: [{ v: +i.saldo || 0, p: +i.saldo || 0, m: ini }], rendAc: 0, irPago: 0 }));
  const meses = []; for (let m = ini; m <= fimM; m = addM(m, 1)) meses.push(m);
  const linhas = meses.map(m => {
    const r = { m, por: {} };
    for (const x of st) {
      const pl = plan(x.i.destino, m), ap = m === ini ? Math.max(0, pl.ap - aplicado(x.i, m)) : pl.ap;
      let rend = 0; for (const lt of x.lots) if (lt.m < m) { const g = lt.v * taxa(m); lt.v += g; rend += g; }
      if (ap > 0) x.lots.push({ v: ap, p: ap, m });
      let falta = pl.rg, ir = 0; while (falta > .005 && x.lots.length) { const lt = x.lots[0], ganho = lt.v - lt.p, a = aliqIR(nM(lt.m, m)), liq = lt.v - ganho * a;
        if (liq <= falta) { falta -= liq; ir += ganho * a; x.lots.shift(); } else { const f = falta / liq; ir += ganho * a * f; lt.v -= lt.v * f; lt.p -= lt.p * f; falta = 0; } }
      x.rendAc += rend; x.irPago += ir;
      const bruto = x.lots.reduce((s, lt) => s + lt.v, 0), irPend = x.lots.reduce((s, lt) => s + (lt.v - lt.p) * aliqIR(nM(lt.m, m)), 0);
      r.por[x.i.id] = { ap, rg: pl.rg, rend, bruto, liq: bruto - irPend, rendAc: x.rendAc };
    }
    r.ap = l.reduce((s, i) => s + r.por[i.id].ap, 0); r.rend = l.reduce((s, i) => s + r.por[i.id].rend, 0); r.bruto = l.reduce((s, i) => s + r.por[i.id].bruto, 0); r.liq = l.reduce((s, i) => s + r.por[i.id].liq, 0);
    return r;
  });
  return { l, linhas, taxaAno, c, rendTot: st.reduce((s, x) => s + x.rendAc, 0), irPago: st.reduce((s, x) => s + x.irPago, 0) };
}
const COR_INV = i => i.destino === 'reserva' ? 'var(--ink)' : i.destino === 'balao' ? 'var(--accent)' : 'var(--accent-soft)';
function grafInv() {
  const P = projInv(); if (!P) return '';
  const { l, linhas } = P, mxA = Math.max(1, ...linhas.map(r => r.ap)), mxS = Math.max(1, ...linhas.map(r => r.bruto)), ult = linhas[linhas.length - 1];
  const leg = `<div class="legend">${l.map(i => `<span><i style="background:${COR_INV(i)}"></i>${esc(i.nome)} · ${esc(DEST[i.destino] || '')}</span>`).join('')}</div>`;
  const aportes = `<div class="q-card"><h2>Aportes mês a mês</h2><p class="sub">O que aplicar em cada banco, pela divisão da sobra${linhas.some(r => l.some(i => r.por[i.id].rg)) ? '. Em laranja, o resgate para os balões' : ''}</p><div class="colchart">${linhas.map(r => { const rg = l.reduce((s, i) => s + r.por[i.id].rg, 0);
    return `<div class="col${r.m === M ? ' cur' : ''}" title="${esc(nomeMes(r.m))}: ${l.map(i => esc(i.nome) + ' ' + esc(brl(r.por[i.id].ap))).join(' · ')}${rg ? ' · resgate ' + esc(brl(rg)) : ''}"><span class="t${rg ? ' neg' : ''}">${rg ? kV(-rg) : kV(r.ap)}</span><div class="stk">${l.map(i => r.por[i.id].ap ? `<i style="height:${r.por[i.id].ap / mxA * 110}px;background:${COR_INV(i)}"></i>` : '').join('')}${rg ? '<i style="height:6px;background:var(--negative)"></i>' : ''}</div><span class="m">${curto(r.m)}</span></div>`; }).join('')}</div>${leg}</div>`;
  const saldos = `<div class="q-card"><h2>Saldo com rendimento</h2><p class="sub">Projeção com CDB 100% do CDI, antes do imposto de renda</p><div class="colchart">${linhas.map(r => `<div class="col${r.m === M ? ' cur' : ''}" title="${esc(nomeMes(r.m))}: ${esc(brl(r.bruto))} · rendeu ${esc(brl(r.rend))} no mês"><span class="t">${kV(r.bruto)}</span><div class="stk">${l.map(i => `<i style="height:${r.por[i.id].bruto / mxS * 110}px;background:${COR_INV(i)}"></i>`).join('')}</div><span class="m">${curto(r.m)}</span></div>`).join('')}</div>${leg}
    <div class="kpis">${[['Rendimento até ' + curto(ult.m).toLowerCase() + '/' + ult.m.slice(2, 4), brl0(P.rendTot)], ['Saldo em ' + curto(ult.m).toLowerCase() + '/' + ult.m.slice(2, 4), brl0(ult.bruto)], ['Líquido de IR', brl0(ult.liq)]].map(([a, b]) => `<div><span class="cap">${a}</span><b>${b}</b></div>`).join('')}</div></div>`;
  const tab = `<div class="q-card span"><h2>Mês a mês</h2><p class="sub">CDI de ${P.c.ini.toLocaleString('pt-BR')}% ao ano hoje, caindo até ${P.c.fim.toLocaleString('pt-BR')}% em ${esc(curto(ult.m).toLowerCase())}/${ult.m.slice(2, 4)} (expectativa do mercado). <button class="lnk" data-act="cdi">Mudar taxa</button></p>
    <div class="set inv-t"><span></span>${l.map(i => `<span class="cap v">${esc(i.nome)}</span>`).join('')}<span class="cap v">Rendeu no mês</span><span class="cap v">Total</span></div>
    ${linhas.map(r => `<div class="set inv-t"><b>${curto(r.m)}/${r.m.slice(2, 4)}</b>${l.map(i => { const x = r.por[i.id]; return `<span class="v">${brl0(x.bruto)}<small class="cap">${x.rg ? '−' + brl0(x.rg) + ' resgate' : x.ap ? '+' + brl0(x.ap) + ' aporte' : ''}</small></span>`; }).join('')}<span class="v">${brl(r.rend)}</span><b class="v">${brl0(r.bruto)}</b></div>`).join('')}
    <p class="cap" style="margin-top:8px">Imposto de renda do CDB: 22,5% sobre o rendimento até 6 meses, 20% até 1 ano, 17,5% até 2 anos. É cobrado só quando você resgata. No resgate de novembro, o app já desconta o IR (cerca de ${brl0(P.irPago)}). Aplicações resgatadas com menos de 30 dias também pagam IOF.</p></div>`;
  return `<div class="cols">${aportes}${saldos}${tab}</div>`;
}
function invForm(i) {
  abre(`<h2>${i ? 'Editar investimento' : 'Novo investimento'}</h2><label for="in">Nome</label><input id="in" class="q-field" value="${esc(i?.nome || '')}" placeholder="Ex.: Caixa" autofocus>
    <label for="ip">Onde está aplicado (opcional)</label><input id="ip" class="q-field" value="${esc(i?.produto || '')}" placeholder="Ex.: CDB liquidez diária, Caixinha, Tesouro Selic">
    <label>Para que é este dinheiro</label><div class="seg" id="idest">${Object.entries(DEST).map(([k, n]) => `<button type="button" data-d="${k}" aria-pressed="${(i?.destino || 'livre') === k}">${n.replace(' de emergência', '')}</button>`).join('')}</div>` + (i ? '' : `<label for="is">Saldo atual</label><input id="is" class="q-field money" inputmode="decimal" placeholder="0,00">`),
    () => { const nome = $('#in').value.trim(); if (!nome) return false; const destino = $('#idest').dataset.v || 'livre', produto = $('#ip').value.trim(), l = invs().slice();
      if (i) { const x = l.findIndex(y => y.id === i.id); l[x] = { ...i, nome, destino, produto }; salvaInvs(l); toast(`${nome} atualizado`); return; }
      const sv = num($('#is').value || '0') || 0, hj = iso(hoje); salvaInvs([...l, { id: uid(), nome, destino, produto, saldo: sv, atualizado: sv ? hj : null, movs: sv ? [{ id: uid(), tipo: 'saldo', valor: sv, data: hj }] : [] }]); toast(`${nome} criado`); },
    i ? 'Salvar' : 'Criar', i ? `<button type="button" class="q-btn q-btn--danger" id="idel" style="margin-right:auto">Excluir</button>` : '');
  pickChips('idest', 'data-d');
  if (i) $('#idel').onclick = () => { if ($('#idel').dataset.ok) { salvaInvs(invs().filter(y => y.id !== i.id)); sheet.close(); toast('Investimento excluído'); } else { $('#idel').dataset.ok = 1; $('#idel').textContent = 'Excluir com o histórico?'; } };
}
function gravaMovInv(i, tipo, v, data) {
  const l = invs().slice(), x = l.findIndex(y => y.id === i.id); if (x < 0) return;
  const saldo = r2(tipo === 'aplicar' ? +i.saldo + v : tipo === 'resgatar' ? +i.saldo - v : v);
  const mov = { id: uid(), tipo, valor: v, data }; if (tipo === 'saldo') mov.rend = r2(v - (+i.saldo || 0));
  l[x] = { ...i, saldo, atualizado: data, movs: [...(i.movs || []), mov] }; salvaInvs(l);
  toast(tipo === 'saldo' ? `${i.nome}: saldo ${brl(saldo)}` : `${i.nome}: ${tipo === 'aplicar' ? 'aplicado' : 'resgatado'} ${brl(v)} · ${tipo === 'aplicar' ? 'saiu da' : 'voltou para a'} sobra de ${MESES[+data.slice(5, 7) - 1].toLowerCase()}`);
}
function invMov(i, tipo) {
  const tit = { aplicar: 'Aplicar', resgatar: 'Resgatar', saldo: 'Atualizar saldo' }[tipo];
  abre(`<h2>${tit} · ${esc(i.nome)}</h2><p class="cap">Saldo atual ${brl(i.saldo)}${tipo === 'saldo' ? '. Digite o saldo que aparece no app do banco: a diferença entra como rendimento.' : ''}</p><label for="mv">${tipo === 'saldo' ? 'Saldo hoje' : 'Valor'}</label><input id="mv" class="q-field money" inputmode="decimal" value="${tipo === 'saldo' ? fmtIn(i.saldo) : ''}" placeholder="0,00" autofocus><label for="md">Data</label><input id="md" class="q-field" type="date" value="${iso(hoje)}">`,
    () => { const v = num($('#mv').value); if (v === null || v < 0) return false; const data = $('#md').value || iso(hoje), l = invs().slice(), x = l.findIndex(y => y.id === i.id);
      gravaMovInv(i, tipo, v, data); }, tit);
}

/* ---------- folha (dialog) ---------- */
const sheet = $('#sheet'), sform = $('#sform'); let okFn = null;
function abre(html, fn, okTxt = 'Salvar', extra = '') {
  sform.dataset.grupo = '';
  sform.innerHTML = `<div class="grab"></div>${html}<div class="acts">${extra}<button type="button" class="q-btn" id="sCancel">${okTxt ? 'Cancelar' : 'Fechar'}</button>${okTxt ? `<button class="q-btn q-btn--primary" type="submit">${okTxt}</button>` : ''}</div>`;
  okFn = fn; $('#sCancel').onclick = () => sheet.close(); if (!sheet.open) sheet.showModal();
  const f = sform.querySelector('[autofocus]'); if (f) setTimeout(() => f.focus(), 50);
}
sform.addEventListener('submit', e => { e.preventDefault(); if (okFn && okFn() !== false) sheet.close(); });
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
sheet.addEventListener('close', () => { if (sform.dataset.grupo) { voltar = null; return; } const g = voltar; if (g) setTimeout(() => { if (!sheet.open) abreGrupo(g); }, 30); });
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2400); }
const catChips = (sel, id = 'scat') => `<div class="chips wrap" id="${id}">${CATS.map(([k, n]) => `<button type="button" class="q-chip" data-cat="${k}" aria-pressed="${k === sel}">${n}</button>`).join('')}</div>`;
const pickChips = (id, attr) => { const box = $('#' + id); box.onclick = e => { const b = e.target.closest('[' + attr + ']'); if (!b) return; box.querySelectorAll('[' + attr + ']').forEach(x => x.setAttribute('aria-pressed', x === b)); box.dataset.v = b.getAttribute(attr); box.dataset.man = '1'; }; box.dataset.v = box.querySelector('[aria-pressed=true]')?.getAttribute(attr) || ''; };

function formCompra(c) {
  const novo = !c; c = c || { cartao_id: D.cartoes[0]?.id, categoria: 'outros', parcelas: 1, data: iso(hoje), descricao: '', valor: '' };
  return { html: `<label for="cv">Valor</label><input id="cv" class="q-field money" inputmode="decimal" placeholder="R$ 0,00" value="${c.valor ? fmtIn(c.valor) : ''}" ${novo ? 'autofocus' : ''} required>
    <label for="cd">Onde comprou</label><input id="cd" class="q-field" placeholder="Ex.: Posto Shell, iFood" value="${esc(c.descricao)}" autocomplete="off">
    <label>Cartão</label><div class="chips wrap" id="scart">${D.cartoes.map(k => `<button type="button" class="q-chip" data-k="${esc(k.id)}" aria-pressed="${k.id === c.cartao_id}">${esc(k.nome)}</button>`).join('')}</div>
    <label>Categoria <span id="auto" class="cap"></span></label>${catChips(c.categoria)}
    <div class="two"><div><label for="cp">Parcelas</label><select id="cp" class="q-field">${Array.from({ length: 24 }, (_, i) => `<option value="${i + 1}"${+c.parcelas === i + 1 ? ' selected' : ''}>${i === 0 ? 'À vista' : (i + 1) + 'x'}</option>`).join('')}</select></div><div><label for="cdt">Data</label><input id="cdt" class="q-field" type="date" value="${esc(c.data)}"></div></div>
    <p class="cap" id="cfat"></p>`, c, novo };
}
function ligaCompra(c, novo) {
  pickChips('scart', 'data-k'); pickChips('scat', 'data-cat');
  const box = $('#scat'); if (!novo) box.dataset.man = '1';
  const upd = () => {
    const d = $('#cd').value; if (!box.dataset.man && d) { const s = sugereCat(d); box.querySelectorAll('[data-cat]').forEach(x => x.setAttribute('aria-pressed', x.dataset.cat === s)); box.dataset.v = s; $('#auto').textContent = '· sugerida'; }
    const k = D.cartoes.find(x => x.id === $('#scart').dataset.v), dt = $('#cdt').value, n = +$('#cp').value, v = num($('#cv').value);
    $('#cfat').textContent = k && dt ? `Cai na fatura de ${nomeMes(c.fatura || faturaBase(k, dt)).toLowerCase()}${n > 1 && v ? ` · ${n}x de ${brl(v / n)}` : ''}` : '';
  };
  ['cd', 'cdt', 'cp', 'cv'].forEach(i => $('#' + i).addEventListener('input', upd)); $('#scart').addEventListener('click', () => setTimeout(upd)); upd();
}
function salvaCompra(c) {
  const v = num($('#cv').value), cart = $('#scart').dataset.v, cat = $('#scat').dataset.v || 'outros', desc = $('#cd').value.trim().slice(0, 120);
  if (!v || v <= 0) { $('#cv').focus(); return false; }
  if (!cart) { toast('Escolha o cartão'); return false; }
  if (desc && $('#scat').dataset.man) aprende(desc, cat);
  grava('compras', { id: c.id || uid(), cartao_id: cart, descricao: desc, valor: v, parcelas: +$('#cp').value, data: $('#cdt').value || iso(hoje), categoria: cat, fatura: c.fatura || null });
  toast(`Compra de ${brl(v)} lançada em ${CAT(cat)[1]}`);
}
function novoLancamento() {
  let modo = D.cartoes.length ? 'compra' : 'conta';
  const desenha = () => {
    const seg = `<div class="seg" id="smodo">${[['compra', 'Compra no cartão'], ['conta', 'Conta'], ['entrada', 'Entrada'], ...(invs().length ? [['invest', 'Investimento']] : [])].map(([k, n]) => `<button type="button" data-m="${k}" aria-pressed="${modo === k}">${n}</button>`).join('')}</div>`;
    if (modo === 'compra') { const f = formCompra(); abre(`<h2>Lançar compra</h2>${seg}<button type="button" class="lnk" data-act="importar" style="margin:6px 0 2px">Tem o arquivo da fatura? Importar PDF ou CSV ›</button>` + f.html, () => salvaCompra(f.c), 'Lançar'); ligaCompra(f.c, true); }
    else if (modo === 'invest') { const l = invs(), n = (D.ajustes.notas || {})[M], suj = k => n ? (n.itens.find(x => x.k === k && !/^Resgatar/.test(x.t)) || {}).v : 0;
      const dt = M === MES_HOJE ? iso(hoje) : `${M}-05`, pri = l.find(i => i.destino === 'reserva') || l[0];
      abre(`<h2>Lançar investimento</h2>${seg}<p class="cap">O valor aplicado sai da sobra de ${esc(nomeMes(M).toLowerCase())}. O resgate volta para ela.</p>
        <label>Onde</label><div class="chips wrap" id="iinv">${l.map(i => `<button type="button" class="q-chip" data-i="${esc(i.id)}" data-s="${suj(i.destino) || ''}" aria-pressed="${i === pri}">${esc(i.nome)}${i.destino !== 'livre' ? ' · ' + esc(DEST[i.destino].replace(' de emergência', '')) : ''}</button>`).join('')}</div>
        <div class="seg" id="itipo"><button type="button" data-t="aplicar" aria-pressed="true">Aplicar</button><button type="button" data-t="resgatar" aria-pressed="false">Resgatar</button></div>
        <label for="iv">Valor</label><input id="iv" class="q-field money" inputmode="decimal" placeholder="R$ 0,00" value="${suj(pri.destino) ? fmtIn(suj(pri.destino)) : ''}" autofocus><p class="cap" id="isug">${suj(pri.destino) ? 'Sugestão do mês pela divisão da sobra' : ''}</p>
        <label for="idt">Data</label><input id="idt" class="q-field" type="date" value="${dt}">`,
        () => { const i = l.find(x => x.id === $('#iinv').dataset.v), v = num($('#iv').value); if (!i || v === null || v <= 0) return false; gravaMovInv(i, $('#itipo').dataset.v || 'aplicar', v, $('#idt').value || dt); }, 'Lançar');
      pickChips('iinv', 'data-i'); pickChips('itipo', 'data-t');
      $('#iinv').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b && $('#itipo').dataset.v !== 'resgatar') { $('#iv').value = b.dataset.s ? fmtIn(+b.dataset.s) : ''; $('#isug').textContent = b.dataset.s ? 'Sugestão do mês pela divisão da sobra' : ''; } }); }
    else { const f = formConta(null, modo === 'entrada' ? 'entrada' : 'outros'); abre(`<h2>${modo === 'entrada' ? 'Lançar entrada' : 'Lançar conta'}</h2>${seg}` + f, () => salvaConta(null), 'Lançar'); }
    $('#smodo').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { modo = b.dataset.m; sheet.close(); desenha(); } };
  };
  desenha();
}
function formConta(c, grupo) {
  const v = c ? valorDe(c, M) : '';
  return `<label for="kv">Valor${c ? ' a partir de ' + esc(nomeMes(M).toLowerCase()) : ''}</label><input id="kv" class="q-field money" inputmode="decimal" placeholder="R$ 0,00" value="${v !== '' ? fmtIn(v) : ''}" ${c ? '' : 'autofocus'} required>
  <label for="kn">Nome</label><input id="kn" class="q-field" value="${esc(c?.nome || '')}" required autocomplete="off">
  <div class="two"><div><label for="kd">Dia do vencimento</label><input id="kd" class="q-field" inputmode="numeric" value="${c?.dia || 10}"></div><div><label for="kg">Grupo</label><select id="kg" class="q-field">${GRUPOS.filter(g => g[0] !== 'meta').map(g => `<option value="${g[0]}"${(c?.grupo || grupo) === g[0] ? ' selected' : ''}>${g[1]}</option>`).join('')}</select></div></div>
  <label for="kr">Repete</label><select id="kr" class="q-field"><option value="sempre"${c && !c.fim ? ' selected' : ''}>Todo mês, sem data para acabar</option><option value="mes"${!c || (c.fim && c.fim === c.inicio) ? ' selected' : ''}>Só em ${esc(nomeMes(c?.inicio || M).toLowerCase())}</option>${c && c.fim && c.fim !== c.inicio ? `<option value="ate" selected>Até ${esc(nomeMes(c.fim).toLowerCase())}</option>` : ''}<option value="parar">Termina em ${esc(nomeMes(M).toLowerCase())}</option></select>`;
}
function salvaConta(c) {
  const v = num($('#kv').value), nome = $('#kn').value.trim(); if (v === null || !nome) return false;
  const dia = Math.min(31, Math.max(1, parseInt($('#kd').value) || 10)), grupo = $('#kg').value, rep = $('#kr').value;
  if (!c) { grava('contas', { id: uid(), nome, grupo, dia, valor: v, inicio: M, fim: rep === 'mes' || rep === 'parar' ? M : null, valores: {}, ordem: 999 }); toast(`${nome} adicionada`); return; }
  const novo = { ...c, nome, grupo, dia, valores: { ...(c.valores || {}) } };
  if (M <= c.inicio) { novo.valor = v; novo.inicio = c.inicio; for (const k of Object.keys(novo.valores)) if (k <= M) delete novo.valores[k]; }
  else if (Math.abs(valorDe(c, M) - v) > .004) novo.valores[M] = v;
  if (rep === 'sempre') novo.fim = null; else if (rep === 'mes') novo.fim = novo.inicio; else if (rep === 'parar') novo.fim = M;
  grava('contas', novo); toast(`${nome} atualizada`);
}
function formCartao(k) {
  k = k || { nome: '', fechamento: 3, vencimento: 10, estimativa: 0 };
  abre(`<h2>${k.id ? 'Editar cartão' : 'Novo cartão'}</h2><label for="xn">Nome</label><input id="xn" class="q-field" value="${esc(k.nome)}" required>
  <div class="two"><div><label for="xf">Dia que fecha</label><input id="xf" class="q-field" inputmode="numeric" value="${k.fechamento}"></div><div><label for="xv">Dia que vence</label><input id="xv" class="q-field" inputmode="numeric" value="${k.vencimento}"></div></div>
  <label for="xe">Quanto espera gastar por mês</label><input id="xe" class="q-field" inputmode="decimal" value="${fmtIn(k.estimativa)}">
  <p class="cap">Compra feita no dia do fechamento ou depois cai na fatura seguinte.</p>`, () => {
    const nome = $('#xn').value.trim(); if (!nome) return false;
    grava('cartoes', { id: k.id || uid(), nome, fechamento: Math.min(31, Math.max(1, parseInt($('#xf').value) || 1)), vencimento: Math.min(31, Math.max(1, parseInt($('#xv').value) || 10)), estimativa: num($('#xe').value) || 0, ordem: k.ordem ?? D.cartoes.length });
    toast('Cartão salvo');
  }, 'Salvar', k.id ? `<button type="button" class="q-btn q-btn--danger" id="xdel" style="margin-right:auto">Excluir</button>` : '');
  if (k.id) $('#xdel').onclick = () => { if ($('#xdel').dataset.ok) { D.compras.filter(c => c.cartao_id === k.id).forEach(c => apaga('compras', c.id)); apaga('cartoes', k.id); sheet.close(); toast('Cartão excluído'); } else { $('#xdel').dataset.ok = 1; $('#xdel').textContent = 'Excluir cartão e compras?'; } };
}

/* ---------- importar fatura ---------- */
function parseCSV(txt) {
  txt = txt.replace(/^﻿/, ''); const first = txt.split(/\r?\n/)[0] || '';
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (q) { if (ch === '"' && txt[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}
const dataDe = s => { s = String(s).trim(); let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`; m = s.match(/^(\d{2})\/(\d{2})\/(\d{2,4})/); if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2]}-${m[1]}`; return null; };
function lerFatura(txt) {
  const rows = parseCSV(txt); if (!rows.length) return [];
  const h = rows[0].map(norm), achar = re => h.findIndex(x => re.test(x));
  let iD = achar(/^(data|date)|data/), iT = achar(/title|descri|estabelec|lancamento|historico|detalhe/), iV = achar(/amount|valor/);
  let corpo = rows.slice(1);
  if (iD < 0 || iV < 0) { corpo = rows; const s = rows[0]; iD = s.findIndex(c => dataDe(c)); iV = s.findIndex((c, i) => i !== iD && num(c) !== null && /\d/.test(c)); iT = s.findIndex((c, i) => i !== iD && i !== iV); }
  const out = [];
  for (const r of corpo) {
    const d = dataDe(r[iD] || ''), raw = String(r[iV] || ''), v = num(raw), t = (r[iT] || '').trim();
    if (!d || v === null || v === 0) continue;
    if (/pagamento recebido|pagamento efetuado|pagamento de fatura/i.test(norm(t))) continue;
    out.push({ data: d, descricao: t.slice(0, 120), valor: Math.abs(v), credito: v < 0 && !/^-/.test(raw) ? false : v < 0 });
  }
  const neg = out.filter(x => x.credito).length; if (neg > out.length / 2) out.forEach(x => x.credito = !x.credito);
  return out.filter(x => !x.credito);
}
async function lerPDF(f, fat) {
  if (!window.pdfjsLib) { await new Promise((ok, er) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/legacy/build/pdf.min.js'; s.onload = ok; s.onerror = er; document.head.appendChild(s); });
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/legacy/build/pdf.worker.min.js'; }
  const pdf = await pdfjsLib.getDocument({ data: await f.arrayBuffer() }).promise, linhas = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const its = (await (await pdf.getPage(n)).getTextContent()).items.filter(i => i.str.trim()), rows = [];
    for (const i of its) { const y = i.transform[5], x = i.transform[4]; let r = rows.find(r => Math.abs(r.y - y) < 3); if (!r) rows.push(r = { y, p: [] }); r.p.push({ x, s: i.str }); }
    rows.sort((a, b) => b.y - a.y).forEach(r => linhas.push(r.p.sort((a, b) => a.x - b.x).map(p => p.s).join(' ').replace(/\s+/g, ' ').trim()));
  }
  return lerLinhasFatura(linhas, fat);
}
async function lerImagens(fs, fat, prog) {
  if (!window.Tesseract) await new Promise((ok, er) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'; s.onload = ok; s.onerror = er; document.head.appendChild(s); });
  const w = await Tesseract.createWorker('por', 1, { logger: m => m.status === 'recognizing text' && prog && prog(m.progress) });
  let linhas = [];
  try { for (let k = 0; k < fs.length; k++) { if (prog) prog(0, k + 1, fs.length); const { data } = await w.recognize(await prepImg(fs[k])); linhas = linhas.concat(data.text.split(/\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean), ['@@fim']); } }
  finally { await w.terminate(); }
  return lerLinhasFlex(linhas, fat);
}
async function prepImg(f) {
  try { const b = await createImageBitmap(f), e = b.width < 1100 ? 2 : 1, c = document.createElement('canvas'); c.width = b.width * e; c.height = b.height * e;
    const g = c.getContext('2d'); g.filter = 'grayscale(1) contrast(1.2)'; g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); return c; }
  catch (e) { return f; }
}
function lerLinhasFlex(linhas, fat) {
  const [fy, fm] = (fat || M).split('-').map(Number), out = [], hj = iso(hoje);
  const VAL = /(?:^|\s)([-−–]\s*)?(?:R\s?\$|RS|R5)?\s*([-−–]\s*)?(\d{1,3}(?:[.\s]\d{3})*,\s?\d{2})\s*$/;
  const DT = /(?:^|\s)(\d{1,2})\s*(?:de\s+)?(?:[\/.-]\s*)?(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ|\d{1,2}\b)[A-Za-zç.]*(?:\s*(?:de\s+)?[\/.-]?\s*(\d{4}|\d{2}\b))?/i;
  const mkData = (d, mo, y) => { const mm = /\d/.test(mo) ? +mo : MES3.indexOf(norm(mo).toUpperCase().slice(0, 3)) + 1; if (!mm || mm > 12 || +d < 1 || +d > 31) return null;
    const yy = y ? (y.length === 2 ? 2000 + +y : +y) : (mm > fm ? fy - 1 : fy); return `${yy}-${String(mm).padStart(2, '0')}-${String(+d).padStart(2, '0')}`; };
  const fora = t => /pagamento|saldo|total|fatura (anterior|atual|fechada|aberta)|credito de|estorno|limite|encargos|vencimento|resumo|minimo|parcelar fatura|valor da fatura/i.test(norm(t));
  let cur = null, pend = '';
  for (let l of linhas) {
    if (l === '@@fim') { cur = null; pend = ''; continue; }
    l = l.replace(/[|«»>›]+/g, ' ').replace(/\s+/g, ' ').trim(); const nl = norm(l);
    if (/^hoje\b/.test(nl)) { cur = hj; continue; } if (/^ontem\b/.test(nl)) { cur = iso(new Date(hoje.getTime() - 864e5)); continue; }
    const v = l.match(VAL), d = l.match(DT);
    if (!v) { if (d && l.replace(DT, '').replace(/[^A-Za-zÀ-ú]/g, '').length < 4) { const x = mkData(d[1], d[2], d[3]); if (x) cur = x; pend = ''; } else if (/[A-Za-zÀ-ú]{3}/.test(l)) pend = l; continue; }
    let t = l.slice(0, v.index).replace(/[•*·]{2,}\s*\d{4}/g, ''), dt = cur;
    const dd = t.match(DT); if (dd && dd.index < 3) { const x = mkData(dd[1], dd[2], dd[3]); if (x) { dt = x; t = t.slice(dd.index + dd[0].length); } }
    t = t.replace(/\s+/g, ' ').replace(/^[^A-Za-zÀ-ú0-9*]+/, '').trim();
    if (t.replace(/[^A-Za-zÀ-ú]/g, '').length < 3) t = pend;
    pend = '';
    if (!t || fora(t) || v[1] || v[2]) continue;
    const val = num(v[3].replace(/[\s]/g, '').replace(/,\s/, ',')); if (!val) continue;
    out.push({ data: dt || `${fat || M}-01`, descricao: t.slice(0, 120), valor: val, semData: !dt });
  }
  return out;
}
const MES3 = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
function lerLinhasFatura(linhas, fat) {
  const [fy, fm] = (fat || M).split('-').map(Number), out = [];
  const re = /^(\d{1,2})[\s\/.-]+([A-Za-zÇç]{3}|\d{1,2})(?:[\s\/.-]+(\d{2,4}))?\s+(.+?)\s+([-−–]\s*)?(?:R\$\s*)?([-−–]\s*)?(\d{1,3}(?:\.\d{3})*,\d{2})$/;
  for (const l of linhas) {
    const m = l.match(re); if (!m) continue;
    const mm = /\d/.test(m[2]) ? +m[2] : MES3.indexOf(norm(m[2]).toUpperCase().replace('C', 'C')) + 1, dd = +m[1];
    if (!mm || mm > 12 || dd < 1 || dd > 31) continue;
    const yy = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : (mm > fm ? fy - 1 : fy);
    let t = m[4].replace(/[•*·]{2,}\s*\d{4}/g, '').replace(/\s+/g, ' ').trim();
    if (!t || /^(r\$|usd|us\$)$/i.test(t)) continue;
    if (/pagamento|saldo|total|fatura anterior|credito de|estorno|limite|encargos rotativo|vencimento/i.test(norm(t))) continue;
    if (m[5] || m[6]) continue;
    const v = num(m[7]); if (!v) continue;
    out.push({ data: `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`, descricao: t.slice(0, 120), valor: v });
  }
  return out;
}
function importar() {
  const k0 = filtroCartao || D.cartoes[0]?.id;
  abre(`<h2>Importar fatura</h2><p class="cap">Escolha a fatura em <b>PDF, CSV ou prints (imagens)</b> do app do banco. Pode escolher vários prints de uma vez; o texto é lido aqui no aparelho, a imagem não é enviada. Cada compra vira um lançamento no cartão, com a categoria sugerida. As que já foram lançadas, com a mesma data e valor, ficam desmarcadas.</p>
  <label>Cartão</label><div class="chips wrap" id="icart">${D.cartoes.map(k => `<button type="button" class="q-chip" data-k="${esc(k.id)}" aria-pressed="${k.id === k0}">${esc(k.nome)}</button>`).join('')}</div>
  <label for="ifat">Fatura de</label><input id="ifat" class="q-field" type="month" value="${M}">
  <label for="iarq">Arquivo</label><input id="iarq" class="q-field" type="file" multiple accept=".csv,.pdf,text/csv,text/plain,application/pdf,image/*">
  <div id="iprev"></div>`, () => {
    const linhas = [...document.querySelectorAll('#iprev [data-i]')].filter(x => x.querySelector('input').checked);
    if (!linhas.length) { toast('Nada selecionado'); return false; }
    const cart = $('#icart').dataset.v, fat = $('#ifat').value || M;
    linhas.forEach(x => { const it = imp[+x.dataset.i], cat = x.querySelector('select').value; if (cat !== it.cat) aprende(it.descricao, cat); grava('compras', { id: uid(), cartao_id: cart, descricao: it.descricao, valor: it.valor, parcelas: 1, data: it.data, categoria: cat, fatura: fat }); });
    toast(`${linhas.length} compras importadas`);
  }, 'Importar');
  pickChips('icart', 'data-k'); let imp = [];
  $('#iarq').onchange = async () => {
    const f = $('#iarq').files[0]; if (!f) return;
    const mn = f.name.match(/(20\d{2})[-_.]?(\d{2})/); if (mn && +mn[2] >= 1 && +mn[2] <= 12) $('#ifat').value = `${mn[1]}-${mn[2]}`;
    if (/visa|master|nubank|nu_/i.test(f.name)) { const k = D.cartoes.find(c => /nu/i.test(c.nome)); if (k) $('#icart').querySelector(`[data-k="${k.id}"]`)?.click(); }
    if (/mercado|mp_/i.test(f.name)) { const k = D.cartoes.find(c => /mercado/i.test(c.nome)); if (k) $('#icart').querySelector(`[data-k="${k.id}"]`)?.click(); }
    $('#iprev').innerHTML = '<p class="cap">Lendo o arquivo…</p>';
    const imgs = [...$('#iarq').files].filter(x => /^image\//.test(x.type) || /\.(png|jpe?g|webp|heic)$/i.test(x.name));
    const prog = (p, k, n) => { const el = $('#iprev'); if (el) el.innerHTML = `<p class="cap">Lendo ${n ? `print ${k} de ${n}` : 'o print'}… ${p ? Math.round(p * 100) + '%' : ''}</p><div class="q-bar"><i style="width:${Math.round((p || 0) * 100)}%"></i></div>`; };
    try { imp = imgs.length ? await lerImagens(imgs, $('#ifat').value, prog) : /\.pdf$/i.test(f.name) || f.type === 'application/pdf' ? await lerPDF(f, $('#ifat').value) : lerFatura(await f.text()); }
    catch (e) { console.error(e); imp = []; }
    const cart = $('#icart').dataset.v;
    const ja = c => D.compras.some(x => x.cartao_id === cart && x.data === c.data && parcelasDe(x).concat([{ valor: +x.valor }]).some(p => Math.abs(p.valor - c.valor) < .01));
    imp.forEach(c => { c.cat = sugereCat(c.descricao); c.dup = ja(c); });
    $('#iprev').innerHTML = imp.length ? `${imgs.length ? '<p class="cap" style="color:var(--negative)">Leitura de imagem: confira cada valor e descrição antes de importar.</p>' : ''}<p class="cap">${imp.length} compras · ${brl(imp.reduce((s, c) => s + c.valor, 0))}${imp.some(c => c.dup) ? ` · ${imp.filter(c => c.dup).length} já lançadas` : ''}</p><div class="imp">${imp.map((c, i) => `<div class="row" data-i="${i}"><input type="checkbox" aria-label="Importar ${esc(c.descricao)}"${c.dup ? '' : ' checked'}><div><div style="font-weight:600">${esc(c.descricao)}</div><div class="cap">${c.semData ? 'sem data no print' : esc(dbr(c.data))}${c.dup ? ' · já lançada' : ''}</div></div><select aria-label="Categoria">${CATS.map(([k, n]) => `<option value="${k}"${k === c.cat ? ' selected' : ''}>${n}</option>`).join('')}</select><div class="v">${brl(c.valor)}</div></div>`).join('')}</div>` : (imgs.length ? '<p class="cap err">Não consegui ler compras nos prints. Tente um print mais nítido, sem cortar o valor à direita, ou use o PDF/CSV da fatura.</p>' : '<p class="cap err">Não encontrei compras nesse arquivo. Confira se é a fatura do cartão (PDF ou CSV). Se for um PDF escaneado, tire um print e importe como imagem.</p>');
  };
}

/* ---------- excel ---------- */
const XC = { ink: 'FF0F1A3A', accent: 'FF2E4BFF', soft: 'FFDCE2FF', card: 'FFF5F2EC', line: 'FFE5E0D6', neg: 'FFC2410C', grey: 'FF5B6275', white: 'FFFFFFFF' };
async function excel() {
  toast('Preparando a planilha…');
  try {
    if (!window.ExcelJS) await new Promise((ok, er) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js'; s.onload = ok; s.onerror = er; document.head.appendChild(s); });
    const ini = D.contas.map(c => c.inicio).sort()[0] || M, fimN = Object.keys(D.ajustes.notas || {}).sort().pop(), fim = [fimN, `${M.slice(0, 4)}-12`].filter(Boolean).sort().pop();
    const ms = []; for (let m = ini; m <= fim; m = addM(m, 1)) ms.push(m);
    const lbl = m => `${curto(m)}/${m.slice(2, 4)}`, periodo = `${lbl(ms[0]).toLowerCase()} a ${lbl(ms[ms.length - 1]).toLowerCase()}`, dBR = d => d ? d.split('-').reverse().join('/') : '';
    const wb = new ExcelJS.Workbook(); wb.creator = 'Quitado'; wb.created = new Date(); wb.calcProperties = { fullCalcOnLoad: true };
    const BRL = '"R$" #,##0.00;-"R$" #,##0.00', BRL0 = BRL, PCT = '0.00%';
    const font = (o = {}) => ({ name: 'Calibri', size: 11, color: { argb: XC.ink }, ...o });
    const fill = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: c } });
    const borda = { bottom: { style: 'thin', color: { argb: XC.line } } };
    const F = (formula, result) => ({ formula, result });
    const negRed = (ws, ref) => ws.addConditionalFormatting({ ref, rules: [{ type: 'cellIs', operator: 'lessThan', formulae: ['0'], style: { font: { color: { argb: XC.neg } } } }] });
    const titulo = (ws, txt, sub, ate) => {
      ws.mergeCells(1, 2, 1, ate); ws.mergeCells(2, 2, 2, ate);
      const t = ws.getCell(1, 2); t.value = txt; t.font = font({ size: 20, bold: true, color: { argb: XC.white } }); t.alignment = { vertical: 'middle' };
      const u = ws.getCell(2, 2); u.value = sub; u.font = font({ size: 10, color: { argb: 'FFC9CFE8' } });
      for (let r = 1; r <= 2; r++) for (let c = 1; c <= ate + 1; c++) ws.getCell(r, c).fill = fill(XC.ink);
      ws.getRow(1).height = 34; ws.getRow(2).height = 20;
    };
    const cab = (ws, row, cols, c0 = 2) => { cols.forEach((h, k) => { const c = ws.getCell(row, c0 + k); c.value = h; c.font = font({ bold: true, color: { argb: XC.white } }); c.fill = fill(XC.accent); c.alignment = { vertical: 'middle', horizontal: k ? 'right' : 'left', wrapText: true }; }); ws.getRow(row).height = 24; };
    const linha = (ws, row, vals, fmts, zebra, c0 = 2) => vals.forEach((v, k) => { const c = ws.getCell(row, c0 + k); c.value = v; const num = typeof v === 'number' || (v && v.formula); c.font = font(typeof v === 'number' && v < 0 ? { color: { argb: XC.neg } } : {}); if (fmts[k]) c.numFmt = fmts[k]; if (zebra) c.fill = fill(XC.card); c.border = borda; c.alignment = { vertical: 'middle', horizontal: num ? 'right' : 'left' }; });
    const total = (ws, row, c1, c2) => { for (let c = c1; c <= c2; c++) { const x = ws.getCell(row, c); x.font = font({ bold: true }); x.fill = fill(XC.white); x.border = { top: { style: 'medium', color: { argb: XC.ink } } }; } };
    const nota = (ws, cell, txt) => { const c = ws.getCell(cell); c.value = txt; c.font = font({ size: 9, italic: true, color: { argb: XC.grey } }); };

    const ts = ms.map(m => ({ m, ...totais(m) })); let ac = 0; ts.forEach(t => { ac += t.sobra; t.acum = r2(ac); });
    const soma = k => r2(ts.reduce((s, t) => s + t[k], 0));
    const tudo = ms.flatMap(m => itens(m).map(i => ({ m, ...i }))).filter(i => i.grupo !== 'meta');
    const grupos = GRUPOS.filter(g => g[0] !== 'entrada' && g[0] !== 'meta' && tudo.some(i => G(i.grupo) === g));
    const porG = grupos.map(g => ({ g, vs: ms.map(m => r2(tudo.filter(i => i.m === m && G(i.grupo) === g).reduce((s, i) => s + i.ef, 0))) })).map(x => ({ ...x, tot: r2(x.vs.reduce((a, b) => a + b, 0)) })).sort((a, b) => b.tot - a.tot);
    const totS = soma('sai'), N = ms.length;

    /* folhas na ordem de leitura; Contas e Investimentos guardam os dados, Painel e Gastos por mês só têm fórmulas */
    const P = wb.addWorksheet('Painel', { views: [{ showGridLines: false }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    const GM = wb.addWorksheet('Gastos por mês', { views: [{ state: 'frozen', xSplit: 2, ySplit: 4, showGridLines: false }] });
    const C = wb.addWorksheet('Contas', { views: [{ state: 'frozen', ySplit: 4, showGridLines: false }] });
    const K = wb.addWorksheet('Compras no cartão', { views: [{ state: 'frozen', ySplit: 4, showGridLines: false }] });
    const I = wb.addWorksheet('Investimentos', { views: [{ state: 'frozen', ySplit: 4, showGridLines: false }] });
    const PR = wb.addWorksheet('Projeção', { views: [{ showGridLines: false }] });

    /* Contas (dados) */
    C.columns = [{ width: 2 }, { width: 10 }, { width: 22 }, { width: 34 }, { width: 7 }, { width: 14 }, { width: 14 }, { width: 13 }, { width: 12 }, { width: 10 }];
    titulo(C, 'Contas', `Edite o valor ou a situação: o Painel e os Gastos por mês se recalculam sozinhos · ${periodo}`, 10);
    cab(C, 4, ['Mês', 'Grupo', 'Conta', 'Dia', 'Previsto', 'Valor', 'Situação', 'Data', 'Tipo']); let rc = 4;
    tudo.sort((a, b) => a.m.localeCompare(b.m) || GRUPOS.indexOf(G(a.grupo)) - GRUPOS.indexOf(G(b.grupo)) || a.dia - b.dia).forEach((i, k) => {
      const ent = i.grupo === 'entrada', sit = i.p ? (ent ? 'Recebido' : 'Pago') : ent ? 'A receber' : 'Em aberto';
      linha(C, ++rc, [lbl(i.m), G(i.grupo)[1], i.nome, i.dia, r2(i.prev), r2(i.ef), sit, dBR(i.p?.data), ent ? 'Entrada' : 'Saída'], [null, null, null, '0', BRL, BRL, null, null, null], k % 2);
      C.getCell(rc, 8).dataValidation = { type: 'list', allowBlank: false, formulae: ['"Pago,Em aberto,Recebido,A receber"'] };
    });
    const CL = 2000, cr = col => `Contas!$${col}$5:$${col}$${CL}`;
    C.addConditionalFormatting({ ref: `H5:H${CL}`, rules: [
      { type: 'containsText', operator: 'containsText', text: 'aberto', style: { font: { color: { argb: XC.neg }, bold: true } } },
      { type: 'containsText', operator: 'containsText', text: 'receber', style: { font: { color: { argb: XC.neg }, bold: true } } },
      { type: 'containsText', operator: 'containsText', text: 'Pago', style: { font: { color: { argb: XC.accent }, bold: true } } },
      { type: 'containsText', operator: 'containsText', text: 'Recebido', style: { font: { color: { argb: XC.accent }, bold: true } } }] });
    C.autoFilter = { from: { row: 4, column: 2 }, to: { row: 4, column: 10 } };

    /* Investimentos (dados) */
    I.columns = [{ width: 2 }, { width: 12 }, { width: 10 }, { width: 16 }, { width: 18 }, { width: 15 }, { width: 16 }, { width: 14 }];
    titulo(I, 'Investimentos', `Aplicação entra positiva e resgate negativo na coluna "Sai da sobra" · hoje: ${invs().map(i => `${i.nome} ${brl(i.saldo)}`).join(' · ')}`, 8);
    cab(I, 4, ['Data', 'Mês', 'Investimento', 'Movimento', 'Valor', 'Sai da sobra', 'Rendimento']); let ri = 4;
    invs().flatMap(i => (i.movs || []).map(x => ({ i, x }))).sort((a, b) => a.x.data.localeCompare(b.x.data)).forEach(({ i, x }, k) => {
      ri++; const ef = x.tipo === 'aplicar' ? +x.valor : x.tipo === 'resgatar' ? -x.valor : 0;
      linha(I, ri, [dBR(x.data), lbl(x.data.slice(0, 7)), i.nome, { aplicar: 'Aplicação', resgatar: 'Resgate', saldo: 'Saldo informado' }[x.tipo], +x.valor, F(`IF(E${ri}="Aplicação",F${ri},IF(E${ri}="Resgate",-F${ri},0))`, ef), x.rend || 0], [null, null, null, null, BRL, BRL, BRL], k % 2);
      I.getCell(ri, 5).dataValidation = { type: 'list', allowBlank: false, formulae: ['"Aplicação,Resgate,Saldo informado"'] };
    });
    negRed(I, `G5:H${CL}`);
    const ir = col => `Investimentos!$${col}$5:$${col}$${CL}`;

    /* Painel */
    P.columns = [{ width: 2 }, ...Array.from({ length: 12 }, () => ({ width: 15 })), { width: 2 }];
    titulo(P, 'Quitado · Fluxo de caixa', `Período de ${periodo} · gerado em ${dBR(iso(hoje))}`, 13);
    nota(P, 'B7', 'Planilha automática: altere valores e situação na aba Contas ou lance aplicações na aba Investimentos, e tudo aqui se recalcula.');
    let r = 9; P.getCell(r, 2).value = 'Mês a mês'; P.getCell(r, 2).font = font({ size: 14, bold: true }); r++;
    cab(P, r, ['Mês', 'Entradas', 'Saídas', 'Investido', 'Sobra livre', 'Saldo acumulado', '% gasto']); const r0 = r + 1;
    ts.forEach((t, k) => { r++;
      linha(P, r, [lbl(t.m), F(`SUMIFS(${cr('G')},${cr('B')},$B${r},${cr('J')},"Entrada")`, r2(t.ent)), F(`SUMIFS(${cr('G')},${cr('B')},$B${r},${cr('J')},"Saída")`, r2(t.sai)), F(`SUMIFS(${ir('G')},${ir('C')},$B${r})`, r2(t.inv)),
        F(`C${r}-D${r}-E${r}`, r2(t.sobra)), F(k ? `G${r - 1}+F${r}` : `F${r}`, t.acum), F(`IFERROR(D${r}/C${r},0)`, t.ent ? t.sai / t.ent : 0)], [null, BRL, BRL, BRL, BRL, BRL, PCT], k % 2); });
    const r1 = r; r++;
    linha(P, r, ['Total', F(`SUM(C${r0}:C${r1})`, soma('ent')), F(`SUM(D${r0}:D${r1})`, totS), F(`SUM(E${r0}:E${r1})`, soma('inv')), F(`SUM(F${r0}:F${r1})`, soma('sobra')), F(`G${r1}`, ts[ts.length - 1]?.acum || 0), F(`IFERROR(D${r}/C${r},0)`, soma('ent') ? totS / soma('ent') : 0)], [null, BRL, BRL, BRL, BRL, BRL, PCT], 0);
    total(P, r, 2, 8); const rT = r;
    negRed(P, `C${r0}:G${rT}`);
    P.addConditionalFormatting({ ref: `D${r0}:D${r1}`, rules: [{ type: 'dataBar', cfvo: [{ type: 'min' }, { type: 'max' }], color: { argb: 'FF8FA0FF' }, gradient: false }] });
    r += 3; P.getCell(r, 2).value = 'Para onde foi o dinheiro'; P.getCell(r, 2).font = font({ size: 14, bold: true }); r++;
    cab(P, r, ['Grupo', 'Total', '% das saídas', 'Média por mês']); const g0 = r + 1;
    porG.forEach((x, k) => { r++; linha(P, r, [x.g[1], F(`SUMIFS(${cr('G')},${cr('C')},$B${r},${cr('J')},"Saída")`, x.tot), F(`IFERROR(C${r}/$D$${rT},0)`, totS ? x.tot / totS : 0), F(`C${r}/${N}`, r2(x.tot / N))], [null, BRL, PCT, BRL], k % 2); });
    const g1 = r;
    P.addConditionalFormatting({ ref: `D${g0}:D${g1}`, rules: [{ type: 'dataBar', cfvo: [{ type: 'num', value: 0 }, { type: 'max' }], color: { argb: 'FF2E4BFF' }, gradient: false }] });
    /* KPIs (linhas 4 a 6) */
    const sai = tudo.filter(i => i.grupo !== 'entrada'), pagas = sai.filter(i => i.p).length, invHoje = r2(invs().reduce((s, i) => s + (+i.saldo || 0), 0));
    const kpis = [['Entradas no período', F(`C${rT}`, soma('ent')), F(`COUNTIFS(${cr('J')},"Entrada",${cr('H')},"Recebido")&" de "&COUNTIFS(${cr('J')},"Entrada")&" entradas recebidas"`, '')],
      ['Saídas no período', F(`D${rT}`, totS), F(`COUNTIFS(${cr('J')},"Saída",${cr('H')},"Pago")&" de "&COUNTIFS(${cr('J')},"Saída")&" contas pagas"`, `${pagas} de ${sai.length} contas pagas`)],
      ['Investido no período', F(`E${rT}`, soma('inv')), 'Aplicações menos resgates'],
      ['Sobra livre', F(`F${rT}`, soma('sobra')), 'Entradas − saídas − investido'],
      ['Saldo nos investimentos', invHoje, `Hoje, ${dBR(iso(hoje))}`],
      ['Maior gasto', F(`MAX(C${g0}:C${g1})`, porG[0]?.tot || 0), F(`INDEX(B${g0}:B${g1},MATCH(MAX(C${g0}:C${g1}),C${g0}:C${g1},0))`, porG[0]?.g[1] || '')]];
    kpis.forEach(([t, v, n], k) => { const c0 = 2 + k * 2, dest = k === 3;
      [[4, t, font({ size: 9, bold: true, color: { argb: XC.grey } })], [5, v, font({ size: 18, bold: true, color: { argb: dest ? XC.accent : XC.ink } })], [6, n, font({ size: 9, color: { argb: XC.grey } })]].forEach(([rr, val, f]) => {
        P.mergeCells(rr, c0, rr, c0 + 1); const c = P.getCell(rr, c0); c.value = val; c.font = f; if (rr === 5) c.numFmt = BRL0; c.alignment = { vertical: 'middle', indent: 1 };
        for (const cc of [c0, c0 + 1]) { const x = P.getCell(rr, cc); x.fill = fill(dest ? XC.soft : XC.card); x.border = { left: cc === c0 ? { style: 'thick', color: { argb: dest ? XC.accent : XC.white } } : undefined, right: { style: 'thin', color: { argb: XC.white } } }; }
      }); });
    negRed(P, 'B5:M5');
    P.getRow(4).height = 22; P.getRow(5).height = 30; P.getRow(6).height = 18;

    /* Gastos por mês (fórmulas) */
    GM.columns = [{ width: 2 }, { width: 24 }, ...ms.map(() => ({ width: 12 })), { width: 14 }];
    titulo(GM, 'Gastos por mês', `Saídas por grupo e o resumo do mês (entradas, investido e sobra), calculados a partir das abas Contas e Investimentos · ${periodo}`, N + 3);
    cab(GM, 4, ['Grupo', ...ms.map(lbl), 'Total']); let q = 4; const L = c => GM.getColumn(c).letter;
    porG.forEach((x, k) => { q++; linha(GM, q, [x.g[1], ...ms.map((m, j) => F(`SUMIFS(${cr('G')},${cr('C')},$B${q},${cr('B')},${L(3 + j)}$4,${cr('J')},"Saída")`, x.vs[j])), F(`SUM(C${q}:${L(N + 2)}${q})`, x.tot)], [null, ...ms.map(() => BRL0), BRL0], k % 2); });
    const q1 = q; q++;
    linha(GM, q, ['Total', ...ms.map((m, j) => F(`SUM(${L(3 + j)}5:${L(3 + j)}${q1})`, r2(porG.reduce((s, x) => s + x.vs[j], 0)))), F(`SUM(${L(N + 3)}5:${L(N + 3)}${q1})`, totS)], [null, ...ms.map(() => BRL0), BRL0], 0);
    total(GM, q, 2, N + 3); GM.getCell(q, 2).value = 'Total de saídas'; const qS = q;
    q += 2; GM.getCell(q, 2).value = 'Resumo do mês'; GM.getCell(q, 2).font = font({ size: 14, bold: true }); q++;
    cab(GM, q, ['', ...ms.map(lbl), 'Total']); const q0 = q + 1;
    const resumo = [
      ['Entradas', j => F(`SUMIFS(${cr('G')},${cr('B')},${L(3 + j)}$4,${cr('J')},"Entrada")`, r2(ts[j].ent))],
      ['Saídas', j => F(`${L(3 + j)}${qS}`, r2(ts[j].sai))],
      ['Investido', j => F(`SUMIFS(${ir('G')},${ir('C')},${L(3 + j)}$4)`, r2(ts[j].inv))],
      ['Sobra do mês', j => F(`${L(3 + j)}${q0}-${L(3 + j)}${q0 + 1}-${L(3 + j)}${q0 + 2}`, r2(ts[j].sobra))],
      ['Sobra acumulada', j => F(j ? `${L(2 + j)}${q0 + 4}+${L(3 + j)}${q0 + 3}` : `${L(3)}${q0 + 3}`, ts[j].acum)]];
    resumo.forEach(([n, fx], k) => { q++; const tot = k === 4 ? F(`${L(N + 2)}${q}`, ts[N - 1]?.acum || 0) : F(`SUM(C${q}:${L(N + 2)}${q})`, r2(ts.reduce((s, t) => s + [t.ent, t.sai, t.inv, t.sobra][k], 0)));
      linha(GM, q, [n, ...ms.map((m, j) => fx(j)), tot], [null, ...ms.map(() => BRL0), BRL0], k % 2);
      if (k === 3) for (let c = 2; c <= N + 3; c++) { const x = GM.getCell(q, c); x.fill = fill(XC.soft); x.font = font({ bold: true, color: { argb: XC.accent } }); x.border = { top: { style: 'medium', color: { argb: XC.accent } } }; }
      if (k === 0) GM.getCell(q, 2).font = font({ bold: true }); });
    negRed(GM, `C${q0}:${L(N + 3)}${q}`);
    GM.addConditionalFormatting({ ref: `C5:${L(N + 2)}${q1}`, rules: [{ type: 'colorScale', cfvo: [{ type: 'min' }, { type: 'max' }], color: [{ argb: XC.white }, { argb: 'FF8FA0FF' }] }] });

    /* Compras no cartão */
    K.columns = [{ width: 2 }, { width: 12 }, { width: 16 }, { width: 34 }, { width: 18 }, { width: 14 }, { width: 10 }];
    titulo(K, 'Compras no cartão', D.compras.length ? `${D.compras.length} compras lançadas` : 'Nenhuma compra lançada ainda', 7);
    cab(K, 4, ['Data', 'Cartão', 'Descrição', 'Categoria', 'Valor', 'Parcelas']); let k3 = 4;
    D.compras.slice().sort((a, b) => a.data.localeCompare(b.data)).forEach((c, k) => linha(K, ++k3, [dBR(c.data), D.cartoes.find(x => x.id === c.cartao_id)?.nome || '', c.descricao || '', CAT(c.categoria)[1], r2(c.valor), +c.parcelas || 1], [null, null, null, null, BRL, '0'], k % 2));
    if (D.compras.length) { k3++; linha(K, k3, ['Total', '', '', '', F(`SUM(F5:F${k3 - 1})`, r2(D.compras.reduce((s, c) => s + +c.valor, 0))), ''], [null, null, null, null, BRL, null], 0); total(K, k3, 2, 7); K.autoFilter = { from: { row: 4, column: 2 }, to: { row: 4, column: 7 } }; }

    /* Projeção */
    const PJ = projInv();
    PR.columns = [{ width: 2 }, { width: 10 }, ...Array.from({ length: (PJ?.l.length || 0) + 4 }, () => ({ width: 16 }))];
    titulo(PR, 'Projeção dos investimentos', PJ ? `CDB 100% do CDI · CDI de ${PJ.c.ini.toLocaleString('pt-BR')}% hoje até ${PJ.c.fim.toLocaleString('pt-BR')}% no fim · estimativa, não é garantia` : 'Cadastre investimentos no app', (PJ?.l.length || 0) + 5);
    if (PJ) { cab(PR, 4, ['Mês', ...PJ.l.map(i => i.nome), 'Aportes', 'Rendeu no mês', 'Total', 'Líquido de IR']); let k4 = 4;
      PJ.linhas.forEach((x, k) => linha(PR, ++k4, [lbl(x.m), ...PJ.l.map(i => r2(x.por[i.id].bruto)), r2(x.ap - PJ.l.reduce((s, i) => s + x.por[i.id].rg, 0)), r2(x.rend), r2(x.bruto), r2(x.liq)], [null, ...PJ.l.map(() => BRL), BRL, BRL, BRL, BRL], k % 2)); }

    const buf = await wb.xlsx.writeBuffer(), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    a.download = `Quitado_${ms[0]}_a_${ms[ms.length - 1]}.xlsx`; document.body.appendChild(a); a.click(); a.remove(); toast('Planilha baixada');
  } catch (e) { console.error(e); toast('Não foi possível gerar a planilha'); }
}

/* ---------- ações ---------- */
function achaRef(ref) { return itens(M).find(i => i.ref === ref); }
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act],[data-fc],[data-fk],[data-tema]'); if (!t) return;
  if (t.dataset.fc !== undefined) { filtroCartao = t.dataset.fc; return vCartoes(); }
  if (t.dataset.fk !== undefined) { filtroCat = t.dataset.fk; return vCartoes(); }
  if (t.dataset.tema) { LS('tema', t.dataset.tema); aplicaTema(); return vAjustes(); }
  const a = t.dataset.act, ref = t.dataset.ref;
  if (a === 'pagar') { const i = achaRef(ref); if (!i) return; const g = G(i.grupo);
    abre(`<h2>${esc(i.nome)}</h2><p class="cap">${esc(nomeMes(M))} · previsto ${brl(i.prev)}</p><label for="pv">Valor ${g[3].toLowerCase()}</label><input id="pv" class="q-field money" inputmode="decimal" value="${fmtIn(i.prev)}" autofocus><label for="pd">Data</label><input id="pd" class="q-field" type="date" value="${M === MES_HOJE ? iso(hoje) : `${M}-${String(Math.min(i.dia, 28)).padStart(2, '0')}`}">`,
      () => { const v = num($('#pv').value); if (v === null) return false; const ex = pagOf(ref, M); grava('pagamentos', { id: ex?.id || uid(), ref, mes: M, valor: v, data: $('#pd').value || iso(hoje) }); toast(`${i.nome}: ${g[3].toLowerCase()} ${brl(v)}`); }, g[2]); }
  if (a === 'desfazer') { const p = pagOf(ref, M); if (p) { apaga('pagamentos', p.id); toast('Marcação desfeita'); if (sheet.open && sform.dataset.grupo) abreGrupo(sform.dataset.grupo); } }
  if (a === 'grupo') abreGrupo(t.dataset.g);
  if (a === 'invNovo') invForm();
  if (a === 'cdi') { const c = cdiCfg(); abre(`<h2>Taxa do CDI</h2><p class="cap">Usada para projetar os rendimentos. O CDI fica perto da Selic (0,10 ponto abaixo).</p><label for="ci">CDI hoje (% ao ano)</label><input id="ci" class="q-field" inputmode="decimal" value="${String(c.ini).replace('.', ',')}" autofocus><label for="cf">CDI esperado no fim do plano (% ao ano)</label><input id="cf" class="q-field" inputmode="decimal" value="${String(c.fim).replace('.', ',')}">`,
    () => { const ini = num($('#ci').value), fim = num($('#cf').value); if (!ini || !fim) return false; gravaAjustes({ ...D.ajustes, cdi: { ini, fim } }); toast('Taxa do CDI atualizada'); }); }
  if (a === 'invEdit') invForm(invs().find(i => i.id === t.dataset.id));
  if (a === 'invMov') invMov(invs().find(i => i.id === t.dataset.id), t.dataset.t);
  if (a === 'invDel') { const l = invs().slice(), x = l.findIndex(i => i.id === t.dataset.id), i = l[x], m = (i.movs || []).find(y => y.id === t.dataset.m); if (!m) return;
    const saldo = r2(m.tipo === 'aplicar' ? +i.saldo - m.valor : m.tipo === 'resgatar' ? +i.saldo + +m.valor : +i.saldo - (m.rend || 0));
    l[x] = { ...i, saldo, movs: i.movs.filter(y => y.id !== m.id) }; salvaInvs(l); toast('Lançamento apagado'); }
  if (a === 'editar') { const i = achaRef(ref); if (!i) return; if (i.k) return formCartao(i.k);
    abre(`<h2>Editar conta</h2>` + formConta(i.c), () => salvaConta(i.c), 'Salvar', `<button type="button" class="q-btn q-btn--danger" id="kdel" style="margin-right:auto">Excluir</button>`);
    $('#kdel').onclick = () => { if ($('#kdel').dataset.ok) { apaga('contas', i.c.id); D.pagamentos.filter(p => p.ref === i.ref).forEach(p => apaga('pagamentos', p.id)); sheet.close(); toast('Conta excluída'); } else { $('#kdel').dataset.ok = 1; $('#kdel').textContent = 'Excluir em todos os meses?'; } }; }
  if (a === 'compra') { const c = D.compras.find(x => x.id === t.dataset.id); if (!c) return; const f = formCompra(c);
    abre(`<h2>Editar compra</h2>` + f.html, () => salvaCompra(c), 'Salvar', `<button type="button" class="q-btn q-btn--danger" id="cdel" style="margin-right:auto">Excluir</button>`); ligaCompra(c, false);
    $('#cdel').onclick = () => { apaga('compras', c.id); sheet.close(); toast('Compra excluída'); }; }
  if (a === 'novaConta') { abre('<h2>Nova conta</h2>' + formConta(null, t.dataset.g || 'outros'), () => salvaConta(null), 'Adicionar'); }
  if (a === 'novoCartao') formCartao();
  if (a === 'cartao') formCartao(D.cartoes.find(k => k.id === t.dataset.id));
  if (a === 'importar') importar();
  if (a === 'excel') excel();
  if (a === 'tema') { const at = LS('tema') || 'auto', k = TEMAS.findIndex(x => x[0] === at), nx = TEMAS[(k + 1) % TEMAS.length]; LS('tema', nx[0]); aplicaTema(); toast('Tema: ' + nx[1]); if (view === 'ajustes') vAjustes(); }
  if (a === 'zero') { gravaAjustes({ ...D.ajustes, iniciado: true }); formCartao(); }
  if (a === 'sair') sb.auth.signOut().then(() => location.reload());
  if (a === 'senha') abre(`<h2>Senha de acesso</h2><p class="sub">Use para entrar no celular ou em outro aparelho com o e-mail ${esc(user.email)} e esta senha. Mínimo de 8 caracteres.</p>
    <label for="nsenha">Nova senha</label><input id="nsenha" class="q-field" type="password" autocomplete="new-password" autofocus>
    <label for="nsenha2">Repita a senha</label><input id="nsenha2" class="q-field" type="password" autocomplete="new-password"><p class="cap err" id="senhaErr"></p>`, () => {
      const a1 = $('#nsenha').value, a2 = $('#nsenha2').value;
      if (a1.length < 8) { $('#senhaErr').textContent = 'Use pelo menos 8 caracteres.'; return false; }
      if (a1 !== a2) { $('#senhaErr').textContent = 'As duas senhas não são iguais.'; return false; }
      sb.auth.updateUser({ password: a1 }).then(({ error }) => toast(error ? 'Não deu para salvar a senha: ' + error.message : 'Senha criada. No celular, entre com e-mail e senha.'));
    }, 'Salvar senha');
});
$('#fab').onclick = novoLancamento;
document.addEventListener('change', e => { const i = e.target; if (i.dataset.env) { const v = num(i.value); if (v === null) return; gravaAjustes({ ...D.ajustes, envelopes: { ...env(), [i.dataset.env]: v } }); toast('Envelope atualizado'); } });
document.addEventListener('change', async e => {
  if (!e.target.classList.contains('planoArq') || !e.target.files[0]) return;
  try { const P = JSON.parse(await e.target.files[0].text()); if (P.app !== 'quitado' || !Array.isArray(P.contas)) throw 0; semear(P); }
  catch (_) { toast('Esse arquivo não é um plano do Quitado'); }
  e.target.value = '';
});
function semear(SEED) {
  const existe = c => D.contas.some(x => norm(x.nome) === norm(c.nome) && x.inicio === c.inicio && (x.fim || '') === (c.fim || ''));
  (SEED.cartoes || []).forEach(k => { if (!D.cartoes.some(x => norm(x.nome) === norm(k.nome))) grava('cartoes', { id: uid(), nome: k.nome, fechamento: k.fechamento, vencimento: k.vencimento, estimativa: k.estimativa, ordem: k.ordem }); });
  let n = 0, pulou = 0;
  SEED.contas.forEach(c => { if (existe(c)) { pulou++; return; } n++; grava('contas', { id: uid(), nome: c.nome, grupo: c.grupo, dia: c.dia, valor: c.valor, inicio: c.inicio, fim: c.fim, valores: c.valores || {}, ordem: c.ordem }); });
  const aj = { ...D.ajustes, iniciado: true }; if (SEED.envelopes) aj.envelopes = SEED.envelopes; if (SEED.guia) aj.guia = SEED.guia; if (SEED.notas) aj.notas = { ...(aj.notas || {}), ...SEED.notas }; if (SEED.alvoBalao) aj.alvoBalao = SEED.alvoBalao; gravaAjustes(aj);
  const ms = SEED.contas.map(c => c.inicio).sort(); M = SEED.tipo === 'acrescimo' && ms[0] ? ms[0] : mesInicial();
  location.hash = '#inicio'; render(); toast(`${SEED.descricao || 'Plano'} carregado: ${n} contas${pulou ? ` (${pulou} já existiam)` : ''}`);
}
const TEMAS = [['papel', 'Papel'], ['dark', 'Escuro'], ['light', 'Claro'], ['auto', 'Automático']];
function aplicaTema() { const t = LS('tema') || 'auto'; if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue('--bg-page').trim() || '#ffffff'; }

/* ---------- início, login ---------- */
function entra() {
  const k = user?.id || 'local';
  D = LS('dados:' + k) || { contas: [], pagamentos: [], cartoes: [], compras: [], ajustes: {} };
  fila = LS('fila:' + k) || [];
  $('#login').hidden = true; $('#app').hidden = false; M = mesInicial(); rota();
  baixa().then(() => { M = M || mesInicial(); render(); envia(); });
}
addEventListener('online', () => { envia(); baixa(); });
addEventListener('offline', statusSync);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { envia(); baixa(); } });
aplicaTema();
(async () => {
  if (typeof SUPABASE_URL === 'undefined' || !SUPABASE_URL || !window.supabase) return entra();
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  const { data } = await sb.auth.getSession();
  if (data.session) { user = data.session.user; return entra(); }
  const cached = LS('ultimoUsuario'); if (!navigator.onLine && cached) { user = cached; return entra(); }
  $('#login').hidden = false;
  sb.auth.onAuthStateChange((ev, s) => { if (s?.user && !user) { user = s.user; LS('ultimoUsuario', { id: user.id, email: user.email }); entra(); } });
  let email = '';
  $('#senha').oninput = () => { $('#btEntrar').textContent = $('#senha').value ? 'Entrar' : 'Receber link de acesso'; };
  $('#fEmail').onsubmit = async e => { e.preventDefault(); email = $('#email').value.trim(); $('#loginErr').textContent = '';
    const pw = $('#senha').value;
    if (pw) { const { data: d, error } = await sb.auth.signInWithPassword({ email, password: pw });
      if (error) { $('#loginErr').textContent = 'E-mail ou senha não conferem. Se ainda não criou uma senha, deixe o campo em branco e use o link.'; return; }
      user = d.user; LS('ultimoUsuario', { id: user.id, email: user.email }); return entra(); }
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href.split('#')[0] } });
    if (error) { $('#loginErr').textContent = 'Não deu para enviar o código: ' + error.message; return; }
    $('#fEmail').hidden = true; $('#fCodigo').hidden = false; $('#codMsg').textContent = `Enviamos um link de acesso para ${email}. Abra o e-mail neste aparelho e toque em "Log In". Se o e-mail trouxer um código, digite abaixo.`; $('#codigo').focus(); };
  $('#fCodigo').onsubmit = async e => { e.preventDefault(); const { data: d, error } = await sb.auth.verifyOtp({ email, token: $('#codigo').value.trim(), type: 'email' });
    if (error) { $('#loginErr').textContent = 'Código inválido ou vencido. Peça outro.'; return; } user = d.user; LS('ultimoUsuario', { id: user.id, email: user.email }); entra(); };
  $('#trocaEmail').onclick = () => { $('#fEmail').hidden = false; $('#fCodigo').hidden = true; };
})();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
