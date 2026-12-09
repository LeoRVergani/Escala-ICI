/**
 * USO-APP-1 — quem abre o App e o que olha, para a liderança decidir se o projeto está valendo a pena.
 *
 * Um documento por pessoa por dia (`usoApp/{login}_{AAAA-MM-DD}`), com poucas escritas: o App junta as telas vistas na
 * memória e grava no máximo uma vez a cada 5 minutos (e já na abertura). Nada do que a pessoa FEZ é guardado, só
 * "abriu" e "viu a tela X". A pessoa só grava o PRÓPRIO documento; só a liderança da equipe lê o da equipe.
 *
 * Módulo PURO (sem Firebase nem React): tipos, regras de contagem e o resumo que o Dashboard mostra.
 */
import type { Recado, RecadoGrupo } from './recados';

// ---------------------------------------------------------------- telas e constantes

export const TELAS_RASTREADAS = ['hoje', 'minha', 'trocas', 'plantao', 'recados', 'equipe', 'perfil'] as const;
export type TelaRastreada = (typeof TELAS_RASTREADAS)[number];

export const ROTULO_TELA: Readonly<Record<TelaRastreada, string>> = {
  hoje: 'Hoje',
  minha: 'Agenda',
  trocas: 'Trocas',
  plantao: 'Plantão',
  recados: 'Mensagens',
  equipe: 'Equipe',
  perfil: 'Perfil',
};

/** Quem só olha estas telas "abriu só para ver a escala e o dia em que trabalha". */
export const TELAS_DE_CONSULTA: readonly TelaRastreada[] = ['hoje', 'minha'];

/** Teto por documento/dia — as Regras repetem estes números. */
export const LIMITE_ABERTURAS_POR_DIA = 200;
export const LIMITE_VISTAS_POR_TELA = 500;
/** O App grava, no máximo, uma vez a cada tantos minutos (o 1º registro do dia sai logo ao abrir). */
export const INTERVALO_GRAVACAO_MS = 5 * 60_000;
/** Voltar ao App depois deste tempo parado conta como uma nova abertura. */
export const OCIOSO_NOVA_ABERTURA_MS = 30 * 60_000;
export const JANELA_PADRAO_DIAS = 30;

export type PlataformaUso = 'instalado' | 'navegador';

export interface UsoDia {
  login: string;
  equipeId: string;
  /** AAAA-MM-DD no horário de Brasília (o mesmo que as Regras calculam). */
  dia: string;
  /** ISO 8601 */
  primeiraAberturaEm: string;
  ultimaAberturaEm: string;
  aberturas: number;
  telas: Partial<Record<TelaRastreada, number>>;
  plataforma: PlataformaUso | '';
  versaoApp: string;
}

export function idUsoDia(login: string, dia: string): string {
  return `${login}_${dia}`;
}

