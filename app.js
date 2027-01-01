const KEY = 'dbf3d';
const $ = s => document.querySelector(s);
const brl = v => (v || 0).toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
const num = v => Math.max(0, parseFloat(v) || 0);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset()*6e4).toISOString().slice(0,10); };
const br = d => String(d).split('-').reverse().join('/');

const TOGGLES = {material:'Material', energy:'Energia elétrica', wear:'Desgaste da máquina', maint:'Manutenção', labor:'Mão de obra', fail:'Margem para falhas', pack:'Embalagem', extra:'Extras', ship:'Frete', fee:'Taxa de cartão ou marketplace', tax:'Imposto', profit:'Lucro', discount:'Desconto'};
const CONFIG = {business:['Nome da empresa','DBF 3D'], phone:['Seu WhatsApp',''], kwh:['Preço do kWh (R$)',0.95], labor:['Hora de trabalho (R$)',20], fail:['Falhas (%)',10], profit:['Lucro padrão (%)',100], fee:['Taxa de venda (%)',5], tax:['Imposto (%)',0], valid:['Validade do orçamento (dias)',7], PLA:['PLA (R$/kg)',100], PETG:['PETG (R$/kg)',110], ABS:['ABS (R$/kg)',95], TPU:['TPU (R$/kg)',160], Resina:['Resina (R$/kg)',180]};
const MATERIALS = ['PLA','PETG','ABS','TPU','Resina'];

const PRESETS = [
  {id:'p3', name:'Bambu Lab A1 Mini', watts:80, price:2800, life:6000, maint:0.35},
  {id:'p2', name:'Bambu Lab A1', watts:100, price:4000, life:6000, maint:0.4},
  {id:'p4', name:'Bambu Lab P1S', watts:140, price:6500, life:8000, maint:0.5},
  {id:'p5', name:'Bambu Lab P2S', watts:160, price:7500, life:8000, maint:0.5},
  {id:'p1', name:'Creality Ender 3', watts:120, price:1200, life:5000, maint:0.3},
  {id:'p6', name:'Creality Ender-3 V3 SE', watts:110, price:1600, life:5000, maint:0.3},
  {id:'p7', name:'Creality Ender-3 V3 KE', watts:130, price:2100, life:5000, maint:0.35},
  {id:'p8', name:'Creality K1C', watts:180, price:4500, life:6000, maint:0.45},
  {id:'p9', name:'Creality K2 Plus', watts:300, price:11000, life:8000, maint:0.7},
  {id:'p10', name:'Elegoo Neptune 4 Pro', watts:150, price:2300, life:5000, maint:0.35},
  {id:'p11', name:'Elegoo Centauri Carbon', watts:180, price:3500, life:6000, maint:0.4},
  {id:'p12', name:'Anycubic Kobra 3', watts:130, price:2800, life:5000, maint:0.35},
  {id:'p13', name:'Prusa MK4S', watts:120, price:8000, life:10000, maint:0.4},
  {id:'p14', name:'Elegoo Mars 5 Ultra (resina)', watts:50, price:2500, life:2000, maint:0.8},
  {id:'p15', name:'Anycubic Photon Mono M7 (resina)', watts:80, price:3200, life:2000, maint:0.9},
];
function defaults() {
  return {
    config: Object.fromEntries(Object.entries(CONFIG).map(([k,v]) => [k, v[1]])),
    toggles: Object.fromEntries(Object.keys(TOGGLES).map(k => [k, true])),
    dark: false,
    printers: PRESETS.map(p => ({...p})), presets: 1,
    quotes: [], sales: []
  };
}
function merge(saved) {
  const d = defaults();
  if (!saved.presets && saved.printers) {
    const names = new Set(saved.printers.map(p => p.name));
    const ids = new Set(saved.printers.map(p => p.id));
    saved.printers = [...saved.printers, ...PRESETS.filter(p => !names.has(p.name) && !ids.has(p.id))];
    saved.presets = 1;
  }
  return {...d, ...saved, config:{...d.config, ...saved.config}, toggles:{...d.toggles, ...saved.toggles}};
}
let db = defaults();
try { const s = localStorage.getItem(KEY); if (s) db = merge(JSON.parse(s)); }
catch { alert('Não foi possível ler os dados salvos.'); }

