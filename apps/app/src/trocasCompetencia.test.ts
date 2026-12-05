import { adicionarDias, CATALOGO_SOC, mesclarDiasEscalas, resolverJornadaDia, type Dia, type TurnosMes } from '@escala-ici/contrato';
import { describe, expect, it } from 'vitest';

import { competenciaDoDiaNasEscalas, juntarTrocasDasCompetencias } from './trocasCompetencia';

function dia(codigo: string): Dia {
  const tipo = CATALOGO_SOC[codigo]!;
  return { c: codigo, i: tipo.horaInicio, f: tipo.horaFim, m: tipo.duracaoMinutos, vd: tipo.viraDia };
}

function escala(competencia: string, inicio: string, fim: string, codigo: (data: string) => string, login = 'lvergani'): TurnosMes {
  const dias: Record<string, Dia> = {};
  for (let data = inicio; data <= fim; data = adicionarDias(data, 1)) dias[data] = dia(codigo(data));
  return {
    schemaVersion: 1, usuarioUid: `uid-${login}`, login, equipeId: 'EQ_SOC', competencia, periodoInicio: inicio, periodoFim: fim,
    turnoPadrao: 'MD', status: 'PUBLICADA', dias, totais: {},
  } as unknown as TurnosMes;
}

// Dezembro 17/11 a 15/12 e Janeiro 16/12 a 16/01 — o caso real em que a lista da troca parava em 15/12
const dezembro = escala('2026-12', '2026-11-17', '2026-12-15', () => 'T');
const janeiro = escala('2027-01', '2026-12-16', '2027-01-16', (data) => (data <= '2026-12-18' ? 'MD' : 'N'));

describe('TROCA-COMPETENCIA-1 — a troca vai para a competência do DIA trocado', () => {
  it('dia de Dezembro → 2026-12; dia de Janeiro (inclusive 16 a 18/12) → 2027-01', () => {
    const escalas = [dezembro, janeiro];
    expect(competenciaDoDiaNasEscalas(escalas, '2026-12-15')).toBe('2026-12');
    expect(competenciaDoDiaNasEscalas(escalas, '2026-12-16')).toBe('2027-01');
    expect(competenciaDoDiaNasEscalas(escalas, '2026-12-18')).toBe('2027-01');
    expect(competenciaDoDiaNasEscalas(escalas, '2027-01-03')).toBe('2027-01');
    expect(competenciaDoDiaNasEscalas([janeiro, dezembro], '2026-12-10')).toBe('2026-12');
  });

  it('dia sem escala em nenhum documento → null (o chamador usa a competência da tela)', () => {
    expect(competenciaDoDiaNasEscalas([dezembro, janeiro], '2027-02-10')).toBeNull();
    expect(competenciaDoDiaNasEscalas([], '2026-12-18')).toBeNull();
  });

  it('a escala mesclada (a que a lista de dias usa) enxerga os dias de Janeiro; a de Dezembro sozinha não — era o bug', () => {
    const mesclada = { ...dezembro, dias: mesclarDiasEscalas([dezembro, janeiro]) };
    for (const data of ['2026-12-18', '2026-12-19', '2027-01-03']) {
      expect(resolverJornadaDia(mesclada, CATALOGO_SOC, data).trabalha, data).toBe(true);
      expect(resolverJornadaDia(dezembro, CATALOGO_SOC, data).trabalha, `${data} só com Dezembro`).toBe(false);
    }
    expect(Object.keys(mesclada.dias).filter((data) => data > '2026-12-15')).toHaveLength(32);
  });
});

describe('TROCA-COMPETENCIA-1 — acompanhar as trocas de todas as competências', () => {
  const troca = (trocaId: string, atualizadoEm: string) => ({ trocaId, atualizadoEm });

  it('junta Dezembro e Janeiro, sem repetir a mesma troca, a mais recente primeiro', () => {
    const lista = juntarTrocasDasCompetencias({
      '2026-12': [troca('a', '2026-12-01T10:00:00Z'), troca('b', '2026-12-04T10:00:00Z')],
      '2027-01': [troca('c', '2026-12-05T00:30:00Z'), troca('b', '2026-12-04T10:00:00Z')],
    });
    expect(lista.map((item) => item.trocaId)).toEqual(['c', 'b', 'a']);
  });

  it('sem trocas ou com competência vazia não quebra', () => {
    expect(juntarTrocasDasCompetencias({})).toEqual([]);
    expect(juntarTrocasDasCompetencias({ '2026-12': [], '2027-01': [] })).toEqual([]);
  });
});