/** O dia no horário de Brasília (UTC-3, sem horário de verão) — IGUAL à `dataLocalBrasil()` das Regras. */
export function diaLocalBrasil(instante: Date): string {
  return new Date(instante.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
}

export function somarDias(dia: string, quantidade: number): string {
  const base = new Date(`${dia}T12:00:00Z`);
  base.setUTCDate(base.getUTCDate() + quantidade);
  return base.toISOString().slice(0, 10);
}

function diferencaEmDias(maisNovo: string, maisAntigo: string): number {
  return Math.round((Date.parse(`${maisNovo}T12:00:00Z`) - Date.parse(`${maisAntigo}T12:00:00Z`)) / 86_400_000);
}

export function ehTelaRastreada(valor: string): valor is TelaRastreada {
  return (TELAS_RASTREADAS as readonly string[]).includes(valor);
}

// ---------------------------------------------------------------- o que o App junta antes de gravar

export interface PendenteDeUso {
  aberturas: number;
  telas: Partial<Record<TelaRastreada, number>>;
}

export function pendenteVazio(): PendenteDeUso {
  return { aberturas: 0, telas: {} };
}

export function temPendente(pendente: PendenteDeUso): boolean {
  return pendente.aberturas > 0 || Object.values(pendente.telas).some((vezes) => (vezes ?? 0) > 0);
}

export function registrarAberturaNoPendente(pendente: PendenteDeUso): PendenteDeUso {
  return { ...pendente, aberturas: pendente.aberturas + 1 };
}

export function registrarTelaNoPendente(pendente: PendenteDeUso, tela: TelaRastreada): PendenteDeUso {
  return { ...pendente, telas: { ...pendente.telas, [tela]: (pendente.telas[tela] ?? 0) + 1 } };
}

/** Soma dois lotes (usado para devolver o lote que não gravou). */
export function juntarPendentes(a: PendenteDeUso, b: PendenteDeUso): PendenteDeUso {
  const telas: Partial<Record<TelaRastreada, number>> = {};
  for (const tela of TELAS_RASTREADAS) {
    const total = (a.telas[tela] ?? 0) + (b.telas[tela] ?? 0);
    if (total > 0) telas[tela] = total;
  }
  return { aberturas: a.aberturas + b.aberturas, telas };
}

/** Voltar ao App depois de muito tempo parado (ou abrir pela primeira vez) é uma NOVA abertura. */
export function ehNovaAbertura(ultimaAtividadeMs: number | null, agoraMs: number): boolean {
  return ultimaAtividadeMs === null || agoraMs - ultimaAtividadeMs >= OCIOSO_NOVA_ABERTURA_MS;
}

/** Grava logo no primeiro registro do dia; depois, no máximo uma vez por intervalo (poupa a cota gratuita). */
export function deveGravarAgora(ultimaGravacaoMs: number | null, agoraMs: number): boolean {
  return ultimaGravacaoMs === null || agoraMs - ultimaGravacaoMs >= INTERVALO_GRAVACAO_MS;
}

// ---------------------------------------------------------------- leitura do banco

/** O que veio do banco (datas já em ISO). Malformado vira `null`. */
export function lerUsoDia(dados: Record<string, unknown>): UsoDia | null {
  if (typeof dados !== 'object' || dados === null) return null;
  const texto = (valor: unknown) => (typeof valor === 'string' ? valor : null);
  const login = texto(dados.login);
  const dia = texto(dados.dia);
  const ultima = texto(dados.ultimaAberturaEm);
  if (!login || !dia || !/^\d{4}-\d{2}-\d{2}$/u.test(dia) || !ultima) return null;
  const telas: Partial<Record<TelaRastreada, number>> = {};
  const bruto = dados.telas !== null && typeof dados.telas === 'object' ? dados.telas as Record<string, unknown> : {};
  for (const [tela, vezes] of Object.entries(bruto)) {
    if (ehTelaRastreada(tela) && typeof vezes === 'number' && Number.isFinite(vezes) && vezes > 0) telas[tela] = vezes;
  }
  const plataforma = texto(dados.plataforma);
  return {
    login,
    equipeId: texto(dados.equipeId) ?? '',
    dia,
    primeiraAberturaEm: texto(dados.primeiraAberturaEm) ?? ultima,
    ultimaAberturaEm: ultima,
    aberturas: typeof dados.aberturas === 'number' && Number.isFinite(dados.aberturas) ? dados.aberturas : 0,
    telas,
    plataforma: plataforma === 'instalado' || plataforma === 'navegador' ? plataforma : '',
    versaoApp: texto(dados.versaoApp) ?? '',
  };
}

// ---------------------------------------------------------------- resumo para o Dashboard

export interface PessoaParaUso {
  login: string;
  nome: string;
  equipeId: string;
  ativo?: boolean;
}

export type SituacaoUso = 'HOJE' | 'SEMANA' | 'PARADO' | 'SEM_ACESSO';
export type PerfilDeUso = 'SO_CONSULTA' | 'USA_RECURSOS' | 'POUCOS_ACESSOS' | 'SEM_ACESSO';

export const ROTULO_SITUACAO_USO: Readonly<Record<SituacaoUso, string>> = {
  HOJE: 'Acessou hoje',
  SEMANA: 'Nos últimos 7 dias',
  PARADO: 'Parado há 7+ dias',
  SEM_ACESSO: 'Sem acesso',
};

export const ROTULO_PERFIL_USO: Readonly<Record<PerfilDeUso, string>> = {
  SO_CONSULTA: 'Só consulta a escala',
  USA_RECURSOS: 'Usa os recursos',
  POUCOS_ACESSOS: 'Poucos acessos',
  SEM_ACESSO: 'Não usa',
};

export interface PessoaUso {
  login: string;
  nome: string;
  equipeId: string;
  situacao: SituacaoUso;
  perfil: PerfilDeUso;
  ultimaAberturaEm: string | null;
  /** Dias, na janela, em que a pessoa abriu o App. */
  diasComUso: number;
  /** Desses, quantos só olharam Hoje/Agenda (nada além de ver a escala). */
  diasSoConsulta: number;
  aberturas: number;
  telasMaisVistas: Array<{ tela: TelaRastreada; vezes: number }>;
  plataforma: PlataformaUso | '';
  versaoApp: string;
}

export interface PontoDaSerie {
  dia: string;
  pessoas: number;
  aberturas: number;
}

export interface ResumoUso {
  janelaDias: number;
  total: number;
  hoje: number;
  semana: number;
  mes: number;
  semAcesso: number;
  /** Pessoas cujo uso se resume a ver a escala. */
  soConsulta: number;
  aberturasHoje: number;
  /** 0–100 */
  taxaHoje: number;
  taxaSemana: number;
  serie: PontoDaSerie[];
  porTela: Array<{ tela: TelaRastreada; pessoas: number; vezes: number }>;
  pessoas: PessoaUso[];
}

/** Um dia de uso é "só consulta" quando a pessoa só olhou a escala (Hoje/Agenda). */
export function diaEhSoConsulta(uso: Pick<UsoDia, 'telas'>): boolean {
  const vistas = TELAS_RASTREADAS.filter((tela) => (uso.telas[tela] ?? 0) > 0);
  return vistas.length > 0 && vistas.every((tela) => TELAS_DE_CONSULTA.includes(tela));
}

export function perfilDeUso(diasComUso: number, diasSoConsulta: number): PerfilDeUso {
  if (diasComUso === 0) return 'SEM_ACESSO';
  if (diasComUso < 3) return 'POUCOS_ACESSOS';
  return diasSoConsulta / diasComUso >= 0.8 ? 'SO_CONSULTA' : 'USA_RECURSOS';
}

export function situacaoDeUso(ultimoDia: string | null, hojeIso: string): SituacaoUso {
  if (ultimoDia === null) return 'SEM_ACESSO';
  const atras = diferencaEmDias(hojeIso, ultimoDia);
  if (atras <= 0) return 'HOJE';
  return atras <= 6 ? 'SEMANA' : 'PARADO';
}

const percentual = (parte: number, total: number) => (total === 0 ? 0 : Math.round((parte / total) * 100));

export function resumirUso(entrada: {
  pessoas: readonly PessoaParaUso[];
  docs: readonly UsoDia[];
  hojeIso: string;
  janelaDias?: number;
}): ResumoUso {
  const janelaDias = entrada.janelaDias ?? JANELA_PADRAO_DIAS;
  const inicio = somarDias(entrada.hojeIso, -(janelaDias - 1));
  const base = entrada.pessoas.filter((pessoa) => pessoa.ativo !== false);
  const logins = new Set(base.map((pessoa) => pessoa.login));
  const naJanela = entrada.docs.filter((uso) => uso.dia >= inicio && uso.dia <= entrada.hojeIso && logins.has(uso.login));

  const porLogin = new Map<string, UsoDia[]>();
  for (const uso of naJanela) porLogin.set(uso.login, [...(porLogin.get(uso.login) ?? []), uso]);

  const pessoas: PessoaUso[] = base.map((pessoa) => {
    const dias = (porLogin.get(pessoa.login) ?? []).sort((a, b) => a.dia.localeCompare(b.dia));
    const ultimo = dias[dias.length - 1] ?? null;
    const diasSoConsulta = dias.filter(diaEhSoConsulta).length;
    const totais = new Map<TelaRastreada, number>();
    for (const uso of dias) {
      for (const tela of TELAS_RASTREADAS) totais.set(tela, (totais.get(tela) ?? 0) + (uso.telas[tela] ?? 0));
    }
    return {
      login: pessoa.login,
      nome: pessoa.nome,
      equipeId: pessoa.equipeId,
      situacao: situacaoDeUso(ultimo?.dia ?? null, entrada.hojeIso),
      perfil: perfilDeUso(dias.length, diasSoConsulta),
      ultimaAberturaEm: ultimo?.ultimaAberturaEm ?? null,
      diasComUso: dias.length,
      diasSoConsulta,
      aberturas: dias.reduce((soma, uso) => soma + uso.aberturas, 0),
      telasMaisVistas: [...totais.entries()]
        .filter(([, vezes]) => vezes > 0)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 3)
        .map(([tela, vezes]) => ({ tela, vezes })),
      plataforma: ultimo?.plataforma ?? '',
      versaoApp: ultimo?.versaoApp ?? '',
    };
  });

  const serie: PontoDaSerie[] = [];
  for (let indice = janelaDias - 1; indice >= 0; indice -= 1) {
    const dia = somarDias(entrada.hojeIso, -indice);
    const doDia = naJanela.filter((uso) => uso.dia === dia);
    serie.push({ dia, pessoas: new Set(doDia.map((uso) => uso.login)).size, aberturas: doDia.reduce((soma, uso) => soma + uso.aberturas, 0) });
  }

  const porTela = TELAS_RASTREADAS.map((tela) => {
    const comTela = naJanela.filter((uso) => (uso.telas[tela] ?? 0) > 0);
    return { tela, pessoas: new Set(comTela.map((uso) => uso.login)).size, vezes: comTela.reduce((soma, uso) => soma + (uso.telas[tela] ?? 0), 0) };
  }).sort((a, b) => b.pessoas - a.pessoas || b.vezes - a.vezes);

  const hoje = pessoas.filter((pessoa) => pessoa.situacao === 'HOJE').length;
  const semana = pessoas.filter((pessoa) => pessoa.situacao === 'HOJE' || pessoa.situacao === 'SEMANA').length;
  const mes = pessoas.filter((pessoa) => pessoa.situacao !== 'SEM_ACESSO').length;
  return {
    janelaDias,
    total: base.length,
    hoje,
    semana,
    mes,
    semAcesso: base.length - mes,
    soConsulta: pessoas.filter((pessoa) => pessoa.perfil === 'SO_CONSULTA').length,
    aberturasHoje: serie[serie.length - 1]?.aberturas ?? 0,
    taxaHoje: percentual(hoje, base.length),
    taxaSemana: percentual(semana, base.length),
    serie,
    porTela,
    pessoas: pessoas.sort(ordenarPessoasDeUso),
  };
}