function store() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch { toast('Erro: o navegador não salvou os dados'); }
}
function toast(msg) {
  $('#toast').textContent = msg; $('#toast').className = 'on';
  setTimeout(() => $('#toast').className = '', 2500);
}
const form = $('#form');
const data = () => Object.fromEntries(new FormData(form));

function calc() {
  const f = data(), c = db.config, on = db.toggles;
  const p = db.printers.find(x => x.id === f.printer) || {};
  const qty = Math.max(1, Math.round(num(f.qty)));
  const hours = (num(f.hours) + num(f.mins)/60) * qty;
  const use = (k, v) => on[k] ? v : 0;
  const parts = {
    material: use('material', num(f.grams) * qty / 1000 * num(c[f.material])),
    energy: use('energy', num(p.watts) / 1000 * hours * num(c.kwh)),
    wear: use('wear', num(p.price) / (num(p.life) || 1) * hours),
    maint: use('maint', num(p.maint) * hours),
    labor: use('labor', num(f.work) * qty / 60 * num(c.labor))
  };
  let cost = Object.values(parts).reduce((a,b) => a+b, 0);
  parts.fail = use('fail', cost * num(c.fail) / 100);
  parts.pack = use('pack', num(f.pack));
  parts.extra = use('extra', num(f.extra));
  cost += parts.fail + parts.pack + parts.extra;
  const ship = use('ship', num(f.ship));
  const markup = cost * use('profit', num(f.profit)) / 100;
  const discount = (cost + markup) * use('discount', Math.min(100, num(f.discount))) / 100;
  const rate = (use('fee', num(c.fee)) + use('tax', num(c.tax))) / 100;
  const valid = rate < 1;
  const total = valid ? Math.round((cost + markup - discount + ship) / (1 - rate) * 100) / 100 : 0;
  const fees = total * (valid ? rate : 0);
  return {parts, cost, ship, discount, fees, total, unit: total/qty, gain: total - fees - cost - ship, qty, valid, printer: p.name || ''};
}

function render() {
  const r = calc();
  bar();
  const row = (a,b) => `<div class="row"><span>${a}</span><b>${brl(b)}</b></div>`;
  $('#result').innerHTML = !r.valid ? '<b>Taxa + imposto precisa ser menor que 100%.</b>' :
    `<div>Preço de venda</div><div class="price">${brl(r.total)}</div>${row('Por unidade', r.unit)}
    ${Object.entries(r.parts).filter(([k]) => db.toggles[k]).map(([k,v]) => row(TOGGLES[k], v)).join('')}
    ${row('Custo de produção', r.cost)}${row('Frete', r.ship)}${row('Desconto', r.discount)}${row('Taxas e impostos', r.fees)}${row(r.gain < 0 ? 'Prejuízo' : 'Lucro líquido', r.gain)}`;
}

const bar = () => $('#bar').textContent = 'Total: ' + brl(calc().total) + '  (ver detalhes)';
function shareText(q) {
  const limit = new Date(q.date + 'T12:00'); limit.setDate(limit.getDate() + num(db.config.valid));
  return `*${db.config.business}* - Orçamento\nCliente: ${q.client || '-'}\nPeça: ${q.piece}\nQuantidade: ${q.qty}\nMaterial: ${q.material}\n*Total: ${brl(q.total)}*\nVálido até ${limit.toLocaleDateString('pt-BR')}` + (db.config.phone ? `\nContato: ${db.config.phone}` : '');
}

