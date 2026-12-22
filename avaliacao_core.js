// Registro documental de avaliação pós-primeira vida (SIMULAÇÃO, dados fictícios).
// Reaproveita a cadeia do livro de custódia (jornada_core.js: anexar/verificar) e os eventos ENTREGA/ACEITE.
// Não mede, não atesta segurança, não certifica: só guarda o que um documento (fictício) declara.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./jornada_core.js'));
  else root.Avaliacao = factory(root.Jornada);
})(typeof self !== 'undefined' ? self : this, function (J) {
  const CONCLUSOES = { ELEGIVEL_SOB_CONDICOES: 'Elegível sob condições', NAO_ELEGIVEL: 'Não elegível', INCONCLUSIVA: 'Inconclusiva' };
  const ROTAS = { SEGUNDA_VIDA: 'Segunda vida', AVALIACAO_COMPLEMENTAR: 'Avaliação complementar', RECICLAGEM: 'Reciclagem', RETENCAO: 'Retenção' };
  // Rotas que cada conclusão admite
  const ADMITE = {
    ELEGIVEL_SOB_CONDICOES: ['SEGUNDA_VIDA', 'AVALIACAO_COMPLEMENTAR', 'RECICLAGEM', 'RETENCAO'],
    NAO_ELEGIVEL: ['RECICLAGEM', 'AVALIACAO_COMPLEMENTAR', 'RETENCAO'],
    INCONCLUSIVA: ['AVALIACAO_COMPLEMENTAR', 'RETENCAO'],
  };
  // Só estas rotas têm desfecho que encerra, e cada uma exige a sua comprovação
  const COMPROVA = { SEGUNDA_VIDA: 'ENTRADA_EM_USO', RECICLAGEM: 'PROCESSAMENTO' };
  const SITUACOES = {
    PENDENTE: 'Pendente', RETIDA: 'Retida', AGUARDANDO_ACEITE: 'Aguardando aceite do próximo operador',
    ACEITA_AGUARDANDO_COMPROVACAO: 'Aceita, aguardando comprovação', COMPROVADA: 'Desfecho comprovado, não encerrada', ENCERRADA: 'Encerrada com desfecho comprovado',
  };

  const dos = (cadeia, id, tipo) => cadeia.filter(e => e.registro === id && e.tipo === tipo);
  const ultimo = (cadeia, id, tipo) => dos(cadeia, id, tipo).slice(-1)[0] || null;
  const texto = v => typeof v === 'string' && v.trim().length > 0;
  const exigir = (cond, codigo) => { if (!cond) throw new Error(codigo); };

  // Estado derivado só dos eventos. Só a versão vigente do parecer decide.
  function estado(cadeia, id) {
    const custodia = ultimo(cadeia, id, 'ACEITE');
    const pareceres = dos(cadeia, id, 'PARECER');
    const parecer = pareceres.slice(-1)[0] || null;
    const p = parecer && parecer.dados;
    // Rota, aceite e desfecho só valem para a versão vigente do parecer
    const vig = e => e && p && e.dados.parecer_versao === p.versao ? e : null;
    const rota = vig(ultimo(cadeia, id, 'ROTA'));
    const aceite = rota && vig(ultimo(cadeia, id, 'ACEITE_OPERADOR'));
    const desfecho = aceite && vig(ultimo(cadeia, id, 'DESFECHO'));
    const comprovado = !!desfecho && texto(desfecho.dados.documento) && desfecho.dados.comprovacao === COMPROVA[rota.dados.rota];

    const bloqueios = [];
    if (!custodia) bloqueios.push('Sem evento de custódia aceito');
    if (!p) bloqueios.push('Sem parecer');
    else {
      if (!texto(p.documento)) bloqueios.push('Falta o documento do parecer');
      if (p.identidade_reconciliada !== true || !custodia || p.evento_custodia !== custodia.hash) bloqueios.push('Identidade não reconciliada com a custódia');
      if (p.bloqueio_seguranca) bloqueios.push('Restrição de segurança: ' + p.bloqueio_seguranca);
      if (p.conclusao === 'INCONCLUSIVA') bloqueios.push('Avaliação inconclusiva' + (p.lacuna ? ': ' + p.lacuna : ''));
    }

    let situacao;
    if (p && (p.bloqueio_seguranca || p.conclusao === 'INCONCLUSIVA' || (rota && rota.dados.rota === 'RETENCAO'))) situacao = 'RETIDA';
    else if (bloqueios.length || !rota || !COMPROVA[rota.dados.rota]) situacao = 'PENDENTE';
    else if (!aceite) situacao = 'AGUARDANDO_ACEITE';
    else if (!comprovado) situacao = 'ACEITA_AGUARDANDO_COMPROVACAO';
    else situacao = vig(ultimo(cadeia, id, 'ENCERRAMENTO')) ? 'ENCERRADA' : 'COMPROVADA';

    const impedimentos = bloqueios.slice();
    if (!rota) impedimentos.push('Sem rota proposta para o parecer vigente');
    else if (!COMPROVA[rota.dados.rota]) impedimentos.push('A rota "' + ROTAS[rota.dados.rota] + '" não encerra o caso');
    else {
      if (!aceite) impedimentos.push('Sem aceite do próximo operador');
      if (!comprovado) impedimentos.push(rota.dados.rota === 'SEGUNDA_VIDA' ? 'Sem comprovação de entrada em uso' : 'Sem comprovação de processamento');
    }
    return { id, custodia, parecer, pareceres, rota, aceite, desfecho, comprovado, bloqueios, impedimentos, podeEncerrar: !impedimentos.length && situacao === 'COMPROVADA',
      situacao, recebimentos: dos(cadeia, id, 'RECEBIMENTO') };
  }

  // Único caminho de escrita: valida a transição e anexa à cadeia.
  async function registrar(cadeia, sha, tipo, id, dados, ts) {
    const st = estado(cadeia, id), p = st.parecer && st.parecer.dados;
    let d = { ...dados };
    if (tipo === 'ENTREGA') exigir(texto(d.de) && texto(d.para), 'PARTES_OBRIGATORIAS');
    else if (tipo === 'ACEITE') exigir(!!ultimo(cadeia, id, 'ENTREGA'), 'ACEITE_SEM_ENTREGA');
    else if (tipo === 'PARECER') {
      exigir(CONCLUSOES[d.conclusao], 'CONCLUSAO_INVALIDA');
      exigir(texto(d.organizacao) && texto(d.data), 'ORGANIZACAO_E_DATA_OBRIGATORIAS');
      exigir(d.versao === st.pareceres.length + 1, 'VERSAO_FORA_DE_SEQUENCIA');
      if (d.versao > 1) exigir(texto(d.motivo) && texto(d.autoria), 'REVISAO_SEM_MOTIVO_OU_AUTORIA');
      d = { restricoes: [], ...d };
    } else {
      exigir(!!p, 'SEM_PARECER');
      exigir(!dos(cadeia, id, 'ENCERRAMENTO').length, 'CASO_ENCERRADO');
      d.parecer_versao = p.versao;
      if (tipo === 'ROTA') exigir((ADMITE[p.conclusao] || []).includes(d.rota), 'ROTA_INCOMPATIVEL_COM_PARECER');
      else if (tipo === 'ACEITE_OPERADOR') {
        exigir(st.rota && COMPROVA[st.rota.dados.rota], 'ACEITE_SEM_ROTA_EXECUTAVEL');
        exigir(!st.bloqueios.length, 'CASO_BLOQUEADO');
        exigir(texto(d.operador), 'OPERADOR_OBRIGATORIO');
      } else if (tipo === 'DESFECHO') {
        exigir(!!st.aceite, 'DESFECHO_SEM_ACEITE');
        exigir(!st.bloqueios.length, 'CASO_BLOQUEADO');
        exigir(d.comprovacao === COMPROVA[st.rota.dados.rota], 'COMPROVACAO_NAO_CORRESPONDE_A_ROTA');
        exigir(texto(d.documento), 'DESFECHO_SEM_DOCUMENTO');
      } else if (tipo === 'ENCERRAMENTO') exigir(st.podeEncerrar, 'ENCERRAMENTO_BLOQUEADO');
      else exigir(tipo === 'RECEBIMENTO', 'TIPO_DESCONHECIDO');
    }
    return J.anexar(cadeia, sha, tipo, id, d, ts);
  }

  function relatorio(cadeia, ids) {
    const casos = ids.map(id => estado(cadeia, id));
    const rota = c => c.rota && c.rota.dados.rota;
    const encerradas = casos.filter(c => c.situacao === 'ENCERRADA');
    return {
      casos, total: casos.length,
      aceitasAguardando: casos.filter(c => c.situacao === 'ACEITA_AGUARDANDO_COMPROVACAO').map(c => c.id),
      retidas: casos.filter(c => c.situacao === 'RETIDA').map(c => c.id),
      encerradas: encerradas.map(c => c.id),
      segundaVidaComprovada: casos.filter(c => rota(c) === 'SEGUNDA_VIDA' && c.comprovado).length,
      reciclagemComprovada: casos.filter(c => rota(c) === 'RECICLAGEM' && c.comprovado).length,
      encerramentosIndevidos: casos.filter(c => dos(cadeia, c.id, 'ENCERRAMENTO').length && !c.comprovado).length,
    };
  }

  // ---- Os três casos da simulação (tudo fictício) ----
  const IDS = ['BAT-01', 'BAT-02', 'BAT-03'];
  async function simulacao(sha) {
    const c = [];
    const reg = (tipo, id, dados, dia) => registrar(c, sha, tipo, id, dados, '2026-12-' + dia + 'T12:00:00Z');
    const custodia = {};
    for (const id of IDS) {
      await reg('ENTREGA', id, { passo: 3, de: J.NOME_ATOR.DONO, para: J.NOME_ATOR.COLETA, doc: 'Termo de entrega (fictício)' }, '01');
      custodia[id] = (await reg('ACEITE', id, { passo: 3, de: J.NOME_ATOR.DONO, para: J.NOME_ATOR.COLETA, doc: 'Termo de entrega (fictício)' }, '02')).hash;
    }
    const parecer = (id, extra, dia) => reg('PARECER', id, { evento_custodia: custodia[id], identidade_reconciliada: true, organizacao: 'Avaliadora fictícia A', data: '2026-12-' + dia, documento: 'PAR-' + id + ' (fictício)', ...extra }, dia);

    await parecer('BAT-01', { versao: 1, conclusao: 'ELEGIVEL_SOB_CONDICOES', restricoes: ['Condições de uso descritas no parecer fictício'] }, '08');
    await reg('ROTA', 'BAT-01', { rota: 'SEGUNDA_VIDA' }, '09');
    await reg('ACEITE_OPERADOR', 'BAT-01', { operador: 'Operador fictício de segunda vida' }, '10');

    await parecer('BAT-02', { versao: 1, conclusao: 'INCONCLUSIVA', lacuna: 'histórico de uso não apresentado' }, '08');
    await parecer('BAT-02', { versao: 2, conclusao: 'INCONCLUSIVA', lacuna: 'histórico de uso incompleto', motivo: 'Documento complementar recebido, ainda com lacuna', autoria: 'Responsável fictício da Avaliadora A' }, '15');
    await reg('ROTA', 'BAT-02', { rota: 'AVALIACAO_COMPLEMENTAR' }, '16');

    await parecer('BAT-03', { versao: 1, conclusao: 'NAO_ELEGIVEL' }, '08');
    await reg('ROTA', 'BAT-03', { rota: 'RECICLAGEM' }, '09');
    await reg('ACEITE_OPERADOR', 'BAT-03', { operador: 'Reciclador fictício' }, '10');
    await reg('DESFECHO', 'BAT-03', { comprovacao: 'PROCESSAMENTO', documento: 'Comprovante de processamento (fictício)' }, '18');
    await reg('ENCERRAMENTO', 'BAT-03', {}, '19');
    return c;
  }

  return { CONCLUSOES, ROTAS, ADMITE, SITUACOES, IDS, estado, registrar, relatorio, simulacao };
});