const ORDEM_SITUACAO: Record<SituacaoUso, number> = { HOJE: 0, SEMANA: 1, PARADO: 2, SEM_ACESSO: 3 };

/** Quem acessou há menos tempo primeiro; quem nunca entrou por último (e por nome). */
export function ordenarPessoasDeUso(a: PessoaUso, b: PessoaUso): number {
  return ORDEM_SITUACAO[a.situacao] - ORDEM_SITUACAO[b.situacao]
    || (b.ultimaAberturaEm ?? '').localeCompare(a.ultimaAberturaEm ?? '')
    || a.nome.localeCompare(b.nome, 'pt-BR');
}

// ---------------------------------------------------------------- mensagens: recebeu / visualizou / respondeu

export type EstadoDaMensagem = 'ENVIADA' | 'RECEBIDA' | 'VISUALIZADA' | 'RESPONDIDA';

export const ROTULO_ESTADO_MENSAGEM: Readonly<Record<EstadoDaMensagem, string>> = {
  ENVIADA: 'Ainda não chegou',
  RECEBIDA: 'Chegou no app',
  VISUALIZADA: 'Visualizou',
  RESPONDIDA: 'Respondeu',
};

export interface DestinatarioAcompanhado {
  login: string;
  nome: string;
  estado: EstadoDaMensagem;
  recebidaEm: string | null;
  visualizadaEm: string | null;
  respondidaEm: string | null;
}

