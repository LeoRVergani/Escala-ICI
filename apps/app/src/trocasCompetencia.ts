import type { TurnosMes } from '@escala-ici/contrato';

/**
 * TROCA-COMPETENCIA-1 — a troca com colega é gravada na competência do DIA trocado, não na competência que a tela está
 * mostrando: Janeiro (16/12 a 16/01) e Dezembro (17/11 a 15/12) são documentos diferentes, e a escala de Janeiro pode
 * estar publicada enquanto o App ainda está em Dezembro.
 */

/** A competência do documento que tem o dia (`AAAA-MM-DD`), ou `null` se nenhum documento cobre esse dia. */
export function competenciaDoDiaNasEscalas(
  escalas: readonly Pick<TurnosMes, 'competencia' | 'periodoInicio' | 'periodoFim' | 'dias'>[],
  data: string,
): string | null {
  const doDia = escalas.find((escala) => escala.dias[data] !== undefined && escala.periodoInicio <= data && data <= escala.periodoFim)
    ?? escalas.find((escala) => escala.dias[data] !== undefined);
  return doDia?.competencia ?? null;
}

/** Junta as listas de trocas de várias competências: sem repetir a mesma troca, a mais recente primeiro. */
export function juntarTrocasDasCompetencias<T extends { trocaId: string; atualizadoEm: string }>(
  porCompetencia: Readonly<Record<string, readonly T[]>>,
): T[] {
  const porId = new Map<string, T>();
  for (const lista of Object.values(porCompetencia)) {
    for (const troca of lista) porId.set(troca.trocaId, troca);
  }
  return [...porId.values()].sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm));
}
