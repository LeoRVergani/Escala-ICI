import { describe, expect, it } from 'vitest';

import type { Recado, RecadoGrupo } from './recados';
import {
  acompanharMensagens, avaliarAdocao, deveGravarAgora, diaEhSoConsulta, diaLocalBrasil, ehNovaAbertura, estadoDaMensagem, juntarPendentes, lerUsoDia,
  pendenteVazio, perfilDeUso, registrarAberturaNoPendente, registrarTelaNoPendente, resumirUso, rotuloUltimoAcesso, situacaoDeUso, somarDias, temPendente,
  type PessoaParaUso, type UsoDia,
} from './usoApp';

const HOJE = '2026-12-09';
const AGORA_ISO = '2026-12-09T17:00:00.000Z'; // 14:00 em Brasília

function uso(login: string, dia: string, telas: UsoDia['telas'], extra: Partial<UsoDia> = {}): UsoDia {
  return {
    login, equipeId: 'soc', dia, primeiraAberturaEm: `${dia}T12:00:00.000Z`, ultimaAberturaEm: `${dia}T12:00:00.000Z`,
    aberturas: 1, telas, plataforma: 'instalado', versaoApp: '3.16.0', ...extra,
  };
}

const EQUIPE: PessoaParaUso[] = [
  { login: 'ana', nome: 'Ana', equipeId: 'soc' },
  { login: 'bia', nome: 'Bia', equipeId: 'soc' },
  { login: 'caio', nome: 'Caio', equipeId: 'soc' },
  { login: 'davi', nome: 'Davi', equipeId: 'soc' },
  { login: 'eva', nome: 'Eva', equipeId: 'soc', ativo: false },
];

describe('dia e datas (Brasília, igual às Regras)', () => {
  it('a virada do dia é às 03:00 UTC', () => {
    expect(diaLocalBrasil(new Date('2026-12-09T02:59:59Z'))).toBe('2026-12-08');
    expect(diaLocalBrasil(new Date('2026-12-09T03:00:00Z'))).toBe('2026-12-09');
  });
  it('soma dias atravessando mês e ano', () => {
    expect(somarDias('2026-12-30', 3)).toBe('2027-01-02');
    expect(somarDias('2027-03-01', -1)).toBe('2027-02-28');
  });
});

describe('o que o App junta antes de gravar', () => {
  it('abertura nova só depois de 30 minutos parado (ou na primeira vez)', () => {
    expect(ehNovaAbertura(null, 1_000)).toBe(true);
    expect(ehNovaAbertura(1_000, 1_000 + 29 * 60_000)).toBe(false);
    expect(ehNovaAbertura(1_000, 1_000 + 30 * 60_000)).toBe(true);
  });
  it('grava logo no primeiro registro e depois no máximo a cada 5 minutos', () => {
    expect(deveGravarAgora(null, 10)).toBe(true);
    expect(deveGravarAgora(1_000, 1_000 + 4 * 60_000)).toBe(false);
    expect(deveGravarAgora(1_000, 1_000 + 5 * 60_000)).toBe(true);
  });
  it('soma aberturas e telas, e junta o lote devolvido sem perder nada', () => {
    let lote = registrarAberturaNoPendente(pendenteVazio());
    lote = registrarTelaNoPendente(registrarTelaNoPendente(lote, 'hoje'), 'minha');
    expect(temPendente(lote)).toBe(true);
    expect(temPendente(pendenteVazio())).toBe(false);
    const novo = registrarTelaNoPendente(pendenteVazio(), 'hoje');
    expect(juntarPendentes(lote, novo)).toEqual({ aberturas: 1, telas: { hoje: 2, minha: 1 } });
  });
});

describe('lerUsoDia', () => {
  it('lê um documento bom e ignora tela desconhecida ou valor ruim', () => {
    const lido = lerUsoDia({
      login: 'ana', equipeId: 'soc', dia: HOJE, ultimaAberturaEm: AGORA_ISO, aberturas: 2,
      telas: { hoje: 2, minha: 1, inventada: 9, perfil: 'x', equipe: -1 }, plataforma: 'instalado', versaoApp: '3.16.0',
    });
    expect(lido?.telas).toEqual({ hoje: 2, minha: 1 });
    expect(lido?.primeiraAberturaEm).toBe(AGORA_ISO);
  });
  it('documento malformado vira null', () => {
    expect(lerUsoDia({ login: 'ana', dia: 'ontem', ultimaAberturaEm: AGORA_ISO })).toBeNull();
    expect(lerUsoDia({ dia: HOJE, ultimaAberturaEm: AGORA_ISO })).toBeNull();
  });
});

