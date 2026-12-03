import { describe, expect, it } from 'vitest';

import { ehInicioDeMes, faixaDoMes, feriadoNacional, textoPeriodoEscala } from './calendarioClareza';

describe('CALENDARIO-CLAREZA-1 — feriados nacionais de data fixa', () => {
  it('reconhece Natal e Ano Novo (os da escala de fim de ano) e o Dia da Consciência Negra', () => {
    expect(feriadoNacional('2026-12-25')).toEqual({ nome: 'Natal', curto: 'Natal' });
    expect(feriadoNacional('2027-01-01')).toEqual({ nome: 'Ano Novo', curto: 'Ano Novo' });
    expect(feriadoNacional('2026-11-20')?.nome).toBe('Consciência Negra');
  });

  it('véspera de Natal, 31/12 e dias comuns não são feriado; datas malformadas também não', () => {
    for (const data of ['2026-12-24', '2026-12-31', '2027-01-02', '2026-12-02', '25/12/2026', '', '2026-12-2']) {
      expect(feriadoNacional(data), data).toBeNull();
    }
  });
});

describe('CALENDARIO-CLAREZA-1 — onde o mês aparece escrito e como o ciclo vira de mês', () => {
  const ciclo = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'];

  it('o mês é escrito no primeiro dia mostrado e em todo dia cujo mês muda', () => {
    expect(ciclo.map((_, i) => ehInicioDeMes(ciclo, i))).toEqual([true, false, true, false]);
    expect(ehInicioDeMes([], 0)).toBe(false);
    expect(ehInicioDeMes(ciclo, 9)).toBe(false);
  });

  it('a faixa do mês: o mês do primeiro dia é "a" e os seguintes são "b"', () => {
    expect(ciclo.map((data) => faixaDoMes(ciclo, data))).toEqual(['a', 'a', 'b', 'b']);
    expect(faixaDoMes([], '2026-12-01')).toBe('a');
  });

  it('um ciclo inteiro de dezembro (17/11 a 15/12) vira de mês em 01/12', () => {
    const datas = ['2026-11-30', '2026-12-01', '2026-12-02'];
    expect(datas.map((data) => faixaDoMes(datas, data))).toEqual(['a', 'b', 'b']);
  });
});

describe('CALENDARIO-CLAREZA-1 — o texto do período da escala', () => {
  it('mostra o ciclo do ponto de cada competência (os do comunicado do RH)', () => {
    expect(textoPeriodoEscala('2026-12', '2026-11-17', '2026-12-15')).toEqual({ ciclo: '17/11 a 15/12', publicado: null });
    expect(textoPeriodoEscala('2027-01', '2026-12-16', '2027-01-16')).toEqual({ ciclo: '16/12 a 16/01', publicado: null });
    expect(textoPeriodoEscala('2027-02', '2027-01-17', '2027-02-16')).toEqual({ ciclo: '17/01 a 16/02', publicado: null });
  });

  it('quando o publicado cobre só parte do ciclo, diz quais dias estão publicados', () => {
    expect(textoPeriodoEscala('2027-01', '2026-12-19', '2027-01-03')).toEqual({ ciclo: '16/12 a 16/01', publicado: '19/12 a 03/01' });
    expect(textoPeriodoEscala('2027-01', '2026-12-16', '2027-01-10').publicado).toBe('16/12 a 10/01');
  });

  it('publicado maior que o ciclo, ou igual a ele, não gera aviso; competência inválida usa o período da escala', () => {
    expect(textoPeriodoEscala('2027-01', '2026-12-10', '2027-01-20').publicado).toBeNull();
    expect(textoPeriodoEscala('invalida', '2026-12-19', '2027-01-03')).toEqual({ ciclo: '19/12 a 03/01', publicado: null });
  });
});