function lists() {
  const term = $('#search').value.toLowerCase();
  const btn = (act,id,label) => `<button data-act="${act}" data-id="${esc(id)}">${label}</button>`;
  $('#quoteList').innerHTML = db.quotes.filter(q => (q.client+' '+q.piece).toLowerCase().includes(term)).map(q =>
    `<li><b>${esc(q.piece)}</b> (${esc(q.qty)} un.) ${esc(q.client)}<br>${br(esc(q.date))}, ${esc(q.printer)}: <b>${brl(q.total)}</b><br>
    ${btn('share',q.id,'Compartilhar')}${btn('wa',q.id,'WhatsApp')}${btn('copy',q.id,'Copiar')}${btn('sell',q.id,q.sold?'Vendido ✓':'Marcar como vendido')}${btn('delQ',q.id,'Excluir')}</li>`).join('') || '<li>Nenhum orçamento. Faça um na aba Calcular.</li>';
  const m = $('#month').value;
  const sales = db.sales.filter(s => !m || s.saleDate.startsWith(m));
  const sum = k => sales.reduce((a,s) => a + num(s[k]), 0);
  const gain = sales.reduce((a,s) => a + Number(s.gain || 0), 0);
  $('#totals').innerHTML = `<div class="price">${brl(sum('total'))}</div>${sales.length} venda(s), lucro líquido de <b>${brl(gain)}</b>, ${sum('qty')} peça(s)`;
  $('#saleList').innerHTML = sales.map(s => `<li><b>${esc(s.piece)}</b> ${esc(s.client)}<br>${br(esc(s.saleDate))}: <b>${brl(s.total)}</b> (lucro ${brl(s.gain)})<br>${btn('delS',s.id,'Excluir venda')}</li>`).join('') || '<li>Nenhuma venda neste período.</li>';
  $('#printerList').innerHTML = db.printers.map(p => `<li><b>${esc(p.name)}</b><br>${esc(p.watts)} W, ${brl(+p.price)}<br>${btn('editP',p.id,'Editar')}${btn('delP',p.id,'Excluir')}</li>`).join('');
}

function setup() {
  const sel = form.printer.value;
  form.printer.innerHTML = db.printers.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
  if (db.printers.some(p => p.id === sel)) form.printer.value = sel;
  $('#configForm').innerHTML = Object.entries(CONFIG).map(([k,[label]]) =>
    `<label>${label}<input name="${k}" value="${esc(db.config[k])}" ${['business','phone'].includes(k) ? '' : 'type="number" min="0" step="any"'}></label>`).join('') +
    `<label class="check"><input type="checkbox" name="dark" ${db.dark?'checked':''}>Modo escuro</label>`;
  document.body.classList.toggle('dark', db.dark);
  render(); lists();
}

const actions = {
  share: async q => {
    if (!navigator.share) return actions.copy(q);
    try { await navigator.share({text: shareText(q)}); } catch {}
  },
  wa: q => open('https://wa.me/?text=' + encodeURIComponent(shareText(q)), '_blank'),
  copy: async q => {
    try { await navigator.clipboard.writeText(shareText(q)); toast('Orçamento copiado'); }
    catch { prompt('Copie o orçamento:', shareText(q)); }
  },
  sell: q => {
    if (q.sold) return toast('Este orçamento já foi vendido');
    q.sold = true; db.sales.unshift({...q, saleDate: today()}); toast('Venda registrada');
  },
  delQ: q => { if (confirm('Excluir este orçamento?')) db.quotes = db.quotes.filter(x => x !== q); },
  delS: s => {
    if (!confirm('Excluir esta venda?')) return;
    db.sales = db.sales.filter(x => x !== s);
    const q = db.quotes.find(x => x.id === s.id); if (q) q.sold = false;
  },
  editP: p => { for (const k in p) if ($('#printerForm').elements[k]) $('#printerForm').elements[k].value = p[k]; scrollTo(0,0); },
  delP: p => {
    if (db.printers.length === 1) return toast('Mantenha pelo menos uma impressora');
    if (confirm('Excluir esta impressora?')) db.printers = db.printers.filter(x => x !== p);
  }
};

