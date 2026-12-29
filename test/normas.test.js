// Página "Leis e decretos": confere o cadastro de normas (node --test).
const test = require('node:test'), assert = require('node:assert/strict');
const N = require('../normas.js');
const OFICIAIS = ['www.in.gov.br', 'www.planalto.gov.br', 'www.gov.br', 'www25.senado.leg.br', 'www12.senado.leg.br', 'www.camara.leg.br'];
const dataValida = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;

test('toda norma tem os campos, datas válidas e link oficial', () => {
  for (const n of N.LISTA) {
    for (const c of ['id', 'nome', 'tema', 'diz', 'baterra']) assert.ok(n[c] && n[c].trim(), `${n.id}: falta ${c}`);
    assert.ok(N.TIPOS[n.tipo], `${n.id}: tipo desconhecido`);
    assert.ok(dataValida(n.data) && dataValida(n.conferido), `${n.id}: data inválida`);
    assert.ok(n.conferido >= n.data, `${n.id}: conferida antes da publicação`);
    for (const u of [n.url, ...(n.extra ? [n.extra[1]] : [])]) { const x = new URL(u); assert.equal(x.protocol, 'https:'); assert.ok(OFICIAIS.includes(x.host), `${n.id}: ${x.host} não é fonte oficial`); }
  }
  assert.equal(new Set(N.LISTA.map(n => n.id)).size, N.LISTA.length, 'ids repetidos');
});

test('ordem da mais recente para a mais antiga, e os filtros somam o total', () => {
  const d = N.listar().map(n => n.data);
  assert.deepEqual(d, [...d].sort().reverse());
  assert.equal(Object.keys(N.TIPOS).reduce((s, t) => s + N.contar(t), 0), N.LISTA.length);
});

test('projeto de lei não aparece como norma em vigor', () => {
  for (const n of N.LISTA) assert.equal(/^Projeto/.test(n.nome), n.tipo === 'TRAMITACAO', n.id);
});
