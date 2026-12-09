/**
 * USO-APP-1 — grava e lê o uso do App (`usoApp/{login}_{AAAA-MM-DD}`). Poucas escritas por design: o App junta as
 * aberturas e telas vistas e grava no máximo uma vez a cada 5 minutos (ver `lib/usoApp.ts`). Nunca lança: medir o uso
 * jamais pode atrapalhar quem só quer ver a escala.
 */
import { collection, doc, getDoc, getDocs, increment, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';

import {
  idUsoDia, lerUsoDia, temPendente, TELAS_RASTREADAS,
  type PendenteDeUso, type PlataformaUso, type UsoDia,
} from '../usoApp';
import { exigirFirebase } from './shared';

export const COLECAO_USO_APP = 'usoApp';

function paraIso(valor: unknown): string | null {
  if (typeof valor === 'string') return valor;
  if (valor !== null && typeof valor === 'object' && typeof (valor as { toDate?: unknown }).toDate === 'function') {
    return (valor as { toDate: () => Date }).toDate().toISOString();
  }
  return null;
}

export interface EntradaGravarUso {
  login: string;
  equipeId: string;
  dia: string;
  pendente: PendenteDeUso;
  plataforma: PlataformaUso;
  versaoApp: string;
}

/** Soma o que o App juntou ao documento do dia (cria o documento no primeiro registro). Devolve `true` se gravou. */
export async function gravarUsoApp(entrada: EntradaGravarUso): Promise<boolean> {
  if (!temPendente(entrada.pendente)) return true;
  try {
    const { db } = exigirFirebase();
    const referencia = doc(db, COLECAO_USO_APP, idUsoDia(entrada.login, entrada.dia));
    const existente = await getDoc(referencia);
    if (!existente.exists()) {
      await setDoc(referencia, {
        login: entrada.login,
        equipeId: entrada.equipeId,
        dia: entrada.dia,
        primeiraAberturaEm: serverTimestamp(),
        ultimaAberturaEm: serverTimestamp(),
        aberturas: entrada.pendente.aberturas,
        telas: Object.fromEntries(TELAS_RASTREADAS.filter((tela) => (entrada.pendente.telas[tela] ?? 0) > 0).map((tela) => [tela, entrada.pendente.telas[tela]])),
        plataforma: entrada.plataforma,
        versaoApp: entrada.versaoApp,
      });
      return true;
    }
    const mudancas: Record<string, unknown> = {
      ultimaAberturaEm: serverTimestamp(),
      plataforma: entrada.plataforma,
      versaoApp: entrada.versaoApp,
    };
    if (entrada.pendente.aberturas > 0) mudancas.aberturas = increment(entrada.pendente.aberturas);
    for (const tela of TELAS_RASTREADAS) {
      const vezes = entrada.pendente.telas[tela] ?? 0;
      if (vezes > 0) mudancas[`telas.${tela}`] = increment(vezes);
    }
    await updateDoc(referencia, mudancas);
    return true;
  } catch {
    return false;
  }
}

/** O uso da equipe desde `desdeDia` (inclusive). Quem chama precisa liderar a equipe (as Regras conferem). */
export async function listarUsoDaEquipe(equipeId: string, desdeDia: string): Promise<UsoDia[]> {
  const { db } = exigirFirebase();
  const resposta = await getDocs(query(
    collection(db, COLECAO_USO_APP),
    where('equipeId', '==', equipeId),
    where('dia', '>=', desdeDia),
  ));
  const lista: UsoDia[] = [];
  for (const documento of resposta.docs) {
    const dados = documento.data();
    const uso = lerUsoDia({ ...dados, primeiraAberturaEm: paraIso(dados.primeiraAberturaEm), ultimaAberturaEm: paraIso(dados.ultimaAberturaEm) });
    if (uso !== null) lista.push(uso);
  }
  return lista;
}
