import { useCallback, useEffect, useRef } from 'react';

import { gravarUsoApp } from '@/lib/firebase/usoAppRepository';
import {
  diaLocalBrasil, ehNovaAbertura, INTERVALO_GRAVACAO_MS, juntarPendentes, pendenteVazio, registrarAberturaNoPendente, registrarTelaNoPendente,
  temPendente, type PendenteDeUso, type PlataformaUso, type TelaRastreada,
} from '@/lib/usoApp';

import { VERSAO_APP } from '../versaoApp';

const CHAVE_ULTIMA_ATIVIDADE = 'escala-ici:uso:ultima-atividade:v1';
/** Ao esconder o App (trocar de aplicativo, bloquear o celular) grava o que sobrou, mas nunca mais de 1x por minuto. */
const MINIMO_AO_ESCONDER_MS = 60_000;
/** Junta a abertura com a primeira tela numa gravação só. */
const ESPERA_INICIAL_MS = 2_500;

function lerUltimaAtividade(): number | null {
  try {
    const bruto = window.localStorage.getItem(CHAVE_ULTIMA_ATIVIDADE);
    const valor = bruto === null ? Number.NaN : Number(bruto);
    return Number.isFinite(valor) ? valor : null;
  } catch {
    return null;
  }
}

function guardarUltimaAtividade(agoraMs: number): void {
  try {
    window.localStorage.setItem(CHAVE_ULTIMA_ATIVIDADE, String(agoraMs));
  } catch {
    // sem armazenamento: cada recarga conta como abertura, o que é aceitável
  }
}

function plataformaAtual(): PlataformaUso {
  try {
    const instalado = window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    return instalado ? 'instalado' : 'navegador';
  } catch {
    return 'navegador';
  }
}

/**
 * USO-APP-1 — registra, para a liderança, QUE a pessoa abriu o App e QUAIS telas viu (nada do que ela fez). Poucas
 * escritas: junta tudo na memória e grava no máximo uma vez a cada 5 minutos (a primeira, logo ao abrir). Nunca
 * mostra erro nem atrasa a tela: se falhar, só deixa de contar.
 */
export function useUsoApp({ login, equipeId, tela, ativo }: {
  login: string | null;
  equipeId: string;
  tela: TelaRastreada;
  /** Sessão pronta e fora da demonstração. */
  ativo: boolean;
}): void {
  const estado = useRef({
    pendente: pendenteVazio() as PendenteDeUso,
    ultimaGravacao: null as number | null,
    gravando: false,
    temporizador: null as number | null,
  });
  const quem = useRef({ login, equipeId, tela });
  // atualizado depois de cada renderização (nunca durante); roda antes dos efeitos abaixo, que só leem
  useEffect(() => {
    quem.current = { login, equipeId, tela };
  });

  const descarregar = useCallback(async () => {
    const atual = estado.current;
    atual.temporizador = null;
    const { login: pessoa, equipeId: equipe } = quem.current;
    if (atual.gravando || pessoa === null || !temPendente(atual.pendente)) return;
    atual.gravando = true;
    const lote = atual.pendente;
    atual.pendente = pendenteVazio();
    atual.ultimaGravacao = Date.now();
    const deuCerto = await gravarUsoApp({
      login: pessoa, equipeId: equipe, dia: diaLocalBrasil(new Date()), pendente: lote, plataforma: plataformaAtual(), versaoApp: VERSAO_APP.versao.slice(0, 20),
    });
    atual.gravando = false;
    // se não gravou, o lote volta e segue na próxima janela (sem laço: só tenta de novo quando algo novo acontecer)
    if (!deuCerto) atual.pendente = juntarPendentes(lote, atual.pendente);
  }, []);

  const agendar = useCallback(() => {
    const atual = estado.current;
    if (atual.temporizador !== null || !temPendente(atual.pendente)) return;
    const espera = atual.ultimaGravacao === null
      ? ESPERA_INICIAL_MS
      : Math.max(0, atual.ultimaGravacao + INTERVALO_GRAVACAO_MS - Date.now());
    atual.temporizador = window.setTimeout(() => void descarregar(), espera);
  }, [descarregar]);

  // abertura do App (ou volta depois de muito tempo parado) + gravar o que sobrou ao esconder
  useEffect(() => {
    if (!ativo || login === null) return undefined;
    const atual = estado.current;

    const abrir = () => {
      const agora = Date.now();
      if (ehNovaAbertura(lerUltimaAtividade(), agora)) {
        atual.pendente = registrarTelaNoPendente(registrarAberturaNoPendente(atual.pendente), quem.current.tela);
        agendar();
      }
      guardarUltimaAtividade(agora);
    };

    const aoMudarVisibilidade = () => {
      if (document.visibilityState === 'visible') {
        abrir();
        return;
      }
      guardarUltimaAtividade(Date.now());
      if (temPendente(atual.pendente) && (atual.ultimaGravacao === null || Date.now() - atual.ultimaGravacao >= MINIMO_AO_ESCONDER_MS)) {
        if (atual.temporizador !== null) window.clearTimeout(atual.temporizador);
        void descarregar();
      }
    };

    abrir();
    document.addEventListener('visibilitychange', aoMudarVisibilidade);
    return () => {
      document.removeEventListener('visibilitychange', aoMudarVisibilidade);
      if (atual.temporizador !== null) window.clearTimeout(atual.temporizador);
      atual.temporizador = null;
    };
  }, [ativo, login, agendar, descarregar]);

  // cada troca de aba conta UMA vista (a da abertura já entrou junto dela)
  const primeiraTela = useRef(true);
  useEffect(() => {
    if (!ativo || login === null) return;
    if (primeiraTela.current) {
      primeiraTela.current = false;
      return;
    }
    estado.current.pendente = registrarTelaNoPendente(estado.current.pendente, tela);
    guardarUltimaAtividade(Date.now());
    agendar();
  }, [tela, ativo, login, agendar]);
}
