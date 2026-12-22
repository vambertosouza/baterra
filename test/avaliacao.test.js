// Teste de aceite da simulação de avaliação pós-primeira vida (node --test). Dados fictícios.
const test = require('node:test'), assert = require('node:assert/strict'), { createHash } = require('node:crypto');
const J = require('../jornada_core.js'), A = require('../avaliacao_core.js');
const sha = async t => createHash('sha256').update(t).digest('hex');
const reg = (c, tipo, id, d) => A.registrar(c, sha, tipo, id, d);

test('aceite: os três casos ficam separados e a segunda vida comprovada é zero', async () => {
  const c = await A.simulacao(sha), r = A.relatorio(c, A.IDS);
  assert.deepEqual(r.casos.map(x => x.situacao), ['ACEITA_AGUARDANDO_COMPROVACAO', 'RETIDA', 'ENCERRADA']);
  assert.deepEqual(r.aceitasAguardando, ['BAT-01']);
  assert.deepEqual(r.retidas, ['BAT-02']);
  assert.deepEqual(r.encerradas, ['BAT-03']);
  assert.equal(r.segundaVidaComprovada, 0);
  assert.equal(r.reciclagemComprovada, 1);
  assert.equal(r.encerramentosIndevidos, 0);
  assert.equal((await J.verificar(c, sha)).ok, true);
});

test('BAT-01 e BAT-02 não encerram', async () => {
  const c = await A.simulacao(sha);
  for (const id of ['BAT-01', 'BAT-02']) await assert.rejects(reg(c, 'ENCERRAMENTO', id, {}), /ENCERRAMENTO_BLOQUEADO/);
});

test('BAT-02 preserva a v1 com motivo e autoria na v2; revisão sem eles é recusada', async () => {
  const c = await A.simulacao(sha), st = A.estado(c, 'BAT-02');
  assert.deepEqual(st.pareceres.map(e => e.dados.versao), [1, 2]);
  assert.equal(st.pareceres[0].dados.lacuna, 'histórico de uso não apresentado');
  assert.ok(st.pareceres[1].dados.motivo && st.pareceres[1].dados.autoria);
  const base = st.parecer.dados;
  await assert.rejects(reg(c, 'PARECER', 'BAT-02', { ...base, versao: 3, motivo: '' }), /REVISAO_SEM_MOTIVO/);
  await assert.rejects(reg(c, 'PARECER', 'BAT-02', { ...base, versao: 2 }), /VERSAO_FORA_DE_SEQUENCIA/);
});

test('recebimento por terceiro não comprova segunda vida', async () => {
  const c = await A.simulacao(sha);
  await reg(c, 'RECEBIMENTO', 'BAT-01', { por: 'Terceiro fictício' });
  assert.equal(A.estado(c, 'BAT-01').situacao, 'ACEITA_AGUARDANDO_COMPROVACAO');
  assert.equal(A.relatorio(c, A.IDS).segundaVidaComprovada, 0);
});

test('desfecho exige documento e comprovação da própria rota', async () => {
  const c = await A.simulacao(sha);
  await assert.rejects(reg(c, 'DESFECHO', 'BAT-01', { comprovacao: 'ENTRADA_EM_USO', documento: '' }), /DESFECHO_SEM_DOCUMENTO/);
  await assert.rejects(reg(c, 'DESFECHO', 'BAT-01', { comprovacao: 'PROCESSAMENTO', documento: 'x' }), /NAO_CORRESPONDE/);
  await assert.rejects(reg(c, 'DESFECHO', 'BAT-02', { comprovacao: 'ENTRADA_EM_USO', documento: 'x' }), /DESFECHO_SEM_ACEITE/);
});

test('falta de documento, restrição de segurança e identidade não reconciliada bloqueiam', async () => {
  const casos = [[{ documento: '' }, 'PENDENTE'], [{ identidade_reconciliada: false }, 'PENDENTE'], [{ evento_custodia: 'outro' }, 'PENDENTE'], [{ bloqueio_seguranca: 'registro fictício' }, 'RETIDA']];
  for (const [mudanca, situacao] of casos) {
    const c = await A.simulacao(sha), v1 = A.estado(c, 'BAT-01').parecer.dados;
    await reg(c, 'PARECER', 'BAT-01', { ...v1, ...mudanca, versao: 2, motivo: 'teste', autoria: 'teste' });
    await reg(c, 'ROTA', 'BAT-01', { rota: 'SEGUNDA_VIDA' });
    assert.equal(A.estado(c, 'BAT-01').situacao, situacao);
    await assert.rejects(reg(c, 'ACEITE_OPERADOR', 'BAT-01', { operador: 'x' }), /CASO_BLOQUEADO/);
  }
});

test('revisão do parecer invalida rota e aceite da versão anterior', async () => {
  const c = await A.simulacao(sha), v1 = A.estado(c, 'BAT-01').parecer.dados;
  await reg(c, 'PARECER', 'BAT-01', { ...v1, versao: 2, conclusao: 'INCONCLUSIVA', motivo: 'teste', autoria: 'teste' });
  const st = A.estado(c, 'BAT-01');
  assert.equal(st.situacao, 'RETIDA'); assert.equal(st.rota, null); assert.equal(st.aceite, null);
  await assert.rejects(reg(c, 'ROTA', 'BAT-01', { rota: 'SEGUNDA_VIDA' }), /ROTA_INCOMPATIVEL/);
});
