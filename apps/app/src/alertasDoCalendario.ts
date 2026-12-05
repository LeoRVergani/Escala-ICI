import type { TipoTurno, TurnosMes } from '@escala-ici/contrato';

import { avaliarRegras, indexarProblemasPorCelula, type GravidadeRegra, type RegraEscala } from '@/lib/regrasEscala';
import { chaveIndicadorCelula } from '@/lib/alertasEscala';
import { REGRAS_PADRAO } from '@/lib/regrasPadrao';

/**
 * ALERTA-CALENDARIO-1 — os alertas da escala (7º dia seguido, descanso de 11 h, descanso de 35 h depois de folga e as
 * regras da empresa) no calendário do App. É o MESMO motor do Dashboard (`avaliarRegras`): nenhum número ou regra nova
 * mora aqui. Só descreve, por dia, o que a regra apontou; não muda a escala nem bloqueia nada.
 */

export interface ProblemaDoDia {
  /** Texto de cada regra que aponta o dia, na voz de quem lê ("Você trabalha 7 dias seguidos…"). */
  mensagens: string[];
  gravidade: GravidadeRegra;
}

export interface ContextoAlertasCalendario {
  /** As regras que valem: as legais (código) + as da empresa que estiverem ligadas. */
  regras: readonly RegraEscala[];
  meuLogin: string | null;
  /** login → nome, para a liderança olhando a escala de outra pessoa. */
  nomePorLogin: Readonly<Record<string, string>>;
}

export function regrasEmVigorDoApp(salvas: readonly RegraEscala[]): readonly RegraEscala[] {
  return [...REGRAS_PADRAO, ...salvas.filter((regra) => regra.ativa)];
}

export const CONTEXTO_ALERTAS_PADRAO: ContextoAlertasCalendario = { regras: REGRAS_PADRAO, meuLogin: null, nomePorLogin: {} };

/** Os problemas de UMA escala, por dia (`AAAA-MM-DD`). Dia sem problema não aparece no mapa. */
export function problemasDaEscalaPorDia(
  escala: TurnosMes | null | undefined,
  catalogo: Record<string, TipoTurno>,
  contexto: ContextoAlertasCalendario,
): Map<string, ProblemaDoDia> {
  const porDia = new Map<string, ProblemaDoDia>();
  if (escala === null || escala === undefined) return porDia;
  const pessoa = escala.login === contexto.meuLogin ? 'Você' : (contexto.nomePorLogin[escala.login] ?? escala.login);
  const alertas = avaliarRegras([escala], catalogo, contexto.regras, { nomePorLogin: { [escala.login]: pessoa } });
  for (const [chave, problema] of indexarProblemasPorCelula(alertas)) {
    const prefixo = chaveIndicadorCelula(escala.usuarioUid, '');
    if (!chave.startsWith(prefixo)) continue;
    porDia.set(chave.slice(prefixo.length), { mensagens: problema.mensagens, gravidade: problema.gravidade });
  }
  return porDia;
}