export interface MensagemAcompanhada {
  id: string;
  tipo: 'PESSOA' | 'GRUPO';
  /** "Daniel Schlottag" ou "Equipe SOC". */
  para: string;
  texto: string;
  criadoEm: string;
  expiraEm: string;
  destinatarios: DestinatarioAcompanhado[];
  /** Quantas pessoas se esperava alcançar, quando se sabe (equipe); senão, só as que já apareceram. */
  totalEsperado: number | null;
  recebidas: number;
  visualizadas: number;
  respondidas: number;
}

export function estadoDaMensagem(entrada: { recebidaEm: string | null; visualizadaEm: string | null; respondidaEm: string | null }): EstadoDaMensagem {
  if (entrada.respondidaEm !== null) return 'RESPONDIDA';
  if (entrada.visualizadaEm !== null) return 'VISUALIZADA';
  if (entrada.recebidaEm !== null) return 'RECEBIDA';
  return 'ENVIADA';
}

const ordemEstado: Record<EstadoDaMensagem, number> = { RESPONDIDA: 0, VISUALIZADA: 1, RECEBIDA: 2, ENVIADA: 3 };

function contarMensagem(destinatarios: DestinatarioAcompanhado[]) {
  // quem respondeu também viu e recebeu; quem viu também recebeu
  return {
    recebidas: destinatarios.filter((item) => item.estado !== 'ENVIADA').length,
    visualizadas: destinatarios.filter((item) => item.estado === 'VISUALIZADA' || item.estado === 'RESPONDIDA').length,
    respondidas: destinatarios.filter((item) => item.estado === 'RESPONDIDA').length,
  };
}

