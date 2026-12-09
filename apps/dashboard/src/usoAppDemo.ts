import type { Recado, RecadoGrupo } from '@/lib/recados';
import { diaLocalBrasil, somarDias, TELAS_RASTREADAS, type PessoaParaUso, type TelaRastreada, type UsoDia } from '@/lib/usoApp';

/**
 * USO-APP-1 — dados de EXEMPLO da tela "Uso do app" no modo demonstração (só na memória, nunca no banco).
 * Determinístico: o mesmo login sempre gera o mesmo comportamento, para a demonstração não "dançar" a cada abertura.
 */
function semente(texto: string): () => number {
  let estado = 2166136261;
  for (const letra of texto) estado = Math.imul(estado ^ letra.charCodeAt(0), 16777619) >>> 0;
  return () => {
    estado = Math.imul(estado ^ (estado >>> 15), 2246822507) >>> 0;
    estado = Math.imul(estado ^ (estado >>> 13), 3266489909) >>> 0;
    return ((estado ^ (estado >>> 16)) >>> 0) / 4294967296;
  };
}

type Comportamento = 'assiduo' | 'consulta' | 'eventual' | 'parado' | 'nunca';
const COMPORTAMENTOS: readonly Comportamento[] = ['assiduo', 'consulta', 'consulta', 'assiduo', 'eventual', 'consulta', 'parado', 'nunca'];

export function usoDeExemplo(pessoas: readonly PessoaParaUso[], agora: Date): UsoDia[] {
  const hoje = diaLocalBrasil(agora);
  const docs: UsoDia[] = [];
  pessoas.forEach((pessoa, indice) => {
    const sorte = semente(pessoa.login);
    const comportamento = COMPORTAMENTOS[indice % COMPORTAMENTOS.length] ?? 'consulta';
    if (comportamento === 'nunca') return;
    for (let atras = 0; atras < 30; atras += 1) {
      const dia = somarDias(hoje, -atras);
      const chance = { assiduo: 0.9, consulta: 0.75, eventual: 0.3, parado: atras >= 9 ? 0.6 : 0, nunca: 0 }[comportamento];
      if (sorte() > chance) continue;
      const telas: Partial<Record<TelaRastreada, number>> = { hoje: 1 + Math.floor(sorte() * 3) };
      if (comportamento === 'consulta') {
        if (sorte() < 0.5) telas.minha = 1 + Math.floor(sorte() * 2);
      } else {
        for (const tela of TELAS_RASTREADAS) if (tela !== 'hoje' && sorte() < 0.35) telas[tela] = 1 + Math.floor(sorte() * 3);
        if (Object.keys(telas).length === 1) telas.minha = 1;
      }
      const hora = 6 + Math.floor(sorte() * 15);
      const minuto = Math.floor(sorte() * 60);
      const instante = new Date(Date.parse(`${dia}T00:00:00Z`) + (hora + 3) * 3_600_000 + minuto * 60_000);
      const iso = (atras === 0 && instante.getTime() > agora.getTime() ? new Date(agora.getTime() - 25 * 60_000) : instante).toISOString();
      docs.push({
        login: pessoa.login, equipeId: pessoa.equipeId, dia, primeiraAberturaEm: iso, ultimaAberturaEm: iso,
        aberturas: 1 + Math.floor(sorte() * 3), telas, plataforma: sorte() < 0.7 ? 'instalado' : 'navegador', versaoApp: '3.16.0',
      });
    }
  });
  return docs;
}

export function mensagensDeExemplo(
  pessoas: readonly PessoaParaUso[],
  autor: { login: string; nome: string },
  agora: Date,
): { pessoas: Recado[]; grupos: RecadoGrupo[] } {
  const colegas = pessoas.filter((pessoa) => pessoa.login !== autor.login);
  const iso = (minutosAtras: number) => new Date(agora.getTime() - minutosAtras * 60_000).toISOString();
  const expira = (minutosAtras: number) => new Date(agora.getTime() - minutosAtras * 60_000 + 3 * 86_400_000).toISOString();
  const alvo = colegas[0];
  const individuais: Recado[] = alvo === undefined ? [] : [{
    id: 'demo-uso-1', schemaVersion: 2, equipeId: alvo.equipeId, grupoPlantaoId: '', remetenteLogin: autor.login, remetenteNome: autor.nome,
    destinatarioLogin: alvo.login, destinatarioNome: alvo.nome, texto: 'Consegue cobrir a manhã de sábado?', status: 'ENVIADO', resposta: '',
    criadoEm: iso(95), respondidoEm: null, expiraEm: expira(95), recebidoEm: iso(94), visualizadoEm: iso(40),
  }];
  const equipeId = colegas[0]?.equipeId ?? '';
  const grupo: RecadoGrupo = {
    id: 'demo-uso-g1', schemaVersion: 1, alvoTipo: 'EQUIPE', alvoId: equipeId, alvoNome: 'Equipe SOC', remetenteLogin: autor.login, remetenteNome: autor.nome,
    texto: 'Escala de janeiro publicada. Confiram os seus dias e avisem se algo estiver errado.', criadoEm: iso(300), expiraEm: expira(300),
    respostas: colegas.slice(0, 2).map((pessoa, posicao) => ({ login: pessoa.login, nome: pessoa.nome, texto: 'Entendi', em: iso(250 - posicao * 20) })),
    leituras: colegas.slice(0, Math.max(1, colegas.length - 2)).map((pessoa, posicao) => ({
      login: pessoa.login, recebidoEm: iso(299 - posicao), visualizadoEm: posicao < colegas.length - 3 ? iso(280 - posicao * 5) : null,
    })),
  };
  return { pessoas: individuais, grupos: equipeId === '' ? [] : [grupo] };
}