describe('quem só consulta a escala', () => {
  it('um dia só com Hoje/Agenda é "só consulta"; qualquer outra tela tira dessa conta', () => {
    expect(diaEhSoConsulta({ telas: { hoje: 3 } })).toBe(true);
    expect(diaEhSoConsulta({ telas: { hoje: 1, minha: 2 } })).toBe(true);
    expect(diaEhSoConsulta({ telas: { hoje: 1, trocas: 1 } })).toBe(false);
    expect(diaEhSoConsulta({ telas: {} })).toBe(false);
  });
  it('o perfil pede pelo menos 3 dias e 80% deles só olhando a escala', () => {
    expect(perfilDeUso(0, 0)).toBe('SEM_ACESSO');
    expect(perfilDeUso(2, 2)).toBe('POUCOS_ACESSOS');
    expect(perfilDeUso(10, 8)).toBe('SO_CONSULTA');
    expect(perfilDeUso(10, 7)).toBe('USA_RECURSOS');
  });
  it('situação pelo último dia de uso', () => {
    expect(situacaoDeUso(HOJE, HOJE)).toBe('HOJE');
    expect(situacaoDeUso('2026-12-03', HOJE)).toBe('SEMANA');
    expect(situacaoDeUso('2026-12-02', HOJE)).toBe('PARADO');
    expect(situacaoDeUso(null, HOJE)).toBe('SEM_ACESSO');
  });
});

describe('resumirUso', () => {
  const docs: UsoDia[] = [
    uso('ana', HOJE, { hoje: 2, minha: 1 }, { aberturas: 3 }),
    uso('ana', '2026-12-08', { hoje: 1 }),
    uso('ana', '2026-12-07', { hoje: 1, trocas: 1 }),
    uso('bia', '2026-12-08', { hoje: 1 }),
    uso('bia', '2026-12-05', { hoje: 1 }),
    uso('bia', '2026-12-04', { hoje: 1 }),
    uso('caio', '2026-11-28', { hoje: 1 }),
    uso('eva', HOJE, { hoje: 1 }), // inativa: não conta
    uso('zeca', HOJE, { hoje: 1 }), // não é da equipe: não conta
    uso('davi', '2026-10-01', { hoje: 1 }), // fora da janela de 30 dias
  ];
  const resumo = resumirUso({ pessoas: EQUIPE, docs, hojeIso: HOJE });

  it('conta só gente ativa da equipe e só a janela pedida', () => {
    expect(resumo.total).toBe(4);
    expect(resumo.hoje).toBe(1);
    expect(resumo.semana).toBe(2); // ana (hoje) + bia (ontem)
    expect(resumo.mes).toBe(3); // + caio há 11 dias
    expect(resumo.semAcesso).toBe(1); // davi
    expect(resumo.taxaHoje).toBe(25);
    expect(resumo.taxaSemana).toBe(50);
  });

  it('monta a série diária (do mais antigo para hoje) com pessoas e aberturas', () => {
    expect(resumo.serie).toHaveLength(30);
    expect(resumo.serie[29]).toEqual({ dia: HOJE, pessoas: 1, aberturas: 3 });
    expect(resumo.serie[28]).toEqual({ dia: '2026-12-08', pessoas: 2, aberturas: 2 });
    expect(resumo.aberturasHoje).toBe(3);
  });

  it('ordena: acessou hoje primeiro, quem nunca entrou por último', () => {
    expect(resumo.pessoas.map((pessoa) => pessoa.login)).toEqual(['ana', 'bia', 'caio', 'davi']);
    const ana = resumo.pessoas[0];
    expect(ana?.diasComUso).toBe(3);
    expect(ana?.diasSoConsulta).toBe(2); // hoje (Hoje+Agenda) e dia 08 só olharam a escala; o dia 07 teve Trocas
    expect(ana?.telasMaisVistas[0]).toEqual({ tela: 'hoje', vezes: 4 });
  });

  it('as telas mais vistas contam pessoas diferentes', () => {
    expect(resumo.porTela[0]).toMatchObject({ tela: 'hoje', pessoas: 3 });
    expect(resumo.porTela.find((item) => item.tela === 'trocas')).toMatchObject({ pessoas: 1, vezes: 1 });
  });

  it('janela de 7 dias deixa de fora o que é mais antigo', () => {
    const curto = resumirUso({ pessoas: EQUIPE, docs, hojeIso: HOJE, janelaDias: 7 });
    expect(curto.serie).toHaveLength(7);
    expect(curto.mes).toBe(2);
    expect(curto.pessoas.find((pessoa) => pessoa.login === 'caio')?.situacao).toBe('SEM_ACESSO');
  });
});

describe('rotuloUltimoAcesso', () => {
  it('fala hoje, ontem e há N dias no horário de Brasília', () => {
    expect(rotuloUltimoAcesso('2026-12-09T16:40:00.000Z', AGORA_ISO)).toBe('hoje às 13:40');
    expect(rotuloUltimoAcesso('2026-12-08T12:10:00.000Z', AGORA_ISO)).toBe('ontem às 09:10');
    expect(rotuloUltimoAcesso('2026-12-06T12:00:00.000Z', AGORA_ISO)).toBe('há 3 dias');
    expect(rotuloUltimoAcesso(null, AGORA_ISO)).toBe('Nunca');
  });
});

