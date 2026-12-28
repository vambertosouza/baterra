// Lógica da demonstração "Jornada de uma bateria". Espelha as regras do banco (migrations IGT-BUM).
// Todos os percentuais e fatores são ILUSTRATIVOS (premissas do demonstrador), como no banco.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Jornada = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const ELEM = ['Li', 'Ni', 'Co', 'Mn', 'grafite'];
  const FRAC = {
    LFP: { Li: 0.040, Ni: 0, Co: 0, Mn: 0, grafite: 0.300 },
    NMC: { Li: 0.035, Ni: 0.180, Co: 0.070, Mn: 0.060, grafite: 0.300 },
    NCA: { Li: 0.035, Ni: 0.250, Co: 0.050, Mn: 0, grafite: 0.300 },
    LMO: { Li: 0.030, Ni: 0, Co: 0, Mn: 0.250, grafite: 0.300 },
  };
  const EF = { Li: 15.0, Ni: 13.0, Co: 8.0, Mn: 4.0, grafite: 5.0 }; // kg CO2e evitado por kg (ilustrativo)
  const PARAMS = { soh_min_segunda_vida: 65, soh_min_remanufatura: 85, teto_custo_pct: 60, limite_excursoes_termicas: 5, rendimento_massa_negra: 0.40, tolerancia_massa_mtr_pct: 5, exige_cdf: true };
  const r3 = x => Math.round((x + Number.EPSILON) * 1000) / 1000;

  function triagem(soh, limiar) { return soh >= limiar ? 'SEGUNDA_VIDA' : 'RECICLAGEM'; }

  // packs: [{quimica, massa}] que foram para reciclagem; mtrKg: peso declarado no manifesto
  function balanco(packs, mtrKg, params, negraMedida) {
    if (!packs.length) throw new Error('Lote sem packs');
    if (!(mtrKg > 0)) throw new Error('Lote sem MTR');
    const kgPacks = packs.reduce((a, p) => a + p.massa, 0);
    const negra = negraMedida != null ? negraMedida : r3(mtrKg * params.rendimento_massa_negra);
    const porQuimica = {};
    packs.forEach(p => { porQuimica[p.quimica] = (porQuimica[p.quimica] || 0) + p.massa; });
    const el = {}; let soma = 0;
    ELEM.forEach(e => {
      let m = 0;
      Object.keys(porQuimica).forEach(q => { m += negra * (porQuimica[q] / kgPacks) * FRAC[q][e]; });
      el[e] = r3(m); soma += el[e];
    });
    soma = r3(soma);
    if (soma > negra + 1e-9) throw new Error('Fechamento de massa violado');
    el.OUTROS = r3(r3(negra) - soma);
    const alerta = Math.abs(kgPacks - mtrKg) / mtrKg * 100 > params.tolerancia_massa_mtr_pct;
    return { negra: r3(negra), base: negraMedida != null ? 'MEDIDA' : 'ESTIMADA_POR_RENDIMENTO', elementos: el, kgPacks, mtrKg, alerta };
  }

  // Certificados simulados: o saldo de cada metal só pode ser reivindicado uma vez
  function saldo(bal, certs, elem) {
    const usado = certs.filter(c => c.elemento === elem && !c.cancelado).reduce((a, c) => a + c.massa, 0);
    return r3(bal.elementos[elem] - usado);
  }
  function emitir(bal, certs, elem, massa) {
    if (!ELEM.includes(elem)) throw new Error('Elemento inválido');
    const s = saldo(bal, certs, elem);
    if (massa > s + 1e-9) {
      const e = new Error('DUPLA_CONTAGEM'); e.saldo = s; e.pedido = massa; throw e;
    }
    return { elemento: elem, massa: r3(massa), co2e: r3(massa * EF[elem]), cancelado: false };
  }

  // Dossiê (mesmos 9 itens de fn_dossie)
  function dossie(s) {
    const { packs, mtr, bal, certs, params, origem } = s;
    const kgCert = certs.filter(c => !c.cancelado).reduce((a, c) => a + c.massa, 0);
    const it = (ordem, item, status, explicacao, detalhe) => ({ ordem, item, status, explicacao, detalhe });
    const out = [
      it(1, 'Baterias identificadas', packs.length ? 'OK' : 'PENDENTE',
        'Sabemos de quais baterias é este lote e de que tipo elas são.', packs.length + (packs.length === 1 ? ' bateria vinculada' : ' baterias vinculadas')),
      it(2, 'Manifesto de transporte (MTR)', mtr ? 'OK' : 'PENDENTE',
        'O papel que prova o peso e o caminho do material até a recicladora.', mtr ? 'manifesto emitido' : 'nenhum manifesto'),
      it(3, 'Comprovante de destinação (CDF)', !params.exige_cdf || (mtr && mtr.cdf) ? 'OK' : 'PENDENTE',
        'O comprovante de que o material foi mesmo reciclado.', !mtr ? 'sem manifesto' : (mtr.cdf ? 'comprovante informado' : 'manifesto sem comprovante')),
      it(4, 'Peso das baterias bate com o MTR', !bal ? 'PENDENTE' : (bal.alerta ? 'ALERTA' : 'OK'),
        'O peso somado das baterias deve ficar perto do peso do manifesto; diferença grande merece conferência.',
        !bal ? 'balanço ainda não calculado' : (bal.alerta ? 'diferença acima da tolerância da regra' : 'dentro da tolerância da regra')),
      it(5, 'Balanço dos metais calculado', bal ? 'OK' : 'PENDENTE',
        'Traduzimos o peso do manifesto em quanto de lítio, níquel, cobalto, manganês e grafite o lote contém.',
        bal ? 'calculado, com fechamento de massa' : 'aguardando cálculo'),
      it(6, 'Números baseados em medição real', 'ALERTA',
        'Hoje usamos percentuais de exemplo para os metais. Para valer como prova, precisam vir de análise real.', 'fatores ilustrativos em uso'),
      it(7, 'Dados de demonstração', origem === 'SINTETICO' ? 'ALERTA' : 'OK',
        'Dados sintéticos servem para demonstrar o fluxo; não valem como prova de nada.', 'selo do lote: ' + origem),
      it(8, 'Regra vigente', 'OK',
        'A regra usada precisa estar valendo hoje. As regras são configuráveis porque a regulamentação ainda está em definição.', 'BR_DEMO v1'),
      it(9, 'Carbono evitado já reivindicado', 'OK',
        'Quanto do material deste lote já foi usado em certificados simulados (cada quilo só pode valer uma vez).', r3(kgCert) + ' kg já reivindicados'),
    ];
    const resumo = out.some(i => i.status === 'PENDENTE') ? 'PENDENTE' : out.some(i => i.status === 'ALERTA') ? 'COM_ALERTAS' : 'PRONTO';
    return { itens: out, resumo };
  }

  // Cadeia de hash (SHA-256). `sha` = async (texto) => hex. Mesma ideia de fn_audit / fn_verificar_cadeia.
  function canon(o) {
    if (o === null || typeof o !== 'object') return JSON.stringify(o);
    if (Array.isArray(o)) return '[' + o.map(canon).join(',') + ']';
    return '{' + Object.keys(o).sort().map(k => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}';
  }
  const entrada = (prev, e) => [prev, e.tipo, e.registro, canon(e.dados), e.ts].join('|');
  async function anexar(cadeia, sha, tipo, registro, dados, ts) {
    const prev = cadeia.length ? cadeia[cadeia.length - 1].hash : 'GENESIS';
    const e = { n: cadeia.length + 1, tipo, registro, dados, ts: ts || new Date().toISOString(), prev };
    e.hash = await sha(entrada(prev, e));
    cadeia.push(e); return e;
  }
  async function verificar(cadeia, sha) {
    let esperado = 'GENESIS';
    for (let i = 0; i < cadeia.length; i++) {
      const e = cadeia[i];
      if (e.prev !== esperado || e.hash !== await sha(entrada(e.prev, e))) return { ok: false, total: i + 1, primeiroInvalido: e.n };
      esperado = e.hash;
    }
    return { ok: true, total: cadeia.length, primeiroInvalido: null };
  }

  // ---- Modelos de carro (química e capacidade com fonte; peso do pacote = ESTIMATIVA kWh ÷ densidade) ----
  // Fontes: BYD Dolphin Mini (BYD / carnewschina, Seagull 2026): LFP Blade, 30,1 e 38,9 kWh.
  //         BYD Dolphin (Wikipedia, BYD): LFP Blade, 44,9 e 60,48 kWh; densidade informada 140 e 150 Wh/kg (carnewschina).
  //         Volvo EX30 (Motor1/InsideEVs): 49 kWh LFP e 64 kWh NMC. Faixas de densidade por química: thechargeport (LFP 125–145, NMC 140–180 Wh/kg no pacote).
  const MODELOS = [
    { id: 'mini', nome: 'Compacto elétrico', quimica: 'LFP', kwh: 38.9, dens: 135, densFonte: 'estimativa genérica (LFP, 125–145 Wh/kg no pacote)' },
    { id: 'dolphin', nome: 'Hatch elétrico médio', quimica: 'LFP', kwh: 60.48, dens: 150, densFonte: 'densidade informada em fonte pública (150 Wh/kg)' },
    { id: 'ex30lfp', nome: 'SUV compacto elétrico · LFP', quimica: 'LFP', kwh: 49, dens: 135, densFonte: 'estimativa genérica (LFP, 125–145 Wh/kg no pacote)' },
    { id: 'ex30nmc', nome: 'SUV compacto elétrico · NMC', quimica: 'NMC', kwh: 64, dens: 160, densFonte: 'estimativa genérica (NMC, 140–180 Wh/kg no pacote)' },
  ];
  const massaEstimada = m => Math.round(m.kwh * 1000 / m.dens);

  // ---- Linha do tempo (faixas do artigo: 8–12 anos no carro; +4–8 anos em segunda vida; janela do crédito até 2034) ----
  const JANELA_FIM = 2034;
  function linhaDoTempo(compra, anosCarro, anosSegunda) {
    const retirada = compra + anosCarro, fim = retirada + (anosSegunda || 0);
    return { compra, retirada, fim, segunda: anosSegunda > 0, anosCarro, anosSegunda: anosSegunda || 0,
      retiradaDentroJanela: retirada <= JANELA_FIM, reciclagemDentroJanela: fim <= JANELA_FIM, janelaFim: JANELA_FIM };
  }

  // ---- App do proprietário (SIMULAÇÃO) ----
  // A curva de saúde é só uma FORMA ILUSTRATIVA (100% -> 75% ao fim de `anosNoCarro`); o artigo não fixa percentuais por ano.
  // O limiar de alerta é configurável (convenção de troca no carro: 70–80%). A margem de "atenção" (5 pontos) é premissa do demonstrador.
  const MARGEM_ATENCAO = 5;
  function sohIlustrativo(anosDeUso, anosNoCarro) {
    const A = anosNoCarro || 10, t = Math.max(anosDeUso, 0) / A;
    return Math.max(0, Math.round(100 - 25 * Math.pow(t, 1.3)));
  }
  function estadoDoApp(soh, limiar) {
    if (soh <= limiar) return 'AVALIAR';
    if (soh <= limiar + MARGEM_ATENCAO) return 'ATENCAO';
    return 'EM_DIA';
  }
  // primeiro ano (passo de 0,5) em que a curva ilustrativa chega ao estado pedido
  function anoDoEstado(estado, limiar, anosNoCarro) {
    for (let a = 0; a <= 30; a += 0.5) if (estadoDoApp(sohIlustrativo(a, anosNoCarro), limiar) === estado) return a;
    return null;
  }
  // Selos de origem da leitura: confiança crescente. O diagnóstico no ponto de coleta é o que vale para a triagem.
  const FONTES_LEITURA = {
    AUTODECLARADA: { rotulo: 'Digitada pelo dono', nivel: 1, forma: 'circulo' },
    DONGLE: { rotulo: 'Lida por dongle ou app', nivel: 2, forma: 'quadrado' },
    MONTADORA: { rotulo: 'Enviada pela montadora', nivel: 3, forma: 'losango' },
    DIAGNOSTICO: { rotulo: 'Diagnóstico no ponto de coleta', nivel: 4, forma: 'triangulo' },
  };
  // Pontos só por ações verificadas. Enviar leitura NÃO dá ponto (evita estimular dado falso).
  const PONTOS = { DIAGNOSTICO: 50, ENTREGA_ACEITA: 100, LEITURA: 0 };
  const pontos = acoes => acoes.reduce((a, x) => a + (PONTOS[x] || 0), 0);
  // diferença entre a leitura do app e o diagnóstico: o diagnóstico prevalece
  const divergencia = (leitura, diag) => Math.abs(leitura - diag);
  // Transferência de dono em duas pontas (iniciada pelo atual, aceita pelo novo)
  const codigoTransferencia = n => 'TRF-' + (1000 + n * 7919 % 9000).toString(36).toUpperCase();

  // ---- Livro de custódia: ciclo fechado (SIMULAÇÃO do conceito) ----
  // Cada passagem de mãos tem duas pontas: ENTREGA (quem entrega) e ACEITE (quem recebe). Sem aceite = "em trânsito".
  const ATORES = ['FABRICANTE', 'MONTADORA', 'CONCESSIONARIA', 'DONO', 'COLETA', 'TRANSPORTADOR', 'RECICLADOR'];
  const NOME_ATOR = { FABRICANTE: 'Fabricante da bateria', MONTADORA: 'Montadora ou importadora', CONCESSIONARIA: 'Concessionária', DONO: 'Dono do carro', COLETA: 'Coleta e diagnóstico', TRANSPORTADOR: 'Transportador', RECICLADOR: 'Reciclador ou refinador', REGULADOR: 'Regulador', AUDITOR: 'Auditor', PUBLICO: 'Público (QR)' };
  const PASSOS = [
    { de: 'FABRICANTE', para: 'MONTADORA', doc: 'Nota fiscal de remessa' },
    { de: 'MONTADORA', para: 'CONCESSIONARIA', doc: 'Nota fiscal de remessa' },
    { de: 'CONCESSIONARIA', para: 'DONO', doc: 'Nota fiscal de venda' },
    { de: 'DONO', para: 'COLETA', doc: 'Termo de entrega' },
    { de: 'COLETA', para: 'TRANSPORTADOR', doc: 'MTR' },
    { de: 'TRANSPORTADOR', para: 'RECICLADOR', doc: 'MTR' },
    { de: 'RECICLADOR', para: 'FABRICANTE', doc: 'Declaração de conteúdo reciclado (simulada)' },
  ];
  const LACUNA_MAX_DIAS = 90; // "X dias": configurável; 90 é premissa do demonstrador
  const USO = (a, b) => a.tipo === 'ACEITE' && a.passo === 2 && b.tipo === 'ENTREGA' && b.passo === 3; // o tempo de uso no carro não conta como lacuna
  // evs: [{tipo:'FABRICADA'|'ENTREGA'|'ACEITE'|'BALANCO', passo, dia}] em ordem cronológica; p: {lacuna_max_dias, hoje}
  function estadoCiclo(evs, p) {
    const max = (p && p.lacuna_max_dias) || LACUNA_MAX_DIAS, hoje = p && p.hoje != null ? p.hoje : null;
    const ent = {}, ace = {}; let bal = null, fab = null;
    evs.forEach(e => { if (e.tipo === 'FABRICADA') fab = e; else if (e.tipo === 'ENTREGA') ent[e.passo] = e; else if (e.tipo === 'ACEITE') ace[e.passo] = e; else if (e.tipo === 'BALANCO') bal = e; });
    let prox = null, custodio = 'FABRICANTE', emTransito = false;
    if (!fab) prox = { acao: 'FABRICADA', passo: -1, resp: 'FABRICANTE' };
    else for (let k = 0; k < PASSOS.length; k++) {
      if (ace[k]) { custodio = PASSOS[k].para; continue; }
      if (k === 6 && !bal) prox = { acao: 'BALANCO', passo: 6, resp: 'RECICLADOR' };
      else if (!ent[k]) prox = { acao: 'ENTREGA', passo: k, resp: PASSOS[k].de };
      else { prox = { acao: 'ACEITE', passo: k, resp: PASSOS[k].para }; emTransito = true; }
      break;
    }
    const aceitos = PASSOS.filter((_, k) => ace[k]).length;
    const emUso = !!prox && prox.acao === 'ENTREGA' && prox.passo === 3;
    const lacunas = [];
    for (let i = 1; i < evs.length; i++) { const d = evs[i].dia - evs[i - 1].dia; if (!USO(evs[i - 1], evs[i]) && d > max) lacunas.push({ apos: i - 1, dias: d, aberta: false }); }
    if (hoje != null && prox && evs.length && !emUso) { const d = hoje - evs[evs.length - 1].dia; if (d > max) lacunas.push({ apos: evs.length - 1, dias: d, aberta: true }); }
    const completo = aceitos === PASSOS.length && !!bal;
    const fechado = completo && lacunas.length === 0;
    const status = fechado ? 'FECHADO' : completo ? 'ENCERRADO_COM_LACUNA' : lacunas.some(l => l.aberta) ? 'PARADO' : emTransito ? 'EM_TRANSITO' : emUso ? 'EM_USO' : 'EM_CURSO';
    return { custodio: completo ? 'FABRICANTE' : custodio, prox: completo ? null : prox, emTransito, emUso, aceitos, lacunas, fechado, status, ultimoDia: evs.length ? evs[evs.length - 1].dia : null };
  }
  // 12 baterias fictícias, cada uma parada num ponto diferente (dados sintéticos, só para mostrar os indicadores)
  const ESPECIFICACAO_FROTA = [
    { aceitos: 7, balanco: true }, { aceitos: 7, balanco: true }, { aceitos: 7, balanco: true }, { aceitos: 7, balanco: true }, { aceitos: 7, balanco: true },
    { aceitos: 7, balanco: true, lacunaApos: 5 },
    { aceitos: 4, entregaPendente: true, parado: 20 }, { aceitos: 3, parado: 2000 }, { aceitos: 4, parado: 130 },
    { aceitos: 5, entregaPendente: true, parado: 15 }, { aceitos: 6, parado: 40 }, { aceitos: 2, parado: 200 },
  ];
  function frotaSintetica() {
    return ESPECIFICACAO_FROTA.map((s, i) => {
      const evs = []; let dia = 0; const gap = 10; const add = (tipo, passo) => evs.push({ tipo, passo, dia });
      add('FABRICADA', -1);
      for (let k = 0; k < PASSOS.length; k++) {
        if (k === 6 && s.balanco) { dia += gap; add('BALANCO', 6); }
        if (k >= s.aceitos) { if (k === s.aceitos && s.entregaPendente) { dia += gap; add('ENTREGA', k); } break; }
        dia += k === 3 ? 3650 : s.lacunaApos === k ? 120 : gap; add('ENTREGA', k); dia += 2; add('ACEITE', k);
      }
      return { id: 'Bateria ' + String(i + 1).padStart(2, '0'), evs, hoje: dia + (s.parado || 0) };
    });
  }
  function indicadores(ciclos, p) {
    const porAtor = {}; ATORES.forEach(a => porAtor[a] = 0);
    const abertos = []; let fechados = 0, comLacuna = 0;
    const porStatus = {};
    ciclos.forEach(c => {
      const st = estadoCiclo(c.evs, { ...p, hoje: c.hoje }); porStatus[st.status] = (porStatus[st.status] || 0) + 1;
      if (st.fechado) { fechados++; return; }
      if (st.status === 'ENCERRADO_COM_LACUNA') comLacuna++;
      if (st.prox) porAtor[st.prox.resp]++;
      abertos.push({ id: c.id, status: st.status, resp: st.prox ? st.prox.resp : null, acao: st.prox ? st.prox.acao : null, custodio: st.custodio, parado: c.hoje - st.ultimoDia, lacunas: st.lacunas.length });
    });
    return { total: ciclos.length, fechados, pct: ciclos.length ? Math.round(100 * fechados / ciclos.length) : 0, comLacuna, porAtor, porStatus, abertos };
  }
  // O que cada papel enxerga: eventos em que foi parte e os vizinhos imediatos. Regulador e auditor veem tudo; o público não vê eventos.
  function visivelPara(evs, papel) {
    if (papel === 'REGULADOR' || papel === 'AUDITOR') return evs.slice();
    if (!ATORES.includes(papel)) return [];
    const ref = e => e.tipo === 'FABRICADA' ? -1 : e.passo;
    const meus = new Set(); if (papel === 'FABRICANTE') meus.add(-1);
    PASSOS.forEach((p, k) => { if (p.de === papel || p.para === papel) meus.add(k); }); if (papel === 'RECICLADOR') meus.add(6);
    return evs.filter(e => { const r = ref(e); return meus.has(r) || meus.has(r - 1) || meus.has(r + 1); });
  }
  // Página pública do QR: lista fechada de campos, sem nenhum dado pessoal nem do proprietário.
  function paginaPublica(modelo, st) {
    const ROT = { FECHADO: 'Ciclo fechado: material recuperado voltou ao fabricante', ENCERRADO_COM_LACUNA: 'Ciclo encerrado, com lacuna a explicar', PARADO: 'Parada há tempo demais em uma etapa', EM_TRANSITO: 'Em trânsito entre duas etapas', EM_USO: 'Em uso no carro', EM_CURSO: 'Em andamento' };
    return { modelo: modelo.nome, quimica: modelo.quimica, kwh: modelo.kwh, ciclo: st.fechado ? 'fechado' : 'aberto', etapa: ROT[st.status] + (st.fechado ? '' : '; com ' + NOME_ATOR[st.custodio].toLowerCase()), ondeLevar: ['Concessionária', 'Montadora ou importador', 'Hub de diagnóstico'], orientacao: 'Bateria danificada: não use nem desmonte. Leve a um ponto de coleta.' };
  }

  // ---- Segunda vida estacionária: triagem em três rotas, uso por perfil, viabilidade e o marco de 2034 ----
  // Regras do plano baseado no vídeo "Por que precisamos de baterias?". TODOS os números são premissas ILUSTRATIVAS do demonstrador,
  // a serem trocadas por dados de piloto. Exceções: prazo e teto do crédito, que vêm da Lei 15.506/2026 (arts. 17 e 18).
  const SOH_FIM_SEGUNDA = 60;                                        // saúde ao fim da 2ª vida (premissa)
  const ORCAMENTO_EFC = { LFP: 1500, NMC: 1200, NCA: 1200, LMO: 900 }; // ciclos equivalentes úteis entre 80% e 60% de saúde (premissa)
  const CALENDARIO_ANOS = { LFP: 8, NMC: 7, NCA: 7, LMO: 6 };       // teto por envelhecimento calendário (premissa)
  const DENS_GENERICA = { LFP: 135, NMC: 160, NCA: 160, LMO: 120 }; // Wh/kg no pacote, quando não há modelo escolhido
  const PERFIS = {
    SOLAR: { id: 'SOLAR', nome: 'Solar comercial / autoconsumo', curto: 'Solar / comércio', ciclosAno: 365, dod: 0.5, crate: 0.5, estresse: 1.0, duty: 'SOLAR_TIME_SHIFTING',
      desc: 'Um ciclo raso por dia (descarga de 40% a 60%): guarda a geração do dia e entrega no pico da noite.' },
    PEAK: { id: 'PEAK', nome: 'Peak shaving industrial / tarifário', curto: 'Peak shaving', ciclosAno: 300, dod: 0.8, crate: 0.8, estresse: 1.3, duty: 'PEAK_SHAVING',
      desc: 'Descargas curtas e fortes no horário de ponta (cerca de 3 h por dia), com taxa de potência alta. Desgasta mais.' },
    BACKUP: { id: 'BACKUP', nome: 'Backup / contingência', curto: 'Backup', ciclosAno: 12, dod: 0.8, crate: 0.5, estresse: 1.0, duty: 'BACKUP_CONTINGENCY',
      desc: 'Poucos ciclos completos por ano (hospitais, telecom, condomínios): o que vale é estar disponível e responder rápido.' },
  };
  const CREDITO_MAX = 0.20; // teto legal, não uma estimativa de concessão
  const taxaCredito = valor => Math.min(CREDITO_MAX, Math.max(0, Number(valor) || 0));
  const ECO_PADRAO = {
    custoRecond: 250,        // R$/kWh nominal: diagnóstico, desmontagem e reintegração
    custoBmsInversor: 350,   // R$/kWh nominal: BMS novo e inversor
    custoNovoKwh: 1400,      // R$/kWh útil: sistema estacionário LFP novo equivalente
    custoReciclagemKg: 6,    // R$/kg: dispêndio ilustrativo para o cenário condicional
    pctCredito: 0,           // cenário-base: nenhuma elegibilidade presumida
    fatorFabricacao: 60,     // kg CO2e por kWh de sistema novo que deixa de ser fabricado
    valor: { SOLAR: { energia: 900, potencia: 0 }, PEAK: { energia: 700, potencia: 350 }, BACKUP: { energia: 0, potencia: 450 } }, // R$/MWh e R$/kW·ano
  };
  const ecoPadrao = () => JSON.parse(JSON.stringify(ECO_PADRAO));
  const r1 = x => Math.round((x + Number.EPSILON) * 10) / 10;
  const kwhEstimado = p => p.kwh != null ? p.kwh : r3(p.massa * (DENS_GENERICA[p.quimica] || 135) / 1000);

  // Triagem técnica (porta de entrada da 2ª vida). p: { soh, danoEstrutural, excursoesTermicas, termicoAprovado, falhaLocalizada }
  function rotear(p, params) {
    const P = params || PARAMS;
    if (p.danoEstrutural) return { rota: 'RECICLAGEM', motivo: 'DANO_ESTRUTURAL' };
    if (p.excursoesTermicas != null && p.excursoesTermicas >= P.limite_excursoes_termicas) return { rota: 'RECICLAGEM', motivo: 'HISTORICO_TERMICO_CRITICO' };
    if (p.soh < P.soh_min_segunda_vida) return { rota: 'RECICLAGEM', motivo: 'SOH_ABAIXO_DO_LIMITE' };
    if (p.soh >= P.soh_min_remanufatura) return p.falhaLocalizada === false ? { rota: 'MANTER_NO_VEICULO', motivo: 'SEM_FALHA_LOCALIZADA' } : { rota: 'REMANUFATURA', motivo: 'SOH_ALTO_FALHA_LOCALIZADA' };
    if (p.termicoAprovado === false) return { rota: 'RECICLAGEM', motivo: 'ESTABILIDADE_TERMICA_REPROVADA' };
    return { rota: 'SEGUNDA_VIDA', motivo: 'SOH_INTERMEDIARIO' };
  }
  // Duração da 2ª vida: responde à severidade do uso (ciclos por ano, profundidade de descarga, taxa de potência) e à saúde de entrada.
  function vidaSegunda(perfil, quimica, soh) {
    const pf = typeof perfil === 'string' ? PERFIS[perfil] : perfil;
    const efcAno = pf.ciclosAno * pf.dod, efcEfetivo = efcAno * pf.estresse;
    const fator = Math.min(1.25, Math.max(0.25, (soh - SOH_FIM_SEGUNDA) / (80 - SOH_FIM_SEGUNDA)));
    const orcamento = (ORCAMENTO_EFC[quimica] || ORCAMENTO_EFC.LFP) * fator;
    const anosCiclos = orcamento / efcEfetivo, anosCalendario = CALENDARIO_ANOS[quimica] || 7;
    const anos = Math.max(0.5, Math.min(anosCalendario, anosCiclos));
    return { anos: r1(anos), anosCiclos: r1(anosCiclos), anosCalendario, efcAno: r1(efcAno), efcEfetivo: r1(efcEfetivo), limitadoPor: anosCiclos < anosCalendario ? 'CICLOS' : 'CALENDARIO', fracao: Math.min(1, anos / anosCiclos) };
  }
  // Custo de reuso contra pack novo equivalente, e o que a aplicação devolve. p: { quimica, kwh, soh }
  function viabilidade(perfilId, p, eco, params) {
    const E = eco || ecoPadrao(), P = params || PARAMS, pf = PERFIS[perfilId], v = vidaSegunda(perfilId, p.quimica, p.soh);
    const kwhUtil = r3(p.kwh * p.soh / 100), mwhAno = pf.ciclosAno * pf.dod * kwhUtil / 1000, kw = kwhUtil * pf.crate, val = E.valor[perfilId];
    const receitaAno = mwhAno * val.energia + kw * val.potencia;
    const sohFinal = p.soh - (p.soh - SOH_FIM_SEGUNDA) * v.fracao, fade = (p.soh + sohFinal) / (2 * p.soh);
    const receita = receitaAno * v.anos * fade;
    const custoRecond = E.custoRecond * p.kwh, custoBms = E.custoBmsInversor * p.kwh, retrofit = custoRecond + custoBms, novoEq = E.custoNovoKwh * kwhUtil;
    const razaoPct = novoEq > 0 ? retrofit / novoEq * 100 : Infinity;
    return { perfil: perfilId, kwhUtil, vida: v, mwhAno, kw, receitaAno, receita, sohFinal, custoRecond, custoBms, retrofit, novoEq, razaoPct, teto: P.teto_custo_pct, passaNoTeto: razaoPct < P.teto_custo_pct, operacional: receita - retrofit };
  }
  // Triagem completa: regra técnica e, para a 2ª vida, o teto de custo contra o pack novo.
  function decidir(p, perfilId, eco, params) {
    const r = rotear(p, params);
    if (r.rota !== 'SEGUNDA_VIDA') return { ...r, viab: null };
    const viab = viabilidade(perfilId, { quimica: p.quimica, kwh: kwhEstimado(p), soh: p.soh }, eco, params);
    return viab.passaNoTeto ? { ...r, viab } : { rota: 'RECICLAGEM', motivo: 'CUSTO_ACIMA_DO_TETO', viab };
  }
  // A data é uma condição do cenário, não prova de elegibilidade fiscal.
  function balanco2034(retirada, anosSegunda, massaKg, eco, viab) {
    const E = eco || ecoPadrao(), fim = retirada + Math.round(anosSegunda);
    const naJanela = retirada <= JANELA_FIM, cruzaJanela = naJanela && fim > JANELA_FIM;
    const taxa = taxaCredito(E.pctCredito), dispendio = E.custoReciclagemKg * massaKg;
    const credito = naJanela ? taxa * dispendio : 0, perda = cruzaJanela ? credito : 0;
    const operacional = viab.receita - viab.retrofit, liquido = operacional - perda;
    const veredito = liquido > 0 ? 'ESTENDER' : operacional > 0 ? 'RECICLAR_PELO_INCENTIVO' : 'NAO_COMPENSA';
    const caso = !naJanela ? 'FORA_DA_JANELA' : cruzaJanela ? 'DILEMA' : 'DENTRO_DA_JANELA';
    return { retirada, fim, naJanela, cruzaJanela, taxa, caso, dispendio, credito, perda, receita: viab.receita, custo: viab.retrofit, operacional, liquido, veredito };
  }

  // ---- Catálogo: modelos vendidos no Brasil. Química e capacidade nominal vêm de fontes públicas (fabricante ou imprensa); o peso do pacote é ESTIMATIVA (kWh ÷ densidade), exceto onde o fabricante informa. Versões e anos-modelo mudam: confira no manual do carro. ----
  const CATALOGO = [
    { id: 'byd-dolphin-mini', marca: 'BYD', modelo: 'Dolphin Mini', quimica: 'LFP', kwh: 38, fonte: 'BYD Brasil informa 38 kWh (Blade); a imprensa cita 38,8' },
    { id: 'byd-dolphin', marca: 'BYD', modelo: 'Dolphin', quimica: 'LFP', kwh: 44.9, fonte: 'imprensa especializada (versão de entrada)' },
    { id: 'byd-dolphin-plus', marca: 'BYD', modelo: 'Dolphin Plus', quimica: 'LFP', kwh: 60.48, fonte: 'ficha técnica da BYD Brasil (jul/2026)' },
    { id: 'byd-yuan-plus', marca: 'BYD', modelo: 'Yuan Plus', quimica: 'LFP', kwh: 60.48, fonte: 'imprensa especializada; versões novas chegam a 74,88 kWh' },
    { id: 'geely-ex2', marca: 'Geely', modelo: 'EX2', quimica: 'LFP', kwh: 39.4, fonte: 'Geely/imprensa (289 km no Inmetro); versões novas têm 35 e 47 kWh' },
    { id: 'chevrolet-spark-euv', marca: 'Chevrolet', modelo: 'Spark EUV', quimica: 'LFP', kwh: 42, fonte: 'imprensa especializada (42 kWh LFP)' },
    { id: 'gwm-ora03-skin', marca: 'GWM', modelo: 'Ora 03 Skin', quimica: 'LFP', kwh: 48, massa: 346, fonte: 'GWM Brasil (48 kWh; pacote de 346 kg)' },
    { id: 'gwm-ora03-gt', marca: 'GWM', modelo: 'Ora 03 GT', quimica: 'NMC', kwh: 63, massa: 363, fonte: 'GWM Brasil (63 kWh; pacote de 363 kg); química NMC segundo base pública de EVs' },
    { id: 'volvo-ex30-lfp', marca: 'Volvo', modelo: 'EX30 (51 kWh)', quimica: 'LFP', kwh: 51, fonte: 'Grupo Toriba, importador (nov/2026)' },
    { id: 'volvo-ex30-nmc', marca: 'Volvo', modelo: 'EX30 (69 kWh)', quimica: 'NMC', kwh: 69, fonte: 'Grupo Toriba, importador (nov/2026)' },
  ];
  const massaDoModelo = m => m.massa != null ? m.massa : Math.round(m.kwh * 1000 / (DENS_GENERICA[m.quimica] || 135));

  // ---- BMS: o original serve ao uso da segunda vida? Premissas ilustrativas. ----
  // bms: { estado: 'OK' (lê cada célula, sem alarmes) | 'PARCIAL' (lê só por módulo ou tem alarmes antigos) | 'FALHA' (não responde ou alarme ativo), aberto: a comunicação é acessível }
  const BMS_EXIGE_CELULA = { SOLAR: false, PEAK: true, BACKUP: true };
  const FRAC_BMS_NO_CUSTO = 0.4; // parte do custo "BMS novo e inversor" que é o BMS; some se o original serve
  function compatibilidadeBms(perfilId, bms) {
    const b = Object.assign({ estado: 'OK', aberto: true }, bms || {});
    if (b.estado === 'FALHA') return { veredito: 'TROCAR', motivo: 'o BMS não responde ou tem alarme ativo' };
    if (!b.aberto) return { veredito: 'TROCAR', motivo: 'sem acesso à comunicação, o sistema estacionário não consegue comandar o BMS' };
    if (b.estado === 'PARCIAL' && BMS_EXIGE_CELULA[perfilId]) return { veredito: 'TROCAR', motivo: 'esse uso exige leitura célula a célula' };
    return { veredito: 'ORIGINAL', motivo: b.estado === 'PARCIAL' ? 'basta a leitura por módulo neste uso' : 'lê cada célula e está sem alarmes' };
  }
  // Avaliação completa de uma bateria. e: { quimica, kwh, massa?, soh, retirada, danoEstrutural, excursoesTermicas, termicoAprovado, falhaLocalizada, bms }
  function avaliar(e, eco, params) {
    const P = params || PARAMS, E = eco || ecoPadrao(), kwh = e.kwh, massa = e.massa != null ? e.massa : Math.round(kwh * 1000 / (DENS_GENERICA[e.quimica] || 135));
    const rota = rotear({ soh: e.soh, danoEstrutural: !!e.danoEstrutural, excursoesTermicas: e.excursoesTermicas || 0, termicoAprovado: e.termicoAprovado !== false, falhaLocalizada: !!e.falhaLocalizada }, P);
    const perfis = Object.keys(PERFIS).map(id => {
      const bms = compatibilidadeBms(id, e.bms), ecoUso = Object.assign({}, E, { custoBmsInversor: E.custoBmsInversor * (bms.veredito === 'ORIGINAL' ? 1 - FRAC_BMS_NO_CUSTO : 1) });
      const viab = viabilidade(id, { quimica: e.quimica, kwh, soh: e.soh }, ecoUso, P), bal = balanco2034(e.retirada, viab.vida.anos, massa, E, viab);
      return { id, bms, viab, bal };
    }).sort((a, b) => b.bal.liquido - a.bal.liquido);
    const melhor = perfis.find(x => x.viab.passaNoTeto) || null;
    let destino = rota.rota, motivo = rota.motivo, perfil = null;
    if (rota.rota === 'SEGUNDA_VIDA') {
      if (!melhor) { destino = 'RECICLAGEM'; motivo = 'CUSTO_ACIMA_DO_TETO'; }
      else if (melhor.bal.veredito === 'ESTENDER') perfil = melhor.id;
      else { destino = 'RECICLAGEM'; motivo = melhor.bal.veredito === 'RECICLAR_PELO_INCENTIVO' ? 'INCENTIVO_MAIOR_QUE_O_REUSO' : 'REUSO_NAO_COMPENSA'; }
    }
    const escolhido = perfil ? perfis.find(x => x.id === perfil) : null;
    const dispendio = E.custoReciclagemKg * massa;
    return { rota: rota.rota, destino, motivo, perfil, escolhido, perfis, massa, kwh,
      reciclagem: { massaKg: massa, massaNegraKg: r1(massa * P.rendimento_massa_negra), dispendio, credito: e.retirada <= JANELA_FIM ? taxaCredito(E.pctCredito) * dispendio : 0, taxa: taxaCredito(E.pctCredito), naJanela: e.retirada <= JANELA_FIM },
      co2eEvitadoKg: escolhido ? Math.round(escolhido.viab.kwhUtil * E.fatorFabricacao) : 0 };
  }

  // ---- Arquivo do Histórico de Bateria (formato `historico-bateria`, versão 1) ----
  // O arquivo vem de fora: só passa o que tem tipo e faixa esperados, e texto livre perde qualquer sinal de HTML.
  function lerHistorico(texto) {
    const erro = m => { throw new Error(m); };
    const ob = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null;
    const limpo = v => typeof v === 'string' ? v.replace(/[^\p{L}\p{N} ./-]/gu, '').trim().slice(0, 30) : '';
    const entre = (v, a, b) => typeof v === 'number' && v >= a && v <= b ? v : null;
    const dia = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null;
    let d; try { d = JSON.parse(String(texto).replace(/^\uFEFF/, '')); } catch (e) { erro('Este arquivo não é um arquivo de dados válido.'); }
    if (!ob(d) || d.formato !== 'historico-bateria') erro('Este arquivo não é do Histórico de Bateria.');
    if (d.versao !== 1) erro('Esta versão do arquivo ainda não é lida aqui.');
    const v = ob(d.veiculo) || {}, b = ob(d.bateria) || {}, ev = ob(d.evidencias) || {}, se = ob(d.saude_estimada), re = ob(d.referencia_independente);
    if (!['LFP', 'NMC'].includes(b.quimica)) erro('O arquivo não informa uma química conhecida (LFP ou NMC).');
    const kwh = entre(b.capacidade_nominal_kwh, 10, 150); if (kwh == null) erro('O arquivo não informa uma capacidade entre 10 e 150 kWh.');
    // Sem resultado é sem resultado: a falta de saúde nunca vira um número.
    let saude = null;
    if (se || re) {
      const valor = entre((se || re).percentual, 30, 120); if (valor == null) erro('A saúde informada no arquivo está fora do esperado (30% a 120%).');
      const p10 = se && entre(se.p10, 0, 150), p90 = se && entre(se.p90, 0, 150);
      saude = { valor, usada: Math.min(100, valor), fonte: se ? 'estimativa' : 'referencia', faixa: p10 != null && p90 != null && p10 <= p90 ? [p10, p90] : null, data: se ? null : dia(re.data) };
    }
    return { codigo: limpo(v.codigo), marca: limpo(v.marca) || 'Marca não informada', modelo: [limpo(v.modelo), limpo(v.versao)].filter(Boolean).join(' ') || 'modelo não informado',
      ano: Number.isInteger(v.ano_modelo) ? entre(v.ano_modelo, 2010, 2040) : null, geradoEm: dia(d.gerado_em), quimica: b.quimica, kwh, saude,
      recargas: Number.isInteger(ev.recargas_validas) ? entre(ev.recargas_validas, 0, 1e6) : null, validado: ev.metodo_validado === true };
  }

  // ---- Passaporte de Segunda Vida: o registro do MTR/CDF acrescido de saúde, segurança e histórico térmico ----
  const TIER = { SEGUNDA_VIDA: 'SECOND_LIFE_STATIONARY', REMANUFATURA: 'REMANUFACTURE', RECICLAGEM: 'RECYCLE', MANTER_NO_VEICULO: 'KEEP_IN_VEHICLE' };
  function corpoPassaporte(d) {
    const sv = d.rota === 'SEGUNDA_VIDA', E = d.eco || ecoPadrao(), kwhUtil = sv && d.viab ? d.viab.kwhUtil : r3(d.kwh * d.soh / 100);
    const pf = PERFIS[d.perfil];
    return {
      passport_id: 'BTR-' + d.ano + '-BR-' + String(d.numero || 849).padStart(6, '0'),
      prev_event_hash: d.prev,
      asset_identity: { chemistry: d.quimica, nominal_capacity_kwh: r1(d.kwh * 10) / 10, nominal_voltage_v: d.tensao || 400, pack_mass_kg: d.massa, oem_origin_masked: d.origem },
      first_life_telemetry_summary: { years_in_vehicle: d.anosNoVeiculo, total_equivalent_full_cycles: d.efc, soh_at_retirement_pct: d.soh, cell_voltage_spread_mv: d.dispersaoMv, thermal_excursions_over_50c: d.excursoes, dc_fast_charge_share_pct: d.fastPct },
      second_life_assessment: { inspection_date: d.ano + '-08-14', fictitious_lab_id: d.lab || 'LAB-FICTICIO-04', assigned_tier: TIER[d.rota], recommended_duty_profile: sv ? pf.duty : null,
        derated_usable_capacity_kwh: r1(kwhUtil), max_c_rate_allowed: sv ? pf.crate : null, bms_retrofit_completed: !!sv, referencias_normativas: sv ? ['UL 1974 (referência técnica de desenho; atendimento não avaliado)'] : [] },
      circularity_record: { mtr_document_id: 'MTR-' + (d.fimPrevisto || d.ano) + '-99182', cdf_status: sv ? 'PENDING_END_OF_SECOND_LIFE' : d.rota === 'RECICLAGEM' ? 'PENDING_RECYCLER' : 'NOT_APPLICABLE',
        avoided_co2e_kg_estimated: sv ? Math.round(kwhUtil * E.fatorFabricacao) : 0, tax_credit_window_eligible: (d.fimPrevisto || d.ano) <= JANELA_FIM, double_counting_lock: true },
    };
  }
  async function passaporte(d, sha) {
    const corpo = corpoPassaporte(d), h = await sha(d.prev + '|' + canon(corpo));
    const out = { passport_id: corpo.passport_id, prev_event_hash: corpo.prev_event_hash, current_event_hash: h };
    Object.keys(corpo).forEach(k => { if (!(k in out)) out[k] = corpo[k]; });
    return out;
  }
  async function verificarPassaporte(p, sha) {
    const { current_event_hash, ...corpo } = p;
    return { ok: current_event_hash === await sha(corpo.prev_event_hash + '|' + canon(corpo)) };
  }
  return { ATORES, NOME_ATOR, PASSOS, LACUNA_MAX_DIAS, estadoCiclo, frotaSintetica, indicadores, visivelPara, paginaPublica, MARGEM_ATENCAO, sohIlustrativo, estadoDoApp, anoDoEstado, FONTES_LEITURA, PONTOS, pontos, divergencia, codigoTransferencia, MODELOS, massaEstimada, JANELA_FIM, linhaDoTempo, PERFIS, CREDITO_MAX, ECO_PADRAO, ecoPadrao, CATALOGO, massaDoModelo, compatibilidadeBms, FRAC_BMS_NO_CUSTO, avaliar, lerHistorico, SOH_FIM_SEGUNDA, kwhEstimado, rotear, vidaSegunda, viabilidade, decidir, balanco2034, TIER, passaporte, verificarPassaporte, ELEM, FRAC, EF, PARAMS, r3, triagem, balanco, saldo, emitir, dossie, anexar, verificar, canon };
});
