import {
  collection, deleteDoc, doc, FieldPath, getDocs, onSnapshot, query, serverTimestamp, Timestamp, updateDoc, where, writeBatch, type Unsubscribe,
} from 'firebase/firestore';

import { chaveLimite, diaDoLimite, lerRecado, lerRecadoGrupo, VALIDADE_APOS_RESPOSTA_HORAS, type Recado, type RecadoGrupo, type TipoAlvoRecado } from '../recados';
import { exigirFirebase } from './shared';

/**
 * RECADOS-1 — `recados` (remetente e destinatário) e `recadosLimite` (contador diário, gravado no MESMO
 * lote do recado — as Regras recusam o recado sem ele). Sem histórico: o remetente apaga ao dispensar e o
 * que expira é apagado pelo worker (de hora em hora) e ao abrir a tela.
 */
export const COLECAO_RECADOS = 'recados';
export const COLECAO_LIMITE_RECADOS = 'recadosLimite';

function paraIso(valor: unknown): string | null {
  if (typeof valor === 'string') return valor;
  if (valor !== null && typeof valor === 'object' && typeof (valor as { toDate?: unknown }).toDate === 'function') {
    return (valor as { toDate: () => Date }).toDate().toISOString();
  }
  return null;
}

function lerLista(documentos: ReadonlyArray<{ id: string; data: (opcoes?: { serverTimestamps: 'estimate' }) => Record<string, unknown> }>): Recado[] {
  const lista: Recado[] = [];
  for (const documento of documentos) {
    // `estimate`: um recado recém-enviado (hora do servidor ainda pendente) já aparece na tela
    const dados = documento.data({ serverTimestamps: 'estimate' });
    const recado = lerRecado(documento.id, {
      ...dados, criadoEm: paraIso(dados.criadoEm), respondidoEm: paraIso(dados.respondidoEm), expiraEm: paraIso(dados.expiraEm),
      recebidoEm: paraIso(dados.recebidoEm), visualizadoEm: paraIso(dados.visualizadoEm),
    });
    if (recado !== null) lista.push(recado);
  }
  return lista;
}

const falhaConhecida = (falha: unknown) => (falha instanceof Error ? falha : new Error('Falha ao acompanhar os recados.'));

/** Os recados que EU enviei (ainda não apagados). */
export function observarRecadosEnviados(login: string, aoAtualizar: (lista: Recado[]) => void, aoFalhar: (erro: Error) => void): Unsubscribe {
  const { db } = exigirFirebase();
  return onSnapshot(query(collection(db, COLECAO_RECADOS), where('remetenteLogin', '==', login)),
    (snapshot) => aoAtualizar(lerLista(snapshot.docs)), (falha) => aoFalhar(falhaConhecida(falha)));
}

/** Os recados endereçados a MIM. */
export function observarRecadosRecebidos(login: string, aoAtualizar: (lista: Recado[]) => void, aoFalhar: (erro: Error) => void): Unsubscribe {
  const { db } = exigirFirebase();
  return onSnapshot(query(collection(db, COLECAO_RECADOS), where('destinatarioLogin', '==', login)),
    (snapshot) => aoAtualizar(lerLista(snapshot.docs)), (falha) => aoFalhar(falhaConhecida(falha)));
}

function consultaContador(login: string, dia: string) {
  const { db } = exigirFirebase();
  return query(collection(db, COLECAO_LIMITE_RECADOS), where('login', '==', login), where('dia', '==', dia));
}

export function observarContagemDoDia(login: string, dia: string, aoAtualizar: (contagem: number) => void, aoFalhar: (erro: Error) => void): Unsubscribe {
  return onSnapshot(consultaContador(login, dia),
    (snapshot) => aoAtualizar(Number(snapshot.docs[0]?.data().contagem ?? 0)), (falha) => aoFalhar(falhaConhecida(falha)));
}

export async function lerContagemDoDia(login: string, dia: string): Promise<number> {
  const snapshot = await getDocs(consultaContador(login, dia));
  return Number(snapshot.docs[0]?.data().contagem ?? 0);
}

/** Grava o recado e o contador do dia num lote só (as Regras exigem os dois). Devolve a nova contagem. */
export async function enviarRecado(recado: Recado, contagemAtual: number): Promise<number> {
  const { db } = exigirFirebase();
  const agoraIso = new Date().toISOString();
  const nova = contagemAtual + 1;
  const lote = writeBatch(db);
  lote.set(doc(db, COLECAO_RECADOS, recado.id), {
    ...recado, criadoEm: serverTimestamp(), respondidoEm: null, expiraEm: Timestamp.fromDate(new Date(recado.expiraEm)),
  });
  lote.set(doc(db, COLECAO_LIMITE_RECADOS, chaveLimite(recado.remetenteLogin, agoraIso)), { login: recado.remetenteLogin, dia: diaDoLimite(agoraIso), contagem: nova });
  await lote.commit();
  return nova;
}

/** O destinatário responde (texto livre); o recado ainda vive 24 h para o remetente ver e depois some. */
export async function responderRecado(recadoId: string, resposta: string): Promise<void> {
  const { db } = exigirFirebase();
  await updateDoc(doc(db, COLECAO_RECADOS, recadoId), {
    status: 'RESPONDIDO', resposta: resposta.trim(), respondidoEm: serverTimestamp(),
    expiraEm: Timestamp.fromMillis(Date.now() + VALIDADE_APOS_RESPOSTA_HORAS * 3_600_000),
  });
}

export async function apagarRecado(recadoId: string): Promise<void> {
  const { db } = exigirFirebase();
  await deleteDoc(doc(db, COLECAO_RECADOS, recadoId));
}

// ---------------------------------------------------------- mensagem para um GRUPO

