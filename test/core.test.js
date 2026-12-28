// Testes do núcleo (node --test). Valores de saída dependem das premissas ilustrativas do demonstrador.
const test = require('node:test'), assert = require('node:assert/strict'), { createHash } = require('node:crypto');
const J = require('../jornada_core.js');
const sha = async t => createHash('sha256').update(t).digest('hex');
const dolphin = J.MODELOS.find(m => m.id === 'dolphin');

test('triagem em três rotas', () => {
  assert.equal(J.rotear({ soh: 90 }).rota, 'REMANUFATURA');
  assert.equal(J.rotear({ soh: 85 }).rota, 'REMANUFATURA');
  assert.equal(J.rotear({ soh: 90, falhaLocalizada: false }).rota, 'MANTER_NO_VEICULO');
  assert.equal(J.rotear({ soh: 76 }).rota, 'SEGUNDA_VIDA');
  assert.equal(J.rotear({ soh: 65 }).rota, 'SEGUNDA_VIDA');
  assert.deepEqual(J.rotear({ soh: 64 }), { rota: 'RECICLAGEM', motivo: 'SOH_ABAIXO_DO_LIMITE' });
  assert.equal(J.rotear({ soh: 76, danoEstrutural: true }).motivo, 'DANO_ESTRUTURAL');
  assert.equal(J.rotear({ soh: 76, excursoesTermicas: 5 }).motivo, 'HISTORICO_TERMICO_CRITICO');
  assert.equal(J.rotear({ soh: 76, excursoesTermicas: 4 }).rota, 'SEGUNDA_VIDA');
  assert.equal(J.rotear({ soh: 76, termicoAprovado: false }).motivo, 'ESTABILIDADE_TERMICA_REPROVADA');
});

test('duração da 2ª vida responde ao perfil, nas faixas do plano', () => {
  const v = id => J.vidaSegunda(id, 'LFP', 76).anos;
  assert.ok(v('BACKUP') >= 7 && v('BACKUP') <= 8, 'backup 7–8 anos');
  assert.ok(v('PEAK') >= 3 && v('PEAK') <= 5, 'peak shaving 3–5 anos');
  assert.ok(v('PEAK') < v('SOLAR') && v('SOLAR') < v('BACKUP'));
  assert.equal(J.vidaSegunda('BACKUP', 'LFP', 76).limitadoPor, 'CALENDARIO');
  assert.equal(J.vidaSegunda('PEAK', 'LFP', 76).limitadoPor, 'CICLOS');
  assert.ok(J.vidaSegunda('SOLAR', 'LFP', 66).anos < J.vidaSegunda('SOLAR', 'LFP', 80).anos, 'saúde menor, vida menor');
  assert.ok(J.vidaSegunda('PEAK', 'NMC', 76).anos <= J.vidaSegunda('PEAK', 'LFP', 76).anos);
});

test('viabilidade: custo de reuso contra pack novo e teto', () => {
  const v = J.viabilidade('SOLAR', { quimica: 'LFP', kwh: dolphin.kwh, soh: 76.4 });
  assert.ok(Math.abs(v.kwhUtil - 46.2) < 0.01); // 60,48 × 76,4% (mesmo valor do exemplo do passaporte)
  assert.ok(v.razaoPct > 0 && v.razaoPct < 100);
  assert.equal(v.passaNoTeto, v.razaoPct < 60);
  const pior = J.viabilidade('SOLAR', { quimica: 'LFP', kwh: dolphin.kwh, soh: 66 });
  assert.ok(pior.razaoPct > v.razaoPct, 'menos saúde, reuso proporcionalmente mais caro');
  const caro = J.ecoPadrao(); caro.custoBmsInversor = 900;
  assert.equal(J.viabilidade('SOLAR', { quimica: 'LFP', kwh: dolphin.kwh, soh: 76 }, caro).passaNoTeto, false);
});

test('decidir: teto de custo manda para reciclagem', () => {
  const p = { soh: 76, quimica: 'LFP', kwh: dolphin.kwh };
  assert.equal(J.decidir(p, 'SOLAR').rota, 'SEGUNDA_VIDA');
  const caro = J.ecoPadrao(); caro.custoBmsInversor = 900;
  const d = J.decidir(p, 'SOLAR', caro);
  assert.equal(d.rota, 'RECICLAGEM'); assert.equal(d.motivo, 'CUSTO_ACIMA_DO_TETO');
  assert.equal(J.decidir({ soh: 90, quimica: 'LFP', kwh: 50 }, 'SOLAR').rota, 'REMANUFATURA');
  assert.equal(J.decidir({ massa: 400, soh: 76, quimica: 'LFP' }, 'SOLAR').viab.kwhUtil, J.r3(400 * 135 / 1000 * 0.76));
});

