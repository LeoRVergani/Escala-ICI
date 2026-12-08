import { describe, expect, it } from 'vitest';
import { competenciaSeguinte, competenciasDeTrocasDoGestor, equipesDeTrocasDoGestor, juntarTrocasDoGestor } from './competenciasTrocas';
import type { SolicitacaoTrocaReal } from './trocasEscala';

const troca = (trocaId: string, atualizadoEm: string) => ({ trocaId, atualizadoEm }) as SolicitacaoTrocaReal;

describe('competências das trocas do gestor', () => {
  it('a seguinte vira o ano em dezembro', () => {
    expect(competenciaSeguinte('2026-12')).toBe('2027-01');
    expect(competenciaSeguinte('2026-11')).toBe('2026-12');
    expect(competenciaSeguinte('lixo')).toBe('lixo');
  });

  it('com Dezembro aberto, escuta Dezembro e Janeiro (onde mora a troca do dia 19/12)', () => {
    expect(competenciasDeTrocasDoGestor('2026-12', '2026-12')).toEqual(['2026-12', '2027-01']);
  });

  it('abrir uma competência antiga continua acompanhando a de hoje', () => {
    expect(competenciasDeTrocasDoGestor('2026-11', '2026-12')).toEqual(['2026-11', '2026-12', '2027-01']);
  });

  it('junta as listas sem repetir e com a mais recente primeiro', () => {
    const lista = juntarTrocasDoGestor({
      '2026-12': [troca('a', '2026-12-08T10:00:00Z'), troca('b', '2026-12-01T10:00:00Z')],
      '2027-01': [troca('c', '2026-12-08T17:00:00Z'), troca('a', '2026-12-08T10:00:00Z')],
    });
    expect(lista.map((item) => item.trocaId)).toEqual(['c', 'a', 'b']);
  });

  it('acompanha a equipe do login, as Jornadas que administra e a da escala aberta, sem repetir', () => {
    expect(equipesDeTrocasDoGestor('cosi', 'soc', 'cosi', null, undefined, '', 'soc')).toEqual(['cosi', 'soc']);
  });
});