function tab(id) {
  document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === id));
  $('#bar').hidden = id !== 'calc';
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === id));
}
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) return tab(b.dataset.tab);
  const act = b.dataset.act; if (!act) return;
  const from = act === 'delS' ? db.sales : act.endsWith('P') ? db.printers : db.quotes;
  const item = from.find(x => x.id === b.dataset.id);
  if (item) { await actions[act](item); store(); setup(); }
});

function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text])); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$('#save').onclick = () => {
  if (!form.reportValidity()) return;
  const f = data(), r = calc();
  if (!r.valid || r.total <= 0) return toast('Confira os valores antes de salvar');
  db.quotes.unshift({id:uid(), date:today(), client:f.client, piece:f.piece, material:f.material, qty:r.qty, printer:r.printer, total:r.total, gain:r.gain, sold:false});
  store(); lists(); toast('Orçamento salvo');
};
form.addEventListener('input', render);
form.addEventListener('invalid', e => e.target.closest('details')?.setAttribute('open', ''), true);
form.addEventListener('submit', e => e.preventDefault());
$('#toggles').addEventListener('change', e => { db.toggles[e.target.name.slice(2)] = e.target.checked; store(); render(); });
$('#configForm').addEventListener('change', e => {
  const {name, value, checked} = e.target;
  if (name === 'dark') db.dark = checked; else db.config[name] = value;
  if (name === 'profit') form.profit.value = value;
  document.body.classList.toggle('dark', db.dark); store(); render(); lists();
});
$('#configForm').onsubmit = e => e.preventDefault();
$('#printerForm').onsubmit = e => {
  e.preventDefault();
  const p = Object.fromEntries(new FormData(e.target));
  const i = db.printers.findIndex(x => x.id === p.id);
  if (i >= 0) db.printers[i] = p; else db.printers.push({...p, id:uid()});
  e.target.reset(); e.target.elements.id.value = ''; store(); setup(); toast('Impressora salva');
};
$('#search').oninput = lists;
$('#month').onchange = lists;
$('#csv').onclick = () => {
  const cell = v => `"${String(v ?? '').replace(/^[=+@-]/, "'$&").replace(/"/g,'""')}"`;
  const dec = v => Number(v || 0).toFixed(2).replace('.', ',');
  const rows = [['Data','Cliente','Peça','Qtd','Total','Lucro'], ...db.sales.filter(s => s.saleDate.startsWith($('#month').value)).map(s => [br(s.saleDate), s.client, s.piece, s.qty, dec(s.total), dec(s.gain)])];
  download('vendas-dbf3d.csv', '\ufeff' + rows.map((r,i) => r.map((v,j) => i && j > 3 ? `"${v}"` : cell(v)).join(';')).join('\n'));
};
$('#export').onclick = () => download(`backup-dbf3d-${today()}.json`, JSON.stringify(db));
$('#import').onchange = async e => {
  try {
    const d = JSON.parse(await e.target.files[0].text());
    if (![d.quotes, d.sales, d.printers].every(Array.isArray)) throw 0;
    if (!confirm('Substituir todos os dados atuais pelo backup?')) return;
    db = merge(d); store(); setup(); toast('Backup restaurado');
  } catch { toast('Arquivo de backup inválido'); }
  e.target.value = '';
};

form.material.innerHTML = MATERIALS.map(m => `<option>${m}</option>`).join('');
$('#toggles').insertAdjacentHTML('beforeend', Object.entries(TOGGLES).map(([k,l]) => `<label class="check"><input type="checkbox" name="t_${k}" ${db.toggles[k]?'checked':''}>${l}</label>`).join(''));
form.profit.value = db.config.profit;
setup(); tab('calc');
