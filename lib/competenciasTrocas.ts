import type { SolicitacaoTrocaReal } from './trocasEscala';

/**
 * TROCA-GESTOR-COMPETENCIAS-1 — a troca é gravada na competência do DIA trocado
 * (19/12 pertence a Janeiro: 16/12–16/01). O coordenador que está com Dezembro
 * aberto precisa enxergar esse pedido do mesmo jeito, então o Dashboard escuta
 * a competência aberta, a seguinte e as de hoje, nunca só a aberta.
 */
export function competenciaSeguinte(competencia: string): string {
  const [ano, mes] = competencia.split('-').map(Number);
  if (!ano || !mes || mes < 1 || mes > 12) {
    return competencia;
  }
  return mes === 12 ? `${ano + 1}-01` : `${ano}-${String(mes + 1).padStart(2, '0')}`;
}

/** Competências a acompanhar (sem repetir), a aberta primeiro. */
export function competenciasDeTrocasDoGestor(aberta: string, hoje: string): string[] {
  return [...new Set([aberta, competenciaSeguinte(aberta), hoje, competenciaSeguinte(hoje)])];
}

/** Junta as listas de cada competência numa só, sem repetir `trocaId`, a mais recente primeiro. */
export function juntarTrocasDoGestor(
  porCompetencia: Readonly<Record<string, readonly SolicitacaoTrocaReal[]>>,
): SolicitacaoTrocaReal[] {
  const porId = new Map<string, SolicitacaoTrocaReal>();
  for (const lista of Object.values(porCompetencia)) {
    for (const troca of lista) {
      porId.set(troca.trocaId, troca);
    }
  }
  return [...porId.values()].sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm));
}

/**
 * Equipes a acompanhar: a do próprio login, as Jornadas que ele administra e a da escala aberta.
 * O coordenador costuma ter a equipe de cadastro diferente da Jornada que administra (ex.: SOC).
 */
export function equipesDeTrocasDoGestor(...ids: ReadonlyArray<string | null | undefined>): string[] {
  return [...new Set(ids.filter((id): id is string => typeof id === 'string' && id !== ''))];
}
