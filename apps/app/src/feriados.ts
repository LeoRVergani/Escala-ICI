/**
 * FERIADOS-API-1 — feriados e datas comemorativas para o calendário do App.
 *
 * Mesmo padrão da previsão do tempo (`previsaoTempo.ts`): busca direto do aparelho numa API gratuita e sem chave
 * (BrasilAPI), com cache no aparelho, e SEM erro se falhar. Por isso existe uma tabela de RESERVA que funciona sem
 * internet: nacionais de data fixa, os que dependem da Páscoa (calculados) e os do Paraná e de Curitiba, que a
 * BrasilAPI não tem. A API só ACRESCENTA ou corrige; nunca tira nada da reserva.
 *
 * Isto é só RÓTULO de calendário. O que vale como FOLGA na escala continua sendo decidido pelo arquivo da escala
 * (coluna "Feriado", Natal e Ano Novo) — ver `parserMatrizTurnos.ts`.
 */

/** `feriado`: dia de feriado. `facultativo`: ponto facultativo ou data comemorativa (não é folga por lei). */
export type TipoFeriado = 'feriado' | 'facultativo';
export type AmbitoFeriado = 'nacional' | 'estadual' | 'municipal';

export interface Feriado {
  nome: string;
  /** Rótulo curto, para caber na célula do calendário. */
  curto: string;
  tipo: TipoFeriado;
  ambito: AmbitoFeriado;
}

export type TabelaFeriados = Record<string, Feriado>;

/** Onde fica a equipe: define quais feriados estaduais e municipais entram. Trocar aqui quando precisar. */
export const LOCAL_FERIADOS = { estado: 'Paraná', cidade: 'Curitiba' } as const;

const FIXOS_NACIONAIS: Record<string, Pick<Feriado, 'nome' | 'curto'>> = {
  '01-01': { nome: 'Confraternização Universal (Ano Novo)', curto: 'Ano Novo' },
  '04-21': { nome: 'Tiradentes', curto: 'Tiradentes' },
  '05-01': { nome: 'Dia do Trabalho', curto: 'Trabalho' },
  '09-07': { nome: 'Independência do Brasil', curto: 'Independ.' },
  '10-12': { nome: 'Nossa Senhora Aparecida', curto: 'Aparecida' },
  '11-02': { nome: 'Finados', curto: 'Finados' },
  '11-15': { nome: 'Proclamação da República', curto: 'República' },
  '11-20': { nome: 'Dia Nacional de Zumbi e da Consciência Negra', curto: 'Consc. Negra' },
  '12-25': { nome: 'Natal', curto: 'Natal' },
};

/** Paraná e Curitiba — a BrasilAPI só traz os nacionais. Confirmar com o RH/Prefeitura se o SOC segue cada um. */
const LOCAIS: Record<string, Feriado> = {
  '12-19': { nome: 'Emancipação Política do Paraná', curto: 'Dia do Paraná', tipo: 'feriado', ambito: 'estadual' },
  '09-08': { nome: 'Nossa Senhora da Luz dos Pinhais (padroeira de Curitiba)', curto: 'Luz dos Pinhais', tipo: 'feriado', ambito: 'municipal' },
  '03-29': { nome: 'Aniversário de Curitiba', curto: 'Anivers. Curitiba', tipo: 'facultativo', ambito: 'municipal' },
};

function dataIso(ano: number, mes: number, dia: number): string {
  return `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

function somarDias(iso: string, dias: number): string {
  const base = new Date(`${iso}T12:00:00Z`);
  base.setUTCDate(base.getUTCDate() + dias);
  return base.toISOString().slice(0, 10);
}

/** Domingo de Páscoa (calendário gregoriano, algoritmo de Meeus/Jones/Butcher). */
export function dataDaPascoa(ano: number): string {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return dataIso(ano, mes, dia);
}

/** A tabela que funciona sem internet, para um ano. */
export function feriadosDeReserva(ano: number): TabelaFeriados {
  const tabela: TabelaFeriados = {};
  for (const [mesDia, base] of Object.entries(FIXOS_NACIONAIS)) {
    tabela[`${ano}-${mesDia}`] = { ...base, tipo: 'feriado', ambito: 'nacional' };
  }
  const pascoa = dataDaPascoa(ano);
  tabela[somarDias(pascoa, -2)] = { nome: 'Sexta-feira Santa', curto: 'Sexta Santa', tipo: 'feriado', ambito: 'nacional' };
  tabela[somarDias(pascoa, -48)] = { nome: 'Carnaval (segunda-feira)', curto: 'Carnaval', tipo: 'facultativo', ambito: 'nacional' };
  tabela[somarDias(pascoa, -47)] = { nome: 'Carnaval (terça-feira)', curto: 'Carnaval', tipo: 'facultativo', ambito: 'nacional' };
  tabela[pascoa] = { nome: 'Páscoa', curto: 'Páscoa', tipo: 'facultativo', ambito: 'nacional' };
  tabela[somarDias(pascoa, 60)] = { nome: 'Corpus Christi', curto: 'Corpus Christi', tipo: 'facultativo', ambito: 'nacional' };
  for (const [mesDia, feriado] of Object.entries(LOCAIS)) tabela[`${ano}-${mesDia}`] = { ...feriado };
  return tabela;
}

// ---------------------------------------------------------------------------
// BrasilAPI — https://brasilapi.com.br/api/feriados/v1/{ano} (gratuita, sem chave)

export interface FeriadoDaApi {
  data: string;
  nome: string;
}

export function urlFeriados(ano: number): string {
  return `https://brasilapi.com.br/api/feriados/v1/${ano}`;
}