/** `recadosGrupo` — a mensagem para a equipe ou para um Plantão; as respostas ficam num mapa (login → resposta). */
export const COLECAO_RECADOS_GRUPO = 'recadosGrupo';

function lerListaGrupo(documentos: ReadonlyArray<{ id: string; data: (opcoes?: { serverTimestamps: 'estimate' }) => Record<string, unknown> }>): RecadoGrupo[] {
  const lista: RecadoGrupo[] = [];
  for (const documento of documentos) {
    const dados = documento.data({ serverTimestamps: 'estimate' });
    const respostas: Record<string, unknown> = {};
    for (const [login, bruto] of Object.entries((dados.respostas ?? {}) as Record<string, Record<string, unknown>>)) {
      respostas[login] = { ...bruto, em: paraIso(bruto?.em) };
    }
    const leituras: Record<string, unknown> = {};
    for (const [login, bruto] of Object.entries((dados.leituras ?? {}) as Record<string, Record<string, unknown>>)) {
      leituras[login] = { recebidoEm: paraIso(bruto?.recebidoEm), visualizadoEm: paraIso(bruto?.visualizadoEm) };
    }
    const grupo = lerRecadoGrupo(documento.id, { ...dados, criadoEm: paraIso(dados.criadoEm), expiraEm: paraIso(dados.expiraEm), respostas, leituras });
    if (grupo !== null) lista.push(grupo);
  }
  return lista;
}

/** As mensagens para grupos que EU enviei. */
export function observarRecadosGrupoEnviados(login: string, aoAtualizar: (lista: RecadoGrupo[]) => void, aoFalhar: (erro: Error) => void): Unsubscribe {
  const { db } = exigirFirebase();
  return onSnapshot(query(collection(db, COLECAO_RECADOS_GRUPO), where('remetenteLogin', '==', login)),
    (snapshot) => aoAtualizar(lerListaGrupo(snapshot.docs)), (falha) => aoFalhar(falhaConhecida(falha)));
}

/** As mensagens endereçadas a um grupo de que faço parte (a minha equipe ou um Plantão em que participo). */
export function observarRecadosGrupoDoAlvo(tipo: TipoAlvoRecado, alvoId: string, aoAtualizar: (lista: RecadoGrupo[]) => void, aoFalhar: (erro: Error) => void): Unsubscribe {
  const { db } = exigirFirebase();
  return onSnapshot(query(collection(db, COLECAO_RECADOS_GRUPO), where('alvoTipo', '==', tipo), where('alvoId', '==', alvoId)),
    (snapshot) => aoAtualizar(lerListaGrupo(snapshot.docs)), (falha) => aoFalhar(falhaConhecida(falha)));
}

/** Grava a mensagem do grupo e o contador do dia num lote só (UMA mensagem por grupo). Devolve a nova contagem. */
export async function enviarRecadoGrupo(recado: RecadoGrupo, contagemAtual: number): Promise<number> {
  const { db } = exigirFirebase();
  const agoraIso = new Date().toISOString();
  const nova = contagemAtual + 1;
  const lote = writeBatch(db);
  lote.set(doc(db, COLECAO_RECADOS_GRUPO, recado.id), {
    ...recado, criadoEm: serverTimestamp(), expiraEm: Timestamp.fromDate(new Date(recado.expiraEm)), respostas: {},
  });
  lote.set(doc(db, COLECAO_LIMITE_RECADOS, chaveLimite(recado.remetenteLogin, agoraIso)), { login: recado.remetenteLogin, dia: diaDoLimite(agoraIso), contagem: nova });
  await lote.commit();
  return nova;
}

/** O integrante escreve a PRÓPRIA resposta (uma vez). O login tem ponto, então o campo é um `FieldPath`. */
export async function responderRecadoGrupo(recadoId: string, login: string, nome: string, resposta: string): Promise<void> {
  const { db } = exigirFirebase();
  await updateDoc(doc(db, COLECAO_RECADOS_GRUPO, recadoId), new FieldPath('respostas', login), { nome, texto: resposta.trim(), em: serverTimestamp() });
}

export async function apagarRecadoGrupo(recadoId: string): Promise<void> {
  const { db } = exigirFirebase();
  await deleteDoc(doc(db, COLECAO_RECADOS_GRUPO, recadoId));
}

// --- USO-APP-1: quem recebeu e quem viu (cada um grava só a própria marca, uma vez; erros nunca atrapalham a tela) ---

/** O destinatário marca o recado como recebido e/ou visualizado (só o que ainda não estava marcado). */
export async function marcarRecadoLido(recadoId: string, marcas: { recebido?: boolean; visualizado?: boolean }): Promise<void> {
  const mudancas: Record<string, unknown> = {};
  if (marcas.recebido) mudancas.recebidoEm = serverTimestamp();
  if (marcas.visualizado) mudancas.visualizadoEm = serverTimestamp();
  if (Object.keys(mudancas).length === 0) return;
  const { db } = exigirFirebase();
  await updateDoc(doc(db, COLECAO_RECADOS, recadoId), mudancas);
}

/** O integrante marca a PRÓPRIA leitura da mensagem do grupo. O login tem ponto, então o campo é um `FieldPath`. */
export async function marcarRecadoGrupoLido(recadoId: string, login: string, marcas: { recebido?: boolean; visualizado?: boolean }): Promise<void> {
  const { db } = exigirFirebase();
  const referencia = doc(db, COLECAO_RECADOS_GRUPO, recadoId);
  if (marcas.recebido) await updateDoc(referencia, new FieldPath('leituras', login, 'recebidoEm'), serverTimestamp());
  if (marcas.visualizado) await updateDoc(referencia, new FieldPath('leituras', login, 'visualizadoEm'), serverTimestamp());
}
