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
  const PARAMS = { soh_min_segunda_vida: 70, rendimento_massa_negra: 0.40, tolerancia_massa_mtr_pct: 5, exige_cdf: true };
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
  return { ATORES, NOME_ATOR, PASSOS, LACUNA_MAX_DIAS, estadoCiclo, frotaSintetica, indicadores, visivelPara, paginaPublica, MARGEM_ATENCAO, sohIlustrativo, estadoDoApp, anoDoEstado, FONTES_LEITURA, PONTOS, pontos, divergencia, codigoTransferencia, MODELOS, massaEstimada, JANELA_FIM, linhaDoTempo, ELEM, FRAC, EF, PARAMS, r3, triagem, balanco, saldo, emitir, dossie, anexar, verificar, canon };
});
