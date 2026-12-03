import { periodoDoPonto } from '@escala-ici/contrato';

/**
 * CALENDARIO-CLAREZA-1 — pequenas regras puras que deixam o calendário do App mais fácil de entender:
 * o período do ciclo do ponto ("16/12 a 16/01"), o mês de cada dia (o ciclo cruza dois meses) e o nome dos feriados
 * nacionais de data fixa. Nada aqui muda a escala: é só como ela é mostrada.
 */

export interface FeriadoNacional {
  nome: string;
  /** Rótulo curto para caber na célula do calendário. */
  curto: string;
}

/** Feriados nacionais de data fixa (mês-dia). Os móveis (Carnaval, Páscoa…) não entram: não dá para saber só pela data. */
const FERIADOS_NACIONAIS_FIXOS: Record<string, FeriadoNacional> = {
  '01-01': { nome: 'Ano Novo', curto: 'Ano Novo' },
  '04-21': { nome: 'Tiradentes', curto: 'Tiradentes' },
  '05-01': { nome: 'Dia do Trabalho', curto: 'Trabalho' },
  '09-07': { nome: 'Independência', curto: 'Independ.' },
  '10-12': { nome: 'Nossa Senhora Aparecida', curto: 'Aparecida' },
  '11-02': { nome: 'Finados', curto: 'Finados' },
  '11-15': { nome: 'Proclamação da República', curto: 'República' },
  '11-20': { nome: 'Consciência Negra', curto: 'Consc. Negra' },
  '12-25': { nome: 'Natal', curto: 'Natal' },
};

/** O feriado nacional de data fixa que cai em `dataIso` (`AAAA-MM-DD`), ou `null`. */
export function feriadoNacional(dataIso: string): FeriadoNacional | null {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(dataIso)) return null;
  return FERIADOS_NACIONAIS_FIXOS[dataIso.slice(5)] ?? null;
}

/** `true` no primeiro dia mostrado e em todo dia cujo mês é diferente do dia anterior (é onde o mês aparece escrito). */
export function ehInicioDeMes(datas: readonly string[], indice: number): boolean {
  const data = datas[indice];
  if (data === undefined) return false;
  if (indice === 0) return true;
  const anterior = datas[indice - 1];
  return anterior === undefined || anterior.slice(0, 7) !== data.slice(0, 7);
}

/**
 * `'a'` para os dias do mesmo mês do primeiro dia mostrado e `'b'` para os dos meses seguintes: o calendário pinta os dois
 * de um jeito sutilmente diferente, para ficar claro onde o ciclo vira de mês (ex.: 31/12 → 01/01).
 */
export function faixaDoMes(datas: readonly string[], data: string): 'a' | 'b' {
  const primeiro = datas[0];
  return primeiro !== undefined && data.slice(0, 7) !== primeiro.slice(0, 7) ? 'b' : 'a';
}

function diaMes(dataIso: string): string {
  return `${dataIso.slice(8, 10)}/${dataIso.slice(5, 7)}`;
}

export interface TextoPeriodoEscala {
  /** O ciclo do ponto da competência, ex.: "16/12 a 16/01". */
  ciclo: string;
  /** O trecho que de fato está publicado, só quando ele NÃO cobre o ciclo inteiro (ex.: "19/12 a 03/01"). */
  publicado: string | null;
}

/**
 * O texto do período de uma escala: o ciclo do ponto e, se a escala publicada cobre só parte dele, quais dias ela cobre.
 * Sem calendário do ponto para a competência, usa o próprio período da escala.
 */
export function textoPeriodoEscala(competencia: string, periodoInicio: string, periodoFim: string): TextoPeriodoEscala {
  const ciclo = periodoDoPonto(competencia);
  if (ciclo === null) return { ciclo: `${diaMes(periodoInicio)} a ${diaMes(periodoFim)}`, publicado: null };
  const cobreTudo = periodoInicio <= ciclo.periodoInicio && periodoFim >= ciclo.periodoFim;
  return {
    ciclo: `${diaMes(ciclo.periodoInicio)} a ${diaMes(ciclo.periodoFim)}`,
    publicado: cobreTudo ? null : `${diaMes(periodoInicio)} a ${diaMes(periodoFim)}`,
  };
}