export function acompanharMensagens(entrada: {
  pessoas: readonly Recado[];
  grupos: readonly RecadoGrupo[];
  /** Quem a equipe tem (para saber quem AINDA não recebeu). Só vale para mensagens de equipe. */
  membrosDaEquipe: (equipeId: string) => ReadonlyArray<{ login: string; nome: string }>;
}): MensagemAcompanhada[] {
  const lista: MensagemAcompanhada[] = [];

  for (const recado of entrada.pessoas) {
    const destinatario: DestinatarioAcompanhado = {
      login: recado.destinatarioLogin,
      nome: recado.destinatarioNome,
      recebidaEm: recado.recebidoEm ?? null,
      visualizadaEm: recado.visualizadoEm ?? null,
      respondidaEm: recado.status === 'RESPONDIDO' ? recado.respondidoEm : null,
      estado: 'ENVIADA',
    };
    destinatario.estado = estadoDaMensagem(destinatario);
    lista.push({
      id: recado.id, tipo: 'PESSOA', para: recado.destinatarioNome, texto: recado.texto, criadoEm: recado.criadoEm, expiraEm: recado.expiraEm,
      destinatarios: [destinatario], totalEsperado: 1, ...contarMensagem([destinatario]),
    });
  }

  for (const grupo of entrada.grupos) {
    const nomes = new Map<string, string>();
    const esperados = grupo.alvoTipo === 'EQUIPE' ? entrada.membrosDaEquipe(grupo.alvoId).filter((membro) => membro.login !== grupo.remetenteLogin) : [];
    for (const membro of esperados) nomes.set(membro.login, membro.nome);
    for (const leitura of grupo.leituras ?? []) if (!nomes.has(leitura.login)) nomes.set(leitura.login, leitura.nome ?? leitura.login);
    for (const resposta of grupo.respostas) if (!nomes.has(resposta.login)) nomes.set(resposta.login, resposta.nome);

    const destinatarios = [...nomes.entries()].map(([login, nome]): DestinatarioAcompanhado => {
      const leitura = (grupo.leituras ?? []).find((item) => item.login === login);
      const resposta = grupo.respostas.find((item) => item.login === login);
      const item: DestinatarioAcompanhado = {
        login, nome, recebidaEm: leitura?.recebidoEm ?? null, visualizadaEm: leitura?.visualizadoEm ?? null, respondidaEm: resposta?.em ?? null, estado: 'ENVIADA',
      };
      item.estado = estadoDaMensagem(item);
      return item;
    }).sort((a, b) => ordemEstado[a.estado] - ordemEstado[b.estado] || a.nome.localeCompare(b.nome, 'pt-BR'));

    lista.push({
      id: grupo.id, tipo: 'GRUPO', para: grupo.alvoNome, texto: grupo.texto, criadoEm: grupo.criadoEm, expiraEm: grupo.expiraEm,
      destinatarios, totalEsperado: grupo.alvoTipo === 'EQUIPE' ? esperados.length : null, ...contarMensagem(destinatarios),
    });
  }

  return lista.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm) || a.id.localeCompare(b.id));
}