test('marco de 2034: base sem crédito e cenário condicional limitado ao teto', () => {
  const viab = { receita: 1600, retrofit: 1300 };
  const base = J.balanco2034(2034, 1, 403, null, viab);
  assert.equal(base.caso, 'DILEMA'); assert.equal(base.credito, 0);
  assert.equal(base.perda, 0); assert.equal(base.liquido, 300);
  assert.equal(base.veredito, 'ESTENDER');

  const eco = { ...J.ecoPadrao(), pctCredito: 0.2 };
  const cenario = J.balanco2034(2034, 1, 403, eco, viab);
  assert.ok(Math.abs(cenario.perda - 483.6) < 1e-9);
  assert.equal(cenario.veredito, 'RECICLAR_PELO_INCENTIVO');
  assert.equal(J.balanco2034(2033, 1, 403, eco, viab).caso, 'DENTRO_DA_JANELA');
  assert.equal(J.balanco2034(2033, 1, 403, eco, viab).perda, 0);
  assert.equal(J.balanco2034(2035, 1, 403, eco, viab).credito, 0);
  assert.equal(J.balanco2034(2035, 1, 403, eco, viab).caso, 'FORA_DA_JANELA');
  assert.equal(J.balanco2034(2034, 2, 403, { ...eco, pctCredito: 0.5 }, viab).taxa, 0.2);
  assert.equal(J.balanco2034(2034, 2, 403, { ...eco, pctCredito: -0.1 }, viab).taxa, 0);
});

test('veredito do dilema: LFP tende a compensar estender; incentivo enorme inverte', () => {
  const v = J.viabilidade('SOLAR', { quimica: 'LFP', kwh: dolphin.kwh, soh: 76 });
  assert.equal(J.balanco2034(2032, 5, 403, null, v).veredito, 'ESTENDER');
  const eco = J.ecoPadrao(); eco.custoReciclagemKg = 1e6; eco.pctCredito = 0.2;
  assert.equal(J.balanco2034(2032, 5, 403, eco, v).veredito, 'RECICLAR_PELO_INCENTIVO');
  const semValor = J.ecoPadrao(); semValor.valor.SOLAR = { energia: 0, potencia: 0 };
  const v0 = J.viabilidade('SOLAR', { quimica: 'LFP', kwh: dolphin.kwh, soh: 76 }, semValor);
  assert.equal(J.balanco2034(2032, 5, 403, semValor, v0).veredito, 'NAO_COMPENSA');
});

test('passaporte: hash encadeado, verificável e sensível a adulteração', async () => {
  const viab = J.viabilidade('SOLAR', { quimica: 'LFP', kwh: dolphin.kwh, soh: 76.4 });
  const d = { ano: 2035, numero: 849, quimica: 'LFP', kwh: dolphin.kwh, massa: J.massaEstimada(dolphin), origem: 'Hatch Elétrico Médio - Lote 2026', anosNoVeiculo: 9.5, efc: 1420, soh: 76.4,
    dispersaoMv: 18, excursoes: 2, fastPct: 22, rota: 'SEGUNDA_VIDA', perfil: 'SOLAR', viab, fimPrevisto: 2041, prev: 'GENESIS' };
  const p = await J.passaporte(d, sha);
  assert.equal(p.passport_id, 'BTR-2035-BR-000849');
  assert.equal(p.asset_identity.pack_mass_kg, 403);
  assert.equal(p.second_life_assessment.assigned_tier, 'SECOND_LIFE_STATIONARY');
  assert.equal(p.second_life_assessment.recommended_duty_profile, 'SOLAR_TIME_SHIFTING');
  assert.equal(p.second_life_assessment.derated_usable_capacity_kwh, 46.2);
  assert.equal(p.circularity_record.tax_credit_window_eligible, false);
  assert.equal(p.circularity_record.cdf_status, 'PENDING_END_OF_SECOND_LIFE');
  assert.equal((await J.verificarPassaporte(p, sha)).ok, true);
  const ruim = JSON.parse(JSON.stringify(p)); ruim.second_life_assessment.derated_usable_capacity_kwh = 55;
  assert.equal((await J.verificarPassaporte(ruim, sha)).ok, false);
  const p2 = await J.passaporte({ ...d, prev: p.current_event_hash }, sha);
  assert.equal(p2.prev_event_hash, p.current_event_hash); assert.notEqual(p2.current_event_hash, p.current_event_hash);
  const rec = await J.passaporte({ ...d, rota: 'RECICLAGEM', viab: null, fimPrevisto: 2035 }, sha);
  assert.equal(rec.circularity_record.avoided_co2e_kg_estimated, 0);
  assert.equal(rec.circularity_record.tax_credit_window_eligible, false);
});

