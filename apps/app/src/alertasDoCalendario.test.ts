import { adicionarDias, CATALOGO_SOC, type Dia, type TurnosMes } from '@escala-ici/contrato';
import { describe, expect, it } from 'vitest';

import { detectarDescansoInsuficiente, detectarSequencias6x1 } from '@/lib/alertasEscala';
import { avaliarRegras } from '@/lib/regrasEscala';
import { REGRAS_PADRAO } from '@/lib/regrasPadrao';
import { novaRegraEmBranco, type RegraEscala } from '@/lib/regrasEscala';
import { CONTEXTO_ALERTAS_PADRAO, problemasDaEscalaPorDia, regrasEmVigorDoApp } from './alertasDoCalendario';

function dia(codigo: string): Dia {
  const tipo = CATALOGO_SOC[codigo]!;
  return { c: codigo, i: tipo.horaInicio, f: tipo.horaFim, m: tipo.duracaoMinutos, vd: tipo.viraDia };
}

function escala(codigos: string[], inicio = '2026-12-19', login = 'lvergani'): TurnosMes {
  const dias: Record<string, Dia> = {};
  codigos.forEach((codigo, indice) => { dias[adicionarDias(inicio, indice)] = dia(codigo); });
  const datas = Object.keys(dias).sort();
  return {
    schemaVersion: 1, usuarioUid: `uid-${login}`, login, equipeId: 'EQ_SOC', competencia: '2027-01',
    periodoInicio: datas[0]!, periodoFim: datas.at(-1)!, turnoPadrao: 'MD', status: 'PUBLICADA', dias,
    totais: { min: 0, diasTrabalhados: 0, df: 0, du: 0, x: 0, he: 0, bh: 0, an: 0, folga: 0, afa: 0 },
  } as TurnosMes;
}

const eu = { ...CONTEXTO_ALERTAS_PADRAO, meuLogin: 'lvergani' };

describe('ALERTA-CALENDARIO-1 — 7º dia seguido', () => {
  it('marca só o 7º dia, em vermelho (crítico), com o texto na voz de quem lê', () => {
    const doc = escala(['M', 'M', 'M', 'M', 'M', 'M', 'M', 'M', 'DF', 'M']); // 8 dias seguidos
    const p = problemasDaEscalaPorDia(doc, CATALOGO_SOC, eu);
    expect([...p.keys()]).toEqual(['2026-12-25']);
    expect(p.get('2026-12-25')).toEqual({ gravidade: 'CRITICO', mensagens: ['Você trabalha 7 dias seguidos — o máximo é 6'] });
  });

  it('6 dias seguidos e folga no meio não geram alerta', () => {
    expect(problemasDaEscalaPorDia(escala(['M', 'M', 'M', 'M', 'M', 'M', 'DF', 'M', 'M']), CATALOGO_SOC, eu).size).toBe(0);
  });

  it('para outra pessoa (liderança olhando um colega) usa o nome, ou o login se não souber', () => {
    const doc = escala(['M', 'M', 'M', 'M', 'M', 'M', 'M'], '2026-12-19', 'thaisvribeiro');
    expect(problemasDaEscalaPorDia(doc, CATALOGO_SOC, { ...eu, nomePorLogin: { thaisvribeiro: 'Thais' } }).get('2026-12-25')?.mensagens[0]).toBe('Thais trabalha 7 dias seguidos — o máximo é 6');
    expect(problemasDaEscalaPorDia(doc, CATALOGO_SOC, eu).get('2026-12-25')?.mensagens[0]).toContain('thaisvribeiro');
  });
});

describe('ALERTA-CALENDARIO-1 — descanso de 11 h e de 35 h depois de folga', () => {
  it('Noite → folga → Madrugada (24 h) marca o dia da Madrugada como crítico (35 h) — o caso do Leonardo em 03/01', () => {
    const doc = escala(['N', 'DF', 'MD'], '2027-01-01');
    const p = problemasDaEscalaPorDia(doc, CATALOGO_SOC, eu);
    expect([...p.keys()]).toEqual(['2027-01-03']);
    expect(p.get('2027-01-03')?.gravidade).toBe('CRITICO');
    expect(p.get('2027-01-03')?.mensagens[0]).toMatch(/^Você tem só 24 h de descanso depois da folga, antes do dia 03\/01 — o mínimo é 35 h$/u);
  });

  it('Noite seguida de Madrugada no dia seguinte (interjornada < 11 h) é aviso', () => {
    const p = problemasDaEscalaPorDia(escala(['N', 'MD']), CATALOGO_SOC, eu);
    expect(p.get('2026-12-20')?.gravidade).toBe('AVISO');
    expect(p.get('2026-12-20')?.mensagens[0]).toContain('de descanso antes do turno do dia 20/12');
  });

  it('descanso suficiente não marca nada', () => {
    expect(problemasDaEscalaPorDia(escala(['M', 'T', 'N', 'DF', 'DF', 'M']), CATALOGO_SOC, eu).size).toBe(0);
  });
});