// ---------------------------------------------------------------- textos para a tela

/** "hoje às 13:40", "ontem às 09:10", "há 3 dias" — no horário de Brasília. */
export function rotuloUltimoAcesso(iso: string | null, agoraIso: string): string {
  if (iso === null) return 'Nunca';
  const instante = new Date(iso);
  if (Number.isNaN(instante.getTime())) return 'Nunca';
  const hora = new Date(instante.getTime() - 3 * 3_600_000).toISOString().slice(11, 16);
  const atras = diferencaEmDias(diaLocalBrasil(new Date(agoraIso)), diaLocalBrasil(instante));
  if (atras <= 0) return `hoje às ${hora}`;
  if (atras === 1) return `ontem às ${hora}`;
  return `há ${atras} dias`;
}

export type NivelDeAdocao = 'ALTA' | 'MEDIA' | 'BAIXA' | 'SEM_DADOS';

export interface AvaliacaoDeAdocao {
  nivel: NivelDeAdocao;
  titulo: string;
  texto: string;
}

/**
 * Leitura rápida para a pergunta "o app está sendo usado?". Só descreve os números (quem abriu nos últimos 7 dias);
 * a decisão de continuar o projeto é de quem lê.
 */
export function avaliarAdocao(resumo: Pick<ResumoUso, 'total' | 'semana' | 'taxaSemana' | 'soConsulta' | 'mes' | 'janelaDias'>, temRegistros: boolean): AvaliacaoDeAdocao {
  if (resumo.total === 0) return { nivel: 'SEM_DADOS', titulo: 'Sem pessoas para medir', texto: 'Nenhuma pessoa ativa nas equipes que você administra.' };
  if (!temRegistros) {
    return {
      nivel: 'SEM_DADOS',
      titulo: 'Ainda sem registros',
      texto: 'A contagem começa quando cada pessoa abrir o App atualizado (versão 3.16 ou mais nova). Volte depois de alguns dias.',
    };
  }
  const base = `${resumo.semana} de ${resumo.total} ${resumo.total === 1 ? 'pessoa abriu' : 'pessoas abriram'} o App nos últimos 7 dias (${resumo.taxaSemana}%)`;
  const consulta = resumo.soConsulta > 0
    ? ` ${resumo.soConsulta} ${resumo.soConsulta === 1 ? 'usa' : 'usam'} só para ver a escala.`
    : '';
  if (resumo.taxaSemana >= 70) return { nivel: 'ALTA', titulo: 'Boa adoção', texto: `${base}.${consulta}` };
  if (resumo.taxaSemana >= 40) return { nivel: 'MEDIA', titulo: 'Adoção média', texto: `${base}.${consulta}` };
  return { nivel: 'BAIXA', titulo: 'Adoção baixa', texto: `${base}.${consulta}` };
}
