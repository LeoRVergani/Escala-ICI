import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  dataDaPascoa,
  feriadoDoDia,
  feriadosDeReserva,
  interpretarFeriados,
  montarFeriados,
  obterFeriadosDaApi,
  tabelaDeReserva,
  urlFeriados,
} from './feriados';

describe('FERIADOS-API-1 — datas que dependem da Páscoa', () => {
  it('Páscoa de vários anos (conferidas com o calendário oficial)', () => {
    expect(dataDaPascoa(2024)).toBe('2024-03-31');
    expect(dataDaPascoa(2025)).toBe('2025-04-20');
    expect(dataDaPascoa(2026)).toBe('2026-04-05');
    expect(dataDaPascoa(2027)).toBe('2027-03-28');
    expect(dataDaPascoa(2028)).toBe('2028-04-16');
  });

  it('Sexta-feira Santa, Carnaval e Corpus Christi saem da Páscoa', () => {
    const t26 = feriadosDeReserva(2026);
    expect(t26['2026-04-03']).toMatchObject({ nome: 'Sexta-feira Santa', tipo: 'feriado' });
    expect(t26['2026-02-17']).toMatchObject({ curto: 'Carnaval', tipo: 'facultativo' });
    expect(t26['2026-06-04']).toMatchObject({ nome: 'Corpus Christi', tipo: 'facultativo' });
    const t27 = feriadosDeReserva(2027);
    expect(t27['2027-03-26']?.nome).toBe('Sexta-feira Santa');
    expect(t27['2027-02-09']?.curto).toBe('Carnaval');
    expect(t27['2027-05-27']?.nome).toBe('Corpus Christi');
  });
});

describe('FERIADOS-API-1 — a reserva (funciona sem internet)', () => {
  it('traz os nacionais de data fixa, inclusive Natal e Ano Novo', () => {
    const t = feriadosDeReserva(2026);
    expect(t['2026-12-25']).toMatchObject({ nome: 'Natal', tipo: 'feriado', ambito: 'nacional' });
    expect(t['2026-01-01']?.curto).toBe('Ano Novo');
    expect(t['2026-11-20']?.curto).toBe('Consc. Negra');
    expect(Object.values(t).filter((f) => f.ambito === 'nacional' && f.tipo === 'feriado')).toHaveLength(10);
  });

  it('traz o Paraná e Curitiba, que a BrasilAPI não tem', () => {
    const t = feriadosDeReserva(2026);
    expect(t['2026-12-19']).toMatchObject({ curto: 'Dia do Paraná', ambito: 'estadual', tipo: 'feriado' });
    expect(t['2026-09-08']).toMatchObject({ ambito: 'municipal', tipo: 'feriado' });
    expect(t['2026-03-29']).toMatchObject({ ambito: 'municipal', tipo: 'facultativo' });
  });

  it('véspera de Natal, 31/12 e dias comuns não são feriado; data malformada também não', () => {
    const t = tabelaDeReserva(2026, 2027);
    for (const data of ['2026-12-24', '2026-12-31', '2027-01-02', '2026-12-02', '25/12/2026', '', '2026-12-2']) {
      expect(feriadoDoDia(t, data), data).toBeNull();
    }
    expect(feriadoDoDia(t, '2027-01-01')?.nome).toContain('Ano Novo');
  });

  it('a tabela padrão cobre a faixa pedida e só ela', () => {
    const t = tabelaDeReserva(2026, 2027);
    expect(t['2026-12-25']).toBeDefined();
    expect(t['2027-12-25']).toBeDefined();
    expect(t['2028-12-25']).toBeUndefined();
    expect(t['2025-12-25']).toBeUndefined();
  });
});

