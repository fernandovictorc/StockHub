import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularNovoSaldo,
  calcularStatusEstoque,
  validarTransicaoPedido
} from '../../src/services/domainRules.js';

test('RN06: calcularStatusEstoque classifica normal, baixo e zerado', () => {
  assert.equal(calcularStatusEstoque(0, 5), 'zerado');
  assert.equal(calcularStatusEstoque(5, 5), 'baixo');
  assert.equal(calcularStatusEstoque(3, 5), 'baixo');
  assert.equal(calcularStatusEstoque(6, 5), 'normal');
});

test('RN03/RN05: calcularNovoSaldo garante saldo não negativo e exige motivo em ajuste', () => {
  assert.deepEqual(
    calcularNovoSaldo({ tipo: 'saida', quantidade: 4, saldoAnterior: 10, motivo: '' }),
    { delta: -4, saldoAtual: 6 }
  );

  assert.throws(
    () => calcularNovoSaldo({ tipo: 'saida', quantidade: 11, saldoAnterior: 10, motivo: '' }),
    { code: 'SALDO_INSUFICIENTE', statusCode: 409 }
  );

  assert.throws(
    () => calcularNovoSaldo({ tipo: 'ajuste', quantidade: -2, saldoAnterior: 10, motivo: '  ' }),
    { code: 'MOTIVO_OBRIGATORIO', statusCode: 422 }
  );

  assert.deepEqual(
    calcularNovoSaldo({ tipo: 'ajuste', quantidade: -2, saldoAnterior: 10, motivo: 'Quebra na loja' }),
    { delta: -2, saldoAtual: 8 }
  );
});

test('RN07: validarTransicaoPedido bloqueia transições inválidas', () => {
  assert.doesNotThrow(() => validarTransicaoPedido('pendente', 'enviado'));
  assert.doesNotThrow(() => validarTransicaoPedido('enviado', 'cancelado'));
  assert.throws(() => validarTransicaoPedido('cancelado', 'enviado'), { code: 'TRANSICAO_INVALIDA' });
  assert.throws(() => validarTransicaoPedido('recebido', 'cancelado'), { code: 'TRANSICAO_INVALIDA' });
});