describe('avaliarAdocao', () => {
  const base = { total: 10, mes: 9, janelaDias: 30, soConsulta: 2 };
  it('descreve os números por faixa, sem dizer o que decidir', () => {
    expect(avaliarAdocao({ ...base, semana: 8, taxaSemana: 80 }, true)).toMatchObject({ nivel: 'ALTA', titulo: 'Boa adoção' });
    expect(avaliarAdocao({ ...base, semana: 5, taxaSemana: 50 }, true)).toMatchObject({ nivel: 'MEDIA' });
    expect(avaliarAdocao({ ...base, semana: 2, taxaSemana: 20 }, true)).toMatchObject({ nivel: 'BAIXA' });
    expect(avaliarAdocao({ ...base, semana: 8, taxaSemana: 80 }, true).texto).toContain('8 de 10 pessoas abriram o App nos últimos 7 dias (80%)');
  });
  it('sem registros ainda explica que a contagem começa na versão nova', () => {
    expect(avaliarAdocao({ ...base, semana: 0, taxaSemana: 0 }, false).nivel).toBe('SEM_DADOS');
    expect(avaliarAdocao({ total: 0, semana: 0, taxaSemana: 0, soConsulta: 0, mes: 0, janelaDias: 30 }, false).titulo).toBe('Sem pessoas para medir');
  });
});

describe('mensagens: chegou, viu, respondeu', () => {
  it('o estado vai do mais avançado para o menos', () => {
    expect(estadoDaMensagem({ recebidaEm: null, visualizadaEm: null, respondidaEm: null })).toBe('ENVIADA');
    expect(estadoDaMensagem({ recebidaEm: 'a', visualizadaEm: null, respondidaEm: null })).toBe('RECEBIDA');
    expect(estadoDaMensagem({ recebidaEm: 'a', visualizadaEm: 'b', respondidaEm: null })).toBe('VISUALIZADA');
    expect(estadoDaMensagem({ recebidaEm: null, visualizadaEm: null, respondidaEm: 'c' })).toBe('RESPONDIDA');
  });

  const recado: Recado = {
    id: 'r1', schemaVersion: 2, equipeId: 'soc', grupoPlantaoId: '', remetenteLogin: 'chefe', remetenteNome: 'Chefe', destinatarioLogin: 'ana', destinatarioNome: 'Ana',
    texto: 'Cobre sábado?', status: 'ENVIADO', resposta: '', criadoEm: '2026-12-09T12:00:00.000Z', respondidoEm: null, expiraEm: '2026-12-12T12:00:00.000Z',
    recebidoEm: '2026-12-09T12:01:00.000Z', visualizadoEm: null,
  };
  const grupo: RecadoGrupo = {
    id: 'g1', schemaVersion: 1, alvoTipo: 'EQUIPE', alvoId: 'soc', alvoNome: 'Equipe SOC', remetenteLogin: 'chefe', remetenteNome: 'Chefe',
    texto: 'Escala publicada', criadoEm: '2026-12-09T15:00:00.000Z', expiraEm: '2026-12-12T15:00:00.000Z',
    respostas: [{ login: 'ana', nome: 'Ana', texto: 'Entendi', em: '2026-12-09T15:30:00.000Z' }],
    leituras: [
      { login: 'ana', recebidoEm: '2026-12-09T15:01:00.000Z', visualizadoEm: '2026-12-09T15:20:00.000Z' },
      { login: 'bia', recebidoEm: '2026-12-09T15:02:00.000Z', visualizadoEm: '2026-12-09T15:40:00.000Z' },
      { login: 'caio', recebidoEm: '2026-12-09T15:03:00.000Z', visualizadoEm: null },
    ],
  };
  const lista = acompanharMensagens({
    pessoas: [recado],
    grupos: [grupo],
    membrosDaEquipe: () => [{ login: 'ana', nome: 'Ana' }, { login: 'bia', nome: 'Bia' }, { login: 'caio', nome: 'Caio' }, { login: 'davi', nome: 'Davi' }, { login: 'chefe', nome: 'Chefe' }],
  });

  it('mensagem para uma pessoa mostra o andamento dela', () => {
    const individual = lista.find((item) => item.id === 'r1');
    expect(individual?.destinatarios[0]?.estado).toBe('RECEBIDA');
    expect(individual).toMatchObject({ recebidas: 1, visualizadas: 0, respondidas: 0, totalEsperado: 1 });
  });

  it('mensagem para a equipe conta quem chegou, viu e respondeu — e quem ainda não recebeu', () => {
    const doGrupo = lista.find((item) => item.id === 'g1');
    expect(doGrupo).toMatchObject({ totalEsperado: 4, recebidas: 3, visualizadas: 2, respondidas: 1 });
    expect(doGrupo?.destinatarios.map((item) => [item.login, item.estado])).toEqual([
      ['ana', 'RESPONDIDA'], ['bia', 'VISUALIZADA'], ['caio', 'RECEBIDA'], ['davi', 'ENVIADA'],
    ]);
  });

  it('a mais nova vem primeiro e o remetente nunca aparece como destinatário', () => {
    expect(lista.map((item) => item.id)).toEqual(['g1', 'r1']);
    expect(lista.flatMap((item) => item.destinatarios.map((destinatario) => destinatario.login))).not.toContain('chefe');
  });
});