describe('ALERTA-CALENDARIO-1 — é o mesmo motor do Dashboard, sem regra nova', () => {
  it('marca exatamente os dias que os alertas legais antigos apontam (7º dia e dia do descanso curto)', () => {
    const casos = [
      escala(['M', 'M', 'M', 'M', 'M', 'M', 'M', 'N', 'DF', 'MD', 'M', 'M', 'N', 'MD', 'T']),
      escala(['N', 'DF', 'MD', 'T', 'N', 'N', 'N', 'N', 'N', 'N', 'N', 'N', 'DF', 'M']),
      escala(['T', 'T', 'T', 'DF', 'T', 'T', 'N', 'MD', 'DU', 'M']),
    ];
    for (const doc of casos) {
      const esperado = new Set([
        ...detectarSequencias6x1(doc, CATALOGO_SOC).map((a) => a.diaCritico),
        ...detectarDescansoInsuficiente(doc, CATALOGO_SOC).map((a) => a.dataAtual),
      ]);
      expect(new Set(problemasDaEscalaPorDia(doc, CATALOGO_SOC, eu).keys())).toEqual(esperado);
    }
  });

  it('o resultado por dia vem do avaliarRegras (mesmas mensagens que o painel de problemas do Dashboard, trocando o nome por "Você")', () => {
    const doc = escala(['N', 'DF', 'MD', 'M', 'M', 'M', 'M', 'M', 'M', 'M']);
    const doDashboard = avaliarRegras([doc], CATALOGO_SOC, REGRAS_PADRAO, { nomePorLogin: { lvergani: 'Você' } }).map((a) => a.mensagem).sort();
    const doApp = [...problemasDaEscalaPorDia(doc, CATALOGO_SOC, eu).values()].flatMap((p) => p.mensagens).sort();
    expect(doApp).toEqual(doDashboard);
    expect(doApp.length).toBeGreaterThanOrEqual(2);
  });

  it('regras da empresa ligadas entram; as desligadas não; as legais nunca saem', () => {
    const empresa: RegraEscala = {
      ...novaRegraEmBranco('empresa-teste'),
      nome: 'Máximo 4 dias seguidos', ativa: true, categoria: 'EMPRESA',
      quando: { logica: 'E', condicoes: [{ variavel: 'diasSeguidosTrabalho', op: '>', valor: 4 }] },
      entao: { gravidade: 'AVISO', bloqueiaPublicacao: false, mensagem: '{pessoa} passou de 4 dias seguidos', agrupar: 'PRIMEIRO_DIA_DA_SEQUENCIA', sugestao: '' },
    };
    const desligada = { ...empresa, id: 'empresa-off', ativa: false };
    const regras = regrasEmVigorDoApp([empresa, desligada]);
    expect(regras.map((r) => r.id)).toEqual([...REGRAS_PADRAO.map((r) => r.id), 'empresa-teste']);
    const p = problemasDaEscalaPorDia(escala(['M', 'M', 'M', 'M', 'M', 'DF']), CATALOGO_SOC, { ...eu, regras });
    expect(p.get('2026-12-23')).toEqual({ gravidade: 'AVISO', mensagens: ['Você passou de 4 dias seguidos'] });
  });

  it('escala vazia ou ausente não quebra', () => {
    expect(problemasDaEscalaPorDia(null, CATALOGO_SOC, eu).size).toBe(0);
    expect(problemasDaEscalaPorDia(undefined, CATALOGO_SOC, eu).size).toBe(0);
    expect(problemasDaEscalaPorDia(escala([]), CATALOGO_SOC, eu).size).toBe(0);
  });
});