test('regras antigas seguem valendo', () => {
  assert.equal(J.triagem(70, 70), 'SEGUNDA_VIDA'); assert.equal(J.triagem(69, 70), 'RECICLAGEM');
  const b = J.balanco([{ quimica: 'LFP', massa: 400 }], 400, J.PARAMS); assert.equal(b.elementos.Ni, 0);
});

test('catálogo: todo modelo tem química, capacidade e fonte', () => {
  assert.ok(J.CATALOGO.length >= 8);
  for (const m of J.CATALOGO) { assert.ok(['LFP', 'NMC'].includes(m.quimica), m.id); assert.ok(m.kwh > 20 && m.kwh < 120, m.id); assert.ok(m.fonte, m.id); assert.ok(J.massaDoModelo(m) > 150, m.id); }
  assert.equal(new Set(J.CATALOGO.map(m => m.id)).size, J.CATALOGO.length);
});

test('BMS: backup e peak shaving exigem leitura por célula; solar aceita por módulo; falha pede troca', () => {
  const parcial = { estado: 'PARCIAL', aberto: true };
  assert.equal(J.compatibilidadeBms('SOLAR', parcial).veredito, 'ORIGINAL');
  assert.equal(J.compatibilidadeBms('BACKUP', parcial).veredito, 'TROCAR');
  assert.equal(J.compatibilidadeBms('PEAK', parcial).veredito, 'TROCAR');
  assert.equal(J.compatibilidadeBms('SOLAR', { estado: 'FALHA', aberto: true }).veredito, 'TROCAR');
  assert.equal(J.compatibilidadeBms('SOLAR', { estado: 'OK', aberto: false }).veredito, 'TROCAR');
  assert.equal(J.compatibilidadeBms('BACKUP', { estado: 'OK', aberto: true }).veredito, 'ORIGINAL');
});

test('avaliar: destino segue a saúde, o histórico e o custo', () => {
  const base = { quimica: 'LFP', kwh: 60.48, retirada: 2030, bms: { estado: 'OK', aberto: true } };
  assert.equal(J.avaliar({ ...base, soh: 90 }).destino, 'MANTER_NO_VEICULO');
  assert.equal(J.avaliar({ ...base, soh: 90, falhaLocalizada: true }).destino, 'REMANUFATURA');
  const sv = J.avaliar({ ...base, soh: 72 });
  assert.equal(sv.destino, 'SEGUNDA_VIDA'); assert.ok(sv.perfil && sv.co2eEvitadoKg > 0);
  const rec = J.avaliar({ ...base, soh: 50 });
  assert.equal(rec.destino, 'RECICLAGEM'); assert.equal(rec.perfil, null); assert.ok(rec.reciclagem.massaNegraKg > 0);
  assert.equal(J.avaliar({ ...base, soh: 72, danoEstrutural: true }).destino, 'RECICLAGEM');
  assert.equal(J.avaliar({ ...base, soh: 72, excursoesTermicas: 6 }).motivo, 'HISTORICO_TERMICO_CRITICO');
});

test('avaliar: BMS original aproveitável barateia o reuso; BMS com falha encarece', () => {
  const base = { quimica: 'LFP', kwh: 60.48, retirada: 2030, soh: 72 };
  const ok = J.avaliar({ ...base, bms: { estado: 'OK', aberto: true } }), ruim = J.avaliar({ ...base, bms: { estado: 'FALHA', aberto: true } });
  const liq = (a, id) => a.perfis.find(p => p.id === id).bal.liquido;
  assert.ok(liq(ok, 'BACKUP') > liq(ruim, 'BACKUP'));
  assert.equal(ruim.perfis.every(p => p.bms.veredito === 'TROCAR'), true);
});