/** Converte a resposta da BrasilAPI (ignora qualquer item de formato inesperado). */
export function interpretarFeriados(resposta: unknown): FeriadoDaApi[] {
  if (!Array.isArray(resposta)) return [];
  const itens: FeriadoDaApi[] = [];
  for (const item of resposta) {
    const { date, name } = (item ?? {}) as { date?: unknown; name?: unknown };
    if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(date) && typeof name === 'string' && name.trim() !== '') {
      itens.push({ data: date, nome: name.trim().slice(0, 80) });
    }
  }
  return itens;
}

/** Nomes que a BrasilAPI lista como nacionais mas que não são folga por lei. */
function ehFacultativo(nome: string): boolean {
  return /carnaval|corpus christi|p[aá]scoa|cinzas/iu.test(nome) && !/sexta/iu.test(nome);
}

/**
 * Junta a reserva (offline) dos anos pedidos com o que a API trouxe. A reserva nunca perde um dia; a API acrescenta
 * datas que a reserva não conhece (ex.: um feriado novo por lei) e, nas datas em comum, não troca o nome já conhecido.
 */
export function montarFeriados(anos: readonly number[], daApi: Readonly<Record<number, readonly FeriadoDaApi[] | null | undefined>> = {}): TabelaFeriados {
  const tabela: TabelaFeriados = {};
  for (const ano of anos) Object.assign(tabela, feriadosDeReserva(ano));
  for (const ano of anos) {
    for (const item of daApi[ano] ?? []) {
      if (tabela[item.data] !== undefined || !item.data.startsWith(`${ano}-`)) continue;
      tabela[item.data] = {
        nome: item.nome,
        curto: item.nome,
        tipo: ehFacultativo(item.nome) ? 'facultativo' : 'feriado',
        ambito: 'nacional',
      };
    }
  }
  return tabela;
}

/** O feriado de uma data (`AAAA-MM-DD`) numa tabela, ou `null`. */
export function feriadoDoDia(tabela: TabelaFeriados, data: string): Feriado | null {
  return tabela[data] ?? null;
}

/** Tabela padrão (só reserva) para uma faixa de anos: serve de valor inicial e para quando a API não responde. */
export function tabelaDeReserva(anoInicial: number, anoFinal: number): TabelaFeriados {
  const anos: number[] = [];
  for (let ano = anoInicial; ano <= anoFinal; ano += 1) anos.push(ano);
  return montarFeriados(anos);
}

// ---------------------------------------------------------------------------
// Busca com cache de 30 dias no aparelho (localStorage). Falha → null, sem erro.
const PREFIXO_CACHE = 'escala-ici:feriados-brasilapi:v1:';
const VALIDADE_MS = 30 * 24 * 60 * 60 * 1000;
const LIMITE_REDE_MS = 6000;

export async function obterFeriadosDaApi(ano: number, agora: number = Date.now()): Promise<FeriadoDaApi[] | null> {
  let vencido: FeriadoDaApi[] | null = null;
  try {
    const guardado = typeof localStorage === 'undefined' ? null : localStorage.getItem(PREFIXO_CACHE + ano);
    if (guardado) {
      const cache = JSON.parse(guardado) as { em: number; itens: FeriadoDaApi[] };
      if (Array.isArray(cache.itens) && cache.itens.length > 0) {
        if (agora - cache.em < VALIDADE_MS) return cache.itens;
        vencido = cache.itens; // serve de reserva se a rede falhar
      }
    }
  } catch {
    // cache corrompido: ignora e busca de novo
  }
  try {
    const controle = new AbortController();
    const prazo = setTimeout(() => controle.abort(), LIMITE_REDE_MS);
    try {
      const resposta = await fetch(urlFeriados(ano), { signal: controle.signal });
      if (!resposta.ok) return vencido;
      const itens = interpretarFeriados(await resposta.json());
      if (itens.length === 0) return vencido;
      try {
        localStorage.setItem(PREFIXO_CACHE + ano, JSON.stringify({ em: agora, itens }));
      } catch {
        // sem espaço/privado: segue sem cache
      }
      return itens;
    } finally {
      clearTimeout(prazo);
    }
  } catch {
    return vencido;
  }
}
