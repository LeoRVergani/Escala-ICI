'use client';

import {
  CATALOGO_SOC,
  calcularTotais,
  competenciaOperacional,
  competenciasCandidatas,
  converterInstanteUtcParaMomento,
  formatarCompetencia,
  formatarData,
  diaSemanaEscalaCivil,
  formatarMinutos,
  formatarPeriodo,
  MAXIMO_CONTATOS_PLANTONISTA,
  mesclarDiasEscalas,
  referenciaLocal,
  resolverContextoJornada,
  resolverJornadaDia,
  selecionarEscalaPorData,
  type AtribuicaoPlantaoPersistida,
  type ContatoPlantonista,
  type ContextoJornada,
  type GrupoPlantao,
  type IntervaloTurno,
  type JornadaDia,
  type ParticipantePlantao,
  type TurnosMes,
  ROTULO_FUNCAO_PLANTAO,
  periodoDoPonto,
} from '@escala-ici/contrato';
import {
  ArrowLeftRight,
  ArrowRight,
  BellOff,
  BriefcaseBusiness,
  Bell,
  BellRing,
  Building2,
  CalendarCheck2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  XCircle,
  ChevronRight,
  Clock3,
  Coffee,
  Filter,
  List,
  LoaderCircle,
  LogOut,
  Mail,
  MessageCircle,
  Moon,
  Phone,
  Plus,
  RefreshCw,
  Radio,
  Search,
  ShieldCheck,
  Sunrise,
  Sunset,
  Trash2,
  UserRound,
  Users,
  X,
  BarChart3,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  Snowflake,
  Sun,
  Info,
  CloudMoon,
  CloudMoonRain,
  BellPlus,
  TriangleAlert,
  Eye,
} from 'lucide-react';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { AppFrame, type ItemNavegacao } from '@/components/AppFrame';
import { LoginPanel } from '@/components/LoginPanel';
import {
  TelaRestaurandoSessao,
  useRestauracaoSessao,
} from '@/components/RestauracaoSessao';
import { ScheduleGrid } from '@/components/ScheduleGrid';
import { ScheduleLegend } from '@/components/ScheduleLegend';
import { sair } from '@/lib/firebase/authRepository';
import { ehErroEncerramentoFirestore, mensagemErroFirebase } from '@/lib/firebase/errors';
import { ambienteFirebaseAtual } from '@/lib/firebase/shared';
import { pushConfigurado } from '@/lib/firebase/client';
import {
  decidirEstadoCardPush,
  identificadorDispositivoAbreviado,
  rotuloConfirmacaoPush,
} from '@/lib/firebase/pushCardEstado';
import {
  desativarDispositivo,
  deviceIdExistenteLocal,
  obterOuCriarDeviceId,
  obterStatusDispositivo,
  registrarOuRenovarDispositivo,
  removerDeviceIdLocal,
} from '@/lib/firebase/pushDeviceRepository';
import {
  ativarPush,
  assinarMensagensEmPrimeiroPlano,
  assinarRenovacaoFid,
  avaliarSuporte,
  consultarServiceWorkerPush,
  desativarPush,
  limparPushAoSair as limparPushAoSairAdapter,
  repararPush,
  retomarPushSeAderido,
  testarNotificacaoLocalPush,
  type StatusServiceWorkerPush,
} from '@/lib/firebase/pushMessaging';
import { formatarDataHoraSafe, formatarDiaTrocaSafe } from '@/lib/dataSegura';
import {
  carregarEscalasEquipe,
  listarCatalogo,
  listarUsuarios,
  obterEquipe,
  observarEscalasEquipeMultiplasCompetencias,
  observarEventosEscala,
} from '@/lib/firebase/readRepository';
import { descreverNivelHierarquico } from '@/lib/organizacao';
import {
  listarAtribuicoesPlantaoPublicada,
  listarGruposPlantaoPermitidos,
  listarGruposPlantaoPorUnidadeResponsavel,
  listarParticipantesPlantao,
  obterCompetenciaPlantaoPublicadaNaData,
  obterGrupoPlantao,
  observarPublicacoesPlantao,
} from '@/lib/firebase/plantaoReadRepository';
import { atualizarContatosPlantonista, atualizarCorPlantonista } from '@/lib/firebase/plantaoWriteRepository';
import {
  atribuicoesPorDiaCivil,
  contatosAtivosDoPlantonista,
  diasCivisNoPeriodo,
  escolherGrupoPlantaoPadrao,
  estatisticasPlantaoApp,
  formatarIntervaloPlantaoCivil,
  formatarIntervaloPlantaoRelativoAHoje,
  tituloPeriodoPlantao,
  rotuloGrupoPlantao,
  diaCurtoComSemana,
  linkContatoPlantao,
  ehPlantaoMultiposto,
  ordenarPorPosto,
  resolverPlantaoAgoraPorPosto,
  SIGLA_FUNCAO_PLANTAO,
  indiceCorPlantonista,
  intervaloPlantaoCivil,
  nomeExibicaoPlantonista,
  registrarNomesPlantonistas,
  obterIniciaisParticipantePlantao,
  plataformaContatoPlantao,
  podeAcompanharTrocasPlantaoDoGrupo,
  proximosPlantoesDoUsuario,
  resolverDestaquePlantaoHoje,
  resolverPlantaoAgora,
  rotuloDesambiguadoGrupoPlantao,
  rotuloFimPlantao,
  type EstatisticasPlantaoApp,
} from './plantaoApp';
import {
  cancelarSolicitacaoTroca as cancelarSolicitacaoTrocaFirebase,
  criarSolicitacaoTroca,
  carregarEscalasDaTroca,
  criarSolicitacaoTrocaDeFolga,
  aprovarTrocaPeloApp,
  recusarTrocaPeloApp,
  marcarNotificacaoTrocaComoLida,
  observarTrocasDoGestor,
  observarNotificacoesTroca,
  observarTrocasDoUsuario,
  responderSolicitacaoTroca as responderSolicitacaoTrocaFirebase,
} from '@/lib/firebase/trocasRepository';
import {
  cancelarSolicitacaoTrocaPlantao as cancelarSolicitacaoTrocaPlantaoFirebase,
  criarSolicitacaoTrocaPlantao,
  gestorAprovarTrocaPlantao,
  gestorRecusarTrocaPlantao,
  marcarNotificacaoTrocaPlantaoComoLida,
  observarNotificacoesTrocaPlantao,
  observarTrocasPlantaoDoGrupo,
  observarTrocasPlantaoDoUsuario,
  responderSolicitacaoTrocaPlantao as responderSolicitacaoTrocaPlantaoFirebase,
} from '@/lib/firebase/trocasPlantaoRepository';
import { obterEscopoOperacional } from '@/lib/firebase/escoposOperacionaisRepository';
import { usuarioPodeAdministrarAlvoOperacional } from '@/lib/escoposOperacionaisMatriz';
import { GESTOR_DEMO, USUARIOS_DEMO } from '@/lib/demoIdentidades';
import type { Equipe, EscopoOperacional, EventoEscala, UnidadeOrganizacional, Usuario } from '@/lib/modelos';
import { deveExibirRestauracao, podeIniciarListeners } from '@/lib/sessao';
import {
  classificarDiaSemana,
  ehDiaConsultadoHoje,
  tituloEquipeConsultada,
} from './hojeConsulta';
import {
  derivarEstadoGlobalApp,
  operacaoPrincipalHoje,
  resolverOperacoesApp,
  temJornadaPublicada,
  temPlantaoPublicado,
} from './operacoesApp';
import { ehInicioDeMes, faixaDoMes, textoPeriodoEscala } from './calendarioClareza';
import { feriadoDoDia, montarFeriados, obterFeriadosDaApi, tabelaDeReserva, type TabelaFeriados } from './feriados';
import { competenciaDoDiaNasEscalas, juntarTrocasDasCompetencias } from './trocasCompetencia';
import { CONTEXTO_ALERTAS_PADRAO, problemasDaEscalaPorDia, regrasEmVigorDoApp, type ContextoAlertasCalendario } from './alertasDoCalendario';
import { observarRegrasEscala } from '@/lib/firebase/regrasEscalaRepository';
import type { RegraEscalaSalva } from '@/lib/regrasPersistencia';

/** FERIADOS-API-1 — a tabela de feriados que o calendário usa (reserva sem internet + BrasilAPI quando responde). */
const FeriadosContext = createContext<TabelaFeriados>(tabelaDeReserva(2024, 2035));

/** ALERTA-CALENDARIO-1 — as regras da escala que o calendário usa para marcar os dias com alerta (mesmo motor do Dashboard). */
const AlertasContext = createContext<ContextoAlertasCalendario>(CONTEXTO_ALERTAS_PADRAO);
import { InformacoesParaVoce } from './informacoes/InformacoesParaVoce';
import { RecadosAviso, RecadosTela } from './recados/RecadosTela';
import { useRecados } from './recados/useRecados';
import type { AlvoRecado } from '@/lib/recados';
import type { PessoaParaRecado } from '@/components/NovaMensagem';
import { useInformacoesDoColaborador } from './informacoes/useInformacoesDoColaborador';
import { paraOColaborador } from '@/lib/informacoesDia';
import { LembretesView } from './lembretes/LembretesView';
import {
  ROTULO_STATUS_TROCA,
  SEVERIDADE_STATUS_TROCA,
  ehTrocaDeFolga,
  statusEhAtivo,
  type NotificacaoTroca,
  type SolicitacaoTrocaReal,
} from '@/lib/trocasEscala';
import {
  alertasHipoteticosDaTroca,
  descreverAlertaTroca,
  diaEhFolgaTrocavel,
  diaEhTrabalhoTrocavel,
  validarTrocaDeFolga,
} from '@/lib/trocaFolga';
import { perfilEfetivo } from '@/lib/sessao';
import { resolverEscoposOperacionais } from '@/lib/escoposOperacionais';
import { listarEquipesLeitura, listarUnidadesLeitura, obterUnidadeLeitura } from '@/lib/firebase/estruturaLeitura';
import { listarEscoposOperacionais } from '@/lib/firebase/escoposOperacionaisRepository';
import { PainelHojeEquipes, VisaoEquipesCoordenador, type EquipeJornadaVisao, type PlantaoVisao } from './VisaoCoordenador';
import { ImportarPlantaoCoordenacao } from './ImportarPlantaoCoordenacao';
import { calcularEstatisticasJornada } from './estatisticasJornada';
import { faixaHorario, normalizarFaixaHorario } from './formatoHorario';
import { detalheVersaoApp, numeroVersaoApp } from './versaoApp';
import { useUsoApp } from './usoApp/useUsoApp';
import { AlertasTurnoPerfil, type TurnoDaPessoa } from './AlertasTurnoPerfil';
import { HojePlantonista } from './HojePlantonista';
import { HojeCoordenacao, PlantoesDaCoordenacao } from './HojeCoordenacao';
import { CriarLembreteEquipe, type AlvoLembreteEquipe } from './CriarLembreteEquipe';
import { ImportarEscala6x1Coordenacao } from './ImportarEscala6x1Coordenacao';
import {
  faixaTemperatura,
  LOCAL_PREVISAO,
  obterPrevisaoHoraria,
  previsaoDoTurno,
  type HoraPrevisao,
  type TipoTempo,
} from './previsaoTempo';
import {
  AVISO_APROVACAO_NAO_PUBLICA,
  destinatariosNotificacaoGestorPlantao,
  LIMITE_MENSAGEM_TROCA_PLANTAO,
  plantoesFuturosDeOutrosParticipantes,
  plantoesFuturosDoPlantonista,
  ROTULO_STATUS_TROCA_PLANTAO,
  SEVERIDADE_STATUS_TROCA_PLANTAO,
  type NotificacaoTrocaPlantao,
  type SolicitacaoTrocaPlantao,
} from '@/lib/trocasPlantao';
import {
  contarAbasTrocaPlantao,
  contarNaoLidas,
  filtrarTrocasPlantaoPorAba,
  mensagemVaziaAbaTrocaPlantao,
  mesclarNotificacoesTrocaApp,
  type AbaTrocas,
  type ItemNotificacaoTrocaApp,
} from './trocasApp';

type Tela = 'hoje' | 'minha' | 'trocas' | 'plantao' | 'recados' | 'equipe' | 'perfil';
type ModoEscala = 'calendario' | 'agenda' | 'lembretes';

/**
 * FASE-FINAL-ESTABILIZACAO-ENTREGA-UX-PERMISSOES-1 — detalhe carregado de
 * UM Grupo de Plantão monitorado, guardado em cache por `grupoId`
 * (`detalhesPlantaoPorGrupoApp`) para trocar de chip sem nova leitura de
 * rede. `erro` é o erro de PERMISSÃO específico deste grupo (ex.: Matriz
 * não libera consulta) — nunca confundido com falha de rede/sessão, que
 * continua abortando o carregamento inteiro (`catch` externo de
 * `carregarPlantaoApp()`).
 */
interface DetalhePlantaoGrupo {
  escopoOperacional: EscopoOperacional | null;
  competencia: string | null;
  periodo: { inicio: string; fim: string } | null;
  atribuicoes: AtribuicaoPlantaoPersistida[];
  participantes: ParticipantePlantao[];
  contatos: ContatoPlantonista[] | null;
  erro: string;
}

/**
 * FASE-APP-UX-OPERACOES-MOBILE-1 — estado tipado do feedback do editor de
 * contatos de Plantão (Perfil). Antes disso, sucesso e erro compartilhavam
 * a mesma string (`mensagemContatosApp`) sempre renderizada com a classe
 * `.admin-form-erro` (vermelha) — "Contatos atualizados." aparecia com a
 * mesma cor de um erro real. `null` = nenhum feedback pendente.
 */
type FeedbackPerfilTipo = 'sucesso' | 'erro' | 'aviso';
interface FeedbackPerfil {
  tipo: FeedbackPerfilTipo;
  mensagem: string;
}

/**
 * Estado do card "Notificações" do Perfil (Fase PUSH-PWA-1). `DEMO` e
 * `NAO_CONFIGURADO` nunca chegam a pedir permissão nem a chamar
 * `ativarPush()` — só descrevem por que a ativação não está disponível.
 */
type EstadoNotificacoesPush =
  | 'DEMO'
  | 'NAO_CONFIGURADO'
  | 'INDISPONIVEL'
  | 'BLOQUEADO'
  | 'DISPONIVEL'
  | 'ATIVANDO'
  | 'ATIVO'
  | 'PRECISA_REPARO'
  | 'ERRO';

const NAVEGACAO: ItemNavegacao[] = [
  { id: 'hoje', rotulo: 'Hoje', icone: 'home' },
  { id: 'minha', rotulo: 'Agenda', icone: 'calendar' },
  { id: 'trocas', rotulo: 'Trocas', icone: 'trocas' },
  { id: 'plantao', rotulo: 'Plantão', icone: 'plantao' },
  // RECADOS-2 — recado entre colegas da equipe ou do Plantão (mensagem e resposta livres).
  { id: 'recados', rotulo: 'Mensagens', icone: 'recados' },
  { id: 'equipe', rotulo: 'Equipe', icone: 'users' },
  { id: 'perfil', rotulo: 'Perfil', icone: 'user', apenasDesktop: true },
];

function tituloCalendario(datas: string[]): string {
  if (datas.length === 0) {
    return 'Período sem datas';
  }
  const inicio = datas[0]!;
  const fim = datas.at(-1)!;
  const mesInicio = formatarData(inicio, { month: 'long' });
  const mesFim = formatarData(fim, { month: 'long', year: 'numeric' });
  const titulo = mesInicio === mesFim
    ? mesFim
    : `${mesInicio} — ${mesFim}`;
  return titulo.charAt(0).toUpperCase() + titulo.slice(1);
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function datasDaSemana(datas: string[], dataHoje: string): string[] {
  if (datas.length <= 7) {
    return datas;
  }
  const indiceHoje = datas.indexOf(dataHoje);
  if (indiceHoje < 0) {
    return datas.slice(0, 7);
  }
  const inicio = Math.max(0, Math.min(indiceHoje - 3, datas.length - 7));
  return datas.slice(inicio, inicio + 7);
}

/**
 * FASE-APP-REDESIGN-HOJE-1 — substitui `ContextoJornada.proximoTurno`
 * (`resolverContextoJornada`, `packages/contrato/src/jornada.ts`), que só
 * enxerga UM próximo turno e fica permanentemente `null` assim que o último
 * turno do documento da competência carregada já passou. Em vez de mudar a
 * camada de dados (exigiria buscar um segundo documento de competência),
 * varremos os dias já carregados em `escala.dias` — os mesmos usados por
 * `ResumoSemana`/`CalendarioEscala` — filtrando aos dias FUTUROS (após
 * `dataHoje`) em que o usuário realmente trabalha, na ordem cronológica.
 * `limite` controla quantos itens vêm de volta (1 para o metric tile da
 * Agenda, 3 para o card "Próximos dias" da aba Hoje).
 */
function proximosDiasTrabalhados(
  escala: TurnosMes | null,
  catalogo: typeof CATALOGO_SOC,
  dataHoje: string,
  limite: number,
): IntervaloTurno[] {
  const resultado: IntervaloTurno[] = [];
  const proximasDatas = Object.keys(escala?.dias ?? {})
    .filter((data) => data > dataHoje)
    .sort();
  for (const data of proximasDatas) {
    if (resultado.length >= limite) {
      break;
    }
    const dia = resolverJornadaDia(escala, catalogo, data);
    if (dia.trabalha && dia.inicio !== undefined && dia.fim !== undefined) {
      resultado.push(dia as IntervaloTurno);
    }
  }
  return resultado;
}

function textoEstado(contexto: ContextoJornada): string {
  switch (contexto.estado) {
    case 'EM_ANDAMENTO':
      return 'Turno em andamento';
    case 'AGENDADO_HOJE':
      return 'Você trabalha hoje';
    case 'ENCERRADO_HOJE':
      return 'Jornada concluída';
    case 'NAO_TRABALHA_HOJE':
      return contexto.hoje.descricao;
    default:
      return 'Sem escala publicada';
  }
}

function IconeTurno({ codigo }: { codigo: string }) {
  if (codigo === 'MD' || codigo === 'N') {
    return <Moon />;
  }
  if (codigo === 'M') {
    return <Sunrise />;
  }
  if (codigo === 'T') {
    return <Sunset />;
  }
  return <Coffee />;
}

/**
 * HOTFIX-HE-TURNO-1 — chip do dia. A cor vem do período real
 * (`jornada.periodo`): numa Hora Extra à tarde o chip é laranja com "T",
 * mais o selo "HE" para não perder a informação de que é hora extra.
 */
function ChipJornada({
  jornada,
  as: Elemento = 'span',
  vazio = '—',
}: {
  jornada: Pick<JornadaDia, 'codigo' | 'periodo' | 'horaExtra'>;
  as?: 'span' | 'strong';
  vazio?: string;
}) {
  return (
    <Elemento
      className="shift-chip"
      data-code={jornada.periodo}
      data-hora-extra={jornada.horaExtra && jornada.periodo !== jornada.codigo ? '' : undefined}
      // NOTIFICACOES-CLARAS-1 — códigos com mais de 2 letras (FOLGA, AFA) viram pílula no calendário.
      data-longo={(jornada.periodo || '').length > 2 ? '' : undefined}
    >
      {jornada.periodo || vazio}
      {jornada.horaExtra && jornada.periodo !== jornada.codigo && (
        <span className="shift-chip-he" aria-label="Hora extra">HE</span>
      )}
    </Elemento>
  );
}

/** PLANTAO-LEMBRADO-1 — só a PREFERÊNCIA de qual Grupo abrir (o ID), por conta, neste aparelho. Nunca dado da escala. */
function chaveGrupoPreferido(login: string): string {
  return `escala-ici:plantao-selecionado:${login}`;
}

function lerGrupoPreferido(login: string): string | null {
  try {
    return window.localStorage.getItem(chaveGrupoPreferido(login));
  } catch {
    return null;
  }
}

function lembrarGrupoPreferido(login: string, grupoId: string): void {
  try {
    window.localStorage.setItem(chaveGrupoPreferido(login), grupoId);
  } catch {
    // modo privado/sem espaço: só não lembra
  }
}

/** ALERTAS-TURNO-1 — turnos que a pessoa faz no mês (um por período), para escolher o intervalo. */
function turnosDaPessoaNoMes(escala: TurnosMes | null | undefined, catalogo: typeof CATALOGO_SOC): TurnoDaPessoa[] {
  if (!escala) return [];
  const vistos = new Map<string, TurnoDaPessoa>();
  for (const data of Object.keys(escala.dias).sort()) {
    const jornada = resolverJornadaDia(escala, catalogo, data);
    if (!jornada.trabalha || !jornada.inicio || !jornada.fim) continue;
    if (!['MD', 'M', 'T', 'N'].includes(jornada.periodo) || vistos.has(jornada.periodo)) continue;
    vistos.set(jornada.periodo, {
      periodo: jornada.periodo as TurnoDaPessoa['periodo'],
      descricao: catalogo[jornada.periodo]?.descricao ?? jornada.descricao,
      inicio: jornada.inicio,
      fim: jornada.fim,
    });
  }
  return ['MD', 'M', 'T', 'N'].map((periodo) => vistos.get(periodo)).filter((item): item is TurnoDaPessoa => item !== undefined);
}

/** HISTORICO-TROCAS-COORD-1 — rótulo de cada decisão no histórico da equipe. */
const ROTULO_STATUS_HISTORICO_TROCA: Partial<Record<string, string>> = {
  APROVADA_PUBLICADA: 'Aprovada',
  RECUSADA_GESTOR: 'Recusada pelo gestor',
  RECUSADA_USUARIO: 'Recusada pelo colega',
  CANCELADA_SOLICITANTE: 'Cancelada',
  EXPIRADA: 'Expirada',
};

/** HOJE-COORDENACAO-1 — previsão compacta (ícone + temperatura) no horário de um turno. */
function PrevisaoCompacta({ horas, data, inicio, fim }: { horas: readonly HoraPrevisao[] | null; data: string; inicio: string; fim: string }) {
  const previsao = horas ? previsaoDoTurno(horas, data, inicio, fim) : null;
  if (!previsao) return null;
  return (
    <span className="tempo-dia" data-tipo={previsao.tipo} data-noite={previsao.noite ? '' : undefined} title={`${previsao.rotulo} · ${faixaTemperatura(previsao)} no turno`}>
      <IconeTempo tipo={previsao.tipo} size={16} noite={previsao.noite} />
      <strong>{previsao.tempMax}°</strong>
      {previsao.chuvaMax !== null && previsao.chuvaMax >= 30 && <small><Droplets size={11} aria-hidden="true" />{previsao.chuvaMax}%</small>}
    </span>
  );
}

/** HOJE-PLANTONISTA-1 — previsão do tempo no horário do plantão (mesmo visual do "Seu turno hoje"). */
function PrevisaoNoHorario({ horas, data, inicio, fim }: { horas: readonly HoraPrevisao[] | null; data: string; inicio: string; fim: string }) {
  const previsao = horas ? previsaoDoTurno(horas, data, inicio, fim) : null;
  if (!previsao) return null;
  return (
    <div className="tempo-turno" data-tipo={previsao.tipo} data-noite={previsao.noite ? '' : undefined} title={`Previsão para o seu plantão · ${LOCAL_PREVISAO.nome}`}>
      <span className="tempo-turno-icone"><IconeTempo tipo={previsao.tipo} size={40} noite={previsao.noite} /></span>
      <span className="tempo-turno-texto">
        <strong>{faixaTemperatura(previsao)}</strong>
        <span className="tempo-turno-condicao">{previsao.rotulo}</span>
        {previsao.chuvaMax !== null && previsao.chuvaMax >= 20 && (
          <span className="tempo-turno-chuva"><Droplets size={12} aria-hidden="true" /> {previsao.chuvaMax}% de chuva</span>
        )}
        <small>No seu plantão · {LOCAL_PREVISAO.nome}</small>
      </span>
    </div>
  );
}

/** PREVISAO-TEMPO-1 — ícone do tempo (sol, nuvem, chuva…). */
function IconeTempo({ tipo, size = 18, noite = false }: { tipo: TipoTempo; size?: number; noite?: boolean }) {
  const props = { size, 'aria-hidden': true as const };
  // PREVISAO-NOITE-1 — turno de noite: lua no lugar do sol.
  if (noite && tipo === 'sol') return <Moon {...props} />;
  if (noite && tipo === 'parcial') return <CloudMoon {...props} />;
  if (noite && tipo === 'chuva') return <CloudMoonRain {...props} />;
  switch (tipo) {
    case 'sol': return <Sun {...props} />;
    case 'parcial': return <CloudSun {...props} />;
    case 'neblina': return <CloudFog {...props} />;
    case 'garoa': return <CloudDrizzle {...props} />;
    case 'chuva': return <CloudRain {...props} />;
    case 'tempestade': return <CloudLightning {...props} />;
    case 'neve': return <Snowflake {...props} />;
    default: return <Cloud {...props} />;
  }
}

function TurnoHoje({ contexto, horasPrevisao }: { contexto: ContextoJornada; horasPrevisao?: readonly HoraPrevisao[] | null }) {
  const turnoDestaque = contexto.turnoAtual ?? (
    contexto.hoje.trabalha
      && contexto.hoje.inicio !== undefined
      && contexto.hoje.fim !== undefined
      ? contexto.hoje as IntervaloTurno
      : null
  );
  const trabalhando = turnoDestaque !== null;

  return (
    <article
      className="today-hero"
      data-state={trabalhando ? contexto.estado : 'DESCANSO'}
      data-code={turnoDestaque?.periodo ?? ''}
    >
      <header className="today-card-heading">
        <span>Seu turno hoje</span>
      </header>
      {/* TURNO-TEMPO-LADO-1 — horário à esquerda, previsão à direita na mesma linha. */}
      <div className="today-hero-linha">
      <div className="today-hero-heading">
        <span className="today-hero-icon">
          {turnoDestaque ? <IconeTurno codigo={turnoDestaque.periodo} /> : <Coffee />}
        </span>
        <div>
          <strong className="today-shift-name">
            {turnoDestaque?.descricao ?? 'Aproveite seu dia'}
          </strong>
          {turnoDestaque && (
            <div
              className="today-hours"
              aria-label={`Das ${turnoDestaque.inicio} às ${turnoDestaque.fim}`}
            >
              <strong>{faixaHorario(turnoDestaque.inicio, turnoDestaque.fim)}</strong>
            </div>
          )}
          <span className="today-date">
            {capitalizar(formatarData(contexto.hoje.data, {
              weekday: 'long',
              day: '2-digit',
              month: 'long',
            }))}
          </span>
        </div>
      </div>
      {/* PREVISAO-TEMPO-1 — o tempo DURANTE o turno (pior condição do período). */}
      {(() => {
        const previsao = turnoDestaque && horasPrevisao
          ? previsaoDoTurno(horasPrevisao, turnoDestaque.data, turnoDestaque.inicio, turnoDestaque.fim)
          : null;
        if (!previsao) return null;
        return (
          <div className="tempo-turno" data-tipo={previsao.tipo} data-noite={previsao.noite ? '' : undefined} title={`Previsão para o seu turno · ${LOCAL_PREVISAO.nome}`}>
            <span className="tempo-turno-icone"><IconeTempo tipo={previsao.tipo} size={46} noite={previsao.noite} /></span>
            <span className="tempo-turno-texto">
              <strong>{faixaTemperatura(previsao)}</strong>
              <span className="tempo-turno-condicao">{previsao.rotulo}</span>
              {previsao.chuvaMax !== null && previsao.chuvaMax >= 20 && (
                <span className="tempo-turno-chuva"><Droplets size={12} aria-hidden="true" /> {previsao.chuvaMax}% de chuva</span>
              )}
              <small><span className="tempo-turno-prefixo">No seu turno · </span>{LOCAL_PREVISAO.nome}</small>
            </span>
          </div>
        );
      })()}
      </div>

      {turnoDestaque ? (
        <div className="today-meta">
          <span className="live-badge"><i /> {textoEstado(contexto)}</span>
          <ChipJornada jornada={turnoDestaque} />
          <span>{formatarMinutos(turnoDestaque.duracaoMinutos)}</span>
          {turnoDestaque.viraDia && <span>termina no dia seguinte</span>}
        </div>
      ) : (
        <p className="today-rest-copy">
          Nenhum horário de trabalho está previsto para hoje.
        </p>
      )}
    </article>
  );
}

/**
 * FASE-APP-REDESIGN-HOJE-1 — substitui o antigo `ProximoTurno` (card
 * "Próximo turno" que ficava permanentemente vazio assim que o último turno
 * do mês carregado já tinha passado — ver `proximosDiasTrabalhados` acima).
 * Mostra até 3 próximos dias em que o usuário trabalha, com data, dia da
 * semana, descrição do turno e horário — mesmos dados/ícone que
 * `TurnoHoje` já usa para o turno de hoje.
 */
function ProximosDias({ turnos, horasPrevisao }: { turnos: IntervaloTurno[]; horasPrevisao?: readonly HoraPrevisao[] | null }) {
  return (
    <article className="panel next-shift-card proximos-dias-card">
      <header className="today-card-heading">
        <span>Próximos dias</span>
        <CalendarCheck2 size={17} />
      </header>
      {turnos.length === 0 ? (
        <p className="empty-inline">Nenhum próximo turno publicado nesta competência.</p>
      ) : (
        <div className="proximos-dias-lista">
          {turnos.map((turno) => (
            <div className="proximos-dias-item" key={turno.data}>
              <span className="proximos-dias-data">
                <strong>{formatarData(turno.data, { day: '2-digit' })}</strong>
                <small>{capitalizar(formatarData(turno.data, { weekday: 'short' }).replace('.', ''))}</small>
              </span>
              <span className="proximos-dias-icone" data-code={turno.periodo}>
                <IconeTurno codigo={turno.periodo} />
              </span>
              <span className="proximos-dias-info">
                <strong>{turno.descricao}</strong>
                <small>{faixaHorario(turno.inicio, turno.fim)}</small>
              </span>
              {/* PREVISAO-TEMPO-1 — ícone, temperatura e chance de chuva no horário do turno. */}
              {(() => {
                const previsao = horasPrevisao ? previsaoDoTurno(horasPrevisao, turno.data, turno.inicio, turno.fim) : null;
                if (!previsao) return null;
                return (
                  <span className="tempo-dia" data-tipo={previsao.tipo} data-noite={previsao.noite ? '' : undefined} title={`${previsao.rotulo} · ${faixaTemperatura(previsao)} no turno`}>
                    <IconeTempo tipo={previsao.tipo} size={18} noite={previsao.noite} />
                    <strong>{previsao.tempMax}°</strong>
                    {previsao.chuvaMax !== null && previsao.chuvaMax >= 30 && (
                      <small><Droplets size={11} aria-hidden="true" />{previsao.chuvaMax}%</small>
                    )}
                  </span>
                );
              })()}
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

interface PlantaoHojeCardProps {
  grupo: GrupoPlantao;
  atribuicoes: AtribuicaoPlantaoPersistida[];
  participantes: ParticipantePlantao[];
  usuarios: Usuario[];
  agoraIso: string;
  loginUsuarioAtual: string;
}

/**
 * FASE-APP-OPERACOES-UNIVERSAIS-1 — versão compacta de "De plantão agora"
 * (a mesma lógica pura da aba Plantão, `plantaoApp.ts`) para a aba Hoje,
 * usada quando o usuário tem Plantão publicado — junto do card de Jornada
 * quando as duas operações existem, ou sozinha quando só há Plantão.
 *
 * PATCH-NOC-SUPERVISAO-CONSULTA-PLANTAO-UX-1 — quando ninguém está de
 * plantão AGORA (`resumo.atual === null`), o card não pode mais ficar vazio
 * enquanto existir um próximo plantão (`resumo.proximo`, já calculado por
 * `resolverPlantaoAgora()` mas antes descartado aqui): mostra "Próximo
 * plantão de hoje" quando o próximo ainda começa hoje, ou "Próximo plantão"
 * quando é de outro dia — mesmo padrão visual do card "atual", com badge
 * "Você" quando o próximo plantão é do próprio usuário logado.
 */
function PlantaoHojeCard({ grupo, atribuicoes, participantes, usuarios, agoraIso, loginUsuarioAtual }: PlantaoHojeCardProps) {
  // PLANTAO-MULTIPOSTO-APP-1 — vários postos: um card por posto.
  if (ehPlantaoMultiposto(atribuicoes)) {
    return (
      <PlantaoAgoraPorPostoCard
        atribuicoes={atribuicoes}
        agoraIso={agoraIso}
        usuarios={usuarios}
        participantes={participantes}
        timezone={grupo.timezone}
        dataHoje={converterInstanteUtcParaMomento(agoraIso, grupo.timezone).data}
        loginUsuarioAtual={loginUsuarioAtual}
      />
    );
  }
  const resumo = resolverPlantaoAgora(atribuicoes, agoraIso);
  const dataHoje = converterInstanteUtcParaMomento(agoraIso, grupo.timezone).data;

  if (resumo.atual !== null) {
    const intervaloAtual = intervaloPlantaoCivil(resumo.atual, grupo.timezone);
    const nomeAtual = nomeExibicaoPlantonista(resumo.atual.plantonistaLogin, usuarios);
    const contatosAtual = contatosAtivosDoPlantonista(resumo.atual.plantonistaLogin, participantes);
    if (intervaloAtual.valido) {
      return (
        <article className="today-hero plantao-hoje-card" data-state="PLANTAO">
          <header className="today-card-heading">
            <span>Plantão de hoje</span>
          </header>
          <div className="today-hero-heading">
            <span className="today-hero-icon">{obterIniciaisParticipantePlantao(nomeAtual, resumo.atual.plantonistaLogin)}</span>
            <div>
              <strong className="today-shift-name">{nomeAtual}</strong>
              <div className="today-hours"><strong>{formatarIntervaloPlantaoRelativoAHoje(intervaloAtual, dataHoje)}</strong></div>
            </div>
          </div>
          <div className="today-meta">
            <span className="live-badge">
              <i /> {rotuloFimPlantao(intervaloAtual, dataHoje)}
            </span>
          </div>
          {contatosAtual.length > 0 && <ContatosPlantaoLista contatos={contatosAtual} />}
        </article>
      );
    }
  }

  /**
   * FASE-FINAL-ESTABILIZACAO-ENTREGA-UX-PERMISSOES-1 — se chegamos aqui com
   * `resumo.atual !== null`, é porque o `if` acima já teria retornado no
   * caso normal — ou seja, existe uma atribuição "atual" cujo intervalo é
   * inválido (dado corrompido), não uma ausência real de plantão. Nunca
   * afirmar "ninguém está de plantão" nesse caso — seria uma informação
   * falsa, não um estado vazio de verdade.
   */
  const dadoAtualCorrompido = resumo.atual !== null;
  const mensagemSemPlantaoAgora = dadoAtualCorrompido
    ? 'Não foi possível calcular o horário do plantão atual.'
    : 'Ninguém está de plantão neste momento.';
  const destaque = resolverDestaquePlantaoHoje(resumo, grupo.timezone, dataHoje);
  if (destaque.estado === 'VAZIO') {
    return (
      <article className="today-hero plantao-hoje-card" data-state="DESCANSO">
        <header className="today-card-heading">
          <span>Plantão de hoje</span>
        </header>
        <p className="today-rest-copy">{mensagemSemPlantaoAgora}</p>
      </article>
    );
  }

  const intervaloProximo = intervaloPlantaoCivil(destaque.atribuicao, grupo.timezone);
  const nomeProximo = nomeExibicaoPlantonista(destaque.atribuicao.plantonistaLogin, usuarios);
  const contatosProximo = contatosAtivosDoPlantonista(destaque.atribuicao.plantonistaLogin, participantes);
  const souEuOProximo = destaque.atribuicao.plantonistaLogin === loginUsuarioAtual;
  return (
    <article className="today-hero plantao-hoje-card" data-state="DESCANSO">
      <header className="today-card-heading">
        <span>Plantão de hoje</span>
      </header>
      <p className="today-rest-copy">{mensagemSemPlantaoAgora}</p>
      <p className="today-rest-copy today-next-shift-label">
        {destaque.estado === 'PROXIMO_HOJE' ? 'Próximo plantão de hoje:' : 'Próximo plantão:'}
      </p>
      <div className="today-hero-heading">
        <span className="today-hero-icon">{obterIniciaisParticipantePlantao(nomeProximo, destaque.atribuicao.plantonistaLogin)}</span>
        <div>
          <strong className="today-shift-name">
            {nomeProximo}
            {souEuOProximo && <span className="status-badge neutral inline-badge">Você</span>}
          </strong>
          <div className="today-hours">
            <strong>
              {destaque.estado === 'PROXIMO_HOJE'
                ? formatarIntervaloPlantaoRelativoAHoje(intervaloProximo, dataHoje)
                : formatarIntervaloPlantaoCivil(intervaloProximo)}
            </strong>
          </div>
        </div>
      </div>
      {contatosProximo.length > 0 && <ContatosPlantaoLista contatos={contatosProximo} />}
    </article>
  );
}



/**
 * FASE-APP-REDESIGN-HOJE-1 — espelho de `PlantaoResumoCompacto` para o
 * outro sentido: quando o usuário é primariamente plantonista (Plantão é a
 * operação principal), a Jornada 6x1 vira a linha secundária compacta.
 */
function JornadaResumoCompacta({ contexto, onAbrir }: { contexto: ContextoJornada; onAbrir: () => void }) {
  const turnoDestaque = contexto.turnoAtual ?? (
    contexto.hoje.trabalha
      && contexto.hoje.inicio !== undefined
      && contexto.hoje.fim !== undefined
      ? contexto.hoje as IntervaloTurno
      : null
  );
  return (
    <button type="button" className="today-secondary-row" onClick={onAbrir}>
      <span className="today-secondary-row-icon">
        {turnoDestaque ? <IconeTurno codigo={turnoDestaque.codigo} /> : <Coffee size={18} />}
      </span>
      <span className="today-secondary-row-text">
        <small>Jornada 6x1 hoje</small>
        <strong>{turnoDestaque?.descricao ?? 'Sem turno hoje'}</strong>
        {turnoDestaque && <span>{faixaHorario(turnoDestaque.inicio, turnoDestaque.fim)}</span>}
      </span>
      <ChevronRight size={18} />
    </button>
  );
}

/**
 * FASE-APP-REDESIGN-HOJE-1 — estatísticas do Plantão do próprio usuário
 * nesta competência (ver `estatisticasPlantaoApp`, `plantaoApp.ts`):
 * horas totais, quantidade de plantões e quantos caem em final de semana.
 * Reaproveita a grade `.metric-grid` já usada em outras telas do App (aba
 * Agenda) com um modificador `.plantao-stats-grid` para o layout de 3
 * colunas, sem alterar a regra compartilhada `.metric-grid`.
 */
function PlantaoStatsRow({ estatisticas }: { estatisticas: EstatisticasPlantaoApp }) {
  return (
    <div className="metric-grid plantao-stats-grid">
      <article data-tone="primary">
        <span>Horas em plantão</span>
        <strong>{formatarMinutos(Math.round(estatisticas.horasTotais * 60))}</strong>
        <small>nesta competência</small>
      </article>
      <article data-tone="neutral">
        <span>Plantões</span>
        <strong>{estatisticas.totalPlantoes}</strong>
        <small>no período</small>
      </article>
      <article data-tone="success">
        <span>Finais de semana</span>
        <strong>{estatisticas.finaisDeSemana}</strong>
        <small>sábado ou domingo</small>
      </article>
    </div>
  );
}

/**
 * FASE-FINAL-ESTABILIZACAO-ENTREGA-UX-PERMISSOES-1 — alternador entre os
 * Plantões que a equipe do usuário consulta (ex.: NOC vendo
 * COSI+DBA+Linux). Nunca mostra `grupoId` cru — sempre `grupo.nome` (ou o
 * rótulo desambiguado acima, quando dois Grupos colidem no mesmo nome). Só
 * renderiza quando há mais de um Grupo monitorado (zero mudança visual
 * para o caso comum de um Grupo só).
 */
function PlantaoGrupoChips({
  grupos,
  grupoSelecionadoId,
  onSelecionar,
  detalhes,
  }: {
  grupos: GrupoPlantao[];
  grupoSelecionadoId: string | null;
  onSelecionar: (grupoId: string) => void;
  /** PLANTAO-VISUAL-UNIFICADO-1 — para o subtítulo "4 postos" / "Posto único". */
  detalhes?: Readonly<Record<string, DetalhePlantaoGrupo>>;
  }) {
  if (grupos.length <= 1) {
    return null;
  }
  return (
    <div className="plantao-grupo-chips" role="tablist" aria-label="Plantões monitorados">
      {grupos.map((grupo, indice) => (
        <button
          key={grupo.grupoId}
          type="button"
          role="tab"
          aria-selected={grupo.grupoId === grupoSelecionadoId}
          className={`plantao-grupo-chip ${grupo.grupoId === grupoSelecionadoId ? 'active' : ''}`}
          onClick={() => onSelecionar(grupo.grupoId)}
        >
          <span className="plantao-grupo-chip-badge" data-identidade={indice % 8}>
          <Radio size={15} aria-hidden="true" />
          </span>
          <span className="plantao-grupo-chip-texto">
          <strong>{rotuloDesambiguadoGrupoPlantao(grupo, grupos)}</strong>
          {detalhes?.[grupo.grupoId] && (
          <small>
          {(() => {
          const postos = new Set(detalhes[grupo.grupoId]!.atribuicoes.map((item) => item.funcao ?? 'UNICO')).size;
          return postos > 1 ? `${postos} postos` : 'Posto único';
          })()}
          </small>
          )}
          </span>
        </button>
      ))}
    </div>
  );
}

/**
 * FASE-FINAL-ESTABILIZACAO-ENTREGA-UX-PERMISSOES-1 — linha de contato com
 * ícone por plataforma nos dois lados (à esquerda o tipo, à direita a
 * ação), substituindo o chip antigo (ícone de telefone genérico sempre,
 * número em destaque solto) nos 5 pontos do App que mostram contatos de
 * plantão — inclusive Perfil. `rotulo`/`numero` continuam os únicos dados
 * reais; a plataforma é só inferida para escolher o ícone (visual).
 */
function ContatosPlantaoLista({ contatos }: { contatos: ContatoPlantonista[] }) {
  if (contatos.length === 0) {
    return null;
  }
  return (
    <div className="plantao-contatos-lista">
      {contatos.map((contato) => {
        const plataforma = plataformaContatoPlantao(contato.rotulo);
        const Icone = plataforma === 'email' ? Mail : plataforma === 'chat' ? MessageCircle : Phone;
        // CARD-PLANTAO-AGORA-1 — tocar no contato já liga / abre o WhatsApp / o e-mail.
        const link = linkContatoPlantao(contato.numero, plataforma);
        const conteudo = (
          <>
            <span className="plantao-contato-linha-icone"><Icone size={15} /></span>
            <span className="plantao-contato-linha-info">
              <small>{contato.rotulo}</small>
              <strong>{contato.numero}</strong>
            </span>
            {link !== null && (
              <span className="plantao-contato-linha-acao">
                {plataforma === 'whatsapp' ? 'Abrir' : plataforma === 'email' ? 'Escrever' : 'Ligar'}
              </span>
            )}
          </>
        );
        return link !== null ? (
          <a
            className={`plantao-contato-linha plantao-contato-linha-${plataforma}`}
            key={`${contato.rotulo}-${contato.numero}`}
            href={link}
            target={plataforma === 'whatsapp' ? '_blank' : undefined}
            rel={plataforma === 'whatsapp' ? 'noopener noreferrer' : undefined}
          >
            {conteudo}
          </a>
        ) : (
          <div className={`plantao-contato-linha plantao-contato-linha-${plataforma}`} key={`${contato.rotulo}-${contato.numero}`}>
            {conteudo}
          </div>
        );
      })}
    </div>
  );
}

interface CalendarioPlantaoAppProps {
  periodoInicio: string;
  periodoFim: string;
  dataHoje: string;
  atribuicoes: AtribuicaoPlantaoPersistida[];
  participantes: ParticipantePlantao[];
  usuarios: Usuario[];
  timezone: string;
  loginUsuarioAtual: string;
  /** FASE-TROCAS-PLANTAO-1 — clique no dia; opcional para não quebrar quem ainda não passa a prop. */
  onSelecionarDia?: (data: string) => void;
}

/**
 * FASE-PLANTAO-POS-PUBLICACAO-APP-VISUALIZACAO-2 — calendário mensal de
 * Plantão do App. Reaproveita a MESMA grade compacta já usada pela Jornada
 * (`.calendar-view`/`.calendar-weekdays`/`.calendar-grid`/`.calendar-blank`,
 * ver `CalendarioEscala` acima) em vez de um componente visual novo — só o
 * conteúdo de cada dia muda (cor por PESSOA via `[data-identidade]`, não
 * por código de turno). O dia do próprio usuário logado ganha destaque
 * (`meu-plantao`) e o rótulo "Você" — atende ao pedido de "ver os dias que
 * está de plantão" sem precisar caçar o próprio nome entre vários.
 */
/**
 * PLANTAO-MULTIPOSTO-APP-1 — "De plantão agora" com um card por posto
 * (DBA, Linux, Telecom, Windows): quem está agora, até quando, os contatos
 * prontos para tocar e quem assume depois. Mesmo visual do card de posto único.
 */
function PlantaoAgoraPorPostoCard({
  atribuicoes,
  agoraIso,
  usuarios,
  participantes,
  timezone,
  dataHoje,
  loginUsuarioAtual,
  onAbrirPlantonista,
  }: {
  atribuicoes: readonly AtribuicaoPlantaoPersistida[];
  agoraIso: string;
  usuarios: readonly Usuario[];
  participantes: readonly ParticipantePlantao[];
  timezone: string;
  dataHoje: string;
  loginUsuarioAtual: string;
  onAbrirPlantonista?: (atribuicao: AtribuicaoPlantaoPersistida) => void;
  }) {
  const postos = resolverPlantaoAgoraPorPosto(atribuicoes, agoraIso);
  const ativos = postos.filter((posto) => posto.atual !== null).length;
  return (
    <article className="panel plantao-postos">
      <header className="today-card-heading">
        <span>De plantão agora</span>
        <span className="plantao-postos-contagem">{ativos} de {postos.length} postos</span>
      </header>
      <div className="plantao-postos-grade">
        {postos.map((posto) => {
          const atual = posto.atual;
          const nome = atual ? nomeExibicaoPlantonista(atual.plantonistaLogin, usuarios) : null;
          const intervalo = atual ? intervaloPlantaoCivil(atual, timezone) : null;
          const contatos = atual ? contatosAtivosDoPlantonista(atual.plantonistaLogin, participantes) : [];
          const proximo = posto.proximo;
          const intervaloProximo = proximo ? intervaloPlantaoCivil(proximo, timezone) : null;
          return (
            <section key={posto.funcao ?? 'unico'} className="plantao-posto-card" data-funcao={posto.funcao ?? 'UNICO'}>
              <header>
                <span className="plantao-posto-selo" data-funcao={posto.funcao ?? 'UNICO'}>
                {posto.funcao ? ROTULO_FUNCAO_PLANTAO[posto.funcao] : 'Plantão'}
                </span>
                {intervalo !== null && <span className="live-badge"><i /> {rotuloFimPlantao(intervalo, dataHoje)}</span>}
              </header>
              {atual && nome && intervalo ? (
                <>
                  <div
                  className="plantao-agora-pessoa plantao-pessoa-clicavel"
                  role="button"
                  tabIndex={0}
                  onClick={() => onAbrirPlantonista?.(atual)}
                  onKeyDown={(evento) => { if (evento.key === 'Enter' || evento.key === ' ') onAbrirPlantonista?.(atual); }}
                  >
                  <span className="plantao-agora-avatar" aria-hidden="true">{obterIniciaisParticipantePlantao(nome, atual.plantonistaLogin)}</span>
                    <div>
                      <strong>{nome}</strong>
                      <small>{atual.plantonistaLogin === loginUsuarioAtual ? 'Você' : atual.plantonistaLogin}</small>
                    </div>
                  </div>
                  {intervalo.valido && (
                    <div className="plantao-agora-periodo" aria-label={tituloPeriodoPlantao(intervalo)}>
                      <div><small>Início</small><strong>{diaCurtoComSemana(intervalo.dataInicio)}</strong><span>{intervalo.horaInicio}</span></div>
                      <ArrowRight size={16} aria-hidden="true" />
                      <div><small>Fim</small><strong>{diaCurtoComSemana(intervalo.dataFim)}</strong><span>{intervalo.horaFim}</span></div>
                    </div>
                  )}
                  {contatos.length > 0 && <ContatosPlantaoLista contatos={contatos} />}
                </>
              ) : proximo && intervaloProximo ? (
              <>
              <p className="plantao-posto-vazio">Ninguém de plantão agora.</p>
              <div
              className="plantao-posto-proximo-destaque plantao-pessoa-clicavel"
              role="button"
              tabIndex={0}
              onClick={() => onAbrirPlantonista?.(proximo)}
              onKeyDown={(evento) => { if (evento.key === 'Enter' || evento.key === ' ') onAbrirPlantonista?.(proximo); }}
              >
              <small>Próximo</small>
              <div className="plantao-agora-pessoa">
              <span className="plantao-agora-avatar" aria-hidden="true">
              {obterIniciaisParticipantePlantao(nomeExibicaoPlantonista(proximo.plantonistaLogin, usuarios), proximo.plantonistaLogin)}
              </span>
              <div>
              <strong>{nomeExibicaoPlantonista(proximo.plantonistaLogin, usuarios)}</strong>
              <small>{proximo.plantonistaLogin === loginUsuarioAtual ? 'Você' : tituloPeriodoPlantao(intervaloProximo)}</small>
              </div>
              </div>
              </div>
              </>
              ) : (
              <p className="plantao-posto-vazio">Ninguém de plantão e sem próximos plantões publicados.</p>
              )}
              {atual && proximo && intervaloProximo && (
                <footer className="plantao-posto-proximo">
                  <small>Depois</small>
                  <strong>{nomeExibicaoPlantonista(proximo.plantonistaLogin, usuarios)}</strong>
                  <span>{diaCurtoComSemana(intervaloProximo.dataInicio)} · {intervaloProximo.horaInicio}</span>
                </footer>
              )}
            </section>
          );
        })}
      </div>
    </article>
  );
}

/**
 * PLANTAO-VISUAL-UNIFICADO-1 — tela Hoje: TODOS os Plantões que a pessoa vê
 * (COSI, CODB…) de uma vez, um bloco por Plantão e uma linha por posto com
 * quem está agora (e até quando) ou, se ninguém, quem vem depois.
 */
/**
 * HOJE-ESTATISTICAS-1 — "Meus números": semana e mês de trabalho, com o que
 * já foi cumprido, folgas do mês e a próxima folga.
 */
function MinhasEstatisticasCard({
  escala,
  catalogo,
  dataHoje,
}: {
  escala: TurnosMes;
  catalogo: typeof CATALOGO_SOC;
  dataHoje: string;
}) {
  const numeros = calcularEstatisticasJornada(escala, catalogo, dataHoje);
  const horas = (minutos: number) => `${Math.round(minutos / 60)}h`;
  const faixa = (rotulo: string, dados: typeof numeros.semana) => {
    const percentual = dados.dias === 0 ? 0 : Math.round((dados.diasCumpridos / dados.dias) * 100);
    return (
      <div className="meus-numeros-faixa">
        <small>{rotulo}</small>
        <strong>{dados.dias} {dados.dias === 1 ? 'dia' : 'dias'} <span>· {horas(dados.minutos)}</span></strong>
        <div className="meus-numeros-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentual}>
          <i style={{ width: `${percentual}%` }} />
        </div>
        <em>{dados.diasCumpridos} cumprido(s) · {horas(dados.minutosCumpridos)}</em>
      </div>
    );
  };
  return (
    <article className="panel meus-numeros">
      <header className="plantoes-agora-cabecalho">
        <span><BarChart3 size={16} aria-hidden="true" /> Meus números</span>
        <small>{formatarCompetencia(escala.competencia)}</small>
      </header>
      <div className="meus-numeros-grade">
        {faixa('Esta semana', numeros.semana)}
        {faixa('Este mês', numeros.mes)}
        <div className="meus-numeros-mini">
          <small>Folgas no mês</small>
          <strong>{numeros.folgasMes}</strong>
        </div>
        <div className="meus-numeros-mini">
          <small>Próxima folga</small>
          <strong>{numeros.proximaFolga ? capitalizar(formatarData(numeros.proximaFolga, { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '')) : '—'}</strong>
        </div>
      </div>
    </article>
  );
}

/**
 * HOJE-ESTATISTICAS-1 — detalhes de um plantonista: posto, se está agora ou
 * é o próximo, início → fim do plantão e os contatos para tocar e ligar.
 */
interface PlantonistaAberto {
  grupo: GrupoPlantao;
  atribuicao: AtribuicaoPlantaoPersistida;
  participantes: readonly ParticipantePlantao[];
}

function ModalPlantonistaApp({
  aberto,
  usuarios,
  agoraIso,
  loginUsuarioAtual,
  onFechar,
}: {
  aberto: PlantonistaAberto;
  usuarios: readonly Usuario[];
  agoraIso: string;
  loginUsuarioAtual: string;
  onFechar: () => void;
}) {
  const { grupo, atribuicao, participantes } = aberto;
  const nome = nomeExibicaoPlantonista(atribuicao.plantonistaLogin, usuarios);
  const intervalo = intervaloPlantaoCivil(atribuicao, grupo.timezone);
  const contatos = contatosAtivosDoPlantonista(atribuicao.plantonistaLogin, [...participantes]);
  const agora = atribuicao.inicio <= agoraIso && agoraIso < atribuicao.fim;
  const funcao = atribuicao.funcao ?? 'UNICO';
  return (
    <div className="modal-backdrop modal-backdrop-sheet" role="presentation" onMouseDown={onFechar}>
      <section
        className="edit-modal plantonista-modal"
        data-funcao={funcao}
        role="dialog"
        aria-modal="true"
        aria-labelledby="plantonista-modal-titulo"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <div className="panel-title">
          <div className="plantonista-modal-identidade">
            <span className="plantao-agora-avatar" aria-hidden="true">{obterIniciaisParticipantePlantao(nome, atribuicao.plantonistaLogin)}</span>
            <div>
              <h2 id="plantonista-modal-titulo">{nome}</h2>
              <p>
                <span className="plantao-posto-selo" data-funcao={funcao}>
                  {atribuicao.funcao ? ROTULO_FUNCAO_PLANTAO[atribuicao.funcao] : 'Plantão'}
                </span>
                {' '}{rotuloGrupoPlantao(grupo.nome)}
                {atribuicao.plantonistaLogin === loginUsuarioAtual && <span className="app-participant-badge">Você</span>}
              </p>
            </div>
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar"><X size={18} /></button>
        </div>
        {agora
          ? <span className="live-badge plantonista-modal-status"><i /> De plantão agora</span>
          : <span className="plantonista-modal-status plantonista-modal-proximo">Próximo plantão</span>}
        {intervalo.valido && (
          <div className="plantao-agora-periodo" aria-label={tituloPeriodoPlantao(intervalo)}>
            <div><small>Início</small><strong>{diaCurtoComSemana(intervalo.dataInicio)}</strong><span>{intervalo.horaInicio}</span></div>
            <ArrowRight size={16} aria-hidden="true" />
            <div><small>Fim</small><strong>{diaCurtoComSemana(intervalo.dataFim)}</strong><span>{intervalo.horaFim}</span></div>
          </div>
        )}
        {contatos.length > 0
          ? <ContatosPlantaoLista contatos={contatos} />
          : <p className="plantao-posto-vazio">Sem contatos cadastrados para este plantonista.</p>}
      </section>
    </div>
  );
}

function PlantoesAgoraTodos({
  grupos,
  detalhes,
  agoraIso,
  usuarios,
  onAbrirGrupo,
  onAbrirPlantonista,
  }: {
  grupos: readonly GrupoPlantao[];
  detalhes: Readonly<Record<string, DetalhePlantaoGrupo>>;
  agoraIso: string;
  usuarios: readonly Usuario[];
  onAbrirGrupo: (grupoId: string) => void;
  onAbrirPlantonista?: (aberto: PlantonistaAberto) => void;
  }) {
  const blocos = grupos
    .map((grupo) => ({ grupo, detalhe: detalhes[grupo.grupoId] }))
    .filter((item) => item.detalhe !== undefined && item.detalhe.erro === '' && item.detalhe.atribuicoes.length > 0);
  if (blocos.length === 0) {
    return null;
  }
  const deAgora = blocos.reduce(
    (soma, item) => soma + resolverPlantaoAgoraPorPosto(item.detalhe!.atribuicoes, agoraIso).filter((posto) => posto.atual).length,
    0,
  );
  return (
    <article className="panel plantoes-agora">
      <header className="plantoes-agora-cabecalho">
        <span><Radio size={16} aria-hidden="true" /> Plantões agora</span>
        <small>{deAgora === 0 ? 'Ninguém de plantão neste momento' : `${deAgora} de plantão agora`}</small>
      </header>
      <div className="plantoes-agora-grupos">
        {blocos.map(({ grupo, detalhe }) => {
          const postos = resolverPlantaoAgoraPorPosto(detalhe!.atribuicoes, agoraIso);
          return (
            <section key={grupo.grupoId} className="plantoes-agora-grupo">
              <button type="button" className="plantoes-agora-grupo-titulo" onClick={() => onAbrirGrupo(grupo.grupoId)}>
                <strong>{rotuloGrupoPlantao(grupo.nome)}</strong>
                <small>{postos.length > 1 ? `${postos.length} postos` : 'Posto único'}</small>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
              <ul>
                {postos.map((posto) => {
                  const pessoa = posto.atual ?? posto.proximo;
                  const nome = pessoa ? nomeExibicaoPlantonista(pessoa.plantonistaLogin, usuarios) : null;
                  const intervalo = pessoa ? intervaloPlantaoCivil(pessoa, grupo.timezone) : null;
                  return (
                    <li key={posto.funcao ?? 'unico'} data-agora={posto.atual ? '' : undefined}>
                      <span className="plantao-posto-selo" data-funcao={posto.funcao ?? 'UNICO'}>
                        {posto.funcao ? ROTULO_FUNCAO_PLANTAO[posto.funcao] : 'Plantão'}
                      </span>
                      {pessoa && nome && intervalo ? (
                      <button
                      type="button"
                      className="plantoes-agora-pessoa"
                      onClick={() => onAbrirPlantonista?.({ grupo, atribuicao: pessoa, participantes: detalhe!.participantes })}
                      title={`Ver detalhes e contatos de ${nome}`}
                      >
                          <i aria-hidden="true">{obterIniciaisParticipantePlantao(nome, pessoa.plantonistaLogin)}</i>
                          <span>
                            <strong>{nome}</strong>
                            <small>
                              {posto.atual
                                ? `Agora · até ${diaCurtoComSemana(intervalo.dataFim)} ${intervalo.horaFim}`
                                : `Próximo · ${diaCurtoComSemana(intervalo.dataInicio)} ${intervalo.horaInicio}`}
                            </small>
                            </span>
                            </button>
                            ) : (
                            <span className="plantoes-agora-vazio">Sem próximos plantões publicados</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </article>
  );
}

function CalendarioPlantaoApp({
  periodoInicio,
  periodoFim,
  dataHoje,
  atribuicoes,
  participantes,
  usuarios,
  timezone,
  loginUsuarioAtual,
  onSelecionarDia,
}: CalendarioPlantaoAppProps) {
  const dias = diasCivisNoPeriodo(periodoInicio, periodoFim);
  const porDia = atribuicoesPorDiaCivil(atribuicoes, timezone);
  // PLANTAO-MULTIPOSTO-APP-1 — vários postos: uma linha por posto em cada dia.
  // PLANTAO-VISUAL-UNIFICADO-1 — o mesmo estilo de linhas para posto único e vários postos.
  const multiposto = true;
  const variosPostos = ehPlantaoMultiposto(atribuicoes);
  const espacosIniciais = dias[0] ? diaSemanaEscalaCivil(dias[0]) : 0;

  return (
    <div className="calendar-view">
      <div className="calendar-weekdays" aria-hidden="true">
        {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((dia) => <span key={dia}>{dia}</span>)}
      </div>
      <div className="calendar-grid" role="grid" aria-label="Calendário de Plantão">
        {Array.from({ length: espacosIniciais }, (_, indice) => (
          <span className="calendar-blank" key={`blank-${indice}`} aria-hidden="true" />
        ))}
        {dias.map((data) => {
          const atribuicoesDoDia = porDia.get(data) ?? [];
          const principal = atribuicoesDoDia[0] ?? null;
          const extras = atribuicoesDoDia.length - 1;
          const meuDia = atribuicoesDoDia.some((item) => item.plantonistaLogin === loginUsuarioAtual);
          const nomePrincipal = principal ? nomeExibicaoPlantonista(principal.plantonistaLogin, usuarios) : null;
          return (
            <button
              key={data}
              type="button"
              className={[
                data === dataHoje ? 'today' : '',
                meuDia ? 'meu-plantao' : '',
              ].filter(Boolean).join(' ')}
              aria-haspopup="dialog"
              onClick={() => onSelecionarDia?.(data)}
              aria-label={principal
                ? `${formatarData(data, { weekday: 'long', day: '2-digit', month: 'long' })}: ${nomePrincipal}${meuDia ? ' (você)' : ''}`
                : `${formatarData(data, { weekday: 'long', day: '2-digit', month: 'long' })}: sem plantão`}
            >
              <span>
                {formatarData(data, { day: 'numeric' })}
                <small>{formatarData(data, { month: 'short' }).replace('.', '')}</small>
              </span>
              {multiposto && atribuicoesDoDia.length > 0 ? (
                <span className="plantao-postos-dia">
                  {ordenarPorPosto(atribuicoesDoDia).map((item) => {
                    const nome = nomeExibicaoPlantonista(item.plantonistaLogin, usuarios);
                    return (
                      <span
                        key={`${item.plantonistaLogin}-${item.inicio}-${item.funcao ?? ''}`}
                        className="plantao-posto-linha"
                        data-identidade={indiceCorPlantonista(item.plantonistaLogin, participantes)}
                        data-meu={item.plantonistaLogin === loginUsuarioAtual ? '' : undefined}
                        title={`${item.funcao ? ROTULO_FUNCAO_PLANTAO[item.funcao] : 'Plantão'}: ${nome}`}
                      >
                        {variosPostos
                        ? <b>{item.funcao ? SIGLA_FUNCAO_PLANTAO[item.funcao] : '·'}</b>
                        : <b className="plantao-posto-linha-nome">{nome.split(' ')[0]}</b>}
                        {obterIniciaisParticipantePlantao(nome, item.plantonistaLogin)}
                      </span>
                    );
                  })}
                </span>
              ) : principal ? (
                <strong
                  className="shift-chip"
                  data-identidade={indiceCorPlantonista(principal.plantonistaLogin, participantes)}
                >
                  {obterIniciaisParticipantePlantao(nomePrincipal ?? undefined, principal.plantonistaLogin)}
                  {extras > 0 ? <small>+{extras}</small> : null}
                </strong>
              ) : (
                <strong className="shift-chip shift-chip-vazio">—</strong>
              )}
              {!(multiposto && atribuicoesDoDia.length > 0) && (
                <small>{meuDia ? 'Você' : (nomePrincipal ?? 'Sem plantão')}</small>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface DetalheDiaPlantaoProps {
  data: string;
  agoraIso: string;
  atribuicoesDoDia: AtribuicaoPlantaoPersistida[];
  participantes: ParticipantePlantao[];
  usuarios: Usuario[];
  timezone: string;
  loginUsuarioAtual: string;
  onFechar: () => void;
  onSolicitarTroca?: (atribuicaoId: string) => void;
}

/**
 * FASE-TROCAS-PLANTAO-1 — detalhe do dia clicado no calendário de Plantão.
 * Mesma convenção visual de `ModalRespostaTroca`/`ModalDetalheTroca`
 * (`.modal-backdrop`/`.edit-modal`), com uma variante de folha inferior no
 * mobile (`.modal-backdrop-sheet`) — um popup nativo do navegador nunca é
 * usado aqui. Reaproveita `contatosAtivosDoPlantonista()` e as classes
 * `.plantao-contatos-lista`/`.plantao-contato-chip` já usadas em outros
 * cards de Plantão do App.
 */
function DetalheDiaPlantao({
  data,
  agoraIso,
  atribuicoesDoDia,
  participantes,
  usuarios,
  timezone,
  loginUsuarioAtual,
  onFechar,
  onSolicitarTroca,
}: DetalheDiaPlantaoProps) {
  return (
    <div className="modal-backdrop modal-backdrop-sheet" role="presentation" onMouseDown={onFechar}>
      <section
        className="edit-modal plantao-dia-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="plantao-dia-titulo"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <div className="panel-title">
          <div>
            <p className="eyebrow">Plantão do dia</p>
            <h2 id="plantao-dia-titulo">{formatarData(data, { weekday: 'long', day: '2-digit', month: 'long' })}</h2>
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        {atribuicoesDoDia.length === 0 ? (
          <p className="empty-inline">Nenhum plantão neste dia.</p>
        ) : (
          <div className="plantao-dia-lista">
            {/* PLANTAO-MULTIPOSTO-APP-1 — ordenado por posto, com o selo do posto. */}
            {ordenarPorPosto(atribuicoesDoDia).map((atribuicao) => {
              const nome = nomeExibicaoPlantonista(atribuicao.plantonistaLogin, usuarios);
              const souEu = atribuicao.plantonistaLogin === loginUsuarioAtual;
              const intervalo = intervaloPlantaoCivil(atribuicao, timezone);
              const contatosAtivos = contatosAtivosDoPlantonista(atribuicao.plantonistaLogin, participantes);
              const futuro = atribuicao.inicio > agoraIso;
              return (
                <div className="plantao-dia-item" key={atribuicao.atribuicaoId}>
                  <div className="plantao-dia-item-header">
                    <strong
                      className="shift-chip"
                      data-identidade={indiceCorPlantonista(atribuicao.plantonistaLogin, participantes)}
                    >
                      {obterIniciaisParticipantePlantao(nome, atribuicao.plantonistaLogin)}
                    </strong>
                    <div>
                      <strong>{nome}</strong>
                      {souEu && <span className="app-participant-badge">Você</span>}
                      <small>{atribuicao.plantonistaLogin}</small>
                    </div>
                    {atribuicao.funcao && (
                      <span className="plantao-posto-selo" data-funcao={atribuicao.funcao}>{ROTULO_FUNCAO_PLANTAO[atribuicao.funcao]}</span>
                    )}
                  </div>
                  <span className="plantao-periodo-texto">{tituloPeriodoPlantao(intervalo)}</span>
                  {contatosAtivos.length > 0 && <ContatosPlantaoLista contatos={contatosAtivos} />}
                  {souEu && futuro && onSolicitarTroca && (
                    <button
                      className="secondary-button"
                      type="button"
                      onClick={() => onSolicitarTroca(atribuicao.atribuicaoId)}
                    >
                      <ArrowLeftRight size={16} /> Solicitar troca deste plantão
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

interface VisualizacaoEscalaProps {
  datas: string[];
  dataHoje: string;
  dataSelecionada: string;
  escala: TurnosMes | null;
  catalogo: typeof CATALOGO_SOC;
  onSelecionar: (data: string) => void;
}

function ResumoSemana({
  datas,
  dataHoje,
  dataSelecionada,
  escala,
  catalogo,
  onSelecionar,
}: Omit<VisualizacaoEscalaProps, 'dataSelecionada'> & { dataSelecionada?: string }) {
  const semana = datasDaSemana(datas, dataHoje);

  return (
    <article className="panel week-strip">
      <header className="week-strip-header">
        <div>
          <small>Visão rápida</small>
          <strong>Minha semana</strong>
        </div>
        <span>Toque em um dia para ver detalhes</span>
      </header>
      <div className="week-days" role="list" aria-label="Resumo da semana">
        {semana.map((data) => {
          const jornada = resolverJornadaDia(escala, catalogo, data);
          const { ehHoje, ehSelecionado, classes } = classificarDiaSemana(
            data,
            dataHoje,
            dataSelecionada,
          );
          const rotuloEstado = ehHoje ? ', hoje' : ehSelecionado ? ', selecionado' : '';
          return (
            <button
              key={data}
              type="button"
              className={classes}
              onClick={() => onSelecionar(data)}
              aria-current={ehHoje ? 'date' : undefined}
              aria-pressed={dataSelecionada !== undefined ? ehSelecionado : undefined}
              aria-label={`${formatarData(data, {
                weekday: 'long',
                day: '2-digit',
                month: 'long',
              })}: ${jornada.descricao}${rotuloEstado}`}
            >
              <small>{formatarData(data, { weekday: 'short' }).replace('.', '')}</small>
              <strong>{formatarData(data, { day: '2-digit' })}</strong>
              <ChipJornada jornada={jornada} />
            </button>
          );
        })}
      </div>
    </article>
  );
}

function DetalheDia({
  data,
  dataHoje,
  escala,
  catalogo,
  onSolicitarTroca,
  onTrocarFolga,
}: {
  data: string;
  dataHoje: string;
  escala: TurnosMes | null;
  catalogo: typeof CATALOGO_SOC;
  onSolicitarTroca?: (data: string) => void;
  /** TROCA-FOLGA-1 — troca de folga na própria escala (vai direto ao coordenador). */
  onTrocarFolga?: (data: string) => void;
}) {
  const jornada = resolverJornadaDia(escala, catalogo, data);
  const diaFuturo = data > dataHoje && escala?.status === 'PUBLICADA';
  const ehFolgaTrocavel = diaEhFolgaTrocavel(escala?.dias[data]);
  const ehTrabalhoTrocavel = diaEhTrabalhoTrocavel(escala?.dias[data], catalogo);
  const feriado = feriadoDoDia(useContext(FeriadosContext), data);
  const contextoAlertas = useContext(AlertasContext);
  const problemaDoDia = useMemo(
    () => problemasDaEscalaPorDia(escala, catalogo, contextoAlertas).get(data),
    [escala, catalogo, contextoAlertas, data],
  );
  return (
    <aside className="panel selected-day-card" aria-live="polite">
      <div className="selected-day-date">
        <small>{data === dataHoje ? 'Hoje' : 'Dia selecionado'}</small>
        <strong>{capitalizar(formatarData(data, { weekday: 'long' }))}</strong>
        <span>{formatarData(data, { day: '2-digit', month: 'long' })}</span>
        {feriado !== null && (
          <em className="selected-day-feriado" data-tipo={feriado.tipo}>
            {feriado.tipo === 'feriado' ? `Feriado ${feriado.ambito}` : 'Data comemorativa'} · {feriado.nome}
          </em>
        )}
      </div>
      <div className="selected-day-shift" data-code={jornada.periodo}>
        <span className="selected-day-icon">
          <IconeTurno codigo={jornada.periodo} />
        </span>
        <div>
          <strong>{jornada.descricao}</strong>
          <span>
            {jornada.trabalha && jornada.inicio && jornada.fim
              ? `${faixaHorario(jornada.inicio, jornada.fim)}`
              : 'Sem horário de trabalho'}
          </span>
        </div>
        <b>{jornada.horaExtra && jornada.periodo !== jornada.codigo
          ? `${jornada.periodo} · ${jornada.codigo}`
          : jornada.codigo || '—'}</b>
      </div>
      {problemaDoDia !== undefined && (
        <div className="selected-day-alerta" data-alerta={problemaDoDia.gravidade} role="note">
          <TriangleAlert size={17} strokeWidth={2.4} aria-hidden="true" />
          <div>
            <strong>{problemaDoDia.mensagens.length === 1 ? 'Alerta neste dia' : `${problemaDoDia.mensagens.length} alertas neste dia`}</strong>
            <ul>{problemaDoDia.mensagens.map((mensagem) => <li key={mensagem}>{mensagem}</li>)}</ul>
          </div>
        </div>
      )}
      <div className="selected-day-facts">
        <div>
          <Clock3 />
          <span>Horário</span>
          <strong>
            {jornada.trabalha && jornada.inicio && jornada.fim
              ? `${faixaHorario(jornada.inicio, jornada.fim)}`
              : 'Não se aplica'}
          </strong>
        </div>
        <div>
          <BriefcaseBusiness />
          <span>Tipo de escala</span>
          <strong>{jornada.descricao}</strong>
        </div>
        <div>
          <CalendarDays />
          <span>Data</span>
          <strong>
            {capitalizar(formatarData(data, {
              weekday: 'long',
              day: '2-digit',
              month: 'long',
              year: 'numeric',
            }))}
          </strong>
        </div>
      </div>
      {onSolicitarTroca && jornada.trabalha && !jornada.horaExtra && (
        <button
          className="secondary-button selected-day-troca-button"
          type="button"
          onClick={() => onSolicitarTroca(data)}
        >
          <ArrowLeftRight size={15} /> Solicitar troca deste dia
        </button>
      )}
      {onTrocarFolga && diaFuturo && (ehFolgaTrocavel || ehTrabalhoTrocavel) && (
        <button
          className="secondary-button selected-day-troca-button"
          type="button"
          onClick={() => onTrocarFolga(data)}
        >
          <CalendarDays size={15} /> {ehFolgaTrocavel ? 'Trocar esta folga por outro dia' : 'Folgar neste dia (trocar por uma folga)'}
        </button>
      )}
      <p className="selected-day-note">
        <ShieldCheck />
        Esta visualização é somente leitura.
      </p>
    </aside>
  );
}

/**
 * NOMES-BOTOES-1 — o mês de um colaborador no modal da coordenação, com o
 * MESMO calendário da Agenda (mesmo tamanho, chips e seleção de dia).
 */
function CalendarioPessoaCoordenador({
  documento,
  dataHoje,
  catalogo,
}: {
  documento: TurnosMes;
  dataHoje: string;
  catalogo: typeof CATALOGO_SOC;
}) {
  const datas = Object.keys(documento.dias).sort();
  const [dataSelecionada, setDataSelecionada] = useState(() => (datas.includes(dataHoje) ? dataHoje : datas[0] ?? dataHoje));
  const jornada = resolverJornadaDia(documento, catalogo, dataSelecionada);
  return (
    <>
      <CalendarioEscala
        datas={datas}
        dataHoje={dataHoje}
        dataSelecionada={dataSelecionada}
        escala={documento}
        catalogo={catalogo}
        onSelecionar={setDataSelecionada}
      />
      <p className="visao-coord-dia-escolhido">
        <strong>{capitalizar(formatarData(dataSelecionada, { weekday: 'long', day: '2-digit', month: '2-digit' }))}</strong>
        {' · '}{jornada.descricao}{jornada.inicio && jornada.fim ? ` · ${faixaHorario(jornada.inicio, jornada.fim)}` : ''}
      </p>
    </>
  );
}

function CalendarioEscala({
  datas,
  dataHoje,
  dataSelecionada,
  escala,
  catalogo,
  onSelecionar,
}: VisualizacaoEscalaProps) {
  const tabelaFeriados = useContext(FeriadosContext);
  const contextoAlertas = useContext(AlertasContext);
  const problemasPorDia = useMemo(() => problemasDaEscalaPorDia(escala, catalogo, contextoAlertas), [escala, catalogo, contextoAlertas]);
  const espacosIniciais = datas[0] ? diaSemanaEscalaCivil(datas[0]) : 0;
  const espacosFinais = (7 - ((espacosIniciais + datas.length) % 7)) % 7;

  return (
    <div className="calendar-view">
      <div className="calendar-weekdays" aria-hidden="true">
        {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
          .map((dia) => <span key={dia}>{dia}</span>)}
      </div>
      <div className="calendar-grid" role="grid" aria-label="Calendário da minha escala">
        {Array.from({ length: espacosIniciais }, (_, indice) => (
          <span className="calendar-blank" key={`blank-${indice}`} aria-hidden="true" />
        ))}
        {datas.map((data, indice) => {
          const jornada = resolverJornadaDia(escala, catalogo, data);
          // CALENDARIO-CLAREZA-1 — mês escrito onde ele começa, faixa de cor por mês e nome do feriado.
          const feriado = feriadoDoDia(tabelaFeriados, data);
          const mostraMes = ehInicioDeMes(datas, indice);
          const problema = problemasPorDia.get(data);
          const classes = [
            data === dataHoje ? 'today' : '',
            data === dataSelecionada ? 'selected' : '',
            `mes-${faixaDoMes(datas, data)}`,
            mostraMes ? 'novo-mes' : '',
            feriado !== null ? feriado.tipo : '',
            problema !== undefined ? 'com-alerta' : '',
          ].filter(Boolean).join(' ');
          return (
            <button
              key={data}
              type="button"
              className={classes}
              data-alerta={problema?.gravidade}
              title={problema !== undefined ? `Alerta: ${problema.mensagens.join(' · ')}` : undefined}
              onClick={() => onSelecionar(data)}
              aria-pressed={data === dataSelecionada}
              aria-label={`${formatarData(data, {
                weekday: 'long',
                day: '2-digit',
                month: 'long',
              })}: ${jornada.descricao}${feriado !== null ? ` · ${feriado.tipo === 'feriado' ? 'feriado' : 'data comemorativa'}: ${feriado.nome}` : ''}${problema !== undefined ? ` · alerta: ${problema.mensagens.join('; ')}` : ''}`}
            >
              <span>
                {formatarData(data, { day: 'numeric' })}
                {mostraMes && <b className="cal-mes">{formatarData(data, { month: 'short' }).replace('.', '')}</b>}
                <small>{formatarData(data, { month: 'short' }).replace('.', '')}</small>
              </span>
              {feriado !== null && <i className="cal-feriado" data-tipo={feriado.tipo} title={feriado.nome} aria-hidden="true"><em>{feriado.curto}</em></i>}
              {problema !== undefined && <TriangleAlert className="cal-alerta" size={12} strokeWidth={2.6} aria-hidden="true" />}
              <ChipJornada jornada={jornada} as="strong" />
              <small>
                {jornada.trabalha && jornada.inicio && jornada.fim
                  ? `${faixaHorario(jornada.inicio, jornada.fim)}`
                  : jornada.descricao}
              </small>
            </button>
          );
        })}
        {Array.from({ length: espacosFinais }, (_, indice) => (
          <span className="calendar-blank" key={`end-blank-${indice}`} aria-hidden="true" />
        ))}
      </div>
    </div>
  );
}

function AgendaEscala({
  datas,
  dataHoje,
  dataSelecionada,
  escala,
  catalogo,
  onSelecionar,
}: VisualizacaoEscalaProps) {
  return (
    <div className="agenda-list" role="list" aria-label="Agenda completa da minha escala">
      {datas.map((data) => {
        const jornada = resolverJornadaDia(escala, catalogo, data);
        const selecionado = data === dataSelecionada;
        return (
          <button
            key={data}
            type="button"
            data-code={jornada.periodo}
            className={[
              data === dataHoje ? 'today' : '',
              selecionado ? 'selected' : '',
            ].filter(Boolean).join(' ')}
            onClick={() => onSelecionar(data)}
            aria-pressed={selecionado}
          >
            <span className="agenda-date">
              <small>{formatarData(data, { weekday: 'short' }).replace('.', '')}</small>
              <strong>{formatarData(data, { day: '2-digit' })}</strong>
              <small>{formatarData(data, { month: 'short' }).replace('.', '')}</small>
            </span>
            <span className="agenda-shift-icon" data-code={jornada.periodo}>
              <IconeTurno codigo={jornada.periodo} />
            </span>
            <span className="agenda-description">
              <strong>{jornada.descricao}</strong>
              <small>
                {jornada.trabalha && jornada.inicio && jornada.fim
                  ? `${faixaHorario(jornada.inicio, jornada.fim)} · ${formatarMinutos(jornada.duracaoMinutos)}`
                  : 'Sem horário de trabalho'}
              </small>
            </span>
            {data === dataHoje && <b>Hoje</b>}
          </button>
        );
      })}
    </div>
  );
}

function descricaoMudanca(
  codigo: string | null,
  horario: string | null,
  catalogo: typeof CATALOGO_SOC,
  removido: boolean,
  turno?: string,
): string {
  if (codigo === null) {
    return removido ? 'Removido da escala' : 'Sem escala';
  }
  // CHECKUP-VISUAL-1 — Hora Extra com turno: "Tarde · Hora Extra · 13:00–19:00".
  const descricaoCodigo = catalogo[codigo]?.descricao ?? codigo;
  const descricao = turno !== undefined
    ? `${catalogo[turno]?.descricao ?? turno} · ${descricaoCodigo}`
    : descricaoCodigo;
  return horario ? `${descricao} · ${normalizarFaixaHorario(horario)}` : descricao;
}

/**
 * NOTIFICACOES-CLARAS-1 — turno de um dia de alteração. Usa o turno gravado
 * (`turnoAnterior`/`turnoNovo`); em eventos antigos de Hora Extra, que não
 * têm esse campo, deduz o turno pelo horário (13:00–19:00 → Tarde).
 */
function turnoDaAlteracao(
  codigo: string | null,
  horario: string | null,
  turnoGravado: string | undefined,
  catalogo: typeof CATALOGO_SOC,
): string | undefined {
  if (turnoGravado !== undefined) {
    return turnoGravado;
  }
  if (codigo === null || horario === null || catalogo[codigo]?.categoria !== 'EXTRA') {
    return undefined;
  }
  return Object.values(catalogo).find((tipo) => tipo.categoria === 'TRABALHO'
    && faixaHorario(tipo.horaInicio, tipo.horaFim) === normalizarFaixaHorario(horario))?.codigo;
}

/** NOTIFICACOES-CLARAS-1 — um lado (antes/agora) de uma mudança: chip colorido + texto. */
function LadoMudanca({
  rotulo,
  codigo,
  horario,
  turno,
  catalogo,
  removido,
}: {
  rotulo: string;
  codigo: string | null;
  horario: string | null;
  turno: string | undefined;
  catalogo: typeof CATALOGO_SOC;
  removido: boolean;
}) {
  const periodo = turno ?? codigo ?? '';
  const horaExtra = codigo !== null && catalogo[codigo]?.categoria === 'EXTRA';
  return (
    <span className="notification-change-side">
      <small>{rotulo}</small>
      <span className="notification-change-value">
        {codigo !== null && (
          <i
            className="shift-chip"
            data-code={periodo}
            data-hora-extra={horaExtra && turno !== undefined ? '' : undefined}
          >
            {periodo}
            {horaExtra && turno !== undefined && <span className="shift-chip-he" aria-hidden="true">HE</span>}
          </i>
        )}
        <span>{descricaoMudanca(codigo, horario, catalogo, removido, turno)}</span>
      </span>
    </span>
  );
}

interface NotificationBellProps {
  eventos: EventoEscala[];
  idsLidos: ReadonlySet<string>;
  aberta: boolean;
  catalogo: typeof CATALOGO_SOC;
  onAlternar: () => void;
  onAtivarSistema: () => void;
}

function NotificationBell({
  eventos,
  idsLidos,
  aberta,
  catalogo,
  onAlternar,
  onAtivarSistema,
}: NotificationBellProps) {
  const naoLidas = eventos.filter((evento) => !idsLidos.has(evento.id)).length;
  return (
    <div className="notification-center">
      <button
        className={`icon-button notification-button ${naoLidas ? 'has-unread' : ''}`}
        type="button"
        onClick={onAlternar}
        aria-label={`${naoLidas} atualização(ões) não lida(s)`}
        aria-expanded={aberta}
      >
        {naoLidas ? <BellRing size={19} /> : <Bell size={19} />}
        {naoLidas > 0 && <span className="notification-badge">{Math.min(naoLidas, 9)}</span>}
      </button>
      {aberta && (
        <section className="notification-popover" aria-label="Atualizações da escala">
          <header>
            <div><strong>Atualizações da escala</strong><span>{naoLidas ? `${naoLidas} nova(s)` : 'Tudo visto'}</span></div>
            {'Notification' in window && Notification.permission === 'default' && (
              <button type="button" onClick={onAtivarSistema}>Ativar avisos</button>
            )}
          </header>
          <div className="notification-list">
            {eventos.length === 0 ? (
              <div className="notification-empty"><Bell size={22} /><span>Nenhuma atualização publicada.</span></div>
            ) : eventos.slice(0, 8).map((evento) => (
              /*
               * NOTIFICACOES-CLARAS-1 — cada atualização diz o que é (motivo),
               * de qual mês/revisão, quantos dias mudaram e, por dia, "Antes"
               * e "Agora" lado a lado com o chip colorido do turno.
               */
              <article className={idsLidos.has(evento.id) ? '' : 'unread'} key={evento.id}>
                <div className="notification-title">
                  <span className="revision-dot" />
                  <div>
                    <strong>{evento.motivo || 'Escala atualizada'}</strong>
                    <small>
                      {formatarCompetencia(evento.competencia)} · Revisão {evento.revisao} · publicada em{' '}
                      {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(evento.publicadoEm))}
                    </small>
                    <small className="notification-summary">
                      {evento.alteracoes.length === 1
                        ? '1 dia da sua escala mudou'
                        : `${evento.alteracoes.length} dias da sua escala mudaram`}
                    </small>
                  </div>
                </div>
                <div className="notification-changes">
                  {evento.alteracoes.slice(0, 4).map((alteracao) => (
                    <div key={`${evento.id}-${alteracao.data}`} className="notification-change">
                      <strong className="notification-change-date">
                        {formatarData(alteracao.data, { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '')}
                      </strong>
                      <LadoMudanca
                        rotulo="Antes"
                        codigo={alteracao.codigoAnterior}
                        horario={alteracao.horarioAnterior}
                        turno={turnoDaAlteracao(alteracao.codigoAnterior, alteracao.horarioAnterior, alteracao.turnoAnterior, catalogo)}
                        catalogo={catalogo}
                        removido={false}
                      />
                      <b aria-hidden="true">→</b>
                      <LadoMudanca
                        rotulo="Agora"
                        codigo={alteracao.codigoNovo}
                        horario={alteracao.horarioNovo}
                        turno={turnoDaAlteracao(alteracao.codigoNovo, alteracao.horarioNovo, alteracao.turnoNovo, catalogo)}
                        catalogo={catalogo}
                        removido
                      />
                    </div>
                  ))}
                  {evento.alteracoes.length > 4 && (
                    <small>+ {evento.alteracoes.length - 4} outro(s) dia(s) — veja no calendário</small>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

interface TrocaNotificationBellProps {
  notificacoes: ItemNotificacaoTrocaApp[];
  aberta: boolean;
  onAlternar: () => void;
  onAbrirNotificacao: (notificacao: ItemNotificacaoTrocaApp) => void;
}

function TrocaNotificationBell({
  notificacoes,
  aberta,
  onAlternar,
  onAbrirNotificacao,
}: TrocaNotificationBellProps) {
  const naoLidas = contarNaoLidas(notificacoes);
  return (
    <div className="notification-center">
      <button
        className={`icon-button notification-button ${naoLidas ? 'has-unread' : ''}`}
        type="button"
        onClick={onAlternar}
        aria-label={`${naoLidas} notificação(ões) de troca não lida(s)`}
        aria-expanded={aberta}
      >
        <ArrowLeftRight size={19} />
        {naoLidas > 0 && <span className="notification-badge">{Math.min(naoLidas, 9)}</span>}
      </button>
      {aberta && (
        <section className="notification-popover" aria-label="Notificações de troca">
          <header>
            <div><strong>Trocas</strong><span>{naoLidas ? `${naoLidas} nova(s)` : 'Tudo visto'}</span></div>
          </header>
          <div className="notification-list">
            {notificacoes.length === 0 ? (
              <div className="notification-empty"><ArrowLeftRight size={22} /><span>Nenhuma notificação de troca ainda.</span></div>
            ) : notificacoes.slice(0, 8).map((notificacao) => (
              <button
                type="button"
                className={`notification-item-button ${notificacao.lidaEm === null ? 'unread' : ''}`}
                key={notificacao.id}
                onClick={() => onAbrirNotificacao(notificacao)}
              >
                <div className="notification-title">
                  <span className="revision-dot" />
                  <div>
                    <strong>{notificacao.titulo}</strong>
                    <small>{notificacao.origem === 'PLANTAO' ? 'Plantão' : 'Jornada 6x1'} · {formatarDataHoraSafe(notificacao.criadoEm)}</small>
                  </div>
                </div>
                <p>{notificacao.mensagem}</p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

const TEXTO_ESTADO_NOTIFICACOES: Record<EstadoNotificacoesPush, string> = {
  DEMO: 'Notificações disponíveis somente com conta autenticada.',
  NAO_CONFIGURADO: 'Não configuradas neste ambiente.',
  INDISPONIVEL: 'Não suportadas neste navegador.',
  BLOQUEADO: 'Bloqueadas pelo navegador.',
  DISPONIVEL: 'Disponíveis para ativar.',
  ATIVANDO: 'Configurando…',
  ATIVO: 'Ativo neste dispositivo.',
  PRECISA_REPARO: 'Este dispositivo precisa de reparo.',
  ERRO: 'Não foi possível concluir a ativação.',
};

interface CardNotificacoesPushProps {
  estado: EstadoNotificacoesPush;
  erro: string;
  identificadorDispositivo: string | null;
  confirmacao: string | null;
  serviceWorker: StatusServiceWorkerPush | null;
  testeLocalMensagem: string;
  diagnosticoCliqueMensagem: string;
  onAtivar: () => void;
  onDesativar: () => void;
  onReparar: () => void;
  onTestarLocal: () => void;
}

/**
 * Card "Notificações" do Perfil (Fase PUSH-PWA-1, reparo adicionado na
 * PUSH-PWA-2B.1). Nunca pede permissão sozinho — só reage a clique
 * explícito. `aria-live` no status para leitor de tela acompanhar a
 * transição sem precisar focar o card de novo. `ATIVO` aqui significa
 * "documento local com FID válido no contrato desta fase" — não apenas
 * "permissão concedida" nem "existe algum documento ativo para o login"
 * (auditoria PUSH-PWA-2B.1: um registro com FID obsoleto continuava
 * mostrando `Ativo` mesmo sem nunca mais receber push).
 */
function CardNotificacoesPush({
  estado,
  erro,
  identificadorDispositivo,
  confirmacao,
  serviceWorker,
  testeLocalMensagem,
  diagnosticoCliqueMensagem,
  onAtivar,
  onDesativar,
  onReparar,
  onTestarLocal,
}: CardNotificacoesPushProps) {
  const desabilitado = estado === 'ATIVANDO';
  const mostrarDispositivo = (estado === 'ATIVO' || estado === 'PRECISA_REPARO') && identificadorDispositivo !== null;
  return (
    <article className={`panel profile-notifications${diagnosticoCliqueMensagem ? ' profile-notifications-destaque' : ''}`}>
      <div className="profile-notifications-cabecalho">
        {estado === 'ATIVO' ? <BellRing size={18} /> : <Bell size={18} />}
        <h3>Notificações</h3>
      </div>
      <p className="profile-notifications-status" aria-live="polite">
        {TEXTO_ESTADO_NOTIFICACOES[estado]}
      </p>
      {mostrarDispositivo && (
        <p className="profile-notifications-dispositivo">
          Este dispositivo · PWA Web · <code>…{identificadorDispositivo}</code>
          {confirmacao ? ` · ${confirmacao}` : ''}
        </p>
      )}
      {serviceWorker && (
        <p className="profile-notifications-dispositivo">
          Service worker · {serviceWorker.controlador ? 'Controlando esta página' : 'Sem controlador'}
          {serviceWorker.versao ? ` · ${serviceWorker.versao}` : ''}
        </p>
      )}
      {diagnosticoCliqueMensagem && (
        <p className="profile-notifications-sucesso" role="status">{diagnosticoCliqueMensagem}</p>
      )}
      {testeLocalMensagem && (
        <p className="profile-notifications-sucesso" role="status">{testeLocalMensagem}</p>
      )}
      {estado === 'ERRO' && erro && (
        <p className="profile-notifications-erro" role="alert">{erro}</p>
      )}
      {estado === 'BLOQUEADO' && (
        <p className="profile-notifications-orientacao">
          Abra as configurações do navegador para este site e permita notificações, depois tente novamente.
        </p>
      )}
      {estado === 'PRECISA_REPARO' && (
        <p className="profile-notifications-orientacao">
          O registro deste dispositivo está incompleto. Toque em &quot;Reconfigurar neste dispositivo&quot; para corrigir.
        </p>
      )}
      <div className="profile-notifications-acoes">
        {(estado === 'DISPONIVEL' || estado === 'ERRO') && (
          <button
            className="secondary-button"
            type="button"
            onClick={onAtivar}
            disabled={desabilitado}
          >
            <Bell size={16} /> Ativar notificações
          </button>
        )}
        {estado === 'ATIVANDO' && (
          <button className="secondary-button" type="button" disabled>
            <LoaderCircle size={16} className="spin" /> Configurando…
          </button>
        )}
        {(estado === 'ATIVO' || estado === 'PRECISA_REPARO') && (
          <button
            className="secondary-button"
            type="button"
            onClick={onReparar}
            disabled={desabilitado}
          >
            <RefreshCw size={16} /> Reconfigurar neste dispositivo
          </button>
        )}
        {estado === 'ATIVO' && (
          <button className="secondary-button" type="button" onClick={onTestarLocal}>
            <BellRing size={16} /> Testar neste dispositivo
          </button>
        )}
        {estado === 'ATIVO' && (
          <button className="secondary-button" type="button" onClick={onDesativar}>
            <BellOff size={16} /> Desativar neste dispositivo
          </button>
        )}
      </div>
    </article>
  );
}

function TrocaItemButton({
  troca,
  usuario,
  onAbrir,
}: {
  troca: SolicitacaoTrocaReal;
  usuario: Usuario;
  onAbrir: () => void;
}) {
  const souSolicitante = troca.solicitanteLogin === usuario.login;
  const outroNome = souSolicitante ? troca.destinatarioNome : troca.solicitanteNome;
  const diaCurto = (dataIso: string) => formatarDiaTrocaSafe(dataIso, { day: '2-digit', month: 'short' }).replace('.', '');
  return (
    <button type="button" className="troca-item-button" onClick={onAbrir}>
      <ArrowLeftRight size={16} />
      <div>
        {ehTrocaDeFolga(troca) && troca.dataTroca ? (
          <>
            <strong>Troca de folga</strong>
            <small>Folga de {diaCurto(troca.data)} → {diaCurto(troca.dataTroca)}</small>
          </>
        ) : (
          <>
            <strong>{souSolicitante ? `Você e ${outroNome}` : `${outroNome} e você`}</strong>
            <small>
              {diaCurto(troca.data)}
              {' · '}{troca.turnoSolicitanteAntes || '—'} ⇄ {troca.turnoDestinatarioAntes || '—'}
            </small>
          </>
        )}
      </div>
      <span className={`status-badge ${SEVERIDADE_STATUS_TROCA[troca.status]}`}>
        {ROTULO_STATUS_TROCA[troca.status]}
      </span>
      <ChevronRight size={16} />
    </button>
  );
}

/**
 * TROCA-FOLGA-1 — o colaborador troca uma folga DF/DU por um dia de
 * trabalho da própria escala. Cada dia candidato já mostra se a pessoa
 * continua apta (6x1, 11h, 35h); dias que quebram regra ficam bloqueados
 * com o motivo. O pedido vai direto para o coordenador aprovar.
 */
function ModalTrocaFolga({
  escala,
  dataInicial,
  dataHoje,
  catalogo,
  processando,
  erro,
  onFechar,
  onEnviar,
}: {
  escala: TurnosMes;
  dataInicial: string;
  dataHoje: string;
  catalogo: typeof CATALOGO_SOC;
  processando: boolean;
  erro: string;
  onFechar: () => void;
  onEnviar: (dataFolga: string, dataTrabalho: string, mensagem: string) => void;
}) {
  const inicialEhFolga = diaEhFolgaTrocavel(escala.dias[dataInicial]);
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState('');
  const dia = (dataIso: string) => capitalizar(formatarData(dataIso, { weekday: 'short', day: '2-digit', month: '2-digit' })).replace('.', '');
  const candidatos = Object.keys(escala.dias).sort()
    .filter((data) => data > dataHoje && data !== dataInicial)
    .filter((data) => (inicialEhFolga ? diaEhTrabalhoTrocavel(escala.dias[data], catalogo) : diaEhFolgaTrocavel(escala.dias[data])))
    .map((data) => {
      const dataFolga = inicialEhFolga ? dataInicial : data;
      const dataTrabalho = inicialEhFolga ? data : dataInicial;
      return { data, dataFolga, dataTrabalho, validacao: validarTrocaDeFolga({ documento: escala, dataFolga, dataTrabalho, catalogo, hoje: dataHoje }) };
    });
  const selecionado = candidatos.find((item) => item.data === escolhida) ?? null;
  const turnoTrabalho = selecionado ? escala.dias[selecionado.dataTrabalho] : undefined;

  return (
    <div className="modal-backdrop modal-backdrop-sheet" role="presentation" onMouseDown={onFechar}>
      <section
        className="edit-modal troca-modal troca-folga-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="troca-folga-title"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <div className="panel-title">
          <div>
            <p className="eyebrow">Troca de folga</p>
            <h2 id="troca-folga-title">
              {inicialEhFolga ? `Trocar a folga de ${dia(dataInicial)}` : `Folgar em ${dia(dataInicial)}`}
            </h2>
            <p>
              {inicialEhFolga
                ? 'Escolha o dia de trabalho que vira folga. Você passa a trabalhar no dia da folga, no mesmo turno.'
                : 'Escolha qual folga você troca por este dia. Você trabalha na folga escolhida, no mesmo turno deste dia.'}
            </p>
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar"><X size={18} /></button>
        </div>

        {candidatos.length === 0 ? (
          <p className="empty-inline">Não há dias disponíveis para essa troca neste mês.</p>
        ) : (
          <ul className="troca-folga-lista" role="radiogroup" aria-label="Dias disponíveis">
            {candidatos.map((item) => {
              const apto = item.validacao.erros.length === 0;
              const codigo = escala.dias[item.data]?.c ?? '';
              return (
                <li key={item.data}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={escolhida === item.data}
                    className={escolhida === item.data ? 'active' : ''}
                    disabled={!apto}
                    onClick={() => setEscolhida(item.data)}
                  >
                    <span className="shift-chip" data-code={codigo}>{codigo}</span>
                    <span>
                      <strong>{dia(item.data)}</strong>
                      <small>{apto ? (catalogo[codigo]?.descricao ?? codigo) : item.validacao.erros[0]}</small>
                    </span>
                    {apto ? <CheckCircle2 size={16} aria-hidden="true" /> : <XCircle size={16} aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {selecionado !== null && (
          <div className="troca-folga-resumo" role="status">
            <span>Você vai <strong>trabalhar</strong> em {dia(selecionado.dataFolga)} ({catalogo[turnoTrabalho?.c ?? '']?.descricao ?? turnoTrabalho?.c}
              {turnoTrabalho?.i && turnoTrabalho?.f ? ` ${faixaHorario(turnoTrabalho.i, turnoTrabalho.f)}` : ''})</span>
            <span>e <strong>folgar</strong> em {dia(selecionado.dataTrabalho)}. As horas do mês continuam as mesmas.</span>
          </div>
        )}

        <label>
          <span>Mensagem para o coordenador (opcional)</span>
          <textarea value={mensagem} maxLength={280} onChange={(evento) => setMensagem(evento.target.value)} placeholder="Ex.: consulta médica na sexta" />
        </label>
        {erro && <div className="alert error" role="alert">{erro}</div>}
        <div className="rollback-actions">
          <button className="secondary-button" type="button" onClick={onFechar}>Cancelar</button>
          <button
            className="primary-button"
            type="button"
            disabled={selecionado === null || processando}
            onClick={() => selecionado && onEnviar(selecionado.dataFolga, selecionado.dataTrabalho, mensagem)}
          >
            {processando ? 'Enviando…' : 'Enviar ao coordenador'}
          </button>
        </div>
      </section>
    </div>
  );
}

/**
 * APROVAR-TROCA-APP-1 — o coordenador decide a troca de 6x1 pelo App, com
 * a mesma informação do Dashboard: os dois lados, a mensagem e os alertas
 * que a troca deixaria (6x1 / 11h / 35h). As Rules confirmam quem pode.
 */
function ModalDecisaoTrocaApp({
  troca,
  catalogo,
  processando,
  erro,
  onFechar,
  onAprovar,
  onRecusar,
}: {
  troca: SolicitacaoTrocaReal;
  catalogo: typeof CATALOGO_SOC;
  processando: boolean;
  erro: string;
  onFechar: () => void;
  onAprovar: () => void;
  onRecusar: (motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState('');
  const [recusando, setRecusando] = useState(false);
  const [alertas, setAlertas] = useState<string[] | null>(null);
  useEffect(() => {
    let cancelado = false;
    void carregarEscalasDaTroca(troca)
      .then(({ solicitante, destinatario }) => {
        if (!cancelado) {
          setAlertas(alertasHipoteticosDaTroca(troca, solicitante, destinatario, catalogo).map(descreverAlertaTroca));
        }
      })
      .catch(() => {
        if (!cancelado) setAlertas([]);
      });
    return () => {
      cancelado = true;
    };
  }, [troca, catalogo]);

  return (
    <div className="modal-backdrop modal-backdrop-sheet" role="presentation" onMouseDown={onFechar}>
      <section
        className="edit-modal troca-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="decisao-troca-title"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <div className="panel-title">
          <div>
            <p className="eyebrow">Aguardando sua aprovação</p>
            <h2 id="decisao-troca-title">
              {ehTrocaDeFolga(troca) ? `Troca de folga · ${troca.solicitanteNome}` : `${troca.solicitanteNome} ⇄ ${troca.destinatarioNome}`}
            </h2>
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar"><X size={18} /></button>
        </div>
        <TrocaComparacao troca={troca} />
        {troca.mensagemSolicitante && <p className="troca-mensagem">“{troca.mensagemSolicitante}”</p>}
        {alertas === null ? (
          <p className="empty-inline" role="status">Conferindo as regras da escala…</p>
        ) : alertas.length > 0 ? (
          <div className="alert warning" role="status">
            <strong>Essa troca deixaria {alertas.length === 1 ? '1 alerta' : `${alertas.length} alertas`}:</strong>
            <ul>{alertas.map((texto) => <li key={texto}>{texto}</li>)}</ul>
          </div>
        ) : (
          <p className="troca-sem-alertas"><CheckCircle2 size={15} aria-hidden="true" /> Sem alertas de 6x1, 11h ou 35h.</p>
        )}
        {/* DECISAO-TROCA-APP-UX — o motivo só aparece quando a pessoa escolhe recusar. */}
        {recusando && (
          <label>
            <span>Motivo da recusa</span>
            <textarea
              value={motivo}
              maxLength={280}
              autoFocus
              onChange={(evento) => setMotivo(evento.target.value)}
              placeholder="Ex.: equipe já desfalcada nesse dia"
            />
            <small className="troca-motivo-dica">A pessoa vê esse motivo no App.</small>
          </label>
        )}
        {erro && <div className="alert error" role="alert">{erro}</div>}
        <div className="rollback-actions">
          {recusando ? (
            <>
              <button className="secondary-button" type="button" disabled={processando} onClick={() => { setRecusando(false); setMotivo(''); }}>Voltar</button>
              <button
                className="primary-button danger-button"
                type="button"
                disabled={processando || motivo.trim() === ''}
                onClick={() => onRecusar(motivo)}
              >
                {processando ? 'Salvando…' : 'Confirmar recusa'}
              </button>
            </>
          ) : (
            <>
              <button className="secondary-button" type="button" disabled={processando} onClick={() => setRecusando(true)}>Recusar</button>
              <button className="primary-button" type="button" disabled={processando} onClick={onAprovar}>
                {processando ? 'Salvando…' : 'Aprovar troca'}
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function TrocaComparacao({ troca }: { troca: SolicitacaoTrocaReal }) {
  // TROCA-FOLGA-1 — na troca de folga os dois lados são dias da mesma pessoa.
  if (ehTrocaDeFolga(troca) && troca.dataTroca) {
    const dia = (dataIso: string) => `${capitalizar(formatarDiaTrocaSafe(dataIso, { weekday: 'short' })).replace('.', '')} ${formatarDiaTrocaSafe(dataIso, { day: '2-digit', month: 'short' }).replace('.', '')}`;
    return (
      <div className="troca-comparacao">
        <div>
          <small>Passa a trabalhar</small>
          <strong>{dia(troca.data)}</strong>
          <span className="shift-chip" data-code={troca.turnoDestinatarioAntes || ''}>{troca.turnoDestinatarioAntes || '—'}</span>
          <small>{troca.horarioDestinatarioAntes || 'Sem horário'}</small>
        </div>
        <ArrowLeftRight size={18} />
        <div>
          <small>Passa a folgar</small>
          <strong>{dia(troca.dataTroca)}</strong>
          <span className="shift-chip" data-code={troca.turnoSolicitanteAntes || ''}>{troca.turnoSolicitanteAntes || '—'}</span>
          <small>Folga</small>
        </div>
      </div>
    );
  }
  return (
    <div className="troca-comparacao">
      <div>
        <small>{troca.solicitanteNome}</small>
        <strong>
          {capitalizar(formatarDiaTrocaSafe(troca.data, { weekday: 'short' })).replace('.', '')}
          {' '}{formatarDiaTrocaSafe(troca.data, { day: '2-digit', month: 'short' }).replace('.', '')}
        </strong>
        <span className="shift-chip" data-code={troca.turnoSolicitanteAntes || ''}>
          {troca.turnoSolicitanteAntes || '—'}
        </span>
        <small>{troca.horarioSolicitanteAntes || 'Sem horário'}</small>
      </div>
      <ArrowLeftRight size={18} />
      <div>
        <small>{troca.destinatarioNome}</small>
        <strong>
          {capitalizar(formatarDiaTrocaSafe(troca.data, { weekday: 'short' })).replace('.', '')}
          {' '}{formatarDiaTrocaSafe(troca.data, { day: '2-digit', month: 'short' }).replace('.', '')}
        </strong>
        <span className="shift-chip" data-code={troca.turnoDestinatarioAntes || ''}>
          {troca.turnoDestinatarioAntes || '—'}
        </span>
        <small>{troca.horarioDestinatarioAntes || 'Sem horário'}</small>
      </div>
    </div>
  );
}

function ModalRespostaTroca({
  troca,
  processando,
  erro,
  onFechar,
  onAceitar,
  onRecusar,
}: {
  troca: SolicitacaoTrocaReal;
  processando: boolean;
  erro: string;
  onFechar: () => void;
  onAceitar: () => void;
  onRecusar: () => void;
}) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onFechar}>
      <section
        className="edit-modal troca-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="troca-resposta-title"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <div className="panel-title">
          <div>
            <p className="eyebrow">Solicitação de troca</p>
            <h2 id="troca-resposta-title">{troca.solicitanteNome} quer trocar com você</h2>
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <TrocaComparacao troca={troca} />
        {troca.mensagemSolicitante && (
          <p className="troca-mensagem">“{troca.mensagemSolicitante}”</p>
        )}
        <div className="alert warning">
          <strong>Ainda falta a aprovação do gestor</strong>
          <p>Se você aceitar, a solicitação segue para o gestor revisar antes de valer de verdade.</p>
        </div>
        {erro && <div className="alert error" role="alert">{erro}</div>}
        <div className="rollback-actions">
          <button className="secondary-button" type="button" disabled={processando} onClick={onRecusar}>Recusar</button>
          <button className="primary-button" type="button" disabled={processando} onClick={onAceitar}>
            <Check size={16} /> Aceitar
          </button>
        </div>
      </section>
    </div>
  );
}

function ModalDetalheTroca({
  troca,
  usuario,
  processando,
  erro,
  onFechar,
  onCancelar,
}: {
  troca: SolicitacaoTrocaReal;
  usuario: Usuario;
  processando: boolean;
  erro: string;
  onFechar: () => void;
  onCancelar: () => void;
}) {
  const podeCancelar = troca.solicitanteLogin === usuario.login
    && (troca.status === 'PENDENTE_USUARIO' || (ehTrocaDeFolga(troca) && troca.status === 'PENDENTE_GESTOR'));
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onFechar}>
      <section
        className="edit-modal troca-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="troca-detalhe-title"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <div className="panel-title">
          <div>
            <p className="eyebrow">{ROTULO_STATUS_TROCA[troca.status]}</p>
            <h2 id="troca-detalhe-title">
              {ehTrocaDeFolga(troca) ? `Troca de folga · ${troca.solicitanteNome}` : `${troca.solicitanteNome} ⇄ ${troca.destinatarioNome}`}
            </h2>
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <TrocaComparacao troca={troca} />
        {troca.mensagemSolicitante && (
          <p className="troca-mensagem">“{troca.mensagemSolicitante}”</p>
        )}
        {troca.motivoRecusa && (
          <div className="alert error">
            <strong>Motivo da recusa</strong>
            <p>{troca.motivoRecusa}</p>
          </div>
        )}
        <div className="troca-historico">
          {(troca.historico ?? []).map((evento, indice) => (
            <div className="troca-historico-item" key={indice}>
              <span className="troca-historico-dot" />
              <div>
                <strong>{evento?.descricao || 'Atualização'}</strong>
                <small>
                  {formatarDataHoraSafe(evento?.em, 'Data não registrada')}
                  {evento?.porNome ? ` · ${evento.porNome}` : ''}
                </small>
              </div>
            </div>
          ))}
        </div>
        {erro && <div className="alert error" role="alert">{erro}</div>}
        <div className="rollback-actions">
          <button className="secondary-button" type="button" onClick={onFechar}>Fechar</button>
          {podeCancelar && (
            <button className="primary-button" type="button" disabled={processando} onClick={onCancelar}>
              Cancelar solicitação
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

interface EstadoAssistenteTroca {
  passo: 1 | 2 | 3;
  data: string | null;
  destinatarioLogin: string | null;
  mensagem: string;
}

/** FASE-TROCAS-PLANTAO-1 — mesmo formato de `EstadoAssistenteTroca`, mas os dois lados são `atribuicaoId`, não um dia + colega. */
interface EstadoAssistenteTrocaPlantao {
  passo: 1 | 2 | 3;
  plantaoSolicitanteId: string | null;
  plantaoDestinatarioId: string | null;
  mensagem: string;
}

function AssistenteNovaTroca({
  estado,
  datas,
  minhaEscala,
  documentos,
  usuarios,
  usuario,
  catalogo,
  enviando,
  erro,
  onMudarPasso,
  onEscolherData,
  onEscolherDestinatario,
  onMudarMensagem,
  onFechar,
  onEnviar,
}: {
  estado: EstadoAssistenteTroca;
  datas: string[];
  minhaEscala: TurnosMes | null;
  documentos: TurnosMes[];
  usuarios: Usuario[];
  usuario: Usuario;
  catalogo: typeof CATALOGO_SOC;
  enviando: boolean;
  erro: string;
  onMudarPasso: (passo: 1 | 2 | 3) => void;
  onEscolherData: (data: string) => void;
  onEscolherDestinatario: (login: string) => void;
  onMudarMensagem: (mensagem: string) => void;
  onFechar: () => void;
  onEnviar: () => void;
}) {
  const { passo, data, destinatarioLogin, mensagem } = estado;
  const jornadaEscolhida = data ? resolverJornadaDia(minhaEscala, catalogo, data) : null;
  const colegasNoDia = data
    ? documentos
      .filter((documento) => documento.login !== usuario.login)
      .filter((documento) => usuarios.find((item) => item.login === documento.login)?.ativo !== false)
      .map((documento) => ({ documento, jornada: resolverJornadaDia(documento, catalogo, data) }))
      .filter(({ jornada }) => jornada.trabalha && !jornada.horaExtra)
    : [];
  const destinatario = colegasNoDia.find(({ documento }) => documento.login === destinatarioLogin);
  const nomeDestinatario = destinatarioLogin
    ? usuarios.find((item) => item.login === destinatarioLogin)?.nome ?? destinatarioLogin
    : '';
  const titulo = passo === 1 ? 'Escolha o seu dia' : passo === 2 ? 'Escolha o colega' : 'Confirmar solicitação';

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onFechar}>
      <section
        className="edit-modal troca-modal troca-wizard"
        role="dialog"
        aria-modal="true"
        aria-labelledby="troca-wizard-title"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <div className="panel-title">
          <div>
            <p className="eyebrow">Passo {passo} de 3</p>
            <h2 id="troca-wizard-title">{titulo}</h2>
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        {passo === 1 && (
          <div className="troca-wizard-lista">
            {datas.map((diaIso) => {
              const jornada = resolverJornadaDia(minhaEscala, catalogo, diaIso);
              if (!jornada.trabalha || jornada.horaExtra) {
                return null;
              }
              return (
                <button
                  key={diaIso}
                  type="button"
                  className={`troca-wizard-opcao ${diaIso === data ? 'selecionada' : ''}`}
                  onClick={() => { onEscolherData(diaIso); onMudarPasso(2); }}
                >
                  <div>
                    <strong>
                      {capitalizar(formatarData(diaIso, { weekday: 'short' })).replace('.', '')}
                      {' '}{formatarData(diaIso, { day: '2-digit', month: 'short' }).replace('.', '')}
                    </strong>
                    <small>{jornada.descricao}{jornada.inicio ? ` · ${faixaHorario(jornada.inicio, jornada.fim)}` : ''}</small>
                  </div>
                  <span className="shift-chip" data-code={jornada.codigo ?? ''}>{jornada.codigo}</span>
                </button>
              );
            })}
          </div>
        )}

        {passo === 2 && (
          <>
            <div className="troca-wizard-lista">
              {colegasNoDia.length === 0 ? (
                <div className="notification-empty">
                  <Users size={22} />
                  <span>Ninguém mais está escalado nesse dia.</span>
                </div>
              ) : colegasNoDia.map(({ documento, jornada }) => {
                const nome = usuarios.find((item) => item.login === documento.login)?.nome ?? documento.login;
                return (
                  <button
                    key={documento.login}
                    type="button"
                    className={`troca-wizard-opcao ${documento.login === destinatarioLogin ? 'selecionada' : ''}`}
                    onClick={() => onEscolherDestinatario(documento.login)}
                  >
                    <div>
                      <strong>{nome}</strong>
                      <small>{jornada.descricao}{jornada.inicio ? ` · ${faixaHorario(jornada.inicio, jornada.fim)}` : ''}</small>
                    </div>
                    <span className="shift-chip" data-code={jornada.codigo ?? ''}>{jornada.codigo}</span>
                  </button>
                );
              })}
            </div>
            <div className="rollback-actions">
              <button className="secondary-button" type="button" onClick={() => onMudarPasso(1)}>Voltar</button>
              <button
                className="primary-button"
                type="button"
                disabled={!destinatarioLogin}
                onClick={() => onMudarPasso(3)}
              >
                Continuar
              </button>
            </div>
          </>
        )}

        {passo === 3 && jornadaEscolhida && data && (
          <div className="troca-wizard-resumo">
            <p className="troca-wizard-frase">
              Você troca <strong>{jornadaEscolhida.descricao}</strong>
              {' '}({capitalizar(formatarData(data, { weekday: 'short' })).replace('.', '')}
              {' '}{formatarData(data, { day: '2-digit', month: 'short' }).replace('.', '')}) com{' '}
              <strong>{nomeDestinatario}</strong>, que está em{' '}
              <strong>{destinatario?.jornada.descricao ?? ''}</strong>.
            </p>
            <label className="publication-reason">
              Mensagem (opcional)
              <textarea
                value={mensagem}
                onChange={(evento) => onMudarMensagem(evento.target.value)}
                placeholder="Ex.: Preciso resolver um compromisso pessoal nesse turno."
                maxLength={280}
              />
              <small>{mensagem.trim().length}/280 caracteres</small>
            </label>
            {erro && <div className="alert error" role="alert">{erro}</div>}
            <div className="rollback-actions">
              <button className="secondary-button" type="button" disabled={enviando} onClick={() => onMudarPasso(2)}>Voltar</button>
              <button className="primary-button" type="button" disabled={enviando} onClick={onEnviar}>
                <ArrowLeftRight size={16} /> {enviando ? 'Enviando…' : 'Enviar solicitação'}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

/**
 * FASE-TROCAS-PLANTAO-1 — modal de escolha entre os dois tipos de troca,
 * mostrado só quando o usuário tem Jornada 6x1 E Plantão publicados ao
 * mesmo tempo (Parte 1 do pedido). Reusa a mesma folha `.edit-modal
 * troca-modal` sem CSS novo.
 */
function ModalEscolhaTipoTroca({
  onEscolher,
  onFechar,
}: {
  onEscolher: (tipo: 'JORNADA' | 'PLANTAO') => void;
  onFechar: () => void;
}) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onFechar}>
      <section
        className="edit-modal troca-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="troca-escolha-tipo-title"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <div className="panel-title">
          <div>
            <p className="eyebrow">Nova solicitação</p>
            <h2 id="troca-escolha-tipo-title">Que tipo de troca você quer solicitar?</h2>
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <div className="troca-wizard-lista">
          <button type="button" className="troca-wizard-opcao" onClick={() => onEscolher('JORNADA')}>
            <div>
              <strong>Troca de Jornada 6x1</strong>
              <small>Trocar um dia de trabalho com um colega da equipe.</small>
            </div>
            <ChevronRight size={16} />
          </button>
          <button type="button" className="troca-wizard-opcao" onClick={() => onEscolher('PLANTAO')}>
            <div>
              <strong>Troca de Plantão</strong>
              <small>Trocar um plantão futuro com outro participante do grupo.</small>
            </div>
            <ChevronRight size={16} />
          </button>
        </div>
      </section>
    </div>
  );
}

function TrocaPlantaoItemButton({
  troca,
  usuario,
  timezone,
  onAbrir,
}: {
  troca: SolicitacaoTrocaPlantao;
  usuario: Usuario;
  timezone: string;
  onAbrir: () => void;
}) {
  const souSolicitante = troca.solicitanteLogin === usuario.login;
  const outroNome = souSolicitante ? troca.destinatarioNome : troca.solicitanteNome;
  const intervaloMeu = intervaloPlantaoCivil(
    souSolicitante
      ? { inicio: troca.inicioSolicitante, fim: troca.fimSolicitante }
      : { inicio: troca.inicioDestinatario, fim: troca.fimDestinatario },
    timezone,
  );
  return (
    <button type="button" className="troca-item-button" onClick={onAbrir}>
      <ArrowLeftRight size={16} />
      <div>
        <strong>{souSolicitante ? `Você e ${outroNome}` : `${outroNome} e você`}</strong>
        <small>
          {capitalizar(formatarData(intervaloMeu.dataInicio, { weekday: 'short', day: '2-digit', month: 'short' })).replace('.', '')}
          {' · '}{formatarIntervaloPlantaoCivil(intervaloMeu)}
        </small>
      </div>
      <span className={`status-badge ${SEVERIDADE_STATUS_TROCA_PLANTAO[troca.status]}`}>
        {ROTULO_STATUS_TROCA_PLANTAO[troca.status]}
      </span>
      <ChevronRight size={16} />
    </button>
  );
}

function TrocaPlantaoComparacao({ troca, timezone }: { troca: SolicitacaoTrocaPlantao; timezone: string }) {
  const intervaloSolicitante = intervaloPlantaoCivil({ inicio: troca.inicioSolicitante, fim: troca.fimSolicitante }, timezone);
  const intervaloDestinatario = intervaloPlantaoCivil({ inicio: troca.inicioDestinatario, fim: troca.fimDestinatario }, timezone);
  return (
    <div className="troca-comparacao">
      <div>
        <small>{troca.solicitanteNome}</small>
        <strong>
          {capitalizar(formatarData(intervaloSolicitante.dataInicio, { weekday: 'short' })).replace('.', '')}
          {' '}{formatarData(intervaloSolicitante.dataInicio, { day: '2-digit', month: 'short' }).replace('.', '')}
        </strong>
        <span className="shift-chip">{formatarIntervaloPlantaoCivil(intervaloSolicitante)}</span>
      </div>
      <ArrowLeftRight size={18} />
      <div>
        <small>{troca.destinatarioNome}</small>
        <strong>
          {capitalizar(formatarData(intervaloDestinatario.dataInicio, { weekday: 'short' })).replace('.', '')}
          {' '}{formatarData(intervaloDestinatario.dataInicio, { day: '2-digit', month: 'short' }).replace('.', '')}
        </strong>
        <span className="shift-chip">{formatarIntervaloPlantaoCivil(intervaloDestinatario)}</span>
      </div>
    </div>
  );
}

function ModalRespostaTrocaPlantao({
  troca,
  timezone,
  processando,
  erro,
  onFechar,
  onAceitar,
  onRecusar,
}: {
  troca: SolicitacaoTrocaPlantao;
  timezone: string;
  processando: boolean;
  erro: string;
  onFechar: () => void;
  onAceitar: () => void;
  onRecusar: () => void;
}) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onFechar}>
      <section
        className="edit-modal troca-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="troca-plantao-resposta-title"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <div className="panel-title">
          <div>
            <p className="eyebrow">Solicitação de troca de plantão</p>
            <h2 id="troca-plantao-resposta-title">{troca.solicitanteNome} quer trocar um plantão com você</h2>
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <TrocaPlantaoComparacao troca={troca} timezone={timezone} />
        {troca.mensagemSolicitante && (
          <p className="troca-mensagem">“{troca.mensagemSolicitante}”</p>
        )}
        <div className="alert warning">
          <strong>Ainda falta a aprovação do gestor</strong>
          <p>Se você aceitar, a solicitação segue para o gestor revisar antes de valer de verdade.</p>
        </div>
        {erro && <div className="alert error" role="alert">{erro}</div>}
        <div className="rollback-actions">
          <button className="secondary-button" type="button" disabled={processando} onClick={onRecusar}>Recusar</button>
          <button className="primary-button" type="button" disabled={processando} onClick={onAceitar}>
            <Check size={16} /> Aceitar
          </button>
        </div>
      </section>
    </div>
  );
}

function ModalDetalheTrocaPlantao({
  troca,
  usuario,
  timezone,
  processando,
  erro,
  podeDecidirComoGestor,
  onFechar,
  onCancelar,
  onAprovar,
  onRecusar,
}: {
  troca: SolicitacaoTrocaPlantao;
  usuario: Usuario;
  timezone: string;
  processando: boolean;
  erro: string;
  podeDecidirComoGestor: boolean;
  onFechar: () => void;
  onCancelar: () => void;
  onAprovar: () => void;
  onRecusar: (motivo: string) => void;
}) {
  const [motivoRecusaGestor, setMotivoRecusaGestor] = useState('');
  const podeCancelar = troca.solicitanteLogin === usuario.login && troca.status === 'PENDENTE_USUARIO';
  const aguardandoMinhaAprovacao = podeDecidirComoGestor && troca.status === 'PENDENTE_GESTOR';
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onFechar}>
      <section
        className="edit-modal troca-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="troca-plantao-detalhe-title"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <div className="panel-title">
          <div>
            <p className="eyebrow">{ROTULO_STATUS_TROCA_PLANTAO[troca.status]}</p>
            <h2 id="troca-plantao-detalhe-title">
              {troca.solicitanteNome} ⇄ {troca.destinatarioNome}
            </h2>
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <TrocaPlantaoComparacao troca={troca} timezone={timezone} />
        {troca.mensagemSolicitante && (
          <p className="troca-mensagem">“{troca.mensagemSolicitante}”</p>
        )}
        {troca.status === 'APROVADA' && (
          <div className="alert success">
            <strong>Aprovada</strong>
            <p>{AVISO_APROVACAO_NAO_PUBLICA}</p>
          </div>
        )}
        {troca.motivoRecusa && (
          <div className="alert error">
            <strong>Motivo da recusa</strong>
            <p>{troca.motivoRecusa}</p>
          </div>
        )}
        <div className="troca-historico">
          {(troca.historico ?? []).map((evento, indice) => (
            <div className="troca-historico-item" key={indice}>
              <span className="troca-historico-dot" />
              <div>
                <strong>{evento?.descricao || 'Atualização'}</strong>
                <small>
                  {formatarDataHoraSafe(evento?.em, 'Data não registrada')}
                  {evento?.porNome ? ` · ${evento.porNome}` : ''}
                </small>
              </div>
            </div>
          ))}
        </div>
        {aguardandoMinhaAprovacao && (
          <div className="troca-gestor-decisao">
            <div className="alert warning">
              <strong>Aguardando sua aprovação</strong>
              <p>{AVISO_APROVACAO_NAO_PUBLICA}</p>
            </div>
            <label className="publication-reason">
              Motivo da recusa (obrigatório se recusar)
              <textarea
                value={motivoRecusaGestor}
                onChange={(evento) => setMotivoRecusaGestor(evento.target.value)}
                placeholder="Explique por que a troca não pode ser aprovada."
                maxLength={LIMITE_MENSAGEM_TROCA_PLANTAO}
              />
            </label>
          </div>
        )}
        {erro && <div className="alert error" role="alert">{erro}</div>}
        <div className="rollback-actions">
          <button className="secondary-button" type="button" onClick={onFechar}>Fechar</button>
          {podeCancelar && (
            <button className="primary-button" type="button" disabled={processando} onClick={onCancelar}>
              Cancelar solicitação
            </button>
          )}
          {aguardandoMinhaAprovacao && (
            <>
              <button
                className="secondary-button"
                type="button"
                disabled={processando || motivoRecusaGestor.trim() === ''}
                onClick={() => onRecusar(motivoRecusaGestor)}
              >
                Recusar
              </button>
              <button className="primary-button" type="button" disabled={processando} onClick={onAprovar}>
                <Check size={16} /> Aprovar
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

/**
 * FASE-TROCAS-PLANTAO-1 — wizard de 3 passos análogo a `AssistenteNovaTroca`,
 * mas os dois lados são um `atribuicaoId` (plantão futuro), não um dia +
 * colega escalado nesse dia. Passo 1: um dos MEUS plantões futuros. Passo 2:
 * um plantão futuro de outro participante ATIVO do MESMO grupo. Passo 3:
 * confirmação, com aviso explícito de que a aprovação não publica a troca
 * sozinha (ver `AVISO_APROVACAO_NAO_PUBLICA`).
 */
function AssistenteNovaTrocaPlantao({
  estado,
  atribuicoes,
  loginsParticipantesAtivos,
  usuarios,
  usuario,
  timezone,
  agoraIso,
  enviando,
  erro,
  onMudarPasso,
  onEscolherPlantaoSolicitante,
  onEscolherPlantaoDestinatario,
  onMudarMensagem,
  onFechar,
  onEnviar,
}: {
  estado: EstadoAssistenteTrocaPlantao;
  atribuicoes: AtribuicaoPlantaoPersistida[];
  loginsParticipantesAtivos: string[];
  usuarios: Usuario[];
  usuario: Usuario;
  timezone: string;
  agoraIso: string;
  enviando: boolean;
  erro: string;
  onMudarPasso: (passo: 1 | 2 | 3) => void;
  onEscolherPlantaoSolicitante: (atribuicaoId: string) => void;
  onEscolherPlantaoDestinatario: (atribuicaoId: string) => void;
  onMudarMensagem: (mensagem: string) => void;
  onFechar: () => void;
  onEnviar: () => void;
}) {
  const { passo, plantaoSolicitanteId, plantaoDestinatarioId, mensagem } = estado;
  const meusPlantoes = plantoesFuturosDoPlantonista(atribuicoes, usuario.login, agoraIso);
  const plantoesColegas = plantoesFuturosDeOutrosParticipantes(atribuicoes, usuario.login, loginsParticipantesAtivos, agoraIso);
  const plantaoSolicitante = meusPlantoes.find((item) => item.atribuicaoId === plantaoSolicitanteId);
  const plantaoDestinatario = plantoesColegas.find((item) => item.atribuicaoId === plantaoDestinatarioId);
  const nomeDestinatario = plantaoDestinatario ? nomeExibicaoPlantonista(plantaoDestinatario.plantonistaLogin, usuarios) : '';
  const titulo = passo === 1 ? 'Escolha o seu plantão' : passo === 2 ? 'Escolha o plantão do colega' : 'Confirmar solicitação';

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onFechar}>
      <section
        className="edit-modal troca-modal troca-wizard"
        role="dialog"
        aria-modal="true"
        aria-labelledby="troca-plantao-wizard-title"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <div className="panel-title">
          <div>
            <p className="eyebrow">Passo {passo} de 3</p>
            <h2 id="troca-plantao-wizard-title">{titulo}</h2>
            {passo === 1 && <p className="troca-wizard-subtitulo">Escolha um dos seus plantões futuros.</p>}
            {passo === 2 && <p className="troca-wizard-subtitulo">Escolha o plantão de outro plantonista da mesma escala.</p>}
          </div>
          <button className="icon-button" type="button" onClick={onFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        {passo === 1 && (
          <div className="troca-wizard-lista">
            {meusPlantoes.length === 0 ? (
              <div className="notification-empty">
                <ArrowLeftRight size={22} />
                <span>Você não tem plantões futuros nesta competência.</span>
              </div>
            ) : meusPlantoes.map((atribuicao) => {
              const intervalo = intervaloPlantaoCivil(atribuicao, timezone);
              return (
                <button
                  key={atribuicao.atribuicaoId}
                  type="button"
                  className={`troca-wizard-opcao ${atribuicao.atribuicaoId === plantaoSolicitanteId ? 'selecionada' : ''}`}
                  onClick={() => { onEscolherPlantaoSolicitante(atribuicao.atribuicaoId); onMudarPasso(2); }}
                >
                  <div>
                    <strong>
                      {capitalizar(formatarData(intervalo.dataInicio, { weekday: 'short' })).replace('.', '')}
                      {' '}{formatarData(intervalo.dataInicio, { day: '2-digit', month: 'short' }).replace('.', '')}
                    </strong>
                    <small>{formatarIntervaloPlantaoCivil(intervalo)}</small>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {passo === 2 && (
          <>
            <div className="troca-wizard-lista">
              {plantoesColegas.length === 0 ? (
                <div className="notification-empty">
                  <Users size={22} />
                  <span>Nenhum colega do grupo tem plantão futuro publicado.</span>
                </div>
              ) : plantoesColegas.map((atribuicao) => {
                const intervalo = intervaloPlantaoCivil(atribuicao, timezone);
                const nome = nomeExibicaoPlantonista(atribuicao.plantonistaLogin, usuarios);
                return (
                  <button
                    key={atribuicao.atribuicaoId}
                    type="button"
                    className={`troca-wizard-opcao ${atribuicao.atribuicaoId === plantaoDestinatarioId ? 'selecionada' : ''}`}
                    onClick={() => onEscolherPlantaoDestinatario(atribuicao.atribuicaoId)}
                  >
                    <div>
                      <strong>{nome}</strong>
                      <small>
                        {capitalizar(formatarData(intervalo.dataInicio, { weekday: 'short' })).replace('.', '')}
                        {' '}{formatarData(intervalo.dataInicio, { day: '2-digit', month: 'short' }).replace('.', '')}
                        {' · '}{formatarIntervaloPlantaoCivil(intervalo)}
                      </small>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="rollback-actions">
              <button className="secondary-button" type="button" onClick={() => onMudarPasso(1)}>Voltar</button>
              <button
                className="primary-button"
                type="button"
                disabled={!plantaoDestinatarioId}
                onClick={() => onMudarPasso(3)}
              >
                Continuar
              </button>
            </div>
          </>
        )}

        {passo === 3 && plantaoSolicitante && plantaoDestinatario && (
          <div className="troca-wizard-resumo">
            <p className="troca-wizard-frase">
              Você troca seu plantão de{' '}
              <strong>{formatarIntervaloPlantaoCivil(intervaloPlantaoCivil(plantaoSolicitante, timezone))}</strong>
              {' '}pelo plantão de <strong>{nomeDestinatario}</strong>, em{' '}
              <strong>{formatarIntervaloPlantaoCivil(intervaloPlantaoCivil(plantaoDestinatario, timezone))}</strong>.
            </p>
            <label className="publication-reason">
              Mensagem (opcional)
              <textarea
                value={mensagem}
                onChange={(evento) => onMudarMensagem(evento.target.value)}
                placeholder="Ex.: Preciso resolver um compromisso pessoal nesse plantão."
                maxLength={LIMITE_MENSAGEM_TROCA_PLANTAO}
              />
              <small>{mensagem.trim().length}/{LIMITE_MENSAGEM_TROCA_PLANTAO} caracteres</small>
            </label>
            <div className="alert warning">
              <strong>Aprovação não altera a escala sozinha</strong>
              <p>{AVISO_APROVACAO_NAO_PUBLICA}</p>
            </div>
            {erro && <div className="alert error" role="alert">{erro}</div>}
            <div className="rollback-actions">
              <button className="secondary-button" type="button" disabled={enviando} onClick={() => onMudarPasso(2)}>Voltar</button>
              <button className="primary-button" type="button" disabled={enviando} onClick={onEnviar}>
                <ArrowLeftRight size={16} /> {enviando ? 'Enviando…' : 'Enviar solicitação'}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

/**
 * PATCH-USUARIOS-CARGO-ESCOPO-PLANTAO-1 introduziu `mensagemAusenciaEscalaAcao()`
 * para diferenciar "sem Jornada" de "tem participação em Plantão" — mas
 * ainda mostrava as duas mensagens no alerta vermelho GLOBAL do topo do
 * App (`erro`/`mensagemErro`), o que continuava ruim para UX: uma
 * ausência PARCIAL (só Jornada) virava erro visual mesmo quando o usuário
 * tinha Plantão de verdade para ver. FASE-APP-OPERACOES-UNIVERSAIS-1
 * removeu essa função: a ausência de Jornada deixou de setar `erro`
 * (global) e passou a ser um dado (`minhaEscala === null`) combinado com
 * o estado de Plantão (já carregado eagerly por `carregarPlantaoApp`, ver
 * abaixo) através de `operacoesApp.ts` — cada tela decide sozinha, de
 * forma contextual, o que mostrar quando falta uma das duas operações.
 * Nenhum alerta vermelho global aparece mais só por ausência de Jornada.
 */

export function EmployeeApp() {
  const [agora, setAgora] = useState(() => new Date());
  const referencia = referenciaLocal(agora);
  const dataHoje = referencia.dataIso;
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [modoDemonstracao, setModoDemonstracao] = useState(true);
  const [tela, setTela] = useState<Tela>('hoje');
  const [documentos, setDocumentos] = useState<TurnosMes[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>(USUARIOS_DEMO);
  const [catalogo, setCatalogo] = useState(CATALOGO_SOC);
  const [competenciaAtiva, setCompetenciaAtiva] = useState(
    competenciaOperacional(dataHoje),
  );
  const [filtroTurno, setFiltroTurno] = useState('TODOS');
  const [busca, setBusca] = useState('');
  const [erro, setErro] = useState('');
  const [modoEscala, setModoEscala] = useState<ModoEscala>('agenda');
  const [dataSelecionada, setDataSelecionada] = useState(dataHoje);
  // Navegação da Agenda é por competência operacional publicada (26→25),
  // nunca por mês civil isolado. O mês civil continua sendo apenas a forma
  // visual já conhecida do calendário.
  const [periodoInicioEscalaSelecionado, setPeriodoInicioEscalaSelecionado] = useState<string | null>(null);
  const [dataConsultaEquipe, setDataConsultaEquipe] = useState(dataHoje);
  /**
   * FASE-PLANTAO-POS-PUBLICACAO-APP-VISUALIZACAO-1 — estado da visão
   * "Plantão" e dos contatos pessoais (aba Perfil). `undefined` = ainda
   * não carregado (a tela/aba ainda não foi aberta desde o login);
   * `null` = carregado e não há Grupo de Plantão no escopo da equipe do
   * usuário. Carrega uma única vez por sessão (`carregouPlantaoApp`),
   * nunca a cada troca de aba — a fonte da escala é sempre a competência
   * PUBLICADA (nunca localStorage, ver `docs/spec/APP_PLANTAO_VISUALIZACAO.md`).
   */
  /**
   * FASE-FINAL-ESTABILIZACAO-ENTREGA-UX-PERMISSOES-1 — TODOS os Grupos de
   * Plantão que a equipe do usuário consulta (antes, só o primeiro era
   * guardado e os demais eram descartados em silêncio). `grupoPlantaoApp`/
   * `participantesPlantaoApp`/`atribuicoesPlantaoApp`/`competenciaPlantaoApp`/
   * `periodoPlantaoApp`/`escopoOperacionalPlantaoApp` continuam existindo
   * exatamente como antes (mesmo nome, mesmo formato, nenhum consumidor
   * muda) — passam a representar "o Grupo atualmente selecionado" e são
   * realimentados a partir de `detalhesPlantaoPorGrupoApp` (carregado uma
   * vez para TODOS os grupos) sempre que `grupoPlantaoSelecionadoId` muda,
   * por `aplicarDetalhePlantaoSelecionado()`.
   */
  const [gruposPlantaoApp, setGruposPlantaoApp] = useState<GrupoPlantao[]>([]);
  const [grupoPlantaoSelecionadoId, setGrupoPlantaoSelecionadoId] = useState<string | null>(null);
  const [detalhesPlantaoPorGrupoApp, setDetalhesPlantaoPorGrupoApp] = useState<Record<string, DetalhePlantaoGrupo>>({});
  const [grupoPlantaoApp, setGrupoPlantaoApp] = useState<GrupoPlantao | null | undefined>(undefined);
  /**
   * FASE-FINAL-ESTABILIZACAO-ENTREGA-UX-PERMISSOES-1 — nome amigável da
   * equipe do usuário, para o Perfil nunca mostrar `equipeId` cru
   * (ex.: `GEDSI_COSI_PLANTAO`). `undefined` = ainda não carregado; `null`
   * = carregado e não encontrado (equipe legada/removida) — nesse caso o
   * Perfil cai de volta para o próprio `equipeId`, nunca um erro.
   */
  const [equipeUsuarioApp, setEquipeUsuarioApp] = useState<Equipe | null | undefined>(undefined);
  /** APP-SEM-NOMES-FIXOS-1 — unidade da equipe da pessoa, para o caminho do cabeçalho. */
  const [unidadeCarregadaApp, setUnidadeCarregadaApp] = useState<UnidadeOrganizacional | null>(null);
  const unidadeIdEquipeApp = equipeUsuarioApp?.unidadeId ?? '';
  // Só vale a unidade da equipe ATUAL (troca de usuário/equipe não mostra a anterior).
  const unidadeUsuarioApp = unidadeCarregadaApp?.unidadeId === unidadeIdEquipeApp ? unidadeCarregadaApp : null;
  useEffect(() => {
    if (unidadeIdEquipeApp === '') {
      return undefined;
    }
    let cancelado = false;
    void obterUnidadeLeitura(unidadeIdEquipeApp)
      .then((unidade) => { if (!cancelado) setUnidadeCarregadaApp(unidade); })
      .catch(() => undefined);
    return () => { cancelado = true; };
  }, [unidadeIdEquipeApp]);
  const [competenciaPlantaoApp, setCompetenciaPlantaoApp] = useState<string | null>(null);
  /**
   * FASE-PLANTAO-POS-PUBLICACAO-APP-VISUALIZACAO-2 — período REAL da
   * competência publicada (`CompetenciaPlantao.periodoInicio/Fim`), à parte
   * de `competenciaPlantaoApp` (só a chave "AAAA-MM"). O calendário mensal
   * precisa do período exato porque uma competência de Plantão nem sempre
   * alinha com o mês civil (pode ir de 26/07 a 25/08, por exemplo).
   */
  const [periodoPlantaoApp, setPeriodoPlantaoApp] = useState<{ inicio: string; fim: string } | null>(null);
  const [atribuicoesPlantaoApp, setAtribuicoesPlantaoApp] = useState<AtribuicaoPlantaoPersistida[]>([]);
  const [participantesPlantaoApp, setParticipantesPlantaoApp] = useState<ParticipantePlantao[]>([]);
  const [carregandoPlantaoApp, setCarregandoPlantaoApp] = useState(false);
  const [erroPlantaoApp, setErroPlantaoApp] = useState('');
  const [contatosEdicaoApp, setContatosEdicaoApp] = useState<ContatoPlantonista[] | null>(null);
  const [salvandoContatosApp, setSalvandoContatosApp] = useState(false);
  const [feedbackContatosApp, setFeedbackContatosApp] = useState<FeedbackPerfil | null>(null);
  const [salvandoCorPlantaoApp, setSalvandoCorPlantaoApp] = useState(false);
  const [mensagemCorPlantaoApp, setMensagemCorPlantaoApp] = useState('');
  const carregouPlantaoAppRef = useRef(false);
  const [eventos, setEventos] = useState<EventoEscala[]>([]);
  const [idsLidos, setIdsLidos] = useState<Set<string>>(() => new Set());
  const [centralAberta, setCentralAberta] = useState(false);
  const [avisoAtualizacao, setAvisoAtualizacao] = useState('');
  const [dadosCarregados, setDadosCarregados] = useState(false);
  const [trocas, setTrocas] = useState<SolicitacaoTrocaReal[]>([]);
  const [notificacoesTroca, setNotificacoesTroca] = useState<NotificacaoTroca[]>([]);
  const [centralTrocasAberta, setCentralTrocasAberta] = useState(false);

  useEffect(() => {
    if (!centralAberta && !centralTrocasAberta) {
      return undefined;
    }
    function aoClicarFora(evento: MouseEvent) {
      const alvo = evento.target;
      if (alvo instanceof Element && alvo.closest('.notification-center')) {
        return;
      }
      setCentralAberta(false);
      setCentralTrocasAberta(false);
    }
    document.addEventListener('mousedown', aoClicarFora);
    return () => document.removeEventListener('mousedown', aoClicarFora);
  }, [centralAberta, centralTrocasAberta]);

  const [abaTrocas, setAbaTrocas] = useState<AbaTrocas>('minhas');
  /**
   * FASE-TROCAS-PLANTAO-1 — mesmo padrão de estado das trocas de Jornada
   * acima, em paralelo (nunca reaproveitando `trocas`/`abaTrocas`, que são
   * moldadas para o domínio de Jornada — dia + turno de catálogo).
   */
  const [trocasPlantaoApp, setTrocasPlantaoApp] = useState<SolicitacaoTrocaPlantao[]>([]);
  const [trocasPlantaoDoGrupoApp, setTrocasPlantaoDoGrupoApp] = useState<SolicitacaoTrocaPlantao[]>([]);
  /** APROVAR-TROCA-PLANTAO-LIDER-1 — trocas dos Plantões que a pessoa lidera (todos, não só o selecionado). */
  const [trocasPlantaoLiderancaPorChave, setTrocasPlantaoLiderancaPorChave] = useState<Record<string, SolicitacaoTrocaPlantao[]>>({});
  const [notificacoesTrocaPlantaoApp, setNotificacoesTrocaPlantaoApp] = useState<NotificacaoTrocaPlantao[]>([]);
  const [abaTrocasPlantao, setAbaTrocasPlantao] = useState<AbaTrocas>('minhas');
  const [trocaPlantaoAbertaId, setTrocaPlantaoAbertaId] = useState<string | null>(null);
  const [assistenteTrocaPlantao, setAssistenteTrocaPlantao] = useState<EstadoAssistenteTrocaPlantao | null>(null);
  const [processandoTrocaPlantao, setProcessandoTrocaPlantao] = useState(false);
  const [erroTrocaPlantao, setErroTrocaPlantao] = useState('');
  const [escolhaTipoTrocaAberta, setEscolhaTipoTrocaAberta] = useState(false);
  const [escopoOperacionalPlantaoApp, setEscopoOperacionalPlantaoApp] = useState<EscopoOperacional | null>(null);
  const [diaPlantaoSelecionado, setDiaPlantaoSelecionado] = useState<string | null>(null);
  /**
   * FASE-APP-OPERACOES-UNIVERSAIS-1 — só relevante quando o usuário tem
   * Jornada 6x1 E Plantão publicados ao mesmo tempo: qual operação as
   * abas Agenda/Equipe mostram. Default 'JORNADA' (mantém o comportamento
   * de sempre para quem só tem Jornada, e é a primeira opção do seletor
   * quando as duas existem).
   */
  const [operacaoAgendaApp, setOperacaoAgendaApp] = useState<'JORNADA' | 'PLANTAO'>('JORNADA');
  const [operacaoEquipeApp, setOperacaoEquipeApp] = useState<'JORNADA' | 'PLANTAO'>('JORNADA');
  const [trocaAbertaId, setTrocaAbertaId] = useState<string | null>(null);
  const [assistenteTroca, setAssistenteTroca] = useState<EstadoAssistenteTroca | null>(null);
  /** TROCA-FOLGA-1 — troca de folga aberta a partir do detalhe de um dia. */
  const [trocaFolgaAberta, setTrocaFolgaAberta] = useState<{ data: string; escala: TurnosMes } | null>(null);
  /** APROVAR-TROCA-APP-1 — trocas de 6x1 das equipes que a pessoa coordena, por equipe+competência. */
  const [trocasParaAprovarPorChave, setTrocasParaAprovarPorChave] = useState<Record<string, SolicitacaoTrocaReal[]>>({});
  const [trocaDecisaoAbertaId, setTrocaDecisaoAbertaId] = useState<string | null>(null);
  /** DECISAO-TROCA-APP-UX — confirmação do que acabou de ser decidido. */
  const [ultimaDecisaoTroca, setUltimaDecisaoTroca] = useState<{ texto: string; aprovada: boolean } | null>(null);
  /** APROVAR-TROCA-APP-2 — escalas 6x1 que a pessoa administra (mesma regra do Dashboard). */
  const [jornadasAdministradasApp, setJornadasAdministradasApp] = useState<string[]>([]);
  /** IMPORTAR-PLANTAO-APP-1 — Plantão sendo importado pelo coordenador e recarga da visão depois. */
  const [importandoPlantaoGrupo, setImportandoPlantaoGrupo] = useState<GrupoPlantao | null>(null);
  /** HOJE-ESTATISTICAS-1 — plantonista aberto no modal de detalhes/contatos. */
  const [plantonistaAberto, setPlantonistaAberto] = useState<PlantonistaAberto | null>(null);
  /** LEMBRETE-EQUIPE-APP-1 — para quem o coordenador está criando um lembrete. */
  const [alvoLembreteEquipe, setAlvoLembreteEquipe] = useState<AlvoLembreteEquipe | null>(null);
  const [lembreteEquipeCriado, setLembreteEquipeCriado] = useState<string | null>(null);
  /** IMPORTAR-6X1-APP-1 — equipe cuja escala 6x1 o coordenador está importando. */
  const [importando6x1Equipe, setImportando6x1Equipe] = useState<{ id: string; nome: string } | null>(null);
  /** PREVISAO-TEMPO-1 — previsão hora a hora (Open-Meteo, cache de 1 h no aparelho). */
  const [horasPrevisao, setHorasPrevisao] = useState<HoraPrevisao[] | null>(null);
  useEffect(() => {
    let cancelado = false;
    const carregar = () => {
      void obterPrevisaoHoraria().then((horas) => { if (!cancelado && horas) setHorasPrevisao(horas); });
    };
    carregar();
    const intervalo = window.setInterval(carregar, 60 * 60 * 1000);
    return () => { cancelado = true; window.clearInterval(intervalo); };
  }, []);
  /** FERIADOS-API-1 — feriados: reserva local já na primeira tela; BrasilAPI (cache de 30 dias) completa depois. */
  const anoDeHojeApp = Number(dataHoje.slice(0, 4));
  const [feriadosDaApi, setFeriadosDaApi] = useState<Record<number, Awaited<ReturnType<typeof obterFeriadosDaApi>>>>({});
  useEffect(() => {
    let cancelado = false;
    for (const ano of [anoDeHojeApp - 1, anoDeHojeApp, anoDeHojeApp + 1]) {
      void obterFeriadosDaApi(ano).then((itens) => { if (!cancelado && itens) setFeriadosDaApi((atual) => ({ ...atual, [ano]: itens })); });
    }
    return () => { cancelado = true; };
  }, [anoDeHojeApp]);
  const tabelaFeriadosApp = useMemo(
    () => ({ ...tabelaDeReserva(2024, 2035), ...montarFeriados([anoDeHojeApp - 1, anoDeHojeApp, anoDeHojeApp + 1], feriadosDaApi) }),
    [anoDeHojeApp, feriadosDaApi],
  );
  const [recargaVisaoCoordenacao, setRecargaVisaoCoordenacao] = useState(0);
  /** VISAO-COORDENADOR-APP-1 — equipes 6x1 e Plantões administrados, com a escala do mês. */
  const [estruturaCoordenacaoApp, setEstruturaCoordenacaoApp] = useState<{
    equipes: Array<{ id: string; nome: string }>;
    grupos: GrupoPlantao[];
  }>({ equipes: [], grupos: [] });
  const [visaoCoordenacaoApp, setVisaoCoordenacaoApp] = useState<{ equipes: EquipeJornadaVisao[]; plantoes: PlantaoVisao[] }>(
    { equipes: [], plantoes: [] },
  );
  /**
   * VISAO-COORDENADOR-APP-2 — estado visível da carga: o painel nunca some
   * em silêncio para quem coordena (antes, sem dados ele simplesmente não
   * aparecia e não havia como saber o motivo).
   */
  const [diagnosticoVisaoCoordenacao, setDiagnosticoVisaoCoordenacao] = useState<{
    estado: 'carregando' | 'pronto';
    falhas: string[];
  }>({ estado: 'carregando', falhas: [] });
  const [processandoTroca, setProcessandoTroca] = useState(false);
  const [erroTroca, setErroTroca] = useState('');
  /** TROCA-CONTA-1 — zera as mensagens de erro ao entrar e ao sair (troca de conta sem recarregar). */
  function limparErrosDaSessao() {
    setErro('');
    setErroTroca('');
    setErroTrocaPlantao('');
    setErroPlantaoApp('');
  }
  const [estadoNotificacoesPush, setEstadoNotificacoesPush] = useState<EstadoNotificacoesPush>('NAO_CONFIGURADO');
  const [erroNotificacoesPush, setErroNotificacoesPush] = useState('');
  const [ultimaConfirmacaoPush, setUltimaConfirmacaoPush] = useState<string | null>(null);
  const [deviceIdPushAtual, setDeviceIdPushAtual] = useState<string | null>(null);
  const [serviceWorkerPush, setServiceWorkerPush] = useState<StatusServiceWorkerPush | null>(null);
  const [mensagemTesteLocalPush, setMensagemTesteLocalPush] = useState('');
  const [mensagemCliqueDiagnosticoPush, setMensagemCliqueDiagnosticoPush] = useState('');
  // Lido uma única vez na primeira renderização (inicializador tardio, não
  // um efeito) e some da URL logo depois — nunca reprocessado num F5.
  const [deepLinkTrocaId, setDeepLinkTrocaId] = useState<string | null>(() => {
    const parametros = new URLSearchParams(window.location.search);
    const trocaId = parametros.get('trocaId');
    if (trocaId === null || trocaId.trim() === '') {
      return null;
    }
    parametros.delete('trocaId');
    const query = parametros.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
    return trocaId;
  });
  const [pushDiagnosticoNaUrl, setPushDiagnosticoNaUrl] = useState<boolean>(() => {
    const parametros = new URLSearchParams(window.location.search);
    const pushDiagnostico = parametros.get('pushDiagnostico') === '1';
    if (!pushDiagnostico) {
      return false;
    }
    parametros.delete('pushDiagnostico');
    const query = parametros.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
    return true;
  });
  const eventosConhecidos = useRef<Set<string>>(new Set());
  const primeiraCargaEventos = useRef(true);
  const deviceIdPushRef = useRef<string | null>(null);
  const messagingPushInicializadoRef = useRef(false);
  const eventIdsPushConhecidos = useRef<Set<string>>(new Set());
  const sessao = useRestauracaoSessao({
    tipo: 'app',
    aoRestaurar: (restaurado) => autenticar(restaurado, false),
  });

  useEffect(() => {
    const atualizacao = window.setInterval(() => setAgora(new Date()), 60_000);
    return () => window.clearInterval(atualizacao);
  }, []);

  const loginUsuario = usuario?.login ?? null;
  const equipeUsuario = usuario?.equipeId ?? null;
  // A sincronização só começa depois da sessão resolvida e da carga inicial:
  // assim o snapshot em tempo real nunca é sobrescrito pela leitura pontual.
  const listenersLiberados = podeIniciarListeners({
    estado: sessao.estado,
    usuarioCarregado: usuario !== null,
    dadosIniciaisCarregados: dadosCarregados,
    modoDemonstracao,
  });
  // INFORMACOES-DIA-1 — o que a liderança liberou para este colaborador ver (a consulta e as Rules só entregam as dele).
  const { informacoes: informacoesLiberadasApp } = useInformacoesDoColaborador({ login: loginUsuario, desdeIso: dataHoje, listenersLiberados });
  const informacoesParaVoceApp = loginUsuario === null ? [] : paraOColaborador(informacoesLiberadasApp, loginUsuario, dataHoje);
  /**
   * ALERTA-CALENDARIO-1 — regras da empresa salvas pelo administrador (qualquer usuário logado LÊ; as legais ficam no código).
   * Se a leitura falhar, o calendário segue só com as regras legais — sem erro na tela.
   */
  const [regrasSalvasApp, setRegrasSalvasApp] = useState<RegraEscalaSalva[]>([]);
  useEffect(() => {
    if (!listenersLiberados) return undefined;
    try {
      return observarRegrasEscala((regras) => setRegrasSalvasApp(regras), () => setRegrasSalvasApp([]));
    } catch {
      return undefined;
    }
  }, [listenersLiberados]);
  const contextoAlertasApp = useMemo<ContextoAlertasCalendario>(
    () => ({
      regras: regrasEmVigorDoApp(regrasSalvasApp),
      meuLogin: loginUsuario,
      nomePorLogin: Object.fromEntries(usuarios.map((pessoa) => [pessoa.login, pessoa.nome])),
    }),
    [regrasSalvasApp, loginUsuario, usuarios],
  );
  // RECADOS-1 — recados da liderança que esperam a resposta deste colaborador (responde com um toque e some).
  /**
   * RECADOS-3 — o Plantão para onde posso mandar mensagem: o que está aberto, SE eu participo dele (as Regras só deixam
   * participante ativo escrever e ler as mensagens do Plantão).
   */
  const grupoPlantaoRecado = useMemo(() => {
    const grupo = gruposPlantaoApp.find((item) => item.grupoId === grupoPlantaoSelecionadoId);
    const euParticipo = usuario !== null && participantesPlantaoApp.some((participante) => participante.ativo && participante.login === usuario.login);
    return grupo && euParticipo ? grupo : null;
  }, [gruposPlantaoApp, grupoPlantaoSelecionadoId, participantesPlantaoApp, usuario]);
  const recadosApp = useRecados({
    login: loginUsuario, nome: usuario?.nome ?? '', equipeId: usuario?.equipeId ?? '', plantaoId: grupoPlantaoRecado?.grupoId ?? null, listenersLiberados,
    telaMensagensAberta: tela === 'recados',
  });
  // USO-APP-1 — a liderança vê QUE a pessoa abriu o App e quais telas usa (nada do que ela fez).
  useUsoApp({ login: loginUsuario, equipeId: usuario?.equipeId ?? '', tela, ativo: listenersLiberados });
  // RECADOS-3 — bolinha na aba "Mensagens" (esperando minha resposta + respostas para ver), em qualquer aba em que a pessoa esteja.
  const navegacaoApp = recadosApp.atencao > 0
    ? NAVEGACAO.map((item) => (item.id === 'recados' ? { ...item, contador: recadosApp.atencao } : item))
    : NAVEGACAO;
  /** Para quem posso mandar UMA pessoa: colegas da MINHA equipe e os participantes ativos do Plantão (mesmo de outras equipes). */
  const pessoasParaRecado = useMemo<PessoaParaRecado[]>(() => {
    if (usuario === null) return [];
    const pessoas = new Map<string, PessoaParaRecado>();
    for (const colega of usuarios) {
      if (colega.login === usuario.login || colega.ativo === false || !colega.equipeId || colega.equipeId !== usuario.equipeId) continue;
      pessoas.set(colega.login, { login: colega.login, nome: colega.nome, equipeId: colega.equipeId, rotulo: 'Minha equipe' });
    }
    if (grupoPlantaoRecado) {
      for (const participante of participantesPlantaoApp) {
        if (!participante.ativo || participante.login === usuario.login || pessoas.has(participante.login)) continue;
        const cadastro = usuarios.find((item) => item.login === participante.login);
        if (!cadastro || !cadastro.equipeId) continue;
        pessoas.set(participante.login, { login: cadastro.login, nome: cadastro.nome, equipeId: cadastro.equipeId, grupoPlantaoId: grupoPlantaoRecado.grupoId, rotulo: grupoPlantaoRecado.nome });
      }
    }
    return [...pessoas.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [usuario, usuarios, grupoPlantaoRecado, participantesPlantaoApp]);
  /** Para quais GRUPOS posso mandar UMA mensagem: a minha equipe e o Plantão em que participo ("Todos" = os dois). */
  const alvosRecado = useMemo<AlvoRecado[]>(() => {
    const alvos: AlvoRecado[] = [];
    if (usuario !== null && usuario.equipeId) {
      const nomeDaEquipe = equipeUsuarioApp?.nome ?? '';
      alvos.push({
        tipo: 'EQUIPE', id: usuario.equipeId, nome: nomeDaEquipe === '' ? 'Minha equipe' : /^equipe/iu.test(nomeDaEquipe) ? nomeDaEquipe : `Equipe ${nomeDaEquipe}`,
        quantidade: usuarios.filter((item) => item.equipeId === usuario.equipeId && item.ativo !== false).length,
      });
    }
    if (grupoPlantaoRecado) alvos.push({ tipo: 'PLANTAO', id: grupoPlantaoRecado.grupoId, nome: grupoPlantaoRecado.nome, quantidade: participantesPlantaoApp.filter((participante) => participante.ativo).length });
    return alvos;
  }, [usuario, usuarios, equipeUsuarioApp, grupoPlantaoRecado, participantesPlantaoApp]);

  /**
   * APROVAR-TROCA-APP-1 — quem coordena (coordenador, supervisor, gestor de
   * unidade, administrador) acompanha as trocas de 6x1 das próprias equipes
   * no mês atual e no próximo. As Rules continuam decidindo a aprovação.
   */
  const perfilUsuarioApp = usuario !== null ? perfilEfetivo(usuario) : null;
  const souCoordenacaoApp = perfilUsuarioApp !== null
    && ['GESTOR_EQUIPE', 'SUPERVISOR_EQUIPE', 'GESTOR_UNIDADE', 'ADMIN_SISTEMA'].includes(perfilUsuarioApp);
  /*
   * APROVAR-TROCA-APP-2 — antes só olhava `equipeId` + `equipesPermitidas`,
   * e o gestor de unidade (alcance = unidade inteira) e o responsável pela
   * Matriz ficavam sem ver nada. Agora usa o mesmo resolvedor do Dashboard
   * (Matriz, unidade, admin, coordenador de equipe), somado à base antiga.
   */
  useEffect(() => {
    if (!listenersLiberados || usuario === null || !souCoordenacaoApp) {
      return undefined;
    }
    let cancelado = false;
    void Promise.all([listarUnidadesLeitura(), listarEquipesLeitura(), listarEscoposOperacionais()])
      .then(async ([unidades, equipes, escopos]) => {
        const semGrupos = resolverEscoposOperacionais(usuario, unidades, equipes, [], escopos, { permitirFallbackLegado: true });
        // VISAO-COORDENADOR-APP-1 — Grupos de Plantão pela mesma consulta que o
        // App já usa (grupos visíveis a uma equipe), para cada equipe que a
        // pessoa organiza; depois o resolvedor filtra só os ADMINISTRADOS.
        const equipesBusca = [...new Set([
          usuario.equipeId,
          ...(usuario.equipesPermitidas ?? []),
          ...semGrupos.jornadasAdministraveis.map((equipe) => equipe.id),
        ].filter((item): item is string => Boolean(item)))].slice(0, 12);
        /*
         * VISAO-COORDENADOR-APP-3 — grupos de Plantão por três caminhos
         * independentes (cada um tolera falha sozinho): Matriz (lidos um a
         * um), unidade responsável e equipes que a pessoa organiza. Antes só
         * havia o terceiro, que falhava inteiro para quem não tem equipe no
         * cadastro ou quando um grupo antigo (sem unidade) entrava no resultado.
         */
        const avisar = (onde: string) => (falha: unknown) => {
          console.warn('[visao-coordenacao] grupos de plantão —', onde, falha);
          return [] as GrupoPlantao[];
        };
        const alvosMatriz = escopos
          .filter((escopo) => escopo.tipo === 'PLANTAO' && escopo.ativo && escopo.responsaveisLogin.includes(usuario.login))
          .map((escopo) => escopo.alvoId);
        const [porMatriz, porUnidade, porEquipe] = await Promise.all([
          Promise.all(alvosMatriz.map((grupoId) => obterGrupoPlantao(grupoId).catch(() => null))),
          Promise.all((usuario.unidadesPermitidas ?? []).map((unidadeId) => listarGruposPlantaoPorUnidadeResponsavel(unidadeId).catch(avisar(`unidade ${unidadeId}`)))),
          Promise.all(equipesBusca.map((equipeId) => listarGruposPlantaoPermitidos(equipeId).catch(avisar(`equipe ${equipeId}`)))),
        ]);
        const grupos = [...new Map([
          ...porMatriz.filter((grupo): grupo is GrupoPlantao => grupo !== null),
          ...porUnidade.flat(),
          ...porEquipe.flat(),
        ].filter((grupo) => grupo.ativo !== false).map((grupo) => [grupo.grupoId, grupo])).values()];
        if (cancelado) return;
        const escoposResolvidos = resolverEscoposOperacionais(usuario, unidades, equipes, grupos, escopos, { permitirFallbackLegado: true });
        // Plantão "administrado" para a consulta: o resolvedor, a Matriz ou a
        // equipe responsável estar entre as que a pessoa organiza.
        const equipesQueOrganizo = new Set(semGrupos.jornadasAdministraveis.map((equipe) => equipe.id));
        const idsAdministrados = new Set(escoposResolvidos.plantoesAdministraveis.map((grupo) => grupo.grupoId));
        const gruposAdministrados = grupos.filter((grupo) => idsAdministrados.has(grupo.grupoId)
          || alvosMatriz.includes(grupo.grupoId)
          || equipesQueOrganizo.has(grupo.equipeResponsavelId));
        // A equipe responsável por um Plantão não é uma equipe de 6x1.
        const equipesDePlantao = new Set(grupos.map((grupo) => grupo.equipeResponsavelId));
        const jornadas = escoposResolvidos.jornadasAdministraveis.filter((equipe) => !equipesDePlantao.has(equipe.id));
        setJornadasAdministradasApp(jornadas.map((equipe) => equipe.id));
        setEstruturaCoordenacaoApp({
          equipes: jornadas.map((equipe) => ({ id: equipe.id, nome: equipe.nome })),
          grupos: gruposAdministrados,
        });
        if (jornadas.length === 0 && gruposAdministrados.length === 0) {
          setDiagnosticoVisaoCoordenacao({ estado: 'pronto', falhas: [] });
        }
      })
      .catch((falha: unknown) => {
        // Sem a estrutura, fica só a base (equipe própria + permitidas).
        console.warn('[visao-coordenacao] estrutura organizacional', falha);
        if (!cancelado) {
          setDiagnosticoVisaoCoordenacao({ estado: 'pronto', falhas: [`Estrutura da organização: ${(falha instanceof Error ? falha.message : String(falha))}`] });
        }
      });
    return () => {
      cancelado = true;
    };
    // `usuario` muda de referência a cada leitura do cadastro; login e perfil bastam.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listenersLiberados, loginUsuario, souCoordenacaoApp]);
  const chaveEstruturaCoordenacao = `${estruturaCoordenacaoApp.equipes.map((item) => item.id).join('|')}#${estruturaCoordenacaoApp.grupos.map((item) => item.grupoId).join('|')}`;
  const telaUsaVisaoCoordenacao = tela === 'hoje' || tela === 'equipe';
  useEffect(() => {
    if (!listenersLiberados || !souCoordenacaoApp || !telaUsaVisaoCoordenacao || chaveEstruturaCoordenacao === '#') {
      return undefined;
    }
    let cancelado = false;
    const { equipes, grupos } = estruturaCoordenacaoApp;
    const falhas: string[] = [];
    const descrever = (falha: unknown) => {
      const codigo = typeof falha === 'object' && falha !== null && 'code' in falha ? String((falha as { code: unknown }).code) : '';
      return codigo.includes('permission-denied') ? 'sem permissão de leitura' : (falha instanceof Error ? falha.message : String(falha));
    };
    void Promise.all([
      Promise.all(equipes.map(async (equipe): Promise<EquipeJornadaVisao> => {
        try {
          const [documentos, pessoas] = await Promise.all([
            carregarEscalasEquipe(equipe.id, competenciaAtiva, true),
            listarUsuarios(equipe.id).catch(() => [] as Usuario[]),
          ]);
          return { id: equipe.id, nome: equipe.nome, documentos, nomes: new Map(pessoas.map((pessoa) => [pessoa.login, pessoa.nome])) };
        } catch (falha) {
          console.warn('[visao-coordenacao] escala da equipe', equipe.id, falha);
          falhas.push(`${equipe.nome}: ${descrever(falha)}`);
          return { id: equipe.id, nome: equipe.nome, documentos: [], nomes: new Map() };
        }
      })),
      Promise.all(grupos.map(async (grupo): Promise<PlantaoVisao> => {
        try {
          const [competencia, participantes] = await Promise.all([
            obterCompetenciaPlantaoPublicadaNaData(grupo.grupoId, dataHoje),
            listarParticipantesPlantao(grupo.grupoId).catch(() => []),
          ]);
          registrarNomesPlantonistas(participantes);
          const atribuicoes = competencia === null ? [] : await listarAtribuicoesPlantaoPublicada(grupo.grupoId, competencia.competencia);
          return {
            grupo,
            atribuicoes,
            participantes,
            periodo: competencia === null ? null : { inicio: competencia.periodoInicio, fim: competencia.periodoFim },
          };
        } catch (falha) {
          console.warn('[visao-coordenacao] plantão', grupo.grupoId, falha);
          falhas.push(`${rotuloGrupoPlantao(grupo.nome)}: ${descrever(falha)}`);
          return { grupo, atribuicoes: [], participantes: [], periodo: null };
        }
      })),
    ]).then(([equipesCarregadas, plantoesCarregados]) => {
      if (!cancelado) {
        // VISAO-COORDENADOR-APP-2 — nenhuma equipe é descartada: sem escala ela
        // aparece com "Sem escala publicada" (antes, com mais de 3 equipes, as
        // que falhavam sumiam e o painel inteiro podia ficar vazio).
        setVisaoCoordenacaoApp({ equipes: equipesCarregadas, plantoes: plantoesCarregados });
        setDiagnosticoVisaoCoordenacao({ estado: 'pronto', falhas });
      }
    });
    return () => {
      cancelado = true;
    };
    // A estrutura entra pela chave; recarrega ao trocar de mês ou de tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listenersLiberados, souCoordenacaoApp, telaUsaVisaoCoordenacao, chaveEstruturaCoordenacao, competenciaAtiva, dataHoje, recargaVisaoCoordenacao]);

  const equipesQueCoordenoApp = usuario !== null && souCoordenacaoApp
    ? [...new Set([
      usuario.equipeId,
      ...(usuario.equipesPermitidas ?? []),
      ...jornadasAdministradasApp,
    ].filter((item): item is string => Boolean(item)))].sort()
    : [];
  const chaveEquipesQueCoordenoApp = equipesQueCoordenoApp.join('|');
  const competenciaSeguinteApp = (() => {
    const [ano, mes] = competenciaAtiva.split('-').map(Number);
    if (!ano || !mes) return competenciaAtiva;
    const base = new Date(Date.UTC(ano, mes, 1));
    return `${base.getUTCFullYear()}-${String(base.getUTCMonth() + 1).padStart(2, '0')}`;
  })();
  useEffect(() => {
    if (!listenersLiberados || chaveEquipesQueCoordenoApp === '') {
      return undefined;
    }
    const cancelar: Array<() => void> = [];
    for (const equipeId of chaveEquipesQueCoordenoApp.split('|')) {
      for (const competencia of [competenciaAtiva, competenciaSeguinteApp]) {
        const chave = `${equipeId}:${competencia}`;
        try {
          cancelar.push(observarTrocasDoGestor(
            equipeId,
            competencia,
            (lista) => setTrocasParaAprovarPorChave((atuais) => ({ ...atuais, [chave]: lista })),
            (falha) => {
              console.warn('[trocas-para-aprovar] sem acesso às trocas de', chave, falha.message);
              setTrocasParaAprovarPorChave((atuais) => ({ ...atuais, [chave]: [] }));
            },
          ));
        } catch {
          // Sem permissão para acompanhar essa equipe: simplesmente não lista.
        }
      }
    }
    return () => {
      cancelar.forEach((parar) => parar());
    };
  }, [chaveEquipesQueCoordenoApp, competenciaAtiva, competenciaSeguinteApp, listenersLiberados]);
  // A própria troca nunca aparece para a pessoa decidir como coordenadora (as Rules também negam).
  const trocasParaAprovarApp = Object.values(trocasParaAprovarPorChave).flat()
    .filter((item, indice, lista) => lista.findIndex((outra) => outra.trocaId === item.trocaId) === indice)
    .filter((item) => item.status === 'PENDENTE_GESTOR'
      && item.solicitanteLogin !== loginUsuario && item.destinatarioLogin !== loginUsuario)
    .sort((a, b) => a.data.localeCompare(b.data));
  const trocaDecisaoAberta = trocasParaAprovarApp.find((item) => item.trocaId === trocaDecisaoAbertaId) ?? null;
  /** HISTORICO-TROCAS-COORD-1 — trocas já decididas das equipes que coordeno (mesma consulta, nenhuma leitura nova). */
  const historicoTrocasEquipeApp = Object.values(trocasParaAprovarPorChave).flat()
    .filter((item, indice, lista) => lista.findIndex((outra) => outra.trocaId === item.trocaId) === indice)
    .filter((item) => item.status in ROTULO_STATUS_HISTORICO_TROCA)
    .sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm))
    .slice(0, 30);

  /**
   * FASE-PWA-COMPETENCIAS-MULTIPERIODOS-1 — janela de competências que a
   * escala de Jornada 6x1 precisa acompanhar ao mesmo tempo: a operacional
   * de hoje, o mês-calendário corrente e as duas vizinhas (mesmo conjunto
   * de `competenciaOperacional(dataHoje)` ± 1 mês já usado no carregamento
   * inicial, via `competenciasCandidatas`). Sem isso, a virada do dia 26
   * cancelava a assinatura da competência anterior e o período de 26/mês
   * passado a 25/mês corrente sumia do PWA assim que a competência seguinte
   * era publicada. `useMemo` evita recriar o array (e reabrir as
   * assinaturas) a cada re-render — só muda quando o dia civil muda.
   */
  const janelaCompetenciasApp = useMemo(
    () => competenciasCandidatas(dataHoje),
    [dataHoje],
  );

  useEffect(() => {
    if (!listenersLiberados || loginUsuario === null || equipeUsuario === null) {
      return undefined;
    }
    const cancelarEscalas = observarEscalasEquipeMultiplasCompetencias(
      equipeUsuario,
      janelaCompetenciasApp,
      setDocumentos,
      (falha) => { if (!ehErroEncerramentoFirestore(falha)) setErro(mensagemErroFirebase(falha, 'A sincronização em tempo real foi interrompida.', ambienteFirebaseAtual)); },
    );
    const cancelarEventos = observarEventosEscala(
      loginUsuario,
      equipeUsuario,
      (atualizados) => {
        const novos = atualizados.filter((evento) => !eventosConhecidos.current.has(evento.id));
        setEventos(atualizados);
        eventosConhecidos.current = new Set(atualizados.map((evento) => evento.id));
        if (primeiraCargaEventos.current) {
          primeiraCargaEventos.current = false;
          return;
        }
        if (novos.length > 0) {
          const maisRecente = novos[0]!;
          setAvisoAtualizacao(
            `Revisão ${maisRecente.revisao} · ${maisRecente.motivo}: ${maisRecente.alteracoes.length} mudança(s) na sua escala.`,
          );
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('Escala ICI atualizada', {
              body: `${maisRecente.motivo} · ${maisRecente.alteracoes.length} mudança(s)`,
              icon: '/icons/icon-192.png',
            });
          }
        }
      },
      (falha) => { if (!ehErroEncerramentoFirestore(falha)) setErro(mensagemErroFirebase(falha, 'Não foi possível acompanhar as atualizações.', ambienteFirebaseAtual)); },
    );
    // TROCA-COMPETENCIA-1 — uma troca vive na competência do dia trocado: acompanha todas as da janela (Dezembro E Janeiro),
    // não só a que a tela está mostrando; senão o pedido de um dia de Janeiro não aparece para quem pediu nem para o colega.
    const trocasPorCompetencia: Record<string, SolicitacaoTrocaReal[]> = {};
    const cancelarTrocasPorCompetencia = [...new Set([competenciaAtiva, ...janelaCompetenciasApp])].map((competenciaDaTroca) => observarTrocasDoUsuario(
      equipeUsuario,
      competenciaDaTroca,
      loginUsuario,
      (lista) => {
        trocasPorCompetencia[competenciaDaTroca] = lista;
        setTrocas(juntarTrocasDasCompetencias(trocasPorCompetencia));
      },
      (falha) => { if (!ehErroEncerramentoFirestore(falha)) setErroTroca(mensagemErroFirebase(falha, 'Não foi possível acompanhar as trocas de escala.', ambienteFirebaseAtual)); },
    ));
    const cancelarTrocas = () => cancelarTrocasPorCompetencia.forEach((parar) => parar());
    const cancelarNotificacoesTroca = observarNotificacoesTroca(
      loginUsuario,
      setNotificacoesTroca,
      (falha) => { if (!ehErroEncerramentoFirestore(falha)) setErroTroca(mensagemErroFirebase(falha, 'Não foi possível acompanhar as notificações de troca.', ambienteFirebaseAtual)); },
    );
    return () => {
      cancelarEscalas();
      cancelarEventos();
      cancelarTrocas();
      cancelarNotificacoesTroca();
    };
  }, [competenciaAtiva, equipeUsuario, janelaCompetenciasApp, listenersLiberados, loginUsuario]);

  useEffect(() => {
    if (!listenersLiberados || loginUsuario === null) {
      return undefined;
    }
    const cancelarNotificacoesTrocaPlantao = observarNotificacoesTrocaPlantao(
      loginUsuario,
      setNotificacoesTrocaPlantaoApp,
      (falha) => { if (!ehErroEncerramentoFirestore(falha)) setErroTrocaPlantao(mensagemErroFirebase(falha, 'Não foi possível acompanhar as notificações de troca de plantão.', ambienteFirebaseAtual)); },
    );
    return cancelarNotificacoesTrocaPlantao;
  }, [listenersLiberados, loginUsuario]);

  const grupoIdPlantaoApp = grupoPlantaoApp?.grupoId ?? null;

  /**
   * FASE-TROCAS-PLANTAO-1 — fila de "Aprovações de Plantão" (todas as trocas
   * do grupo, não só as minhas) só é assinada para quem pode administrar o
   * Grupo via Matriz operacional (`usuarioPodeAdministrarAlvoOperacional`,
   * que já cobre `ADMIN_SISTEMA` incondicionalmente). Deliberadamente NÃO
   * usa o helper de ACL legada do Dashboard: o App do colaborador não
   * importa símbolos administrativos de Plantão (ver a suíte de fronteira
   * `plantao-dashboard-administracao-boundaries`) — um Grupo sem Matriz
   * configurada simplesmente não mostra este bloco no App ainda, o que é
   * aceitável, já que a Matriz é o caminho definitivo (a ACL legada é só
   * transição, ver `podeAdministrarEscalaPlantao` em `firestore.rules`).
   */
  const podeAprovarTrocaPlantaoApp = usuario !== null && grupoPlantaoApp != null
    && usuarioPodeAdministrarAlvoOperacional(
      usuario,
      escopoOperacionalPlantaoApp !== null ? [escopoOperacionalPlantaoApp] : [],
      'PLANTAO',
      grupoPlantaoApp.grupoId,
    );

  /**
   * HOTFIX-TROCAS-PLANTAO-ESCOPO-CONSULTA-1 — `grupoPlantaoApp` pode ser um
   * Grupo que o usuário só CONSULTA (`equipesConsulta`, ex.: NOC vendo
   * COSI+DBA+Linux — `escolherGrupoPlantaoPadrao()` em `plantaoApp.ts` cai
   * de volta no primeiro Grupo permitido quando nenhum tem o usuário como
   * participante ativo). A Rule de `trocasPlantao` (`firestore.rules`) só
   * libera `list`/`get` para quem é participante ATIVO do Grupo ou quem
   * administra o Grupo — nunca para quem só consulta. Sem este gate, o
   * listener abaixo disparava com um `grupoId` fora do alcance de Troca da
   * pessoa e o Firestore recusava a consulta inteira com `permission-denied`
   * (exposto cru na tela "Trocas" via `mensagemErroFirebase`).
   */
  const podeAcompanharTrocasPlantaoDoGrupoApp = loginUsuario !== null
    && podeAcompanharTrocasPlantaoDoGrupo(participantesPlantaoApp, loginUsuario, podeAprovarTrocaPlantaoApp);

  useEffect(() => {
    if (
      !listenersLiberados
      || loginUsuario === null
      || grupoIdPlantaoApp === null
      || competenciaPlantaoApp === null
      || !podeAcompanharTrocasPlantaoDoGrupoApp
    ) {
      return () => {
        setTrocasPlantaoApp([]);
        setTrocaPlantaoAbertaId(null);
      };
    }
    const cancelarTrocasPlantao = observarTrocasPlantaoDoUsuario(
      grupoIdPlantaoApp,
      competenciaPlantaoApp,
      loginUsuario,
      setTrocasPlantaoApp,
      (falha) => { if (!ehErroEncerramentoFirestore(falha)) setErroTrocaPlantao(mensagemErroFirebase(falha, 'Não foi possível acompanhar as trocas de plantão.', ambienteFirebaseAtual)); },
    );
    return () => {
      cancelarTrocasPlantao();
      setTrocasPlantaoApp([]);
      setTrocaPlantaoAbertaId(null);
    };
  }, [competenciaPlantaoApp, grupoIdPlantaoApp, listenersLiberados, loginUsuario, podeAcompanharTrocasPlantaoDoGrupoApp]);

  useEffect(() => {
    if (!listenersLiberados || grupoIdPlantaoApp === null || competenciaPlantaoApp === null || !podeAprovarTrocaPlantaoApp) {
      return undefined;
    }
    const cancelarTrocasPlantaoDoGrupo = observarTrocasPlantaoDoGrupo(
      grupoIdPlantaoApp,
      competenciaPlantaoApp,
      setTrocasPlantaoDoGrupoApp,
      (falha) => { if (!ehErroEncerramentoFirestore(falha)) setErroTrocaPlantao(mensagemErroFirebase(falha, 'Não foi possível acompanhar as trocas de plantão do grupo.', ambienteFirebaseAtual)); },
    );
    return () => {
      cancelarTrocasPlantaoDoGrupo();
      setTrocasPlantaoDoGrupoApp([]);
    };
  }, [competenciaPlantaoApp, grupoIdPlantaoApp, listenersLiberados, podeAprovarTrocaPlantaoApp]);

  // APROVAR-TROCA-PLANTAO-LIDER-1 — quem lidera Plantão acompanha as trocas de TODOS os que administra
  // (competência atual e a próxima, como na 6x1). Sem acesso a um grupo: lista vazia, sem erro na tela.
  const chavePlantoesLideradosApp = visaoCoordenacaoApp.plantoes.map((plantao) => plantao.grupo.grupoId).sort().join('|');
  useEffect(() => {
    if (!listenersLiberados || !souCoordenacaoApp || chavePlantoesLideradosApp === '') {
      return undefined;
    }
    const cancelar: Array<() => void> = [];
    for (const grupoId of chavePlantoesLideradosApp.split('|')) {
      for (const competencia of [competenciaAtiva, competenciaSeguinteApp]) {
        const chave = `${grupoId}:${competencia}`;
        try {
          cancelar.push(observarTrocasPlantaoDoGrupo(
            grupoId,
            competencia,
            (lista) => setTrocasPlantaoLiderancaPorChave((atuais) => ({ ...atuais, [chave]: lista })),
            () => setTrocasPlantaoLiderancaPorChave((atuais) => ({ ...atuais, [chave]: [] })),
          ));
        } catch {
          // sem Firebase pronto: tenta de novo na próxima renderização
        }
      }
    }
    return () => {
      cancelar.forEach((parar) => parar());
      setTrocasPlantaoLiderancaPorChave({});
    };
  }, [chavePlantoesLideradosApp, competenciaAtiva, competenciaSeguinteApp, listenersLiberados, souCoordenacaoApp]);

  // Renovação de FID (chamada de novo por `pushsubscriptionchange` ou por
  // outra aba) — assinatura de longa duração, só enquanto o dispositivo
  // está de fato ATIVO. Idempotente: `registrarOuRenovarDispositivo`
  // sempre atualiza o mesmo documento, nunca cria um novo.
  useEffect(() => {
    if (usuario === null || modoDemonstracao || estadoNotificacoesPush !== 'ATIVO') {
      return undefined;
    }
    const login = usuario.login;
    const cancelar = assinarRenovacaoFid((fid) => {
      const deviceId = deviceIdPushRef.current ?? deviceIdExistenteLocal(login);
      if (deviceId === null) {
        return;
      }
      void registrarOuRenovarDispositivo({ deviceId, login, fid }).catch(() => {
        // Melhor esforço — uma renovação perdida não é crítica; a próxima
        // notificação já usa o `fid` mais atual do lado do FCM mesmo assim.
      });
    });
    return () => cancelar?.();
  }, [usuario, modoDemonstracao, estadoNotificacoesPush]);

  // Foreground: o Firestore (`observarNotificacoesTroca`, acima) já é a
  // fonte da verdade e já atualiza a central em tempo real. Este canal só
  // participa da dedupe por `eventId` — nunca exibe uma segunda notificação
  // do sistema, nunca navega sozinho.
  useEffect(() => {
    if (usuario === null || modoDemonstracao) {
      return undefined;
    }
    // FASE-APP-OPERACOES-UNIVERSAIS-1 — `getMessaging()` (dentro da função)
    // pode lançar de forma síncrona em navegadores/ambientes sem suporte
    // (`unsupported-browser`, `messaging/missing-app-config-values`). O App
    // precisa funcionar mesmo sem Push — nunca pode derrubar o EmployeeApp
    // inteiro por causa de uma falha de Messaging.
    let cancelar: (() => void) | null = null;
    try {
      cancelar = assinarMensagensEmPrimeiroPlano((payload) => {
        const eventId = payload.data?.eventId;
        if (typeof eventId !== 'string' || eventIdsPushConhecidos.current.has(eventId)) {
          return;
        }
        eventIdsPushConhecidos.current.add(eventId);
      });
    } catch (falha) {
      console.warn('Notificações em primeiro plano indisponíveis neste ambiente.', falha);
    }
    return () => cancelar?.();
  }, [usuario, modoDemonstracao]);

  // Atualiza também quando a primeira publicação chega depois do login.
  useEffect(() => {
    if (usuario === null || modoDemonstracao || grupoPlantaoSelecionadoId === null) return;
    const grupo = gruposPlantaoApp.find((item) => item.grupoId === grupoPlantaoSelecionadoId);
    if (grupo === undefined) return;
    let cancelado = false;
    let revisaoCarga = 0;
    const parar = observarPublicacoesPlantao(grupo.grupoId, () => {
      const carga = ++revisaoCarga;
      void carregarDetalheGrupoPlantao(grupo, usuario.login).then((detalhe) => {
        if (cancelado || carga !== revisaoCarga) return;
        setDetalhesPlantaoPorGrupoApp((atuais) => ({ ...atuais, [grupo.grupoId]: detalhe }));
        aplicarDetalhePlantaoSelecionado(grupo, detalhe);
      }).catch((falha) => {
        if (!cancelado && carga === revisaoCarga && !ehErroEncerramentoFirestore(falha)) {
          setErroPlantaoApp(mensagemErroFirebase(falha, 'Não foi possível atualizar o Plantão.', ambienteFirebaseAtual, 'autoatendimento'));
        }
      });
    }, (falha) => {
      if (!cancelado && !ehErroEncerramentoFirestore(falha)) setErroPlantaoApp(mensagemErroFirebase(falha, 'Não foi possível acompanhar as publicações do Plantão.', ambienteFirebaseAtual, 'autoatendimento'));
    });
    return () => { cancelado = true; parar(); };
    // As funções de aplicação só escrevem estado; não são dependências da assinatura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario, modoDemonstracao, grupoPlantaoSelecionadoId, gruposPlantaoApp, dataHoje]);

  // Deep link de clique em notificação de Troca (`?trocaId=...`, ver
  // `public/service-worker.js`) — aplicado depois que a sessão e a carga
  // inicial terminam, nunca perde o destino por a sessão ainda estar sendo
  // restaurada. `window.requestAnimationFrame` (mesmo padrão de
  // `PwaProvider.tsx`) tira as chamadas de `setState` do corpo síncrono do
  // efeito, evitando cascata de renders na mesma commit.
  useEffect(() => {
    if (deepLinkTrocaId === null || usuario === null || !dadosCarregados) {
      return undefined;
    }
    const quadro = window.requestAnimationFrame(() => {
      setCentralTrocasAberta(false);
      setTela('trocas');
      setTrocaAbertaId(deepLinkTrocaId);
      setDeepLinkTrocaId(null);
    });
    const notificacaoCorrespondente = notificacoesTroca.find(
      (item) => item.trocaId === deepLinkTrocaId && item.lidaEm === null,
    );
    if (notificacaoCorrespondente) {
      void marcarNotificacaoTrocaComoLida(notificacaoCorrespondente.id).catch(() => {
        // Falha em marcar como lida não impede abrir a troca — só o badge fica desatualizado.
      });
    }
    return () => window.cancelAnimationFrame(quadro);
  }, [deepLinkTrocaId, usuario, dadosCarregados, notificacoesTroca]);

  // Fallback SW → janela (Fase PUSH-PWA-2B.2D): quando o clique na
  // notificação não conseguiu navegar sozinho (`WindowClient.navigate()`
  // indisponível ou lançando erro), o service worker envia esta mensagem
  // para a janela já aberta em vez de depender só de reload — ver
  // `apps/app/src/sw/pushClickRouting.js`. Reaproveita exatamente os
  // mesmos estados (`deepLinkTrocaId`/`pushDiagnosticoNaUrl`) e os mesmos
  // efeitos do deep link por URL logo abaixo — nunca uma segunda regra de
  // abertura de Trocas. Aceita só `trocaId`/`diagnostico`, nunca URL.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) {
      return undefined;
    }
    const aoReceberMensagem = (event: MessageEvent) => {
      const dados = event.data as { type?: unknown; trocaId?: unknown; diagnostico?: unknown } | null;
      if (!dados || dados.type !== 'ESCALA_ICI_NOTIFICATION_CLICK') {
        return;
      }
      if (dados.diagnostico === true) {
        setPushDiagnosticoNaUrl(true);
        return;
      }
      if (typeof dados.trocaId === 'string' && dados.trocaId.trim() !== '') {
        setDeepLinkTrocaId(dados.trocaId.trim());
      }
    };
    navigator.serviceWorker.addEventListener('message', aoReceberMensagem);
    return () => navigator.serviceWorker.removeEventListener('message', aoReceberMensagem);
  }, []);

  // Diagnóstico local acionado pelo service worker (`?pushDiagnostico=1`):
  // abre o Perfil, confirma visualmente o clique e não toca em Trocas nem
  // marca notificações como lidas.
  useEffect(() => {
    if (!pushDiagnosticoNaUrl || usuario === null || !dadosCarregados) {
      return undefined;
    }
    const quadro = window.requestAnimationFrame(() => {
      setTela('perfil');
      setMensagemCliqueDiagnosticoPush('Clique da notificação local confirmado neste dispositivo.');
      setPushDiagnosticoNaUrl(false);
    });
    const temporizador = window.setTimeout(() => {
      setMensagemCliqueDiagnosticoPush('');
    }, 8_000);
    return () => {
      window.cancelAnimationFrame(quadro);
      window.clearTimeout(temporizador);
    };
  }, [pushDiagnosticoNaUrl, usuario, dadosCarregados]);

  // Derivado (não um segundo `useState`) para o modal aberto ficar sempre
  // sincronizado com o snapshot em tempo real — por exemplo, se o colega
  // responder num outro dispositivo enquanto o solicitante ainda está com o
  // detalhe aberto.
  const trocaAberta = trocaAbertaId !== null
    ? trocas.find((item) => item.trocaId === trocaAbertaId) ?? null
    : null;
  // Notificação clicada antes da lista de trocas carregar (ou apontando pra
  // uma troca que não existe mais) nunca deve travar a tela — só mostra um
  // aviso amigável em vez do modal.
  const avisoTrocaNaoEncontrada = trocaAbertaId !== null && trocaAberta === null && dadosCarregados
    ? 'Troca não encontrada ou ainda carregando. Abra pela aba Trocas.'
    : '';
  /**
   * FASE-TROCAS-PLANTAO-1 — busca em `trocasPlantaoApp` (minhas, como
   * solicitante/destinatário) E `trocasPlantaoDoGrupoApp` (fila de
   * aprovação, só carregada para quem administra o Grupo): quem abre uma
   * troca pela fila de "Aprovações de Plantão" pode não ser parte dela.
   */
  /** APROVAR-TROCA-PLANTAO-LIDER-1 — trocas de Plantão aguardando a decisão de quem lidera. */
  const trocasPlantaoLiderancaApp = Object.values(trocasPlantaoLiderancaPorChave).flat()
    .filter((item, indice, lista) => lista.findIndex((outra) => outra.trocaId === item.trocaId) === indice);
  const pendentesPlantaoLiderancaApp = trocasPlantaoLiderancaApp
    .filter((item) => item.status === 'PENDENTE_GESTOR'
      && item.solicitanteLogin !== loginUsuario && item.destinatarioLogin !== loginUsuario);
  /** Total para aprovar (6x1 + Plantão) — aviso do topo, números da Hoje e contador. */
  const totalTrocasParaAprovarApp = trocasParaAprovarApp.length + pendentesPlantaoLiderancaApp.length;
  const trocaPlantaoAbertaDaLideranca = trocaPlantaoAbertaId !== null
    ? trocasPlantaoLiderancaApp.find((item) => item.trocaId === trocaPlantaoAbertaId) ?? null
    : null;
  const trocaPlantaoAberta = trocaPlantaoAbertaId !== null
    ? trocasPlantaoApp.find((item) => item.trocaId === trocaPlantaoAbertaId)
      ?? trocasPlantaoDoGrupoApp.find((item) => item.trocaId === trocaPlantaoAbertaId)
      ?? trocaPlantaoAbertaDaLideranca
    : null;
  /** O Plantão da troca aberta (o selecionado ou, se veio da liderança, o dela). */
  const grupoDaTrocaPlantaoAberta = trocaPlantaoAbertaDaLideranca
    ? visaoCoordenacaoApp.plantoes.find((plantao) => plantao.grupo.grupoId === trocaPlantaoAbertaDaLideranca.grupoId)?.grupo ?? grupoPlantaoApp
    : grupoPlantaoApp;

  const escalasDoUsuario = documentos.filter(
    (documento) => documento.login === usuario?.login,
  );
  const minhaEscala = selecionarEscalaPorData(escalasDoUsuario, dataHoje);

  /**
   * FASE-PWA-COMPETENCIAS-MULTIPERIODOS-1 — `minhaEscala` acima escolhe UM
   * documento (a competência que cobre `dataHoje`) — correto para os
   * totais/estado "de hoje", mas insuficiente para o calendário/agenda, que
   * precisa navegar por TODAS as datas já publicadas carregadas (a
   * competência anterior, ainda vigente até o dia 25, e a seguinte, já
   * publicada). `escalaVisivelApp` funde os `dias` de todos os documentos
   * do usuário na janela carregada (`mesclarDiasEscalas`,
   * `@escala-ici/contrato`) — nenhuma data já publicada desaparece só
   * porque outra competência foi publicada por cima. Os demais campos
   * (competência/período/turnoPadrão) continuam vindo de `minhaEscala`
   * (rótulos de "hoje"), nunca do documento mesclado.
   */
  const diasEscalaVisivelApp = mesclarDiasEscalas(escalasDoUsuario);
  const escalaVisivelApp: TurnosMes | null = minhaEscala
    ? { ...minhaEscala, dias: diasEscalaVisivelApp }
    : (escalasDoUsuario[0] ? { ...escalasDoUsuario[0], dias: diasEscalaVisivelApp } : null);

  const contextoHoje = resolverContextoJornada(
    minhaEscala,
    catalogo,
    referencia,
  );
  /**
   * FASE-APP-REDESIGN-HOJE-1 — substitui `contextoHoje.proximoTurno` (ver
   * `proximosDiasTrabalhados` acima) no metric tile "Próximo turno" da aba
   * Agenda, que tinha o mesmo problema do card "Próximo turno" removido de
   * "Hoje": ficava permanentemente vazio assim que o último turno do
   * documento da competência carregada já tinha passado. Usa
   * `escalaVisivelApp` (mesclado) para também enxergar turnos da
   * competência seguinte, já publicada, sem esperar a virada do dia 26.
   */
  const proximoTurnoTrabalho = proximosDiasTrabalhados(escalaVisivelApp, catalogo, dataHoje, 1)[0] ?? null;

  /**
   * FASE-PWA-COMPETENCIAS-MULTIPERIODOS-1 — a grade da aba "Equipe"
   * (`ScheduleGrid`) sempre mostrou UMA linha por colaborador; agora que
   * `documentos` pode conter dois documentos por pessoa (competência
   * anterior + seguinte, ambos publicados), passar `documentos` cru
   * duplicaria cada colega na grade. Reduz para o documento de cada login
   * que cobre `dataHoje` — a mesma escolha de `selecionarEscalaPorData`
   * usada para o próprio usuário — preservando o comportamento anterior
   * (uma linha por pessoa, sempre a competência vigente agora).
   */
  const documentosPorLoginApp = new Map<string, TurnosMes[]>();
  for (const documento of documentos) {
    const lista = documentosPorLoginApp.get(documento.login);
    if (lista) {
      lista.push(documento);
    } else {
      documentosPorLoginApp.set(documento.login, [documento]);
    }
  }
  const documentosEquipeAtualApp = [...documentosPorLoginApp.values()]
    .map((docs) => selecionarEscalaPorData(docs, dataHoje))
    .filter((documento): documento is TurnosMes => documento !== null);

  // A lista da equipe também precisa escolher UMA competência por login,
  // agora que setembro e outubro ficam carregados ao mesmo tempo. Sem essa
  // seleção, o mesmo analista aparecia duas vezes quando havia documentos
  // publicados nos dois períodos.
  const documentosEquipeNoDiaConsultado = [...documentosPorLoginApp.values()]
    .map((docs) => selecionarEscalaPorData(docs, dataConsultaEquipe))
    .filter((documento): documento is TurnosMes => documento !== null);

  const escaladosNoDiaConsultado = documentosEquipeNoDiaConsultado
    .map((documento) => ({
      documento,
      jornada: resolverJornadaDia(documento, catalogo, dataConsultaEquipe),
    }))
    .filter(({ jornada }) => jornada.trabalha)
    .filter(({ jornada }) => filtroTurno === 'TODOS' || jornada.periodo === filtroTurno)
    .filter(({ documento }) => {
      const pessoa = usuarios.find((item) => item.login === documento.login);
      return `${pessoa?.nome ?? ''} ${documento.login}`
        .toLowerCase()
        .includes(busca.toLowerCase());
    });

  const turnosTrabalho = ['MD', 'M', 'T', 'N'].filter(
    (codigo) => catalogo[codigo] !== undefined,
  );
  const turnosExibidos = filtroTurno === 'TODOS'
    ? turnosTrabalho
    : turnosTrabalho.filter((codigo) => codigo === filtroTurno);

  async function autenticar(autenticado: Usuario, demonstracao: boolean) {
    setEstadoNotificacoesPush(demonstracao ? 'DEMO' : 'NAO_CONFIGURADO');
    setErroNotificacoesPush('');
    setUltimaConfirmacaoPush(null);
    deviceIdPushRef.current = null;
    setDeviceIdPushAtual(null);
    messagingPushInicializadoRef.current = false;
    if (demonstracao) {
      setIdsLidos(new Set());
    } else {
      try {
        const salvos = JSON.parse(
          window.localStorage.getItem(`escala-ici-notificacoes-lidas-${autenticado.login}`) ?? '[]',
        ) as unknown;
        setIdsLidos(new Set(Array.isArray(salvos) ? salvos.map(String) : []));
      } catch {
        setIdsLidos(new Set());
      }
    }
    setUsuario(autenticado);
    setModoDemonstracao(demonstracao);
    // TROCA-CONTA-1 — nenhuma mensagem de erro da sessão anterior sobrevive à troca de conta.
    limparErrosDaSessao();
    setEventos([]);
    setTrocas([]);
    setNotificacoesTroca([]);
    setTrocaAbertaId(null);
    setTrocasPlantaoApp([]);
    setTrocasPlantaoDoGrupoApp([]);
    setNotificacoesTrocaPlantaoApp([]);
    setTrocaPlantaoAbertaId(null);
    setEscopoOperacionalPlantaoApp(null);
    setDadosCarregados(false);
    setTela('hoje');
    eventosConhecidos.current = new Set();
    primeiraCargaEventos.current = true;
    setErro('');
    // FASE-PLANTAO-POS-PUBLICACAO-APP-VISUALIZACAO-1 — um novo login (ou
    // trocar entre demo/real no mesmo dispositivo) nunca pode reaproveitar
    // o Plantão da sessão anterior.
    carregouPlantaoAppRef.current = false;
    setGruposPlantaoApp([]);
    setGrupoPlantaoSelecionadoId(null);
    setDetalhesPlantaoPorGrupoApp({});
    setGrupoPlantaoApp(undefined);
    setCompetenciaPlantaoApp(null);
    setPeriodoPlantaoApp(null);
    setAtribuicoesPlantaoApp([]);
    setParticipantesPlantaoApp([]);
    setErroPlantaoApp('');
    setContatosEdicaoApp(null);
    setFeedbackContatosApp(null);
    setMensagemCorPlantaoApp('');
    try {
      if (demonstracao) {
        const { carregarEscalaDemonstracao } = await import('@/lib/demo');
        const escala = await carregarEscalaDemonstracao();
        const escalaAtual = selecionarEscalaPorData(
          escala.documentos.filter(
            (documento) => documento.login === autenticado.login,
          ),
          dataHoje,
        );
        setDocumentos(escala.documentos);
        setUsuarios(USUARIOS_DEMO);
        setCatalogo(CATALOGO_SOC);
        setCompetenciaAtiva(
          escalaAtual?.competencia
          ?? escala.documentos[0]?.competencia
          ?? competenciaOperacional(dataHoje),
        );
      } else {
        const metadados = Promise.all([
          listarCatalogo(autenticado.equipeId),
          listarUsuarios(autenticado.equipeId),
        ]);
        // Carrega toda a janela de competências antes de liberar a tela.
        // A versão anterior encontrava apenas a primeira competência que
        // continha o login e carregava a equipe daquele único período; isso
        // fazia setembro desaparecer quando outubro era publicado e também
        // deixava a Agenda sem dados para selecionar o período anterior.
        const competencias = competenciasCandidatas(dataHoje);
        const [equipesPorCompetencia, [catalogoRemoto, usuariosRemotos]] = await Promise.all([
          Promise.all(competencias.map((competencia) =>
            carregarEscalasEquipe(autenticado.equipeId, competencia, true))),
          metadados,
        ]);
        const equipe = equipesPorCompetencia.flat();
        const minha = selecionarEscalaPorData(
          equipe.filter((documento) => documento.login === autenticado.login),
          dataHoje,
        );
        const competencia = minha?.competencia ?? competenciaOperacional(dataHoje);
        const documentosUnicos = Array.from(new Map(
          equipe.map((documento) => [
            `${documento.login}:${documento.competencia}`,
            documento,
          ]),
        ).values());
        setDocumentos(
          documentosUnicos,
        );
        setCatalogo(catalogoRemoto);
        setUsuarios(usuariosRemotos);
        setCompetenciaAtiva(competencia);
        // FASE-APP-OPERACOES-UNIVERSAIS-1 — a ausência de Jornada NUNCA vira
        // `erro` (alerta global) aqui: `carregarPlantaoApp` já foi disparado
        // em paralelo (ver `useEffect` mais abaixo) e cada tela decide, via
        // `operacoesApp.ts`, se mostra a Jornada, o Plantão, os dois, ou um
        // estado vazio contextual — nunca um erro vermelho por isso.
      }
    } catch (falha) {
      setErro(mensagemErroFirebase(falha, 'Não foi possível carregar a escala.', ambienteFirebaseAtual));
    } finally {
      // Libera a sincronização mesmo se a carga inicial falhar: o snapshot em
      // tempo real é a chance de a escala aparecer sem exigir F5.
      setDadosCarregados(true);
    }
  }

  /**
   * FASE-PLANTAO-POS-PUBLICACAO-APP-VISUALIZACAO-1 — carrega a visão
   * "Plantão" (quem está de plantão agora, próximo plantonista, meus
   * próprios plantões, contatos) uma única vez por sessão. Fonte é
   * sempre a competência PUBLICADA (`obterCompetenciaPlantaoPublicada` +
   * `listarAtribuicoesPlantaoPublicada`), nunca localStorage. Tolerante:
   *
   * FASE-APP-OPERACOES-UNIVERSAIS-1 — deixou de carregar só na primeira
   * vez que a aba "Plantão"/"Perfil" abre e passou a carregar assim que o
   * login termina (`useEffect` logo abaixo, disparado por `usuario`, não
   * mais por `tela`): as abas Hoje/Agenda/Trocas/Equipe agora também
   * precisam saber se existe Plantão publicado ANTES de o usuário abrir a
   * aba Plantão — é o que evita tratar a ausência de Jornada 6x1 como erro
   * global quando o usuário só tem Plantão (`operacoesApp.ts`).
   * se a equipe do usuário não tem nenhum Grupo de Plantão no escopo
   * (`listarGruposPlantaoPermitidos` vazio), marca `null` e mostra um
   * estado vazio — nunca um erro.
   */
  /**
   * Copia o detalhe já carregado (cache `detalhesPlantaoPorGrupoApp`) de UM
   * Grupo para os estados "em exibição" — mesmos nomes/formato de antes
   * desta fase, para nenhum consumidor existente precisar mudar. Chamada
   * tanto pela carga inicial quanto por `selecionarGrupoPlantaoApp()`
   * (troca de chip), sempre a MESMA lógica de aplicação.
   */
  function aplicarDetalhePlantaoSelecionado(grupo: GrupoPlantao, detalhe: DetalhePlantaoGrupo) {
    setGrupoPlantaoSelecionadoId(grupo.grupoId);
    setGrupoPlantaoApp(grupo);
    setEscopoOperacionalPlantaoApp(detalhe.escopoOperacional);
    registrarNomesPlantonistas(detalhe.participantes);
    setParticipantesPlantaoApp(detalhe.participantes);
    setContatosEdicaoApp(detalhe.contatos);
    setCompetenciaPlantaoApp(detalhe.competencia);
    setPeriodoPlantaoApp(detalhe.periodo);
    setAtribuicoesPlantaoApp(detalhe.atribuicoes);
    setErroPlantaoApp(detalhe.erro);
  }

  /**
   * FASE-FINAL-ESTABILIZACAO-ENTREGA-UX-PERMISSOES-1 — carrega o detalhe de
   * UM Grupo (participantes/competência/atribuições/escopo operacional),
   * sempre resolvendo (nunca rejeita) — um "permission-denied" específico
   * deste Grupo (Matriz não libera consulta) vira `erro` no resultado, não
   * uma falha que aborta o carregamento dos OUTROS grupos monitorados.
   */
  async function carregarDetalheGrupoPlantao(grupo: GrupoPlantao, loginUsuario: string): Promise<DetalhePlantaoGrupo> {
    let escopoOperacional: EscopoOperacional | null = null;
    try {
      escopoOperacional = await obterEscopoOperacional('PLANTAO', grupo.grupoId);
    } catch {
      escopoOperacional = null;
    }
    /**
     * A leitura do Grupo e a leitura dos detalhes passam por regras
     * diferentes no Firestore: a Matriz de Responsáveis tem sua PRÓPRIA
     * lista de "equipes que consultam" por Grupo (`escoposOperacionais`,
     * distinta de `GrupoPlantao.equipesConsulta`) e, quando existe, ela
     * manda — uma equipe pode aparecer na lista do Grupo (por isso o Grupo
     * é encontrado) e ainda assim não estar na lista da Matriz (por isso os
     * detalhes abaixo podem ser negados). Isolado num try/catch próprio
     * para nunca confundir esse "permission-denied" específico com uma
     * falha de rede/sessão, e para nunca sugerir que o próprio usuário
     * precisa de "permissão de gestor" (ver `docs/spec/APP_PLANTAO_VISUALIZACAO.md` § 2).
     */
    try {
      const [competenciaPublicada, participantes] = await Promise.all([
        obterCompetenciaPlantaoPublicadaNaData(grupo.grupoId, dataHoje),
        listarParticipantesPlantao(grupo.grupoId),
      ]);
      const contatos = participantes.find((participante) => participante.login === loginUsuario)?.contatos ?? [];
      if (competenciaPublicada === null) {
        return { escopoOperacional, competencia: null, periodo: null, atribuicoes: [], participantes, contatos, erro: '' };
      }
      const competencia = competenciaPublicada.competencia;
      const atribuicoes = await listarAtribuicoesPlantaoPublicada(grupo.grupoId, competencia);
      return {
        escopoOperacional,
        competencia,
        periodo: { inicio: competenciaPublicada.periodoInicio, fim: competenciaPublicada.periodoFim },
        atribuicoes,
        participantes,
        contatos,
        erro: '',
      };
    } catch (falhaDetalhe) {
      const codigoDetalhe = typeof falhaDetalhe === 'object' && falhaDetalhe !== null && 'code' in falhaDetalhe
        ? String(falhaDetalhe.code)
        : '';
      if (codigoDetalhe.includes('permission-denied')) {
        return {
          escopoOperacional,
          competencia: null,
          periodo: null,
          atribuicoes: [],
          participantes: [],
          contatos: null,
          erro: 'Sua equipe ainda não tem permissão para consultar os detalhes deste Plantão (quem está de plantão, contatos). Peça ao coordenador para liberar a consulta em Administração > Responsáveis por escala.',
        };
      }
      throw falhaDetalhe;
    }
  }

  async function carregarPlantaoApp() {
    if (usuario === null || modoDemonstracao || carregouPlantaoAppRef.current) {
      return;
    }
    carregouPlantaoAppRef.current = true;
    setCarregandoPlantaoApp(true);
    setErroPlantaoApp('');
    try {
      const grupos = await listarGruposPlantaoPermitidos(usuario.equipeId);
      setGruposPlantaoApp(grupos);
      const grupo = grupos[0] ?? null;
      setGrupoPlantaoApp(grupo);
      if (grupo === null) {
        return;
      }
      const detalhes = await Promise.all(grupos.map((item) => carregarDetalheGrupoPlantao(item, usuario.login)));
      const mapa: Record<string, DetalhePlantaoGrupo> = {};
      const participantesPorGrupo: Record<string, ParticipantePlantao[]> = {};
      grupos.forEach((item, indice) => {
        mapa[item.grupoId] = detalhes[indice]!;
        participantesPorGrupo[item.grupoId] = detalhes[indice]!.participantes;
        /*
         * NOMES-PLANTONISTAS-TODOS-1 — nomes completos de TODOS os Plantões já
         * na carga (mesmos dados, nenhuma leitura nova). Antes só o Plantão
         * selecionado registrava: "Plantões agora" na Hoje mostrava o login dos
         * outros (ex.: CODB) até a pessoa abrir aquele Plantão.
         */
        registrarNomesPlantonistas(detalhes[indice]!.participantes);
      });
      setDetalhesPlantaoPorGrupoApp(mapa);
      /**
       * HOTFIX-PLANTAO-PUBLICADO-APP-E-VISAO-GERAL-1 — `detalhes` (já
       * carregado acima para TODOS os grupos, cache reaproveitado, nenhuma
       * leitura nova) já sabe qual Grupo tem a competência do mês
       * PUBLICADA (`detalhe.competencia !== null`). Repassar isso decide o
       * Grupo padrão corretamente quando dois Grupos com o mesmo nome
       * existem (migração de IDs incompleta) e o usuário participa dos
       * dois — nunca mais escolhe "o primeiro onde participa" cegamente.
       */
      const temPublicacaoAtualPorGrupo: Record<string, boolean> = {};
      grupos.forEach((item) => {
        temPublicacaoAtualPorGrupo[item.grupoId] = mapa[item.grupoId]?.competencia !== null;
      });
      const grupoIdEscolhido = escolherGrupoPlantaoPadrao(grupos, participantesPorGrupo, usuario.login, temPublicacaoAtualPorGrupo) ?? grupo.grupoId;
      /*
       * PLANTAO-LEMBRADO-1 — quem NÃO é plantonista (ex.: celular do NOC) abre
       * no último Plantão que escolheu neste aparelho; quem é plantonista
       * continua abrindo no próprio Plantão.
       */
      const participaDoEscolhido = (participantesPorGrupo[grupoIdEscolhido] ?? [])
        .some((participante) => participante.login === usuario.login && participante.ativo);
      const lembrado = lerGrupoPreferido(usuario.login);
      const grupoIdPadrao = !participaDoEscolhido && lembrado !== null && grupos.some((item) => item.grupoId === lembrado)
        ? lembrado
        : grupoIdEscolhido;
      const grupoPadrao = grupos.find((item) => item.grupoId === grupoIdPadrao) ?? grupo;
      aplicarDetalhePlantaoSelecionado(grupoPadrao, mapa[grupoPadrao.grupoId]!);
    } catch (falha) {
      carregouPlantaoAppRef.current = false;
      setErroPlantaoApp(mensagemErroFirebase(falha, 'Não foi possível carregar o Plantão.', ambienteFirebaseAtual, 'autoatendimento'));
    } finally {
      setCarregandoPlantaoApp(false);
    }
  }

  /** Chip de troca de Plantão monitorado — instantâneo, sem nova leitura de rede (dado já em cache). */
  function selecionarGrupoPlantaoApp(grupoId: string) {
    if (usuario === null || grupoId === grupoPlantaoSelecionadoId) {
      return;
    }
    const grupo = gruposPlantaoApp.find((item) => item.grupoId === grupoId);
    const detalhe = detalhesPlantaoPorGrupoApp[grupoId];
    if (grupo === undefined || detalhe === undefined) {
      return;
    }
    aplicarDetalhePlantaoSelecionado(grupo, detalhe);
    lembrarGrupoPreferido(usuario.login, grupoId);
  }

  /** Sempre os próprios contatos, no próprio Grupo — nunca outro login, nunca outro campo (ver `firestore.rules`). */
  async function salvarMeusContatosApp() {
    if (usuario === null || grupoPlantaoApp === null || grupoPlantaoApp === undefined || contatosEdicaoApp === null) {
      return;
    }
    setSalvandoContatosApp(true);
    setFeedbackContatosApp(null);
    try {
      if (!modoDemonstracao) {
        await atualizarContatosPlantonista(grupoPlantaoApp.grupoId, usuario.login, contatosEdicaoApp);
      }
      setParticipantesPlantaoApp((atuais) => {
        const existe = atuais.some((participante) => participante.login === usuario.login);
        const atualizadoEm = new Date().toISOString();
        if (!existe) {
          return atuais;
        }
        return atuais.map((participante) => (participante.login === usuario.login
          ? { ...participante, contatos: contatosEdicaoApp, atualizadoEm }
          : participante));
      });
      setFeedbackContatosApp({ tipo: 'sucesso', mensagem: 'Contatos atualizados com sucesso.' });
    } catch (falha) {
      setFeedbackContatosApp({
        tipo: 'erro',
        mensagem: mensagemErroFirebase(falha, 'Não foi possível salvar seus contatos.', ambienteFirebaseAtual, 'autoatendimento'),
      });
    } finally {
      setSalvandoContatosApp(false);
    }
  }

  /**
   * Aplica na hora (sem botão "Salvar" separado — é uma preferência de UI,
   * não um formulário): clicar numa cor já grava. Sempre a própria cor, no
   * próprio Grupo — nunca outro login (ver `firestore.rules`).
   */
  async function salvarCorPlantaoApp(indice: number | null) {
    if (usuario === null || grupoPlantaoApp === null || grupoPlantaoApp === undefined) {
      return;
    }
    setSalvandoCorPlantaoApp(true);
    setMensagemCorPlantaoApp('');
    try {
      if (!modoDemonstracao) {
        await atualizarCorPlantonista(grupoPlantaoApp.grupoId, usuario.login, indice);
      }
      setParticipantesPlantaoApp((atuais) => {
        const existe = atuais.some((participante) => participante.login === usuario.login);
        const atualizadoEm = new Date().toISOString();
        if (!existe) {
          return atuais;
        }
        return atuais.map((participante) => (participante.login === usuario.login
          ? { ...participante, corPreferida: indice, atualizadoEm }
          : participante));
      });
    } catch (falha) {
      setMensagemCorPlantaoApp(mensagemErroFirebase(falha, 'Não foi possível salvar sua cor.', ambienteFirebaseAtual, 'autoatendimento'));
    } finally {
      setSalvandoCorPlantaoApp(false);
    }
  }

  useEffect(() => {
    if (usuario !== null) {
      void Promise.resolve().then(() => carregarPlantaoApp());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario, modoDemonstracao]);

  useEffect(() => {
    if (usuario === null || modoDemonstracao) {
      return;
    }
    let cancelado = false;
    obterEquipe(usuario.equipeId)
      .then((equipe) => {
        if (!cancelado) {
          setEquipeUsuarioApp(equipe);
        }
      })
      .catch(() => {
        if (!cancelado) {
          setEquipeUsuarioApp(null);
        }
      });
    return () => {
      cancelado = true;
    };
  }, [usuario, modoDemonstracao]);

  async function encerrarSessao() {
    // Orquestração: limpa o push (best-effort, nunca bloqueia) antes de
    // sair — evita que o próximo usuário deste navegador reaproveite em
    // silêncio o registro FCM da pessoa anterior. `sair()` continua sem
    // saber nada sobre push (assinatura pública inalterada).
    if (usuario !== null && !modoDemonstracao) {
      await limparPushLocalAoSair(usuario.login);
    }
    await sair();
    setUsuario(null);
    setDocumentos([]);
    limparErrosDaSessao();
    setEventos([]);
    setTrocas([]);
    setNotificacoesTroca([]);
    setTrocaAbertaId(null);
    setTrocasPlantaoApp([]);
    setTrocasPlantaoDoGrupoApp([]);
    setNotificacoesTrocaPlantaoApp([]);
    setTrocaPlantaoAbertaId(null);
    setEscopoOperacionalPlantaoApp(null);
    setGruposPlantaoApp([]);
    setGrupoPlantaoSelecionadoId(null);
    setDetalhesPlantaoPorGrupoApp({});
    setDadosCarregados(false);
    setCentralAberta(false);
    setCentralTrocasAberta(false);
    setAvisoAtualizacao('');
    setEstadoNotificacoesPush('NAO_CONFIGURADO');
    setErroNotificacoesPush('');
    setUltimaConfirmacaoPush(null);
    setTela('hoje');
  }

  function alternarCentral() {
    const abrir = !centralAberta;
    setCentralAberta(abrir);
    if (abrir) {
      setCentralTrocasAberta(false);
    }
    if (!abrir || usuario === null) {
      return;
    }
    const novosLidos = new Set(idsLidos);
    for (const evento of eventos) {
      novosLidos.add(evento.id);
    }
    setIdsLidos(novosLidos);
    window.localStorage.setItem(
      `escala-ici-notificacoes-lidas-${usuario.login}`,
      JSON.stringify([...novosLidos]),
    );
  }

  function abrirAtualizacoes() {
    setAvisoAtualizacao('');
    if (!centralAberta) {
      alternarCentral();
    }
  }

  async function ativarNotificacoesSistema() {
    if ('Notification' in window) {
      await Notification.requestPermission();
    }
  }

  /**
   * Só descreve o estado atual — nunca pede permissão nem chama
   * `register()`. Chamada ao abrir o Perfil e depois de ativar/desativar,
   * nunca no carregamento do App.
   */
  async function avaliarEstadoNotificacoesPush() {
    setServiceWorkerPush(await consultarServiceWorkerPush());
    if (modoDemonstracao) {
      setEstadoNotificacoesPush('DEMO');
      return;
    }
    if (!pushConfigurado()) {
      setEstadoNotificacoesPush('NAO_CONFIGURADO');
      return;
    }
    if (!('Notification' in window)) {
      setEstadoNotificacoesPush('INDISPONIVEL');
      return;
    }
    const suportado = await avaliarSuporte().catch(() => false);
    if (!suportado) {
      setEstadoNotificacoesPush('INDISPONIVEL');
      return;
    }
    if (Notification.permission === 'denied') {
      setEstadoNotificacoesPush('BLOQUEADO');
      return;
    }
    if (Notification.permission === 'granted' && usuario !== null) {
      const deviceId = deviceIdExistenteLocal(usuario.login);
      if (deviceId !== null) {
        const status = await obterStatusDispositivo(deviceId, usuario.login).catch(
          (): { status: 'INATIVO'; ultimaConfirmacaoEm: null } => ({ status: 'INATIVO', ultimaConfirmacaoEm: null }),
        );
        deviceIdPushRef.current = deviceId;
        setDeviceIdPushAtual(deviceId);
        setUltimaConfirmacaoPush(status.ultimaConfirmacaoEm);
        setEstadoNotificacoesPush(decidirEstadoCardPush(status.status, messagingPushInicializadoRef.current));
        return;
      }
    }
    setEstadoNotificacoesPush('DISPONIVEL');
  }

  async function testarNotificacaoLocalNesteDispositivo() {
    setMensagemTesteLocalPush('');
    setErroNotificacoesPush('');
    const resultado = await testarNotificacaoLocalPush();
    if (resultado.aceito) {
      setMensagemTesteLocalPush('Teste local solicitado ao service worker deste dispositivo.');
      setServiceWorkerPush((atual) => ({
        controlador: true,
        versao: resultado.versao ?? atual?.versao ?? null,
        origem: atual?.origem ?? window.location.origin,
        consultadoEm: resultado.consultadoEm,
      }));
      return;
    }
    setErroNotificacoesPush(resultado.erro ?? 'Não foi possível executar o teste local neste dispositivo.');
    setMensagemTesteLocalPush('');
  }

  async function ativarNotificacoesPush() {
    if (usuario === null) {
      return;
    }
    setErroNotificacoesPush('');
    setEstadoNotificacoesPush('ATIVANDO');
    const resultado = await ativarPush();
    if (resultado.estado === 'ATIVO' && resultado.fid) {
      const deviceId = obterOuCriarDeviceId(usuario.login);
      deviceIdPushRef.current = deviceId;
      setDeviceIdPushAtual(deviceId);
      try {
        await registrarOuRenovarDispositivo({ deviceId, login: usuario.login, fid: resultado.fid });
        messagingPushInicializadoRef.current = true;
        setUltimaConfirmacaoPush(new Date().toISOString());
        setEstadoNotificacoesPush('ATIVO');
      } catch {
        setErroNotificacoesPush('Permissão concedida, mas não foi possível salvar o dispositivo. Tente novamente.');
        setEstadoNotificacoesPush('ERRO');
      }
      return;
    }
    if (resultado.estado === 'PERMISSAO_NEGADA') {
      setEstadoNotificacoesPush('BLOQUEADO');
      return;
    }
    if (resultado.estado === 'NAO_SUPORTADO') {
      setEstadoNotificacoesPush('INDISPONIVEL');
      return;
    }
    if (resultado.estado === 'NAO_CONFIGURADO') {
      setEstadoNotificacoesPush('NAO_CONFIGURADO');
      return;
    }
    setErroNotificacoesPush(resultado.erro ?? 'Não foi possível ativar as notificações.');
    setEstadoNotificacoesPush('ERRO');
  }

  /**
   * Reparo manual (Fase PUSH-PWA-2B.1): renova só a instalação atual —
   * mesmo `deviceId`, nunca cria outro — sem tocar em documentos de outras
   * instalações do mesmo login. Só muda para `ATIVO` depois de confirmar
   * (leitura de volta via `obterStatusDispositivo`) que o novo FID foi
   * persistido; se a confirmação falhar, volta para `PRECISA_REPARO` em vez
   * de mentir que deu certo.
   */
  async function repararNotificacoesPush() {
    if (usuario === null) {
      return;
    }
    setErroNotificacoesPush('');
    setEstadoNotificacoesPush('ATIVANDO');
    const deviceId = deviceIdPushRef.current ?? obterOuCriarDeviceId(usuario.login);
    deviceIdPushRef.current = deviceId;
    setDeviceIdPushAtual(deviceId);
    const resultado = await repararPush();
    if (resultado.estado === 'ATIVO' && resultado.fid) {
      try {
        await registrarOuRenovarDispositivo({ deviceId, login: usuario.login, fid: resultado.fid });
        const status = await obterStatusDispositivo(deviceId, usuario.login);
        setUltimaConfirmacaoPush(status.ultimaConfirmacaoEm);
        if (status.status === 'ATIVO') {
          messagingPushInicializadoRef.current = true;
          setEstadoNotificacoesPush('ATIVO');
        } else {
          setErroNotificacoesPush('Não foi possível confirmar o reparo. Tente novamente.');
          setEstadoNotificacoesPush('PRECISA_REPARO');
        }
      } catch {
        setErroNotificacoesPush('Permissão concedida, mas não foi possível salvar o dispositivo. Tente novamente.');
        setEstadoNotificacoesPush('ERRO');
      }
      return;
    }
    if (resultado.estado === 'PERMISSAO_NEGADA') {
      setEstadoNotificacoesPush('BLOQUEADO');
      return;
    }
    if (resultado.estado === 'NAO_SUPORTADO') {
      setEstadoNotificacoesPush('INDISPONIVEL');
      return;
    }
    if (resultado.estado === 'NAO_CONFIGURADO') {
      setEstadoNotificacoesPush('NAO_CONFIGURADO');
      return;
    }
    setErroNotificacoesPush(resultado.erro ?? 'Não foi possível reconfigurar este dispositivo.');
    setEstadoNotificacoesPush('ERRO');
  }

  async function desativarNotificacoesPush() {
    if (usuario === null) {
      return;
    }
    const deviceId = deviceIdExistenteLocal(usuario.login);
    await desativarPush().catch(() => {
      // Sem assinatura ativa neste navegador — nada a desfazer no push subscription.
    });
    if (deviceId !== null) {
      await desativarDispositivo(deviceId).catch(() => {
        // Falha ao desativar remotamente não deve travar a ação local do usuário.
      });
    }
    removerDeviceIdLocal(usuario.login);
    deviceIdPushRef.current = null;
    setDeviceIdPushAtual(null);
    messagingPushInicializadoRef.current = false;
    setUltimaConfirmacaoPush(null);
    setEstadoNotificacoesPush('DISPONIVEL');
  }

  /**
   * Chamada pelo orquestrador de logout (`encerrarSessao`). A orquestração
   * (nunca lança, nunca bloqueia `sair()` por muito tempo — timeout de 3s
   * cobre o caso offline) vive em `limparPushAoSairAdapter`
   * (`lib/firebase/pushMessaging.ts`, extraída para ser testável sem
   * React); esta função só resolve o `deviceId` local e limpa o
   * armazenamento local depois. Se a limpeza remota falhar ou não der
   * tempo, o registro residual será desativado pelo próprio push-worker
   * quando o FID deixar de existir — não é um vazamento permanente, só um
   * dispositivo "ativo" por mais tempo do que o ideal.
   */
  async function limparPushLocalAoSair(login: string) {
    const deviceId = deviceIdExistenteLocal(login);
    await limparPushAoSairAdapter({ deviceIdExistente: deviceId, desativarDispositivo });
    removerDeviceIdLocal(login);
    deviceIdPushRef.current = null;
    setDeviceIdPushAtual(null);
    messagingPushInicializadoRef.current = false;
  }

  /**
   * Retomada automática no recarregamento/reabertura do PWA (auditoria
   * PUSH-PWA-1.1, cenário do item 5 do pedido). A decisão de agir ou não
   * — e o próprio "nunca pede permissão de novo" — vive em
   * `retomarPushSeAderido` (`lib/firebase/pushMessaging.ts`), extraída
   * para ser testável sem depender de React/DOM. Esta função só orquestra
   * UI/persistência em volta do resultado: a UI só muda para `ATIVO`
   * depois que `registrarOuRenovarDispositivo` confirma a persistência;
   * falha de rede aqui é silenciosa (o usuário só veria o estado real ao
   * abrir o Perfil, sem interrupção do resto do App).
   */
  async function retomarPushAutomaticamente() {
    if (usuario === null || modoDemonstracao) {
      return;
    }
    // Checagem síncrona e barata só para decidir se vale mostrar
    // "Ativando…" — quem nunca aderiu (sem deviceId local) nem chega a
    // ver esse estado. A decisão completa (incluindo a confirmação no
    // Firestore) continua só em `retomarPushSeAderido`.
    if (!('Notification' in window) || Notification.permission !== 'granted') {
      return;
    }
    const login = usuario.login;
    const deviceId = deviceIdExistenteLocal(login);
    if (deviceId === null) {
      return;
    }
    setEstadoNotificacoesPush('ATIVANDO');
    const resultado = await retomarPushSeAderido({
      deviceIdExistente: deviceId,
      // Verificação enriquecida (auditoria PUSH-PWA-2B.1): um documento
      // `ativo: true` com FID obsoleto não deve retomar em silêncio como se
      // estivesse funcionando — cai para `NAO_ADERIU` e o usuário vê
      // `PRECISA_REPARO` ao abrir o Perfil (`avaliarEstadoNotificacoesPush`).
      verificarDispositivoAtivo: async (id) => (await obterStatusDispositivo(id, login)).status === 'ATIVO',
      // PUSH-AUTO-REPARO-1 — aparelho desativado pelo servidor por FID renovado volta sozinho.
      fidRegistrado: async (id) => (await obterStatusDispositivo(id, login)).fid ?? null,
    });
    if (resultado.estado === 'ATIVO' && resultado.fid) {
      deviceIdPushRef.current = deviceId;
      setDeviceIdPushAtual(deviceId);
      try {
        await registrarOuRenovarDispositivo({ deviceId, login, fid: resultado.fid });
        messagingPushInicializadoRef.current = true;
        setUltimaConfirmacaoPush(new Date().toISOString());
        setEstadoNotificacoesPush('ATIVO');
      } catch {
        setErroNotificacoesPush('Não foi possível confirmar o dispositivo automaticamente. Abra o Perfil para tentar novamente.');
        setEstadoNotificacoesPush('ERRO');
      }
      return;
    }
    setEstadoNotificacoesPush('DISPONIVEL');
  }

  // Avalia o estado do card de notificações só quando o Perfil é aberto —
  // nunca no carregamento do App, nunca pede permissão sozinho.
  // `requestAnimationFrame` (mesmo padrão de `PwaProvider.tsx`) tira a
  // chamada — que internamente atualiza estado — do corpo síncrono do
  // efeito.
  useEffect(() => {
    if (tela !== 'perfil' || usuario === null) {
      return undefined;
    }
    const quadro = window.requestAnimationFrame(() => {
      void avaliarEstadoNotificacoesPush();
    });
    return () => window.cancelAnimationFrame(quadro);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tela, usuario, modoDemonstracao]);

  // Retomada automática (ver `retomarPushAutomaticamente` acima) — uma vez
  // por sessão autenticada, depois que a carga inicial termina. Nunca pede
  // permissão; só age se já havia adesão confirmada.
  useEffect(() => {
    if (usuario === null || modoDemonstracao || !dadosCarregados) {
      return undefined;
    }
    const quadro = window.requestAnimationFrame(() => {
      void retomarPushAutomaticamente();
    });
    return () => window.cancelAnimationFrame(quadro);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario, modoDemonstracao, dadosCarregados]);

  function alternarCentralTrocas() {
    setCentralTrocasAberta((atual) => {
      const abrir = !atual;
      if (abrir) {
        setCentralAberta(false);
      }
      return abrir;
    });
  }

  function abrirNotificacaoTrocaApp(notificacao: ItemNotificacaoTrocaApp) {
    setCentralTrocasAberta(false);
    setTela('trocas');
    if (notificacao.origem === 'PLANTAO') {
      setTrocaPlantaoAbertaId(notificacao.trocaId);
      if (notificacao.lidaEm === null) {
        void marcarNotificacaoTrocaPlantaoComoLida(notificacao.id).catch(() => {
          // Falha em marcar como lida não impede abrir a troca — só o badge fica desatualizado.
        });
      }
      return;
    }
    setTrocaAbertaId(notificacao.trocaId);
    if (notificacao.lidaEm === null) {
      void marcarNotificacaoTrocaComoLida(notificacao.id).catch(() => {
        // Falha em marcar como lida não impede abrir a troca — só o badge fica desatualizado.
      });
    }
  }

  // --- Troca de escala real (Firestore `trocasEscala`, ver docs/spec/TROCA_ESCALA_PLANO.md) ---

  function abrirNovaSolicitacaoTroca(diaPreenchido?: string) {
    setErroTroca('');
    setAssistenteTroca({
      passo: diaPreenchido ? 2 : 1,
      data: diaPreenchido ?? null,
      destinatarioLogin: null,
      mensagem: '',
    });
  }

  async function decidirTrocaComoCoordenador(troca: SolicitacaoTrocaReal, aprovar: boolean, motivo = '') {
    if (usuario === null) {
      return;
    }
    if (!aprovar && motivo.trim() === '') {
      setErroTroca('Escreva o motivo para recusar.');
      return;
    }
    setProcessandoTroca(true);
    setErroTroca('');
    try {
      const gestor = { login: usuario.login, nome: usuario.nome };
      if (aprovar) {
        await aprovarTrocaPeloApp(troca.trocaId, gestor, catalogo);
      } else {
        await recusarTrocaPeloApp(troca.trocaId, gestor, motivo.trim());
      }
      const quem = ehTrocaDeFolga(troca) ? `de folga de ${troca.solicitanteNome}` : `de ${troca.solicitanteNome} e ${troca.destinatarioNome}`;
      setUltimaDecisaoTroca(aprovar
        ? { aprovada: true, texto: `Troca ${quem} aprovada e aplicada na escala. A pessoa já foi avisada.` }
        : { aprovada: false, texto: `Troca ${quem} recusada. A pessoa foi avisada com o motivo.` });
      setTrocaDecisaoAbertaId(null);
    } catch (falha) {
      setErroTroca(mensagemErroFirebase(falha, aprovar ? 'Não foi possível aprovar a troca.' : 'Não foi possível recusar a troca.', ambienteFirebaseAtual, 'autoatendimento'));
    } finally {
      setProcessandoTroca(false);
    }
  }

  async function enviarTrocaDeFolga(dataFolga: string, dataTrabalho: string, mensagem: string) {
    const escala = trocaFolgaAberta?.escala;
    if (usuario === null || escala === undefined) {
      return;
    }
    setProcessandoTroca(true);
    setErroTroca('');
    try {
      await criarSolicitacaoTrocaDeFolga({
        equipeId: usuario.equipeId,
        competencia: escala.competencia,
        dataFolga,
        dataTrabalho,
        solicitante: { login: usuario.login, nome: usuario.nome, ativo: usuario.ativo },
        mensagem,
        catalogo,
        hoje: dataHoje,
      });
      setTrocaFolgaAberta(null);
      // Troca de folga já nasce aguardando o coordenador: mostra a aba "Gestor".
      setAbaTrocas('gestor');
      setTela('trocas');
    } catch (falha) {
      setErroTroca(mensagemErroFirebase(falha, 'Não foi possível enviar o pedido de troca de folga.', ambienteFirebaseAtual, 'autoatendimento'));
    } finally {
      setProcessandoTroca(false);
    }
  }

  async function enviarSolicitacaoTroca() {
    if (usuario === null || assistenteTroca?.data == null || assistenteTroca.destinatarioLogin == null) {
      return;
    }
    const { data, destinatarioLogin, mensagem } = assistenteTroca;
    const destinatario = usuarios.find((item) => item.login === destinatarioLogin);
    if (destinatario === undefined) {
      setErroTroca('Colaborador não encontrado.');
      return;
    }
    setProcessandoTroca(true);
    setErroTroca('');
    try {
      await criarSolicitacaoTroca({
        equipeId: usuario.equipeId,
        // TROCA-COMPETENCIA-1 — a competência do DIA (Janeiro para 16/12 em diante), não a que a tela mostra.
        competencia: competenciaDoDiaNasEscalas(escalasDoUsuario, data) ?? competenciaAtiva,
        data,
        solicitante: { login: usuario.login, nome: usuario.nome, ativo: usuario.ativo },
        destinatario: { login: destinatario.login, nome: destinatario.nome, ativo: destinatario.ativo },
        mensagem,
        catalogo,
      });
      setAssistenteTroca(null);
      setAbaTrocas('minhas');
    } catch (falha) {
      setErroTroca(mensagemErroFirebase(falha, 'Não foi possível enviar a solicitação de troca.', ambienteFirebaseAtual, 'autoatendimento'));
    } finally {
      setProcessandoTroca(false);
    }
  }

  async function responderSolicitacaoTroca(trocaId: string, aceitar: boolean) {
    if (usuario === null) {
      return;
    }
    setProcessandoTroca(true);
    setErroTroca('');
    try {
      await responderSolicitacaoTrocaFirebase(trocaId, { login: usuario.login, nome: usuario.nome }, aceitar);
      setTrocaAbertaId(null);
    } catch (falha) {
      setErroTroca(mensagemErroFirebase(falha, 'Não foi possível responder a solicitação de troca.', ambienteFirebaseAtual, 'autoatendimento'));
    } finally {
      setProcessandoTroca(false);
    }
  }

  async function cancelarSolicitacaoTroca(trocaId: string) {
    if (usuario === null) {
      return;
    }
    setProcessandoTroca(true);
    setErroTroca('');
    try {
      await cancelarSolicitacaoTrocaFirebase(trocaId, { login: usuario.login, nome: usuario.nome });
      setTrocaAbertaId(null);
    } catch (falha) {
      setErroTroca(mensagemErroFirebase(falha, 'Não foi possível cancelar a solicitação de troca.', ambienteFirebaseAtual, 'autoatendimento'));
    } finally {
      setProcessandoTroca(false);
    }
  }

  // --- Troca de Plantão (FASE-TROCAS-PLANTAO-1, coleção `trocasPlantao`) ---

  /**
   * Ponto único do botão "Nova solicitação": Jornada e Plantão publicados ao
   * mesmo tempo pedem escolha explícita do tipo (Parte 1 do pedido); só um
   * dos dois abre o assistente correspondente direto, exatamente como antes
   * desta fase para quem só tem Jornada.
   */
  function abrirNovaSolicitacaoTrocaEscolhendoTipo() {
    const podePlantao = plantaoPublicadoApp && souPlantonistaAtivoApp;
    if (jornadaPublicadaApp && podePlantao) {
      setEscolhaTipoTrocaAberta(true);
      return;
    }
    if (podePlantao) {
      abrirAssistenteTrocaPlantao();
      return;
    }
    abrirNovaSolicitacaoTroca();
  }

  function abrirAssistenteTrocaPlantao(atribuicaoIdPreenchido?: string) {
    setEscolhaTipoTrocaAberta(false);
    setErroTrocaPlantao('');
    setAssistenteTrocaPlantao({
      passo: atribuicaoIdPreenchido ? 2 : 1,
      plantaoSolicitanteId: atribuicaoIdPreenchido ?? null,
      plantaoDestinatarioId: null,
      mensagem: '',
    });
  }

  async function enviarSolicitacaoTrocaPlantao() {
    if (
      usuario === null
      || grupoPlantaoApp == null
      || competenciaPlantaoApp === null
      || assistenteTrocaPlantao?.plantaoSolicitanteId == null
      || assistenteTrocaPlantao.plantaoDestinatarioId == null
    ) {
      return;
    }
    const plantaoSolicitante = atribuicoesPlantaoApp.find(
      (atribuicao) => atribuicao.atribuicaoId === assistenteTrocaPlantao.plantaoSolicitanteId,
    );
    const plantaoDestinatario = atribuicoesPlantaoApp.find(
      (atribuicao) => atribuicao.atribuicaoId === assistenteTrocaPlantao.plantaoDestinatarioId,
    );
    if (plantaoSolicitante === undefined || plantaoDestinatario === undefined) {
      setErroTrocaPlantao('Um dos plantões escolhidos não foi encontrado.');
      return;
    }
    const destinatarioLogin = plantaoDestinatario.plantonistaLogin;
    const destinatarioUsuario = usuarios.find((item) => item.login === destinatarioLogin);
    const destinatarioParticipante = participantesPlantaoApp.find((item) => item.login === destinatarioLogin);
    if (destinatarioUsuario === undefined || destinatarioParticipante === undefined) {
      setErroTrocaPlantao('Colega não encontrado.');
      return;
    }
    setProcessandoTrocaPlantao(true);
    setErroTrocaPlantao('');
    try {
      await criarSolicitacaoTrocaPlantao({
        grupoId: grupoPlantaoApp.grupoId,
        competencia: competenciaPlantaoApp,
        solicitante: { login: usuario.login, nome: usuario.nome, ativo: usuario.ativo },
        destinatario: { login: destinatarioUsuario.login, nome: destinatarioUsuario.nome, ativo: destinatarioParticipante.ativo },
        plantaoSolicitante,
        plantaoDestinatario,
        mensagem: assistenteTrocaPlantao.mensagem,
        agoraIso: agora.toISOString(),
      });
      setAssistenteTrocaPlantao(null);
      setAbaTrocasPlantao('minhas');
    } catch (falha) {
      setErroTrocaPlantao(mensagemErroFirebase(falha, 'Não foi possível enviar a solicitação de troca de plantão.', ambienteFirebaseAtual, 'autoatendimento'));
    } finally {
      setProcessandoTrocaPlantao(false);
    }
  }

  async function responderSolicitacaoTrocaPlantaoApp(trocaId: string, aceitar: boolean, motivoRecusa?: string) {
    if (usuario === null) {
      return;
    }
    setProcessandoTrocaPlantao(true);
    setErroTrocaPlantao('');
    try {
      const gestoresLogin = destinatariosNotificacaoGestorPlantao(
        escopoOperacionalPlantaoApp,
        [usuario.login],
      );
      await responderSolicitacaoTrocaPlantaoFirebase(
        trocaId,
        { login: usuario.login, nome: usuario.nome },
        aceitar,
        { gestoresLogin, motivoRecusa },
      );
      setTrocaPlantaoAbertaId(null);
    } catch (falha) {
      setErroTrocaPlantao(mensagemErroFirebase(falha, 'Não foi possível responder a solicitação de troca de plantão.', ambienteFirebaseAtual, 'autoatendimento'));
    } finally {
      setProcessandoTrocaPlantao(false);
    }
  }

  async function cancelarSolicitacaoTrocaPlantaoApp(trocaId: string) {
    if (usuario === null) {
      return;
    }
    setProcessandoTrocaPlantao(true);
    setErroTrocaPlantao('');
    try {
      await cancelarSolicitacaoTrocaPlantaoFirebase(trocaId, { login: usuario.login, nome: usuario.nome });
      setTrocaPlantaoAbertaId(null);
    } catch (falha) {
      setErroTrocaPlantao(mensagemErroFirebase(falha, 'Não foi possível cancelar a solicitação de troca de plantão.', ambienteFirebaseAtual, 'autoatendimento'));
    } finally {
      setProcessandoTrocaPlantao(false);
    }
  }

  async function aprovarTrocaPlantaoApp(trocaId: string) {
    if (usuario === null) {
      return;
    }
    setProcessandoTrocaPlantao(true);
    setErroTrocaPlantao('');
    try {
      await gestorAprovarTrocaPlantao(trocaId, { login: usuario.login, nome: usuario.nome });
      setTrocaPlantaoAbertaId(null);
    } catch (falha) {
      setErroTrocaPlantao(mensagemErroFirebase(falha, 'Não foi possível aprovar a troca de plantão.', ambienteFirebaseAtual));
    } finally {
      setProcessandoTrocaPlantao(false);
    }
  }

  async function recusarTrocaPlantaoApp(trocaId: string, motivo: string) {
    if (usuario === null) {
      return;
    }
    setProcessandoTrocaPlantao(true);
    setErroTrocaPlantao('');
    try {
      await gestorRecusarTrocaPlantao(trocaId, { login: usuario.login, nome: usuario.nome }, motivo);
      setTrocaPlantaoAbertaId(null);
    } catch (falha) {
      setErroTrocaPlantao(mensagemErroFirebase(falha, 'Não foi possível recusar a troca de plantão.', ambienteFirebaseAtual));
    } finally {
      setProcessandoTrocaPlantao(false);
    }
  }

  // Enquanto o Firebase Auth não confirmar a sessão local, o App não mostra
  // login nem telas vazias — só a tela de restauração.
  if (deveExibirRestauracao(sessao.estado)) {
    return <TelaRestaurandoSessao />;
  }

  if (usuario === null) {
    return <LoginPanel tipo="app" sessaoDelegada onEntrar={autenticar} />;
  }

  const mensagemErro = erro || sessao.erro;
  /**
   * FASE-APP-OPERACOES-UNIVERSAIS-1 — operações conhecidas do App para
   * este usuário nesta competência (ver `operacoesApp.ts`). `grupoPlantaoApp
   * === undefined` significa "consulta de Plantão ainda em andamento" —
   * `resolverOperacoesApp` trata isso como "nenhuma operação de Plantão
   * ainda", nunca como "sem Plantão", então nenhuma tela pisca um estado
   * vazio errado enquanto a consulta eager (ver `useEffect` acima) termina.
   */
  // PLANTAO-HOJE-CICLOS-1 — na virada do calendário do ponto dois rótulos cobrem os mesmos dias; o período decide, não só o texto.
  const periodoDaCompetenciaAtivaApp = periodoDoPonto(competenciaAtiva);
  const operacoesApp = resolverOperacoesApp(
    usuario,
    { escalaPublicada: minhaEscala !== null },
    {
      grupo: grupoPlantaoApp,
      competenciaPublicada: competenciaPlantaoApp,
      periodoPublicado: periodoPlantaoApp,
      participante: participantesPlantaoApp.some(
        (participante) => participante.login === usuario.login && participante.ativo,
      ),
      consulta: erroPlantaoApp === '',
    },
    competenciaAtiva,
    periodoDaCompetenciaAtivaApp === null ? null : { inicio: periodoDaCompetenciaAtivaApp.periodoInicio, fim: periodoDaCompetenciaAtivaApp.periodoFim },
  );
  const jornadaPublicadaApp = temJornadaPublicada(operacoesApp);
  /**
   * CONTA-SETOR-1 — conta de um SETOR (ex.: celular compartilhado do NOC):
   * pertence a uma equipe com escala publicada, mas o próprio login não está
   * em nenhuma escala. A Hoje mostra como principais "Equipe escalada hoje" e
   * "Plantões agora"; o que é pessoal (avisos do turno, aviso de jornada) some.
   */
  const contaSetorApp = Boolean(usuario?.equipeId)
    && !souCoordenacaoApp
    && documentos.some((documento) => documento.equipeId === usuario?.equipeId)
    && !documentos.some((documento) => documento.login === usuario?.login);
  const plantaoPublicadoApp = temPlantaoPublicado(operacoesApp);
  /** FASE-TROCAS-PLANTAO-1 — só participante ATIVO do Grupo pode solicitar/receber troca de Plantão (mesmo critério de `resolverOperacoesApp` acima). */
  const souPlantonistaAtivoApp = participantesPlantaoApp.some(
    (participante) => participante.login === usuario.login && participante.ativo,
  );
  /**
   * LIDERANCA-PADRAO-1 — regra ÚNICA das telas de liderança: quem administra
   * equipe ou Plantão (souCoordenacaoApp) e NÃO tem escala própria (nem
   * jornada publicada, nem participação como plantonista) vê as telas de
   * liderança em TODAS as abas — tenha ou não equipe fixa no cadastro.
   * Quem lidera e também tem escala própria vê as duas coisas.
   */
  const liderSemEscalaPropriaApp = souCoordenacaoApp && !jornadaPublicadaApp && !souPlantonistaAtivoApp;
  const estadoGlobalApp = derivarEstadoGlobalApp(operacoesApp);
  const operacaoPrincipalHojeApp = operacaoPrincipalHoje(operacoesApp);
  // "Ainda não sabemos" (consulta de Plantão em andamento) nunca deve
  // aparentar "não tem nada" — só depois que `grupoPlantaoApp` sai de
  // `undefined` é que um estado vazio pode ser mostrado com confiança.
  const statusPlantaoConhecido = grupoPlantaoApp !== undefined || modoDemonstracao;
  // Quando as duas operações existem, o seletor (`operacaoAgendaApp`/
  // `operacaoEquipeApp`) decide; quando só uma existe, ela é a única opção
  // possível — nunca deixa o seletor "escolher" uma operação inexistente.
  const agendaOperacaoEfetiva: 'JORNADA' | 'PLANTAO' = jornadaPublicadaApp && plantaoPublicadoApp
    ? operacaoAgendaApp
    : (plantaoPublicadoApp && !jornadaPublicadaApp ? 'PLANTAO' : 'JORNADA');
  const equipeOperacaoEfetiva: 'JORNADA' | 'PLANTAO' = jornadaPublicadaApp && plantaoPublicadoApp
    ? operacaoEquipeApp
    : (plantaoPublicadoApp && !jornadaPublicadaApp ? 'PLANTAO' : 'JORNADA');
  const nomes = Object.fromEntries(usuarios.map((item) => [item.login, item.nome]));
  // FASE-PWA-COMPETENCIAS-MULTIPERIODOS-1 — datas de TODAS as competências
  // carregadas (`diasEscalaVisivelApp`, mesclado acima), não só da
  // competência de hoje — é o que permite o calendário navegar/exibir os
  // dois períodos ao redor da virada do dia 26 sem clipar o anterior.
  const datas = Object.keys(diasEscalaVisivelApp).sort();
  // Cada documento já representa exatamente uma competência 26→25. A
  // navegação precisa trocar esses documentos, e não cortar o mapa por
  // `YYYY-MM` (isso eliminava 26–30/31 e produzia títulos duplicados).
  const escalasPorPeriodo = Array.from(new Map(
    escalasDoUsuario
      .filter((escala) => escala.periodoInicio && escala.periodoFim)
      .map((escala) => [escala.periodoInicio, escala]),
  ).values()).sort((a, b) => a.periodoInicio.localeCompare(b.periodoInicio));
  const escalaDaCompetenciaAtual = escalasPorPeriodo.find(
    (escala) => escala.periodoInicio === periodoInicioEscalaSelecionado,
  ) ?? (minhaEscala
    ? escalasPorPeriodo.find((escala) => escala.periodoInicio === minhaEscala.periodoInicio)
    : undefined)
    ?? escalasPorPeriodo.at(-1)
    ?? null;
  const indiceCompetenciaEscala = escalaDaCompetenciaAtual === null
    ? -1
    : escalasPorPeriodo.findIndex(
      (escala) => escala.periodoInicio === escalaDaCompetenciaAtual.periodoInicio,
    );
  /**
   * CHECKUP-VISUAL-1 — os cards de métricas acompanham a competência que o
   * calendário está mostrando (setas ‹ ›), não só a de hoje.
   */
  const escalaDosCards = escalaDaCompetenciaAtual ?? minhaEscala;
  // CALENDARIO-CLAREZA-1 — "Ciclo do ponto 16/12 a 16/01 · publicado 19/12 a 03/01" sob o título do mês.
  const periodoTextoEscala = escalaDaCompetenciaAtual
    ? textoPeriodoEscala(competenciaOperacional(escalaDaCompetenciaAtual.periodoFim), escalaDaCompetenciaAtual.periodoInicio, escalaDaCompetenciaAtual.periodoFim)
    : null;
  const cicloAtualApp = periodoDoPonto(competenciaAtiva);
  const totaisDosCards = escalaDosCards ? calcularTotais(escalaDosCards.dias, catalogo) : null;
  const datasCompetenciaEscala = escalaDaCompetenciaAtual
    ? diasCivisNoPeriodo(escalaDaCompetenciaAtual.periodoInicio, escalaDaCompetenciaAtual.periodoFim)
    : [];
  const dataHojeFormatada = formatarData(dataHoje, {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  });
  const dataSelecionadaEfetiva = datasCompetenciaEscala.includes(dataSelecionada)
    ? dataSelecionada
    : datasCompetenciaEscala[0] ?? dataHoje;

  function selecionarDataEscala(data: string) {
    setDataSelecionada(data);
  }

  function consultarEquipeNoDia(data: string) {
    setDataConsultaEquipe(data);
  }

  const consultaEhHoje = ehDiaConsultadoHoje(dataConsultaEquipe, dataHoje);
  const tituloEquipeEscalada = tituloEquipeConsultada(dataConsultaEquipe, dataHoje);

  return (
    <FeriadosContext.Provider value={tabelaFeriadosApp}>
    <AlertasContext.Provider value={contextoAlertasApp}>
    <AppFrame
      produto="app"
      usuario={usuario}
      competencia={cicloAtualApp === null
        ? formatarCompetencia(competenciaAtiva)
        : `${formatarCompetencia(competenciaAtiva)} · ${textoPeriodoEscala(competenciaAtiva, cicloAtualApp.periodoInicio, cicloAtualApp.periodoFim).ciclo}`}
      itens={navegacaoApp}
      ativo={tela}
      onNavegar={(id) => setTela(id as Tela)}
      onSair={encerrarSessao}
      perfil={{
        iniciais: usuario.nome.split(' ').map((parte) => parte[0]).slice(0, 2).join('').toUpperCase(),
        ativo: tela === 'perfil',
        onAbrir: () => setTela('perfil'),
      }}
      acoesTopo={(
        <>
          <TrocaNotificationBell
            notificacoes={mesclarNotificacoesTrocaApp(notificacoesTroca, notificacoesTrocaPlantaoApp)}
            aberta={centralTrocasAberta}
            onAlternar={alternarCentralTrocas}
            onAbrirNotificacao={abrirNotificacaoTrocaApp}
          />
          <NotificationBell
            eventos={eventos}
            idsLidos={idsLidos}
            aberta={centralAberta}
            catalogo={catalogo}
            onAlternar={alternarCentral}
            onAtivarSistema={() => void ativarNotificacoesSistema()}
          />
        </>
      )}
    >
      {avisoAtualizacao && (
        <div className="toast update-toast" role="status" aria-live="polite">
          <BellRing size={18} />
          <span>{avisoAtualizacao}</span>
          <button className="toast-action" type="button" onClick={abrirAtualizacoes}>
            Ver atualizações
          </button>
          <button type="button" onClick={() => setAvisoAtualizacao('')} aria-label="Fechar">×</button>
        </div>
      )}
      {mensagemErro && <div className="alert error">{mensagemErro}</div>}

      {tela === 'hoje' && (
        <section className="employee-screen employee-today-screen" data-conta-setor={contaSetorApp ? '' : undefined}>
          <header className="page-heading today-heading">
            <div>
              <p className="eyebrow">{dataHojeFormatada}</p>
              <h1>Olá, {usuario.nome.split(' ')[0]}</h1>
              <p>{contaSetorApp
                ? `Quem trabalha hoje${equipeUsuarioApp?.nome ? ` no ${equipeUsuarioApp.nome}` : ''} e quem está de plantão.`
                : !jornadaPublicadaApp && souPlantonistaAtivoApp
                  ? 'Seus plantões, quem passa o plantão para você e quem está de plantão agora.'
                  : 'Veja sua jornada e quem estará com você hoje.'}</p>
            </div>
            <div className="today-heading-actions">
              <span className="today-period">
                <CalendarDays size={15} /> {formatarCompetencia(competenciaAtiva)}
              </span>
              <span className="read-only-badge">
                <ShieldCheck size={16} /> Somente leitura
              </span>
            </div>
          </header>
          {/* APROVAR-TROCA-APP-1 — coordenador vê na hora que há troca esperando por ele. */}
          {totalTrocasParaAprovarApp > 0 && (
            <button type="button" className="aviso-aprovar-trocas" onClick={() => setTela('trocas')}>
              <ArrowLeftRight size={18} aria-hidden="true" />
              <span>
                <strong>{totalTrocasParaAprovarApp === 1 ? '1 troca aguardando sua aprovação' : `${totalTrocasParaAprovarApp} trocas aguardando sua aprovação`}</strong>
                <small>Toque para revisar e decidir.</small>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          )}
          {/* RECADOS-2 — recados esperando sua resposta ou respostas para ver (leva ao menu Recados; some quando não há nada). */}
          <RecadosAviso esperando={recadosApp.pendentes.length + recadosApp.gruposPendentes.length} respostas={recadosApp.respostasParaVer} onAbrir={() => setTela('recados')} />
          {/* INFORMACOES-DIA-1 — o que a liderança registrou e liberou para você (some quando não há nada). */}
          <InformacoesParaVoce informacoes={informacoesParaVoceApp} hoje={dataHoje} />
          {/* HOJE-COORDENACAO-1 — com equipes carregadas, a visão nova; sem, o painel de estado (carregando/sem equipes). */}
          {souCoordenacaoApp && (visaoCoordenacaoApp.equipes.length > 0 || visaoCoordenacaoApp.plantoes.length > 0 ? (
            <HojeCoordenacao
              equipes={visaoCoordenacaoApp.equipes}
              plantoes={visaoCoordenacaoApp.plantoes}
              dataHoje={dataHoje}
              agora={agora}
              catalogo={catalogo}
              usuarios={usuarios}
              trocasParaAprovar={totalTrocasParaAprovarApp}
              renderPrevisao={(data, inicio, fim) => <PrevisaoCompacta horas={horasPrevisao} data={data} inicio={inicio} fim={fim} />}
              onAbrirEquipes={() => setTela('equipe')}
              onAbrirTrocas={() => setTela('trocas')}
              onAbrirPlantonista={(plantao, atribuicao) => setPlantonistaAberto({ grupo: plantao.grupo, atribuicao, participantes: plantao.participantes })}
            />
          ) : (
            <PainelHojeEquipes
              equipes={visaoCoordenacaoApp.equipes}
              plantoes={visaoCoordenacaoApp.plantoes}
              dataHoje={dataHoje}
              agoraIso={agora.toISOString()}
              catalogo={catalogo}
              onAbrir={() => setTela('equipe')}
              diagnostico={diagnosticoVisaoCoordenacao}
            />
          ))}

          {/*
            FASE-APP-OPERACOES-UNIVERSAIS-1 — regra 4: Jornada e Plantão
            aparecem lado a lado quando as duas existem (Jornada primeiro),
            cada uma sozinha quando só uma existe, e um estado vazio
            amigável quando nenhuma existe. Nunca um erro vermelho global
            só porque falta uma das duas.
          */}
          {!jornadaPublicadaApp && plantaoPublicadoApp && !contaSetorApp && !souPlantonistaAtivoApp && !souCoordenacaoApp && (
            <div className="alert warning" role="status">
              Nenhuma jornada 6x1 publicada para este período.
            </div>
          )}
          {/* VISAO-COORDENADOR-APP-4 — quem coordena e não tem escala própria vê o painel das equipes, não um aviso vazio. */}
          {statusPlantaoConhecido && estadoGlobalApp === 'sem-operacoes' && liderSemEscalaPropriaApp ? null : statusPlantaoConhecido && estadoGlobalApp === 'sem-operacoes' ? (
            <article className="panel organization-empty-state">
              <CalendarDays size={28} aria-hidden="true" />
              <h2>Nenhuma escala publicada para este período</h2>
              <p>Quando a Jornada 6x1 ou o Plantão forem publicados, eles aparecem aqui automaticamente.</p>
            </article>
          ) : (
            <div className="today-summary-grid today-dashboard-grid" data-operacao-principal={operacaoPrincipalHojeApp?.tipo ?? ''}>
              {/*
                FASE-APP-REDESIGN-HOJE-1 — quando Jornada 6x1 E Plantão
                convivem em "Hoje", só a operação PRINCIPAL do usuário
                (`operacaoPrincipalHojeApp`, `operacoesApp.ts`) ganha o card
                cheio (hero) — a outra vira uma linha compacta no fim,
                nunca dois heroes competindo lado a lado pela atenção.
                Quando só uma das duas existe, ela continua sozinha, sem
                nenhuma mudança de comportamento.
              */}
              {jornadaPublicadaApp && plantaoPublicadoApp && grupoPlantaoApp != null && operacaoPrincipalHojeApp?.tipo === 'PLANTAO' ? (
                <>
                <PlantoesAgoraTodos
                  grupos={gruposPlantaoApp}
                  detalhes={detalhesPlantaoPorGrupoApp}
                  agoraIso={agora.toISOString()}
                  usuarios={usuarios}
                  onAbrirGrupo={(grupoId) => { selecionarGrupoPlantaoApp(grupoId); setTela('plantao'); }}
                />
                {souPlantonistaAtivoApp && (
                    <PlantaoStatsRow estatisticas={estatisticasPlantaoApp(usuario.login, atribuicoesPlantaoApp, grupoPlantaoApp.timezone)} />
                  )}
                  <JornadaResumoCompacta contexto={contextoHoje} onAbrir={() => setTela('minha')} />
                </>
              ) : (
                <>
                  {jornadaPublicadaApp && (
                    <>
                      <TurnoHoje contexto={contextoHoje} horasPrevisao={horasPrevisao} />
                      <ProximosDias turnos={proximosDiasTrabalhados(escalaVisivelApp, catalogo, dataHoje, 3)} horasPrevisao={horasPrevisao} />
                      <ResumoSemana
                        datas={datas}
                        dataHoje={dataHoje}
                        dataSelecionada={dataConsultaEquipe}
                        escala={escalaVisivelApp}
                        catalogo={catalogo}
                        onSelecionar={consultarEquipeNoDia}
                      />
                    </>
                  )}
                  {plantaoPublicadoApp && grupoPlantaoApp != null && (
                    jornadaPublicadaApp ? (
                      <PlantoesAgoraTodos
                        grupos={gruposPlantaoApp}
                        detalhes={detalhesPlantaoPorGrupoApp}
                        agoraIso={agora.toISOString()}
                        usuarios={usuarios}
                        onAbrirGrupo={(grupoId) => { selecionarGrupoPlantaoApp(grupoId); setTela('plantao'); }}
                        onAbrirPlantonista={setPlantonistaAberto}
                      />
                    ) : (
                      <>
                      {/* HOJE-PLANTONISTA-1 — o Plantão do PRÓPRIO plantonista (não o aberto na aba Plantão). */}
                      {souPlantonistaAtivoApp && (() => {
                        const meuGrupo = gruposPlantaoApp.find((item) => (detalhesPlantaoPorGrupoApp[item.grupoId]?.participantes ?? [])
                          .some((participante) => participante.login === usuario.login && participante.ativo));
                        const detalhe = meuGrupo ? detalhesPlantaoPorGrupoApp[meuGrupo.grupoId] : undefined;
                        if (!meuGrupo || !detalhe) return null;
                        return (
                          <HojePlantonista
                            login={usuario.login}
                            grupo={meuGrupo}
                            atribuicoes={detalhe.atribuicoes}
                            usuarios={usuarios}
                            agora={agora}
                            dataHoje={dataHoje}
                            renderPrevisao={(data, inicio, fim) => <PrevisaoNoHorario horas={horasPrevisao} data={data} inicio={inicio} fim={fim} />}
                            onAbrirPlantonista={(atribuicao) => setPlantonistaAberto({ grupo: meuGrupo, atribuicao, participantes: detalhe.participantes })}
                            onVerPlantao={() => { selecionarGrupoPlantaoApp(meuGrupo.grupoId); setTela('plantao'); }}
                          />
                        );
                      })()}
                      <PlantoesAgoraTodos
                        grupos={gruposPlantaoApp}
                        detalhes={detalhesPlantaoPorGrupoApp}
                        agoraIso={agora.toISOString()}
                        usuarios={usuarios}
                        onAbrirGrupo={(grupoId) => { selecionarGrupoPlantaoApp(grupoId); setTela('plantao'); }}
                        onAbrirPlantonista={setPlantonistaAberto}
                      />
                      {souPlantonistaAtivoApp && (
                          <PlantaoStatsRow estatisticas={estatisticasPlantaoApp(usuario.login, atribuicoesPlantaoApp, grupoPlantaoApp.timezone)} />
                        )}
                      </>
                      )
                      )}
                      {jornadaPublicadaApp && escalaVisivelApp && (
                      <MinhasEstatisticasCard escala={escalaVisivelApp} catalogo={catalogo} dataHoje={dataHoje} />
                      )}
                      </>
                      )}
                      </div>
                      )}

                      {(jornadaPublicadaApp || contaSetorApp) && (
                      <article className="panel today-team-panel">
              <div className="panel-title today-team-title">
                <div>
                  <h2>{tituloEquipeEscalada}</h2>
                  <p>{escaladosNoDiaConsultado.length} colaborador(es) encontrado(s)</p>
                  {!consultaEhHoje && (
                    <button
                      type="button"
                      className="today-back-to-today"
                      onClick={() => setDataConsultaEquipe(dataHoje)}
                    >
                      <CalendarDays size={13} /> Voltar para hoje
                    </button>
                  )}
                </div>
                <Users />
              </div>
              <div className="toolbar">
                <label className="search-control">
                  <Search size={16} />
                  <input
                    value={busca}
                    onChange={(evento) => setBusca(evento.target.value)}
                    placeholder="Buscar colaborador"
                    aria-label="Buscar colaborador"
                  />
                </label>
                <label>
                  <Filter size={16} />
                  <select
                    value={filtroTurno}
                    onChange={(evento) => setFiltroTurno(evento.target.value)}
                    aria-label="Filtrar por turno"
                  >
                    <option value="TODOS">Todos os turnos</option>
                    <option value="MD">Madrugada</option>
                    <option value="M">Manhã</option>
                    <option value="T">Tarde</option>
                    <option value="N">Noite</option>
                  </select>
                </label>
              </div>
              <div className="today-grid">
                {turnosExibidos.map((turno) => {
                  const tipo = catalogo[turno];
                  const pessoas = escaladosNoDiaConsultado.filter(
                    ({ jornada }) => jornada.periodo === turno,
                  );
                  return (
                    <section key={turno} className="shift-group">
                      <header>
                        <span className="shift-chip" data-code={turno}>{turno}</span>
                        <div>
                          <strong>{tipo?.descricao}</strong>
                          <small>{faixaHorario(tipo?.horaInicio, tipo?.horaFim)}</small>
                        </div>
                        <b>{pessoas.length}</b>
                      </header>
                      <div>
                        {pessoas.length ? pessoas.map(({ documento, jornada }) => (
                          <article key={documento.login}>
                            <span className="avatar">
                              {(nomes[documento.login] ?? documento.login)
                                .split(' ')
                                .map((parte) => parte[0])
                                .slice(0, 2)
                                .join('')}
                            </span>
                            <div>
                              <strong>{nomes[documento.login] ?? documento.login}</strong>
                              <small>
                                {faixaHorario(jornada.inicio, jornada.fim)} · {documento.login}
                                {jornada.horaExtra ? ' · Hora extra' : ''}
                              </small>
                            </div>
                            {documento.login === usuario.login
                              ? <CheckCircle2 size={17} aria-label="Você" />
                              : <Clock3 size={16} />}
                          </article>
                        )) : <p className="empty-inline">Ninguém neste turno.</p>}
                      </div>
                    </section>
                  );
                })}
              </div>
            </article>
          )}
        </section>
      )}

      {/* VISAO-COORDENADOR-MOBILE-3 — coordenador sem equipe fixa não tem agenda própria. */}
      {tela === 'minha' && liderSemEscalaPropriaApp && (
        <section className="employee-screen employee-agenda-screen">
          {/* AGENDA-COORDENACAO-1 — sem escala própria, a Agenda do coordenador é dos Lembretes. */}
          <header className="page-heading schedule-page-heading">
            <div>
              <p className="eyebrow">Coordenação</p>
              <h1>Agenda</h1>
              <p>Seus lembretes. As escalas das equipes que você administra ficam em Equipe.</p>
            </div>
            <button className="secondary-button" type="button" onClick={() => setTela('equipe')}>
              <Users size={16} aria-hidden="true" /> Ver suas equipes
            </button>
          </header>
          <article className="panel agenda-coordenacao-lembretes">
            <LembretesView
              login={usuario.login}
              nomeGestorDemo={GESTOR_DEMO.nome}
              modoDemonstracao={modoDemonstracao}
              listenersLiberados={listenersLiberados}
              dataHoje={dataHoje}
              escala={null}
              catalogo={catalogo}
            />
          </article>
        </section>
      )}
      {tela === 'minha' && !liderSemEscalaPropriaApp && (
        <section className="employee-screen employee-agenda-screen">
          <div className="agenda-mobile-intro">
            <span className="avatar">
              {usuario.nome.split(' ').map((parte) => parte[0]).slice(0, 2).join('')}
            </span>
            <strong>Olá, {usuario.nome.split(' ')[0]}</strong>
          </div>
          <header className="page-heading schedule-page-heading">
            <div>
              <p className="eyebrow">Consulta individual</p>
              <h1>Minha agenda</h1>
              <p>
                {jornadaPublicadaApp && plantaoPublicadoApp
                  ? 'Jornada 6x1 e Plantão publicados para este período.'
                  : plantaoPublicadoApp
                    ? 'Plantão publicado para este período.'
                    : minhaEscala
                      ? `Jornada 6x1 publicada para este período — de ${formatarPeriodo(minhaEscala.periodoInicio, minhaEscala.periodoFim)}.`
                      : 'Nenhuma escala publicada para exibir.'}
              </p>
            </div>
            <span className="read-only-badge">
              <ShieldCheck size={16} /> Somente leitura
            </span>
          </header>

          {/*
            FASE-APP-OPERACOES-UNIVERSAIS-1 — regra 5: quando as duas
            operações existem, um seletor decide o que a Agenda mostra;
            quando só uma existe, ela é mostrada direto (sem seletor).
          */}
          {jornadaPublicadaApp && plantaoPublicadoApp && (
            <div className="segmented-control agenda-operacao-seletor" aria-label="Operação">
              <button
                type="button"
                className={agendaOperacaoEfetiva === 'JORNADA' ? 'active' : ''}
                aria-pressed={agendaOperacaoEfetiva === 'JORNADA'}
                onClick={() => setOperacaoAgendaApp('JORNADA')}
              >
                Jornada 6x1
              </button>
              <button
                type="button"
                className={agendaOperacaoEfetiva === 'PLANTAO' ? 'active' : ''}
                aria-pressed={agendaOperacaoEfetiva === 'PLANTAO'}
                onClick={() => setOperacaoAgendaApp('PLANTAO')}
              >
                Plantão
              </button>
            </div>
          )}

          {agendaOperacaoEfetiva === 'PLANTAO' && plantaoPublicadoApp && grupoPlantaoApp != null && periodoPlantaoApp != null ? (
            <>
              <PlantaoGrupoChips
                grupos={gruposPlantaoApp}
                grupoSelecionadoId={grupoPlantaoSelecionadoId}
                onSelecionar={selecionarGrupoPlantaoApp}
                detalhes={detalhesPlantaoPorGrupoApp}
              />
              <article className="panel">
                <div className="panel-title">
                  <div>
                    <h2>Calendário do mês</h2>
                    <p>Competência {formatarCompetencia(competenciaPlantaoApp ?? competenciaAtiva)}</p>
                  </div>
                </div>
                <CalendarioPlantaoApp
                  periodoInicio={periodoPlantaoApp.inicio}
                  periodoFim={periodoPlantaoApp.fim}
                  dataHoje={dataHoje}
                  atribuicoes={atribuicoesPlantaoApp}
                  participantes={participantesPlantaoApp}
                  usuarios={usuarios}
                  timezone={grupoPlantaoApp.timezone}
                  loginUsuarioAtual={usuario.login}
                  onSelecionarDia={setDiaPlantaoSelecionado}
                />
              </article>
            </>
          ) : (
            <>
              <div className="agenda-mobile-week">
                <ResumoSemana
                  datas={datas}
                  dataHoje={dataHoje}
                  escala={escalaVisivelApp}
                  catalogo={catalogo}
                  onSelecionar={setDataSelecionada}
                />
              </div>

              <div className="metric-grid employee-metrics">
                {/*
                 * CHECKUP-VISUAL-1 — os quatro cards descrevem a MESMA
                 * competência (a de hoje, `minhaEscala`). Antes "Total de dias"
                 * contava as datas da escala mesclada (duas competências → 61),
                 * enquanto Trabalhados/Descansos contavam só a de hoje (31).
                 * Descansos agora inclui Folga feriado, e Trabalhados mostra a
                 * Hora Extra à parte (ela não entra nas horas de jornada).
                 */}
                <article data-tone="neutral">
                  <span>Total de dias</span>
                  <strong>{escalaDosCards ? Object.keys(escalaDosCards.dias).length : 0}</strong>
                  <small>
                    {escalaDosCards
                      ? `${formatarData(escalaDosCards.periodoInicio, { day: '2-digit', month: '2-digit' })} a ${formatarData(escalaDosCards.periodoFim, { day: '2-digit', month: '2-digit' })}`
                      : 'dias no período'}
                  </small>
                </article>
                <article data-tone="primary">
                  <span>Trabalhados</span>
                  <strong>{totaisDosCards?.diasTrabalhados ?? 0}</strong>
                  <small>
                    {formatarMinutos(totaisDosCards?.min ?? 0)} de jornada
                    {(totaisDosCards?.he ?? 0) > 0 ? ` · +${totaisDosCards?.he} HE` : ''}
                  </small>
                </article>
                <article data-tone="success">
                  <span>Descansos</span>
                  <strong>{(totaisDosCards?.df ?? 0) + (totaisDosCards?.du ?? 0) + (totaisDosCards?.folga ?? 0)}</strong>
                  <small>
                    {totaisDosCards?.df ?? 0} DF · {totaisDosCards?.du ?? 0} DU
                    {(totaisDosCards?.folga ?? 0) > 0 ? ` · ${totaisDosCards?.folga} Folga` : ''}
                  </small>
                </article>
                <article className="metric-next-shift" data-tone="shift" data-code={proximoTurnoTrabalho?.periodo ?? ''}>
                  <span>Próximo turno</span>
                  <div>
                    <i><IconeTurno codigo={proximoTurnoTrabalho?.periodo ?? ''} /></i>
                    <p>
                      <strong>{proximoTurnoTrabalho?.descricao ?? 'Não encontrado'}</strong>
                      <small>
                        {proximoTurnoTrabalho
                          ? `${faixaHorario(proximoTurnoTrabalho.inicio, proximoTurnoTrabalho.fim)}`
                          : 'Neste período'}
                      </small>
                    </p>
                  </div>
                </article>
              </div>

              <article
                className="panel calendar-panel employee-calendar-panel"
                data-mode={modoEscala}
              >
                <div className="panel-title schedule-panel-title">
                  <div>
                    {modoEscala === 'lembretes' ? (
                      <>
                        <h2>Lembretes</h2>
                        <p>Compromissos pessoais e atribuídos pelo gestor</p>
                      </>
                    ) : (
                      <>
                        <div className="schedule-month-heading">
                          <button
                            type="button"
                            className="icon-button schedule-month-arrow"
                            aria-label="Escala publicada anterior"
                            disabled={indiceCompetenciaEscala <= 0}
                            onClick={() => setPeriodoInicioEscalaSelecionado(
                              escalasPorPeriodo[indiceCompetenciaEscala - 1]?.periodoInicio ?? null,
                            )}
                          >
                            <ChevronLeft size={18} />
                          </button>
                          <h2>{escalaDaCompetenciaAtual
                            ? formatarCompetencia(competenciaOperacional(escalaDaCompetenciaAtual.periodoFim))
                            : 'Período sem datas'}</h2>
                          <button
                            type="button"
                            className="icon-button schedule-month-arrow"
                            aria-label="Próxima escala publicada"
                            disabled={indiceCompetenciaEscala < 0 || indiceCompetenciaEscala >= escalasPorPeriodo.length - 1}
                            onClick={() => setPeriodoInicioEscalaSelecionado(
                              escalasPorPeriodo[indiceCompetenciaEscala + 1]?.periodoInicio ?? null,
                            )}
                          >
                            <ChevronRight size={18} />
                          </button>
                        </div>
                        {periodoTextoEscala !== null && (
                          <p className="schedule-period-line">
                            Ciclo do ponto <strong>{periodoTextoEscala.ciclo}</strong>
                            {periodoTextoEscala.publicado !== null && <> · publicado <strong>{periodoTextoEscala.publicado}</strong></>}
                          </p>
                        )}
                        <p>{minhaEscala?.turnoPadrao} · {minhaEscala?.login}</p>
                      </>
                    )}
                  </div>
                  <div className="segmented-control" aria-label="Modo de visualização">
                    <button
                      type="button"
                      className={modoEscala === 'calendario' ? 'active' : ''}
                      onClick={() => setModoEscala('calendario')}
                      aria-pressed={modoEscala === 'calendario'}
                    >
                      <CalendarDays size={16} /> Calendário
                    </button>
                    <button
                      type="button"
                      className={modoEscala === 'agenda' ? 'active' : ''}
                      onClick={() => setModoEscala('agenda')}
                      aria-pressed={modoEscala === 'agenda'}
                    >
                      <List size={16} /> Agenda
                    </button>
                    <button
                      type="button"
                      className={modoEscala === 'lembretes' ? 'active' : ''}
                      onClick={() => setModoEscala('lembretes')}
                      aria-pressed={modoEscala === 'lembretes'}
                    >
                      <Bell size={16} /> Lembretes
                    </button>
                  </div>
                </div>
                <div className="schedule-explorer">
                  {modoEscala === 'lembretes' ? (
                    <LembretesView
                      login={usuario.login}
                      nomeGestorDemo={GESTOR_DEMO.nome}
                      modoDemonstracao={modoDemonstracao}
                      listenersLiberados={listenersLiberados}
                      dataHoje={dataHoje}
                      escala={escalaVisivelApp}
                      catalogo={catalogo}
                    />
                  ) : (
                    <>
                      <div className="schedule-view-panel">
                        {modoEscala === 'calendario' ? (
                          <CalendarioEscala
                            datas={datasCompetenciaEscala}
                            dataHoje={dataHoje}
                            dataSelecionada={dataSelecionadaEfetiva}
                            escala={escalaDaCompetenciaAtual ?? escalaVisivelApp}
                            catalogo={catalogo}
                            onSelecionar={selecionarDataEscala}
                          />
                        ) : (
                          <AgendaEscala
                            datas={datasCompetenciaEscala}
                            dataHoje={dataHoje}
                            dataSelecionada={dataSelecionadaEfetiva}
                            escala={escalaDaCompetenciaAtual ?? escalaVisivelApp}
                            catalogo={catalogo}
                            onSelecionar={selecionarDataEscala}
                          />
                        )}
                      </div>
                      <DetalheDia
                        data={dataSelecionadaEfetiva}
                        dataHoje={dataHoje}
                        escala={escalaDaCompetenciaAtual ?? escalaVisivelApp}
                        catalogo={catalogo}
                        onSolicitarTroca={(diaEscolhido) => abrirNovaSolicitacaoTroca(diaEscolhido)}
                        onTrocarFolga={(diaEscolhido) => {
                          const escala = escalaDaCompetenciaAtual ?? minhaEscala;
                          if (escala !== null && escala !== undefined) {
                            setErroTroca('');
                            setTrocaFolgaAberta({ data: diaEscolhido, escala });
                          }
                        }}
                      />
                    </>
                  )}
                </div>
              </article>
              <ScheduleLegend catalogo={catalogo} titulo="Legenda" />
            </>
          )}
        </section>
      )}

      {tela === 'trocas' && usuario && (() => {
        const podeAlgumaTroca = jornadaPublicadaApp || (plantaoPublicadoApp && souPlantonistaAtivoApp);
        const pendentesAprovacaoPlantao = trocasPlantaoDoGrupoApp.filter((item) => item.status === 'PENDENTE_GESTOR');
        return (
          <section className="employee-screen employee-trocas-screen">
            <header className="page-heading">
              <div>
                <p className="eyebrow">Combinar com a equipe</p>
                <h1>Trocas</h1>
                <p>Peça e responda trocas de turno ou de plantão — a aprovação final é sempre do gestor.</p>
              </div>
              {podeAlgumaTroca && (
                <button className="primary-button" type="button" onClick={abrirNovaSolicitacaoTrocaEscolhendoTipo}>
                  <ArrowLeftRight size={16} /> Nova solicitação
                </button>
              )}
            </header>

            {/* LIDERANCA-PADRAO-1 — todo líder vê "Para aprovar" (vazio quando não há 6x1). */}
            {souCoordenacaoApp && (
              <article className="panel troca-bloco-aprovar">
                <div className="panel-title">
                  <div>
                    <h2>Para aprovar {totalTrocasParaAprovarApp > 0 && <span className="notification-badge-inline">{totalTrocasParaAprovarApp}</span>}</h2>
                    <p>Trocas de 6x1 e de Plantão das suas equipes aguardando a sua decisão.</p>
                  </div>
                </div>
                {ultimaDecisaoTroca && (
                  <div className={`alert ${ultimaDecisaoTroca.aprovada ? 'success' : 'info'} troca-decisao-confirmacao`} role="status">
                    <span>{ultimaDecisaoTroca.texto}</span>
                    <button className="icon-button" type="button" onClick={() => setUltimaDecisaoTroca(null)} aria-label="Fechar aviso"><X size={15} /></button>
                  </div>
                )}
                {totalTrocasParaAprovarApp === 0 ? (
                  <p className="empty-inline">Nenhuma troca aguardando aprovação.</p>
                ) : trocasParaAprovarApp.length > 0 && (
                  <div className="troca-lista">
                    {trocasParaAprovarApp.map((troca) => (
                      <button key={troca.trocaId} type="button" className="troca-item-button" onClick={() => { setErroTroca(''); setTrocaDecisaoAbertaId(troca.trocaId); }}>
                        <ArrowLeftRight size={16} />
                        <div>
                          <strong>{ehTrocaDeFolga(troca) ? `${troca.solicitanteNome} · troca de folga` : `${troca.solicitanteNome} ⇄ ${troca.destinatarioNome}`}</strong>
                          <small>
                            {formatarDiaTrocaSafe(troca.data, { day: '2-digit', month: 'short' }).replace('.', '')}
                            {ehTrocaDeFolga(troca) && troca.dataTroca ? ` ⇄ ${formatarDiaTrocaSafe(troca.dataTroca, { day: '2-digit', month: 'short' }).replace('.', '')}` : ''}
                            {' · '}{troca.turnoSolicitanteAntes || '—'} ⇄ {troca.turnoDestinatarioAntes || '—'}
                          </small>
                        </div>
                        <span className="status-badge warning">Decidir</span>
                        <ChevronRight size={16} />
                      </button>
                    ))}
                  </div>
                )}
                {/* APROVAR-TROCA-PLANTAO-LIDER-1 — trocas de Plantão dos Plantões que lidero. */}
                {pendentesPlantaoLiderancaApp.length > 0 && (
                  <div className="troca-lista troca-lista-plantao-lideranca">
                    {pendentesPlantaoLiderancaApp.map((troca) => (
                      <button key={troca.trocaId} type="button" className="troca-item-button" onClick={() => { setErroTrocaPlantao(''); setTrocaPlantaoAbertaId(troca.trocaId); }}>
                        <Radio size={16} />
                        <div>
                          <strong>{troca.solicitanteNome} ⇄ {troca.destinatarioNome}</strong>
                          <small>{visaoCoordenacaoApp.plantoes.find((plantao) => plantao.grupo.grupoId === troca.grupoId)?.grupo.nome ?? 'Plantão'} · aceita pelo colega</small>
                        </div>
                        <span className="status-badge warning">Decidir</span>
                        <ChevronRight size={16} />
                      </button>
                    ))}
                  </div>
                )}
              </article>
            )}

            {/* HISTORICO-TROCAS-COORD-1 — decisões da equipe (aceites, recusas, cancelamentos), mais recentes primeiro. */}
            {souCoordenacaoApp && (
              <article className="panel troca-historico-equipe">
                <div className="panel-title">
                  <div>
                    <h2>Histórico da equipe</h2>
                    <p>Trocas de 6x1 decididas nesta competência e na próxima.</p>
                  </div>
                </div>
                {historicoTrocasEquipeApp.length === 0 && <p className="empty-inline">Nenhuma troca decidida ainda.</p>}
                <ul>
                  {historicoTrocasEquipeApp.map((troca) => (
                    <li key={troca.trocaId} data-status={troca.status}>
                      <span className="troca-historico-status">{ROTULO_STATUS_HISTORICO_TROCA[troca.status] ?? troca.status}</span>
                      <span className="troca-historico-texto">
                        <strong>{troca.solicitanteNome} <ArrowLeftRight size={13} aria-hidden="true" /> {troca.destinatarioNome}</strong>
                        <small>
                          Troca do dia {formatarData(troca.data, { day: '2-digit', month: '2-digit' })} · decidida {formatarDataHoraSafe(troca.atualizadoEm)}
                        </small>
                        {troca.motivoRecusa && <em>Motivo: {troca.motivoRecusa}</em>}
                      </span>
                    </li>
                  ))}
                </ul>
              </article>
            )}

            {/* VISAO-COORDENADOR-MOBILE-3 — sem equipe fixa, o coordenador só decide trocas ("Para aprovar"). */}
            {!liderSemEscalaPropriaApp && (
            <>
            <article className="panel troca-bloco-jornada">
              <div className="panel-title">
                <div>
                  <h2>Trocas de Jornada 6x1</h2>
                  <p>Troca de dia de trabalho com um colega da equipe.</p>
                </div>
              </div>
              {/*
                FASE-APP-OPERACOES-UNIVERSAIS-1 — regra 8: sem Jornada 6x1
                publicada, o fluxo de troca de Jornada não tem o que mostrar —
                mas isso é uma limitação CONTEXTUAL deste bloco, nunca um
                aviso que pareça desligar a tela Trocas inteira.
              */}
              {!jornadaPublicadaApp ? (
                <p className="empty-inline">Trocas de Jornada 6x1 não estão disponíveis porque não há Jornada publicada para este período.</p>
              ) : (
                <>
                  {erroTroca && <div className="alert error" role="alert">{erroTroca}</div>}
                  {avisoTrocaNaoEncontrada && <div className="alert warning" role="status">{avisoTrocaNaoEncontrada}</div>}
                  <div className="segmented-control troca-abas">
                    {([
                      ['minhas', 'Minhas', trocas.filter((item) => item.solicitanteLogin === usuario.login).length],
                      ['responder', 'Para responder', trocas.filter((item) => item.destinatarioLogin === usuario.login && item.status === 'PENDENTE_USUARIO').length],
                      ['gestor', 'Gestor', trocas.filter((item) => (item.solicitanteLogin === usuario.login || item.destinatarioLogin === usuario.login) && item.status === 'PENDENTE_GESTOR').length],
                      ['historico', 'Histórico', trocas.filter((item) => (item.solicitanteLogin === usuario.login || item.destinatarioLogin === usuario.login) && !statusEhAtivo(item.status)).length],
                    ] as const).map(([id, rotulo, contagem]) => (
                      <button
                        key={id}
                        type="button"
                        className={abaTrocas === id ? 'active' : ''}
                        onClick={() => setAbaTrocas(id)}
                      >
                        {rotulo}{contagem > 0 && ` (${contagem})`}
                      </button>
                    ))}
                  </div>
                  <div className="troca-lista">
                    {(() => {
                      const minhas = trocas.filter((item) => item.solicitanteLogin === usuario.login);
                      const paraResponder = trocas.filter((item) => item.destinatarioLogin === usuario.login && item.status === 'PENDENTE_USUARIO');
                      const aguardandoGestor = trocas.filter((item) => (item.solicitanteLogin === usuario.login || item.destinatarioLogin === usuario.login)
                        && item.status === 'PENDENTE_GESTOR');
                      const historicoTrocas = trocas.filter((item) => (item.solicitanteLogin === usuario.login || item.destinatarioLogin === usuario.login)
                        && !statusEhAtivo(item.status));
                      const listaAtual = abaTrocas === 'minhas' ? minhas
                        : abaTrocas === 'responder' ? paraResponder
                          : abaTrocas === 'gestor' ? aguardandoGestor
                            : historicoTrocas;
                      const mensagemVazia = abaTrocas === 'minhas' ? 'Você ainda não pediu nenhuma troca.'
                        : abaTrocas === 'responder' ? 'Nenhuma solicitação esperando sua resposta.'
                          : abaTrocas === 'gestor' ? 'Nenhuma troca aguardando o gestor agora.'
                            : 'Nenhuma troca concluída ainda.';
                      if (listaAtual.length === 0) {
                        return (
                          <div className="notification-empty">
                            <ArrowLeftRight size={22} />
                            <span>{mensagemVazia}</span>
                          </div>
                        );
                      }
                      return listaAtual.map((item) => (
                        <TrocaItemButton
                          key={item.trocaId}
                          troca={item}
                          usuario={usuario}
                          onAbrir={() => setTrocaAbertaId(item.trocaId)}
                        />
                      ));
                    })()}
                  </div>
                </>
              )}
            </article>

            <article className="panel troca-bloco-plantao">
              <div className="panel-title">
                <div>
                  <h2>Trocas de Plantão</h2>
                  <p>As trocas de Plantão usam um fluxo próprio, por data e período.</p>
                </div>
              </div>
              {grupoPlantaoApp === undefined ? (
                <p className="empty-inline">Carregando Plantão…</p>
              ) : grupoPlantaoApp === null ? (
                <p className="empty-inline">Sua equipe não tem Grupo de Plantão configurado.</p>
              ) : competenciaPlantaoApp === null ? (
                <p className="empty-inline">Nenhuma escala de Plantão publicada neste período.</p>
              ) : !souPlantonistaAtivoApp ? (
                <p className="empty-inline">Só participantes do Plantão podem solicitar troca — você tem acesso de consulta a este Grupo.</p>
              ) : (
                <>
                  {erroTrocaPlantao && <div className="alert error" role="alert">{erroTrocaPlantao}</div>}
                  <div className="segmented-control troca-abas">
                    {(Object.entries(contarAbasTrocaPlantao(trocasPlantaoApp, usuario.login)) as [AbaTrocas, number][]).map(([id, contagem]) => (
                      <button
                        key={id}
                        type="button"
                        className={abaTrocasPlantao === id ? 'active' : ''}
                        onClick={() => setAbaTrocasPlantao(id)}
                      >
                        {id === 'minhas' ? 'Minhas' : id === 'responder' ? 'Para responder' : id === 'gestor' ? 'Gestor' : 'Histórico'}
                        {contagem > 0 && ` (${contagem})`}
                      </button>
                    ))}
                  </div>
                  <div className="troca-lista">
                    {(() => {
                      const listaAtual = filtrarTrocasPlantaoPorAba(trocasPlantaoApp, usuario.login, abaTrocasPlantao);
                      if (listaAtual.length === 0) {
                        return (
                          <div className="notification-empty">
                            <ArrowLeftRight size={22} />
                            <span>{mensagemVaziaAbaTrocaPlantao(abaTrocasPlantao)}</span>
                          </div>
                        );
                      }
                      return listaAtual.map((item) => (
                        <TrocaPlantaoItemButton
                          key={item.trocaId}
                          troca={item}
                          usuario={usuario}
                          timezone={grupoPlantaoApp.timezone}
                          onAbrir={() => setTrocaPlantaoAbertaId(item.trocaId)}
                        />
                      ));
                    })()}
                  </div>
                </>
              )}
            </article>
            </>
            )}

            {podeAprovarTrocaPlantaoApp && (
              <article className="panel troca-bloco-aprovacoes">
                <div className="panel-title">
                  <div>
                    <h2>Aprovações de Plantão</h2>
                    <p>Trocas aceitas pelo colega, aguardando sua decisão como gestor do Grupo.</p>
                  </div>
                </div>
                <div className="troca-lista">
                  {pendentesAprovacaoPlantao.length === 0 ? (
                    <div className="notification-empty">
                      <ArrowLeftRight size={22} />
                      <span>Nenhuma troca de plantão aguardando aprovação agora.</span>
                    </div>
                  ) : pendentesAprovacaoPlantao.map((item) => (
                    <button
                      type="button"
                      className="troca-item-button"
                      key={item.trocaId}
                      onClick={() => setTrocaPlantaoAbertaId(item.trocaId)}
                    >
                      <ArrowLeftRight size={16} />
                      <div>
                        <strong>{item.solicitanteNome} ⇄ {item.destinatarioNome}</strong>
                        <small>Aguardando aprovação</small>
                      </div>
                      <span className={`status-badge ${SEVERIDADE_STATUS_TROCA_PLANTAO[item.status]}`}>
                        {ROTULO_STATUS_TROCA_PLANTAO[item.status]}
                      </span>
                      <ChevronRight size={16} />
                    </button>
                  ))}
                </div>
              </article>
            )}
          </section>
        );
      })()}

      {/* LIDERANCA-PADRAO-1 — Plantão de quem lidera (sem plantão próprio): os que administra + os que a equipe consulta. */}
      {tela === 'plantao' && usuario && (liderSemEscalaPropriaApp ? (
        <section className="employee-screen employee-plantao-screen">
          <header className="page-heading">
            <div>
              <p className="eyebrow">Coordenação</p>
              <h1>Plantão</h1>
              <p>Quem está de plantão agora, quem passou e quem vem — toque na pessoa para ligar.</p>
            </div>
            <button className="secondary-button" type="button" onClick={() => setTela('equipe')}>
              <CalendarDays size={16} aria-hidden="true" /> Calendário e totais em Equipe
            </button>
          </header>
          {visaoCoordenacaoApp.plantoes.length > 0 && (
            <PlantoesDaCoordenacao
              plantoes={visaoCoordenacaoApp.plantoes}
              agora={agora}
              usuarios={usuarios}
              onAbrirPlantonista={(plantao, atribuicao) => setPlantonistaAberto({ grupo: plantao.grupo, atribuicao, participantes: plantao.participantes })}
              onAbrirEquipes={() => setTela('equipe')}
            />
          )}
          {gruposPlantaoApp.some((grupo) => !visaoCoordenacaoApp.plantoes.some((plantao) => plantao.grupo.grupoId === grupo.grupoId)) && (
            <PlantoesAgoraTodos
              grupos={gruposPlantaoApp.filter((grupo) => !visaoCoordenacaoApp.plantoes.some((plantao) => plantao.grupo.grupoId === grupo.grupoId))}
              detalhes={detalhesPlantaoPorGrupoApp}
              agoraIso={agora.toISOString()}
              usuarios={usuarios}
              onAbrirGrupo={() => setTela('equipe')}
              onAbrirPlantonista={setPlantonistaAberto}
            />
          )}
          {visaoCoordenacaoApp.plantoes.length === 0 && gruposPlantaoApp.length === 0 && (
            <article className="panel organization-empty-state">
              <Radio size={28} aria-hidden="true" />
              <h2>Nenhum Plantão nas suas equipes</h2>
              <p>Quando sua equipe tiver um Plantão ou consultar um, ele aparece aqui.</p>
            </article>
          )}
        </section>
      ) : null)}
      {tela === 'plantao' && usuario && !liderSemEscalaPropriaApp && (
        <section className="employee-screen employee-plantao-screen">
          <header className="page-heading">
            <div>
              <p className="eyebrow">Plantão</p>
              <h1>{grupoPlantaoApp ? grupoPlantaoApp.nome : 'Plantão'}</h1>
              <p>Quem está de plantão agora, o próximo e — se você é plantonista — seus próprios plantões.</p>
            </div>
            <span className="read-only-badge">
              <ShieldCheck size={16} /> Somente leitura
            </span>
          </header>

          <PlantaoGrupoChips
            grupos={gruposPlantaoApp}
            grupoSelecionadoId={grupoPlantaoSelecionadoId}
            onSelecionar={selecionarGrupoPlantaoApp}
          />

          {carregandoPlantaoApp && (
            <article className="panel organization-empty-state" role="status">
              <LoaderCircle className="spin" size={28} aria-hidden="true" />
              <h2>Carregando Plantão…</h2>
            </article>
          )}

          {!carregandoPlantaoApp && erroPlantaoApp !== '' && (
            <div className="alert error" role="alert">{erroPlantaoApp}</div>
          )}

          {!carregandoPlantaoApp && erroPlantaoApp === '' && grupoPlantaoApp === null && liderSemEscalaPropriaApp && (
            <article className="panel organization-empty-state coordenacao-sem-escala">
              <Users size={28} aria-hidden="true" />
              <h2>Os Plantões que você administra estão em Equipe</h2>
              <p>Lá você vê o calendário do mês, quem está de plantão agora, os próximos e o total de cada plantonista.</p>
              <button className="primary-button" type="button" onClick={() => setTela('equipe')}>
                Ver suas equipes <ChevronRight size={16} aria-hidden="true" />
              </button>
            </article>
          )}
          {!carregandoPlantaoApp && erroPlantaoApp === '' && grupoPlantaoApp === null && !liderSemEscalaPropriaApp && (
            <article className="panel organization-empty-state">
              <Radio size={28} aria-hidden="true" />
              <h2>Nenhum Plantão configurado para sua equipe</h2>
              <p>Fale com seu coordenador se você espera ver uma escala de Plantão aqui.</p>
            </article>
          )}

          {!carregandoPlantaoApp && erroPlantaoApp === '' && grupoPlantaoApp != null && competenciaPlantaoApp === null && (
            <article className="panel organization-empty-state">
              <Radio size={28} aria-hidden="true" />
              <h2>Nenhuma escala publicada este mês</h2>
              <p>Quando o Plantão for publicado, ele aparece aqui automaticamente.</p>
            </article>
          )}

          {!carregandoPlantaoApp && erroPlantaoApp === '' && grupoPlantaoApp != null && competenciaPlantaoApp !== null && (() => {
            const grupo = grupoPlantaoApp;
            const agoraIso = agora.toISOString();
            const dataHojeGrupo = converterInstanteUtcParaMomento(agoraIso, grupo.timezone).data;
            const souPlantonista = participantesPlantaoApp.some((participante) => participante.login === usuario.login && participante.ativo);
            const meusPlantoes = souPlantonista ? proximosPlantoesDoUsuario(usuario.login, atribuicoesPlantaoApp, agoraIso, 6) : [];
            const estatisticas = souPlantonista ? estatisticasPlantaoApp(usuario.login, atribuicoesPlantaoApp, grupo.timezone) : null;

            // PLANTAO-VISUAL-UNIFICADO-1 — COSI (posto único) e CODB (vários postos) usam o mesmo card.
            return (
              <>
                {(
                <PlantaoAgoraPorPostoCard
                    atribuicoes={atribuicoesPlantaoApp}
                    agoraIso={agoraIso}
                    usuarios={usuarios}
                    participantes={participantesPlantaoApp}
                    timezone={grupo.timezone}
                    dataHoje={dataHojeGrupo}
                    loginUsuarioAtual={usuario.login}
                    onAbrirPlantonista={(atribuicao) => setPlantonistaAberto({ grupo, atribuicao, participantes: participantesPlantaoApp })}
                    />
                )}

                {estatisticas && <PlantaoStatsRow estatisticas={estatisticas} />}

                {periodoPlantaoApp && (
                  <article className="panel">
                    <div className="panel-title">
                      <div>
                        <h2>Calendário do mês</h2>
                        <p>Competência {formatarCompetencia(competenciaPlantaoApp)}</p>
                      </div>
                    </div>
                    <CalendarioPlantaoApp
                      periodoInicio={periodoPlantaoApp.inicio}
                      periodoFim={periodoPlantaoApp.fim}
                      dataHoje={dataHoje}
                      atribuicoes={atribuicoesPlantaoApp}
                      participantes={participantesPlantaoApp}
                      usuarios={usuarios}
                      timezone={grupo.timezone}
                      loginUsuarioAtual={usuario.login}
                      onSelecionarDia={setDiaPlantaoSelecionado}
                    />
                  </article>
                )}

                {souPlantonista && (
                  <article className="panel">
                    <div className="panel-title"><div><h2>Meus próximos plantões</h2><p>Competência {formatarCompetencia(competenciaPlantaoApp)}</p></div></div>
                    {meusPlantoes.length === 0 ? (
                      <p className="empty-inline">Nenhum plantão futuro publicado para você nesta competência.</p>
                    ) : (
                      <div className="plantao-meus-lista">
                        {meusPlantoes.map((atribuicao) => {
                          const intervalo = intervaloPlantaoCivil(atribuicao, grupo.timezone);
                          return (
                            <div className="plantao-meu-item" key={atribuicao.atribuicaoId}>
                              <span>{capitalizar(formatarData(intervalo.dataInicio, { weekday: 'short', day: '2-digit', month: '2-digit' }))}</span>
                              <strong>{formatarIntervaloPlantaoCivil(intervalo)}</strong>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
                )}

                {souPlantonista && (
                  <article className="panel">
                    <div className="panel-title">
                      <div>
                        <h2>Solicitar troca de plantão</h2>
                        <p>Selecione um plantão futuro para solicitar troca com um colega do grupo.</p>
                      </div>
                    </div>
                    <button className="secondary-button" type="button" onClick={() => abrirAssistenteTrocaPlantao()}>
                      <ArrowLeftRight size={16} /> Solicitar troca
                    </button>
                  </article>
                )}
              </>
            );
          })()}
        </section>
      )}

      {/* RECADOS-2 — o menu de recados entre colegas (equipe e Plantão), com mensagem e resposta livres. */}
      {tela === 'recados' && usuario && (
        <section className="employee-screen">
          <RecadosTela
            pendentes={recadosApp.pendentes}
            gruposPendentes={recadosApp.gruposPendentes}
            enviados={recadosApp.enviados}
            gruposEnviados={recadosApp.gruposEnviados}
            contagemHoje={recadosApp.contagemHoje}
            pessoas={pessoasParaRecado}
            alvos={alvosRecado}
            agoraIso={recadosApp.agoraIso}
            erro={recadosApp.erro}
            onEnviar={recadosApp.enviar}
            onResponder={recadosApp.responder}
            onResponderGrupo={recadosApp.responderGrupo}
            onApagar={recadosApp.apagar}
            onApagarGrupo={recadosApp.apagarGrupo}
          />
        </section>
      )}

      {tela === 'equipe' && (
        <section className="employee-screen employee-team-screen">
          {souCoordenacaoApp && (
            <VisaoEquipesCoordenador
              equipes={visaoCoordenacaoApp.equipes}
              plantoes={visaoCoordenacaoApp.plantoes}
              dataHoje={dataHoje}
              catalogo={catalogo}
              diagnostico={diagnosticoVisaoCoordenacao}
              // VISAO-COORDENADOR-APP-4 — o mesmo calendário que o colaborador usa.
              renderizarMes6x1={(equipe) => (
                <ScheduleGrid
                  documentos={equipe.documentos}
                  usuarios={equipe.documentos.map((documento) => ({
                    ...(usuarios.find((item) => item.login === documento.login) ?? {
                      login: documento.login,
                      uid: documento.usuarioUid,
                      email: '',
                      equipeId: documento.equipeId,
                      cargo: '',
                      nivelHierarquico: 6,
                      turnoPadrao: documento.turnoPadrao,
                      aliasesPlanilha: [],
                      ativo: true,
                    }),
                    nome: equipe.nomes.get(documento.login) ?? documento.login,
                  } as Usuario))}
                  catalogo={catalogo}
                  agruparPorPeriodo
                  avisoDivergencia={false}
                />
              )}
              onImportarPlantao={(grupo) => setImportandoPlantaoGrupo(grupo)}
              onCriarLembrete={(alvo) => setAlvoLembreteEquipe(alvo)}
              onImportar6x1={(equipe) => setImportando6x1Equipe({ id: equipe.id, nome: equipe.nome })}
              renderizarMesPessoa={(documento) => (
                <CalendarioPessoaCoordenador documento={documento} dataHoje={dataHoje} catalogo={catalogo} />
              )}
              renderizarCalendarioPlantao={(plantao) => (plantao.periodo === null ? null : (
                <CalendarioPlantaoApp
                  periodoInicio={plantao.periodo.inicio}
                  periodoFim={plantao.periodo.fim}
                  dataHoje={dataHoje}
                  atribuicoes={plantao.atribuicoes}
                  participantes={plantao.participantes}
                  usuarios={[]}
                  timezone={plantao.grupo.timezone}
                  loginUsuarioAtual={usuario.login}
                />
              ))}
            />
          )}
          {/* VISAO-COORDENADOR-APP-4 — coordenador sem equipe fixa não vê a "Escala da equipe" pessoal (sempre vazia para ele). */}
          {!liderSemEscalaPropriaApp && (
          <>
          <header className="page-heading">
            <div>
              {/* APP-SEM-NOMES-FIXOS-1 — caminho da PRÓPRIA pessoa (antes era um nome de equipe fixo para todos). */}
              <p className="eyebrow">
                {equipeOperacaoEfetiva === 'PLANTAO' && grupoPlantaoApp
                  ? rotuloGrupoPlantao(grupoPlantaoApp.nome)
                  : [unidadeUsuarioApp?.sigla || unidadeUsuarioApp?.nome, equipeUsuarioApp?.sigla || equipeUsuarioApp?.nome]
                    .filter(Boolean)
                    .join(' › ') || 'Minha equipe'}
              </p>
              <h1>{equipeOperacaoEfetiva === 'PLANTAO' ? 'Participantes do Plantão' : 'Escala da equipe'}</h1>
              <p>
                {equipeOperacaoEfetiva === 'PLANTAO'
                  ? 'Contatos visíveis para quem consulta este Plantão.'
                  : 'Apenas escalas publicadas são exibidas.'}
              </p>
            </div>
            <span className="read-only-badge">
              <ShieldCheck size={16} /> Somente leitura
            </span>
          </header>

          {/*
            FASE-APP-OPERACOES-UNIVERSAIS-1 — regra 7: seletor só quando as
            duas operações existem; caso contrário o contexto único decide
            sozinho o que aparece (nunca mais "0 colaboradores" para quem só
            tem Plantão).
          */}
          {jornadaPublicadaApp && plantaoPublicadoApp && (
            <div className="segmented-control equipe-operacao-seletor" aria-label="Operação">
              <button
                type="button"
                className={equipeOperacaoEfetiva === 'JORNADA' ? 'active' : ''}
                aria-pressed={equipeOperacaoEfetiva === 'JORNADA'}
                onClick={() => setOperacaoEquipeApp('JORNADA')}
              >
                Equipe Jornada
              </button>
              <button
                type="button"
                className={equipeOperacaoEfetiva === 'PLANTAO' ? 'active' : ''}
                aria-pressed={equipeOperacaoEfetiva === 'PLANTAO'}
                onClick={() => setOperacaoEquipeApp('PLANTAO')}
              >
                Participantes do Plantão
              </button>
            </div>
          )}

          {equipeOperacaoEfetiva === 'PLANTAO' && plantaoPublicadoApp ? (
            <article className="panel grid-panel">
              <div className="toolbar">
                <span><Users size={16} /> {participantesPlantaoApp.filter((participante) => participante.ativo).length} participante(s)</span>
              </div>
              <div className="plantao-participantes-lista">
                {participantesPlantaoApp.filter((participante) => participante.ativo).map((participante) => {
                  const contatosAtivos = contatosAtivosDoPlantonista(participante.login, participantesPlantaoApp);
                  const souEu = participante.login === usuario.login;
                  return (
                    <article key={participante.login} className="app-participant-card">
                      <header className="app-participant-card-header">
                        <span className="avatar">
                          {obterIniciaisParticipantePlantao(nomeExibicaoPlantonista(participante.login, usuarios), participante.login)}
                        </span>
                        <div className="app-participant-identidade">
                          <strong>{nomeExibicaoPlantonista(participante.login, usuarios)}</strong>
                          <small>{participante.login}</small>
                        </div>
                        {souEu && <span className="app-participant-badge">Você</span>}
                      </header>
                      {contatosAtivos.length > 0 ? (
                        <ContatosPlantaoLista contatos={contatosAtivos} />
                      ) : (
                        <p className="app-participant-contato-vazio">Contato não informado.</p>
                      )}
                    </article>
                  );
                })}
                {participantesPlantaoApp.filter((participante) => participante.ativo).length === 0 && (
                  <p className="empty-inline">Nenhum participante ativo neste Grupo.</p>
                )}
              </div>
            </article>
          ) : (
            <>
              <article className="panel grid-panel">
                <div className="toolbar">
                  <label>
                    <Filter size={16} />
                    <select
                      value={filtroTurno}
                      onChange={(evento) => setFiltroTurno(evento.target.value)}
                      aria-label="Filtrar por turno"
                    >
                      <option value="TODOS">Todos os turnos</option>
                      <option value="MD">Madrugada</option>
                      <option value="M">Manhã</option>
                      <option value="T">Tarde</option>
                      <option value="N">Noite</option>
                    </select>
                  </label>
                  <span><Users size={16} /> {documentosEquipeAtualApp.length} colaboradores</span>
                </div>
                <ScheduleGrid
                  documentos={documentosEquipeAtualApp}
                  usuarios={usuarios}
                  catalogo={catalogo}
                  filtroTurno={filtroTurno}
                  agruparPorPeriodo
                  avisoDivergencia={false}
                />
              </article>
              <ScheduleLegend catalogo={catalogo} titulo="Legenda" />
            </>
          )}
          </>
          )}
        </section>
      )}

      {tela === 'perfil' && (
        <section className="employee-screen employee-profile-screen">
          <header className="page-heading">
            <div>
              <p className="eyebrow">{contaSetorApp ? 'Conta do setor' : liderSemEscalaPropriaApp ? 'Conta da coordenação' : 'Conta do colaborador'}</p>
              <h1>Perfil</h1>
              <p>Identidade usada para localizar sua escala publicada.</p>
            </div>
            <span className="read-only-badge">
              <ShieldCheck size={16} /> Somente leitura
            </span>
          </header>
          <div className="profile-layout">
            <article className="panel profile-card">
              <span className="profile-avatar">
                {usuario.nome.split(' ').map((parte) => parte[0]).slice(0, 2).join('')}
              </span>
              <div>
                <h2>{usuario.nome}</h2>
                <p>{usuario.login}</p>
                <span className="live-badge"><i /> Conta ativa</span>
              </div>
            </article>
            <article className="panel profile-details">
              <div><Mail /><span>E-mail</span><strong>{usuario.email}</strong></div>
              <div><BriefcaseBusiness /><span>Cargo</span><strong>{usuario.cargo}</strong></div>
              <div><Building2 /><span>Equipe</span><strong>{equipeUsuarioApp?.nome ?? (usuario.equipeId || (souCoordenacaoApp ? 'Coordenação — sem equipe fixa' : '—'))}</strong></div>
              <div><UserRound /><span>Nível</span><strong>{descreverNivelHierarquico(usuario.nivelHierarquico)}</strong></div>
            </article>
            {grupoPlantaoApp != null
              && participantesPlantaoApp.some((participante) => participante.login === usuario.login && participante.ativo)
              && contatosEdicaoApp !== null && (
              <article className="panel profile-plantao-contatos">
                <div className="panel-title">
                  <div>
                    <h2>Meus contatos de plantão</h2>
                    <p>Visíveis para quem consulta o Plantão — até {MAXIMO_CONTATOS_PLANTONISTA} contatos.</p>
                  </div>
                </div>
                <div className="app-contact-list">
                  {contatosEdicaoApp.length === 0 && (
                    <p className="empty-inline">Contato não informado.</p>
                  )}
                  {contatosEdicaoApp.map((contato, indice) => {
                    const plataforma = plataformaContatoPlantao(contato.rotulo);
                    const IconePlataforma = plataforma === 'email' ? Mail : plataforma === 'chat' ? MessageCircle : Phone;
                    return (
                    <article className="app-contact-card" key={indice}>
                      <header className="app-contact-card-header">
                        <span className={`plantao-contato-linha-icone plantao-contato-linha-${plataforma}`}><IconePlataforma size={15} /></span>
                        <strong>Contato {indice + 1}</strong>
                        <button
                          className="icon-button"
                          type="button"
                          title="Remover contato"
                          aria-label={`Remover contato ${indice + 1}`}
                          onClick={() => setContatosEdicaoApp((atuais) => (atuais ?? []).filter((_, posicao) => posicao !== indice))}
                        >
                          <Trash2 size={14} />
                        </button>
                      </header>
                      <div className="app-contact-card-fields">
                        <label className="app-contact-field">
                          <span>Rótulo</span>
                          <input
                            placeholder="Ex.: Contato principal"
                            value={contato.rotulo}
                            onChange={(evento) => setContatosEdicaoApp((atuais) => (atuais ?? []).map((item, posicao) => (posicao === indice ? { ...item, rotulo: evento.target.value } : item)))}
                          />
                        </label>
                        <label className="app-contact-field">
                          <span>Número</span>
                          <input
                            placeholder="Ex.: (41) 99999-9999"
                            value={contato.numero}
                            onChange={(evento) => setContatosEdicaoApp((atuais) => (atuais ?? []).map((item, posicao) => (posicao === indice ? { ...item, numero: evento.target.value } : item)))}
                          />
                        </label>
                      </div>
                      <label className="app-contact-toggle-row">
                        <input
                          type="checkbox"
                          checked={contato.ativo}
                          onChange={() => setContatosEdicaoApp((atuais) => (atuais ?? []).map((item, posicao) => (posicao === indice ? { ...item, ativo: !item.ativo } : item)))}
                        />
                        <span>Contato ativo</span>
                      </label>
                    </article>
                    );
                  })}
                </div>
                <button
                  className="secondary-button compact-button app-contact-add-button"
                  type="button"
                  disabled={contatosEdicaoApp.length >= MAXIMO_CONTATOS_PLANTONISTA}
                  onClick={() => setContatosEdicaoApp((atuais) => ((atuais ?? []).length >= MAXIMO_CONTATOS_PLANTONISTA ? atuais : [...(atuais ?? []), { rotulo: '', numero: '', ativo: true }]))}
                >
                  <Plus size={14} /> Adicionar contato
                </button>
                {feedbackContatosApp && (
                  <p
                    className={`profile-feedback profile-feedback--${feedbackContatosApp.tipo}`}
                    role={feedbackContatosApp.tipo === 'erro' ? 'alert' : 'status'}
                  >
                    {feedbackContatosApp.mensagem}
                  </p>
                )}
                <div className="rollback-actions">
                  <button
                    className="primary-button app-contact-submit-button"
                    type="button"
                    disabled={salvandoContatosApp}
                    onClick={() => void salvarMeusContatosApp()}
                  >
                    {salvandoContatosApp ? <LoaderCircle className="spin" size={16} /> : <Phone size={16} />} Atualizar meus contatos
                  </button>
                </div>

                <div className="profile-plantao-cor">
                  <p className="profile-plantao-cor-titulo">Minha cor no calendário de Plantão</p>
                  <p className="empty-inline">Escolha uma cor para se achar mais fácil no calendário mensal.</p>
                  <div className="profile-plantao-cor-paleta" role="radiogroup" aria-label="Cor de identificação no calendário">
                    {Array.from({ length: 8 }, (_, indice) => indice).map((indice) => {
                      const corAtual = indiceCorPlantonista(usuario.login, participantesPlantaoApp);
                      const selecionada = corAtual === indice;
                      return (
                        <button
                          key={indice}
                          type="button"
                          className="profile-plantao-cor-opcao"
                          data-identidade={indice}
                          disabled={salvandoCorPlantaoApp}
                          aria-pressed={selecionada}
                          aria-label={`Cor ${indice + 1}${selecionada ? ' (selecionada)' : ''}`}
                          onClick={() => void salvarCorPlantaoApp(indice)}
                        >
                          {selecionada && <Check size={14} />}
                        </button>
                      );
                    })}
                  </div>
                  {participantesPlantaoApp.find((participante) => participante.login === usuario.login)?.corPreferida != null && (
                    <button
                      className="secondary-button compact-button"
                      type="button"
                      disabled={salvandoCorPlantaoApp}
                      onClick={() => void salvarCorPlantaoApp(null)}
                    >
                      Usar cor automática
                    </button>
                  )}
                  {mensagemCorPlantaoApp !== '' && <p className="admin-form-erro">{mensagemCorPlantaoApp}</p>}
                </div>
              </article>
            )}
            {/* ALERTAS-TURNO-LAYOUT-1 — Avisos do turno ANTES das Notificações, na largura toda. */}
            {/* PERFIL-COORDENACAO-1 — coordenador sem equipe fixa não tem turno: sem avisos do turno. */}
            {!contaSetorApp && !liderSemEscalaPropriaApp && (
              <AlertasTurnoPerfil login={usuario.login} turnos={turnosDaPessoaNoMes(escalaVisivelApp, catalogo)} />
            )}
            <CardNotificacoesPush
              estado={estadoNotificacoesPush}
              erro={erroNotificacoesPush}
              identificadorDispositivo={identificadorDispositivoAbreviado(deviceIdPushAtual)}
              confirmacao={rotuloConfirmacaoPush(ultimaConfirmacaoPush)}
              serviceWorker={serviceWorkerPush}
              testeLocalMensagem={mensagemTesteLocalPush}
              diagnosticoCliqueMensagem={mensagemCliqueDiagnosticoPush}
              onAtivar={() => void ativarNotificacoesPush()}
              onDesativar={() => void desativarNotificacoesPush()}
              onReparar={() => void repararNotificacoesPush()}
              onTestarLocal={() => void testarNotificacaoLocalNesteDispositivo()}
            />
            <button className="secondary-button profile-logout" type="button" onClick={() => void encerrarSessao()}>
              <LogOut size={17} /> Sair deste dispositivo
            </button>
            {/* USO-APP-1 — transparência: a liderança vê quando a pessoa abre o App, nunca o que ela escreve. */}
            <p className="profile-privacidade">
              <Eye size={13} aria-hidden="true" /> A liderança da sua equipe vê quando você abre o App e quais telas usa. Não vê o que você escreve.
            </p>
            {/* VERSAO-APP-1 — para saber se o App realmente atualizou. */}
            <p className="profile-versao">
              <Info size={13} aria-hidden="true" /> Versão do App: <strong>{numeroVersaoApp()}</strong>
              {detalheVersaoApp() && <small>{detalheVersaoApp()}</small>}
            </p>
          </div>
        </section>
      )}

      {plantonistaAberto && usuario && (
      <ModalPlantonistaApp
      aberto={plantonistaAberto}
      usuarios={usuarios}
      agoraIso={agora.toISOString()}
      loginUsuarioAtual={usuario.login}
      onFechar={() => setPlantonistaAberto(null)}
      />
      )}
      {/* LEMBRETE-EQUIPE-APP-1 — lembrete com aviso no celular para alguém da equipe. */}
      {alvoLembreteEquipe && usuario && (
        <CriarLembreteEquipe
          alvo={alvoLembreteEquipe}
          autor={{ login: usuario.login, nome: usuario.nome }}
          dataInicial={dataHoje}
          onFechar={() => setAlvoLembreteEquipe(null)}
          onCriado={(nome) => {
            setAlvoLembreteEquipe(null);
            setLembreteEquipeCriado(nome);
            window.setTimeout(() => setLembreteEquipeCriado(null), 5000);
          }}
        />
      )}
      {lembreteEquipeCriado && (
        <div className="toast-lembrete-equipe" role="status">
          <BellPlus size={16} aria-hidden="true" /> Lembrete criado para <strong>{lembreteEquipeCriado}</strong> — ele recebe o aviso no celular.
        </div>
      )}
      {/* IMPORTAR-6X1-APP-1 — importar a escala 6x1 do mês pelo App. */}
      {importando6x1Equipe && usuario && (
        <ImportarEscala6x1Coordenacao
          equipe={importando6x1Equipe}
          competenciaAtual={competenciaAtiva}
          catalogo={catalogo}
          autor={usuario}
          onFechar={() => setImportando6x1Equipe(null)}
          onConcluido={() => setRecargaVisaoCoordenacao((valor) => valor + 1)}
        />
      )}
      {importandoPlantaoGrupo && usuario && (
        <ImportarPlantaoCoordenacao
          grupo={importandoPlantaoGrupo}
          loginAtual={usuario.login}
          onFechar={() => setImportandoPlantaoGrupo(null)}
          onConcluido={() => setRecargaVisaoCoordenacao((valor) => valor + 1)}
        />
      )}
      {trocaDecisaoAberta && (
        <ModalDecisaoTrocaApp
          troca={trocaDecisaoAberta}
          catalogo={catalogo}
          processando={processandoTroca}
          erro={erroTroca}
          onFechar={() => { setTrocaDecisaoAbertaId(null); setErroTroca(''); }}
          onAprovar={() => void decidirTrocaComoCoordenador(trocaDecisaoAberta, true)}
          onRecusar={(motivo) => void decidirTrocaComoCoordenador(trocaDecisaoAberta, false, motivo)}
        />
      )}
      {trocaFolgaAberta && (
        <ModalTrocaFolga
          escala={trocaFolgaAberta.escala}
          dataInicial={trocaFolgaAberta.data}
          dataHoje={dataHoje}
          catalogo={catalogo}
          processando={processandoTroca}
          erro={erroTroca}
          onFechar={() => setTrocaFolgaAberta(null)}
          onEnviar={(dataFolga, dataTrabalho, mensagem) => void enviarTrocaDeFolga(dataFolga, dataTrabalho, mensagem)}
        />
      )}
      {assistenteTroca && usuario && (
        <AssistenteNovaTroca
          estado={assistenteTroca}
          datas={datas}
          minhaEscala={escalaVisivelApp}
          documentos={documentos}
          usuarios={usuarios}
          usuario={usuario}
          catalogo={catalogo}
          enviando={processandoTroca}
          erro={erroTroca}
          onMudarPasso={(passo) => setAssistenteTroca((atual) => atual && { ...atual, passo })}
          onEscolherData={(diaEscolhido) => setAssistenteTroca((atual) => atual && { ...atual, data: diaEscolhido })}
          onEscolherDestinatario={(login) => setAssistenteTroca((atual) => atual && { ...atual, destinatarioLogin: login })}
          onMudarMensagem={(mensagem) => setAssistenteTroca((atual) => atual && { ...atual, mensagem })}
          onFechar={() => { setAssistenteTroca(null); setErroTroca(''); }}
          onEnviar={() => void enviarSolicitacaoTroca()}
        />
      )}

      {trocaAberta && usuario && (
        trocaAberta.destinatarioLogin === usuario.login && trocaAberta.status === 'PENDENTE_USUARIO' ? (
          <ModalRespostaTroca
            troca={trocaAberta}
            processando={processandoTroca}
            erro={erroTroca}
            onFechar={() => { setTrocaAbertaId(null); setErroTroca(''); }}
            onAceitar={() => void responderSolicitacaoTroca(trocaAberta.trocaId, true)}
            onRecusar={() => void responderSolicitacaoTroca(trocaAberta.trocaId, false)}
          />
        ) : (
          <ModalDetalheTroca
            troca={trocaAberta}
            usuario={usuario}
            processando={processandoTroca}
            erro={erroTroca}
            onFechar={() => { setTrocaAbertaId(null); setErroTroca(''); }}
            onCancelar={() => void cancelarSolicitacaoTroca(trocaAberta.trocaId)}
          />
        )
      )}

      {escolhaTipoTrocaAberta && (
        <ModalEscolhaTipoTroca
          onEscolher={(tipo) => (tipo === 'JORNADA' ? abrirNovaSolicitacaoTroca() : abrirAssistenteTrocaPlantao())}
          onFechar={() => setEscolhaTipoTrocaAberta(false)}
        />
      )}

      {assistenteTrocaPlantao && usuario && grupoPlantaoApp != null && (
        <AssistenteNovaTrocaPlantao
          estado={assistenteTrocaPlantao}
          atribuicoes={atribuicoesPlantaoApp}
          loginsParticipantesAtivos={participantesPlantaoApp.filter((participante) => participante.ativo).map((participante) => participante.login)}
          usuarios={usuarios}
          usuario={usuario}
          timezone={grupoPlantaoApp.timezone}
          agoraIso={agora.toISOString()}
          enviando={processandoTrocaPlantao}
          erro={erroTrocaPlantao}
          onMudarPasso={(passo) => setAssistenteTrocaPlantao((atual) => atual && { ...atual, passo })}
          onEscolherPlantaoSolicitante={(atribuicaoId) => setAssistenteTrocaPlantao((atual) => atual && { ...atual, plantaoSolicitanteId: atribuicaoId })}
          onEscolherPlantaoDestinatario={(atribuicaoId) => setAssistenteTrocaPlantao((atual) => atual && { ...atual, plantaoDestinatarioId: atribuicaoId })}
          onMudarMensagem={(mensagem) => setAssistenteTrocaPlantao((atual) => atual && { ...atual, mensagem })}
          onFechar={() => { setAssistenteTrocaPlantao(null); setErroTrocaPlantao(''); }}
          onEnviar={() => void enviarSolicitacaoTrocaPlantao()}
        />
      )}

      {trocaPlantaoAberta && usuario && grupoDaTrocaPlantaoAberta != null && (
        trocaPlantaoAberta.destinatarioLogin === usuario.login && trocaPlantaoAberta.status === 'PENDENTE_USUARIO' ? (
          <ModalRespostaTrocaPlantao
            troca={trocaPlantaoAberta}
            timezone={grupoDaTrocaPlantaoAberta.timezone}
            processando={processandoTrocaPlantao}
            erro={erroTrocaPlantao}
            onFechar={() => { setTrocaPlantaoAbertaId(null); setErroTrocaPlantao(''); }}
            onAceitar={() => void responderSolicitacaoTrocaPlantaoApp(trocaPlantaoAberta.trocaId, true)}
            onRecusar={() => void responderSolicitacaoTrocaPlantaoApp(trocaPlantaoAberta.trocaId, false)}
          />
        ) : (
          <ModalDetalheTrocaPlantao
            troca={trocaPlantaoAberta}
            usuario={usuario}
            timezone={grupoDaTrocaPlantaoAberta.timezone}
            processando={processandoTrocaPlantao}
            erro={erroTrocaPlantao}
            podeDecidirComoGestor={trocaPlantaoAbertaDaLideranca !== null || podeAprovarTrocaPlantaoApp}
            onFechar={() => { setTrocaPlantaoAbertaId(null); setErroTrocaPlantao(''); }}
            onCancelar={() => void cancelarSolicitacaoTrocaPlantaoApp(trocaPlantaoAberta.trocaId)}
            onAprovar={() => void aprovarTrocaPlantaoApp(trocaPlantaoAberta.trocaId)}
            onRecusar={(motivo) => void recusarTrocaPlantaoApp(trocaPlantaoAberta.trocaId, motivo)}
          />
        )
      )}

      {diaPlantaoSelecionado !== null && usuario && grupoPlantaoApp != null && (
        <DetalheDiaPlantao
          data={diaPlantaoSelecionado}
          agoraIso={agora.toISOString()}
          atribuicoesDoDia={atribuicoesPorDiaCivil(atribuicoesPlantaoApp, grupoPlantaoApp.timezone).get(diaPlantaoSelecionado) ?? []}
          participantes={participantesPlantaoApp}
          usuarios={usuarios}
          timezone={grupoPlantaoApp.timezone}
          loginUsuarioAtual={usuario.login}
          onFechar={() => setDiaPlantaoSelecionado(null)}
          onSolicitarTroca={souPlantonistaAtivoApp ? (atribuicaoId) => {
            setDiaPlantaoSelecionado(null);
            abrirAssistenteTrocaPlantao(atribuicaoId);
          } : undefined}
        />
      )}
    </AppFrame>
    </AlertasContext.Provider>
    </FeriadosContext.Provider>
  );
}
