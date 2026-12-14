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
  r.sobra = r.ent - r.sai - r.met; return r;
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
  view = ['inicio', 'cartoes', 'plano', 'ajustes'].includes(h) ? h : 'inicio';
  for (const v of ['inicio', 'cartoes', 'plano', 'ajustes']) $('#v-' + v).hidden = v !== view;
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
  $('#mes').textContent = nomeMes(M); statusSync();
  ({ inicio: vInicio, cartoes: vCartoes, plano: vPlano, ajustes: vAjustes })[view]();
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
  return `<div class="hero"><span class="lbl">Sobra prevista de ${esc(MESES[+M.slice(5) - 1].toLowerCase())}</span><span class="big${r.sobra < 0 ? '' : ''}">${brl(r.sobra)}</span>
  <span class="lbl">${r.pend ? `Faltam ${r.pend} contas · ${brl0(r.falta)} a pagar` : 'Todas as contas do mês pagas'}</span>
  ${(a => a ? `<div class="acum"><span>Saldo acumulado<br><small>soma das sobras de ${esc(curto(a.ini).toLowerCase())}/${a.ini.slice(2, 4)} até ${esc(curto(M).toLowerCase())}/${M.slice(2, 4)}</small></span><b>${brl(a.v)}</b></div>` : '')(saldoAcum())}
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
  if (a === 'zero') { gravaAjustes({ ...D.ajustes, iniciado: true }); formCartao(); }
  if (a === 'sair') sb.auth.signOut().then(() => location.reload());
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
function aplicaTema() { const t = LS('tema') || 'auto'; if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; }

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
  $('#fEmail').onsubmit = async e => { e.preventDefault(); email = $('#email').value.trim(); $('#loginErr').textContent = '';
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href.split('#')[0] } });
    if (error) { $('#loginErr').textContent = 'Não deu para enviar o código: ' + error.message; return; }
    $('#fEmail').hidden = true; $('#fCodigo').hidden = false; $('#codMsg').textContent = `Enviamos um link de acesso para ${email}. Abra o e-mail neste aparelho e toque em "Log In". Se o e-mail trouxer um código, digite abaixo.`; $('#codigo').focus(); };
  $('#fCodigo').onsubmit = async e => { e.preventDefault(); const { data: d, error } = await sb.auth.verifyOtp({ email, token: $('#codigo').value.trim(), type: 'email' });
    if (error) { $('#loginErr').textContent = 'Código inválido ou vencido. Peça outro.'; return; } user = d.user; LS('ultimoUsuario', { id: user.id, email: user.email }); entra(); };
  $('#trocaEmail').onclick = () => { $('#fEmail').hidden = false; $('#fCodigo').hidden = true; };
})();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