describe('FERIADOS-API-1 — resposta da BrasilAPI', () => {
  it('lê o formato { date, name } e ignora lixo', () => {
    expect(interpretarFeriados([{ date: '2026-12-25', name: 'Natal', type: 'national' }, { date: 'x', name: 'Ruim' }, null, 7, { date: '2026-05-01' }, { date: '2026-05-01', name: '  ' }]))
      .toEqual([{ data: '2026-12-25', nome: 'Natal' }]);
    expect(interpretarFeriados({ message: 'erro' })).toEqual([]);
    expect(interpretarFeriados(null)).toEqual([]);
  });

  it('a URL é a da BrasilAPI v1, sem chave', () => {
    expect(urlFeriados(2026)).toBe('https://brasilapi.com.br/api/feriados/v1/2026');
  });

  it('a API nunca tira nada da reserva e só acrescenta datas novas', () => {
    const reserva = montarFeriados([2026]);
    const t = montarFeriados([2026], {
      2026: [
        { data: '2026-12-25', nome: 'Outro nome do Natal' },
        { data: '2026-07-10', nome: 'Feriado Novo Por Lei' },
        { data: '2025-07-10', nome: 'Ano errado' },
      ],
    });
    for (const [data, feriado] of Object.entries(reserva)) {
      if (data === '2026-12-25') expect(t[data]?.nome).toBe('Natal');
      else expect(t[data], data).toEqual(feriado);
    }
    expect(t['2026-07-10']).toMatchObject({ nome: 'Feriado Novo Por Lei', tipo: 'feriado', ambito: 'nacional' });
    expect(t['2025-07-10']).toBeUndefined();
  });

  it('classifica como facultativo o que a API traz de Carnaval/Corpus Christi, mas não a Sexta-feira Santa', () => {
    const t = montarFeriados([2030], {
      2030: [
        { data: '2030-03-05', nome: 'Carnaval' },
        { data: '2030-04-19', nome: 'Sexta-feira Santa' },
      ],
    });
    expect(t['2030-03-05']?.tipo).toBe('facultativo');
    expect(t['2030-04-19']?.tipo).toBe('feriado');
  });
});

describe('FERIADOS-API-1 — busca com cache e sem erro quando falha', () => {
  const guardado = new Map<string, string>();
  const itensApi = [{ date: '2026-12-25', name: 'Natal', type: 'national' }];

  beforeEach(() => {
    guardado.clear();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => guardado.get(k) ?? null,
      setItem: (k: string, v: string) => void guardado.set(k, v),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('busca, guarda no aparelho e na vez seguinte usa o cache sem ir à rede', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => itensApi }) as Response);
    vi.stubGlobal('fetch', fetchMock);
    const agora = Date.UTC(2026, 11, 2);
    expect(await obterFeriadosDaApi(2026, agora)).toEqual([{ data: '2026-12-25', nome: 'Natal' }]);
    expect(await obterFeriadosDaApi(2026, agora + 1000)).toEqual([{ data: '2026-12-25', nome: 'Natal' }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('cache com mais de 30 dias é refeito; se a rede cair, serve o cache vencido', async () => {
    const agora = Date.UTC(2026, 11, 2);
    guardado.set('escala-ici:feriados-brasilapi:v1:2026', JSON.stringify({ em: agora - 31 * 86400000, itens: [{ data: '2026-12-25', nome: 'Natal' }] }));
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('sem rede'); }));
    expect(await obterFeriadosDaApi(2026, agora)).toEqual([{ data: '2026-12-25', nome: 'Natal' }]);
  });

  it('falha de rede, resposta ruim ou vazia sem cache vira null (sem exceção)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('sem rede'); }));
    expect(await obterFeriadosDaApi(2026)).toBeNull();
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => [] }) as Response));
    expect(await obterFeriadosDaApi(2026)).toBeNull();
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ message: 'x' }) }) as Response));
    expect(await obterFeriadosDaApi(2026)).toBeNull();
    expect(guardado.size).toBe(0);
  });

  it('cache corrompido é ignorado e a busca segue', async () => {
    guardado.set('escala-ici:feriados-brasilapi:v1:2026', '{{{');
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => itensApi }) as Response));
    expect(await obterFeriadosDaApi(2026)).toHaveLength(1);
  });
});