test('avaliação do lote de exemplo não presume crédito fiscal de reciclagem', () => {
  const bateria = { quimica: 'LFP', kwh: 50, massa: 403, soh: 55, retirada: 2034 };
  const eco = { ...J.ecoPadrao(), pctCredito: 0.2 };
  assert.equal(J.avaliar(bateria).reciclagem.credito, 0);
  assert.ok(Math.abs(J.avaliar(bateria, eco).reciclagem.credito - 483.6) < 1e-9);
  assert.equal(J.avaliar({ ...bateria, retirada: 2035 }, eco).reciclagem.credito, 0);
});

test('o passaporte não apresenta certificação, equivalência nem laboratório acreditado', async () => {
  const p = await J.passaporte({ ano: 2034, quimica: 'LFP', kwh: 50, massa: 403, soh: 76, rota: 'SEGUNDA_VIDA', perfil: 'SOLAR', viab: J.viabilidade('SOLAR', { quimica: 'LFP', kwh: 50, soh: 76 }), prev: 'GENESIS' }, sha);
  assert.doesNotMatch(JSON.stringify(p), /certific|EQUIV|accredit|compliance|ABNT/i);
  assert.match(p.second_life_assessment.referencias_normativas[0], /referência técnica de desenho; atendimento não avaliado/);
});

const HIST = { formato: 'historico-bateria', versao: 1, gerado_em: '2026-12-28T15:03:21.206Z', veiculo: { codigo: 'C01', marca: 'BYD', modelo: 'Dolphin Mini', versao: 'GS', ano_modelo: 2025 },
  bateria: { quimica: 'LFP', capacidade_nominal_kwh: 38.88 }, saude_estimada: { percentual: 96.8, p10: 95.4, p90: 97.5, capacidade_kwh: 37.65 }, tendencia: null,
  referencia_independente: { data: '2026-12-05', capacidade_kwh: 37.93, percentual: 97.6 }, evidencias: { recargas_validas: 21, metodo_validado: false } };
const ler = m => J.lerHistorico(JSON.stringify({ ...HIST, ...m }));

test('histórico de bateria: lê o arquivo e alimenta a avaliação', () => {
  const q = ler({});
  assert.deepEqual([q.codigo, q.marca, q.modelo, q.ano, q.kwh, q.recargas, q.validado, q.geradoEm], ['C01', 'BYD', 'Dolphin Mini GS', 2025, 38.88, 21, false, '2026-12-28']);
  assert.deepEqual(q.saude, { valor: 96.8, usada: 96.8, fonte: 'estimativa', faixa: [95.4, 97.5], data: null });
  assert.equal(J.avaliar({ quimica: q.quimica, kwh: q.kwh, soh: q.saude.usada, retirada: 2033 }).destino, 'MANTER_NO_VEICULO');
});

test('histórico de bateria: sem resultado não inventa saúde; acima de 100% o cálculo usa 100%', () => {
  assert.equal(ler({ saude_estimada: null, referencia_independente: null }).saude, null);
  assert.deepEqual(ler({ saude_estimada: null }).saude, { valor: 97.6, usada: 97.6, fonte: 'referencia', faixa: null, data: '2026-12-05' });
  const s = ler({ saude_estimada: { percentual: 101.2 } }).saude; assert.equal(s.valor, 101.2); assert.equal(s.usada, 100);
});

test('histórico de bateria: recusa arquivo estranho e tira HTML dos textos', () => {
  for (const t of ['', 'x', 'null', '[]', '{}', '"a"']) assert.throws(() => J.lerHistorico(t), /arquivo/);
  assert.throws(() => ler({ versao: 2 }), /versão/); assert.throws(() => ler({ bateria: null }), /química/);
  assert.throws(() => ler({ bateria: { quimica: 'LFP', capacidade_nominal_kwh: '38' } }), /capacidade/);
  for (const percentual of [null, '96', 0, 500]) assert.throws(() => ler({ saude_estimada: { percentual } }), /fora do esperado/);
  const q = ler({ veiculo: { codigo: '<img src=x onerror=alert(1)>', marca: '"><script>', modelo: { a: 1 }, versao: '&lt;', ano_modelo: '2025' }, gerado_em: '<b>', evidencias: { recargas_validas: '<i>' } });
  assert.doesNotMatch(JSON.stringify([q.codigo, q.marca, q.modelo]).replace(/^\[|\]$/g, ''), /[<>&=()]/);
  assert.deepEqual([q.ano, q.geradoEm, q.recargas], [null, null, null]);
});
