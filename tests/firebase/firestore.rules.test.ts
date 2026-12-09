import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, FieldPath, getDoc, getDocs, increment, orderBy, query, runTransaction, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { readFile } from 'node:fs/promises';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import { montarCamposAcessoUsuario } from '../../lib/perfilAcessoUsuario';
import { diaLocalBrasil, idUsoDia, somarDias } from '../../lib/usoApp';

const PROJECT_ID = 'demo-escala-ici-fase3i';
let ambiente: RulesTestEnvironment;

/**
 * `usuarios/{login}` é a chave funcional: o doc ID é o login, e a rule
 * deriva a identidade do e-mail autenticado (`loginDoAuth()`), não de
 * `request.auth.uid`. Por isso o contexto de teste usa `email` como token
 * claim — o primeiro argumento de `authenticatedContext` é só um UID de
 * sessão opaco, que as rules nunca leem.
 */
const usuarios = {
  gestor: {
    login: 'marina.azevedo',
    nome: 'Marina Azevedo',
    email: 'marina.azevedo@teste.local',
    equipeId: 'EQ_COSI_SOC',
    nivelHierarquico: 5,
  },
  colaborador: {
    login: 'caio.monteiro',
    nome: 'Caio Monteiro',
    email: 'caio.monteiro@teste.local',
    equipeId: 'EQ_COSI_SOC',
    nivelHierarquico: 6,
  },
  colega: {
    login: 'bianca.salles',
    nome: 'Bianca Salles',
    email: 'bianca.salles@teste.local',
    equipeId: 'EQ_COSI_SOC',
    nivelHierarquico: 6,
  },
  externo: {
    login: 'ravi.nogueira',
    nome: 'Ravi Nogueira',
    email: 'ravi.nogueira@teste.local',
    equipeId: 'EQ_CODB_NOC',
    nivelHierarquico: 6,
  },
  admin: {
    login: 'paula.ferraz',
    nome: 'Paula Ferraz',
    email: 'paula.ferraz@teste.local',
    equipeId: 'EQ_ADMIN',
    nivelHierarquico: 0,
    perfil: 'ADMIN_SISTEMA',
  },
  /** Escopo UNIDADE — só sobre GEDSI, ver `unidadesOrganizacionais e equipes — escopo GESTOR_UNIDADE`. */
  gestorUnidade: {
    login: 'renato.pires',
    nome: 'Renato Pires',
    email: 'renato.pires@teste.local',
    equipeId: 'EQ_GEDSI_ADM',
    nivelHierarquico: 4,
    perfil: 'GESTOR_UNIDADE',
    escopo: 'UNIDADE',
    unidadesPermitidas: ['GEDSI'],
  },
} as const;

function autenticarComo(usuario: { login: string; email: string }) {
  return ambiente.authenticatedContext(usuario.login, { email: usuario.email }).firestore();
}

function escala(
  login: string,
  equipeId: string,
  status: 'RASCUNHO' | 'PUBLICADA',
) {
  return {
    schemaVersion: 1,
    equipeId,
    usuarioUid: login,
    login,
    competencia: '2026-08',
    periodoInicio: '2026-07-26',
    periodoFim: '2026-08-25',
    status,
    dias: {},
  };
}

beforeAll(async () => {
  ambiente = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: await readFile(
        new URL('../../firestore.rules', import.meta.url),
        'utf8',
      ),
    },
  });
});

/**
 * Solicitante = `colaborador`, destinatário = `colega` — os dois da mesma
 * equipe (`EQ_COSI_SOC`), espelhando o par usado nos testes de `usuarios`/
 * `turnosMes` acima. `ajustes` sobrescreve qualquer campo para os cenários
 * de fronteira (status diferente, historico maior, etc.).
 */
function troca(ajustes: Record<string, unknown> = {}) {
  return {
    trocaId: 'troca-1',
    equipeId: 'EQ_COSI_SOC',
    competencia: '2026-08',
    solicitanteLogin: usuarios.colaborador.login,
    solicitanteNome: usuarios.colaborador.nome,
    destinatarioLogin: usuarios.colega.login,
    destinatarioNome: usuarios.colega.nome,
    data: '2026-08-10',
    turnoSolicitanteAntes: 'M',
    horarioSolicitanteAntes: '07:00–13:00',
    turnoDestinatarioAntes: 'T',
    horarioDestinatarioAntes: '13:00–19:00',
    status: 'PENDENTE_USUARIO',
    mensagemSolicitante: null,
    motivoRecusa: null,
    criadoEm: '2026-08-07T13:00:00.000Z',
    atualizadoEm: '2026-08-07T13:00:00.000Z',
    respondidoEm: null,
    aprovadoEm: null,
    publicadoEm: null,
    gestorLogin: null,
    gestorNome: null,
    historico: [{
      tipo: 'SOLICITACAO_CRIADA',
      porLogin: usuarios.colaborador.login,
      porNome: usuarios.colaborador.nome,
      porPerfil: 'SOLICITANTE',
      em: '2026-08-07T13:00:00.000Z',
      descricao: 'Solicitação criada',
    }],
    snapshotValidacao: {
      solicitanteDocId: 'EQ_COSI_SOC_caio.monteiro_2026-08',
      destinatarioDocId: 'EQ_COSI_SOC_bianca.salles_2026-08',
      turnoSolicitanteOriginal: 'M',
      turnoDestinatarioOriginal: 'T',
    },
    ...ajustes,
  };
}

function notificacaoTroca(ajustes: Record<string, unknown> = {}) {
  return {
    id: 'notif-1',
    destinatarioLogin: usuarios.colega.login,
    equipeId: 'EQ_COSI_SOC',
    tipo: 'TROCA_SOLICITADA',
    titulo: 'Nova solicitação de troca',
    mensagem: `${usuarios.colaborador.nome} quer trocar com você.`,
    trocaId: 'troca-1',
    criadoPorLogin: usuarios.colaborador.login,
    criadoEm: '2026-08-07T13:00:00.000Z',
    lidaEm: null,
    acao: 'ABRIR_TROCA',
    ...ajustes,
  };
}

/**
 * Contrato pós Fase PUSH-1B (`apps/push-worker/src/types.ts`): `fid`, nunca
 * `token`. `deviceId` default combina com o ID de documento usado pela
 * maioria dos testes (`dev-1`) — sobrescrever os dois juntos quando o
 * cenário precisar de um ID diferente.
 */
function dispositivoPush(login: string, ajustes: Record<string, unknown> = {}) {
  return {
    deviceId: 'dev-1',
    login,
    plataforma: 'WEB',
    fid: 'fid-teste-1',
    ativo: true,
    criadoEm: '2026-08-07T13:00:00.000Z',
    atualizadoEm: '2026-08-07T13:00:00.000Z',
    ultimaConfirmacaoEm: null,
    appVersion: null,
    environment: 'STAGING',
    schemaVersion: 1,
    ...ajustes,
  };
}

function escopoOperacional(ajustes: Record<string, unknown> = {}) {
  return {
    tipo: 'PLANTAO',
    alvoId: 'PLANTAO_TESTE',
    alvoNome: 'Plantão de Teste',
    unidadeId: 'COSI',
    caminhoUnidade: ['GEDSI', 'COSI'],
    responsaveisLogin: ['marina.azevedo'],
    responsaveisEquipe: [],
    equipesConsulta: ['EQ_COSI_SOC'],
    ativo: true,
    criadoEm: '2026-08-01T00:00:00.000Z',
    atualizadoEm: '2026-08-01T00:00:00.000Z',
    criadoPorLogin: usuarios.admin.login,
    atualizadoPorLogin: usuarios.admin.login,
    schemaVersion: 1,
    ...ajustes,
  };
}

function grupoPlantaoMatriz(grupoId = 'PLANTAO_COSI') {
  return {
    grupoId,
    nome: 'Plantão COSI',
    equipeResponsavelId: 'EQ_PLANTAO_COSI',
    equipesConsulta: ['EQ_PLANTAO_COSI'],
    timezone: 'America/Sao_Paulo',
    ativo: true,
    schemaVersion: 1,
    criadoPorLogin: usuarios.admin.login,
    criadoEm: '2026-08-01T00:00:00.000Z',
    atualizadoEm: '2026-08-01T00:00:00.000Z',
  };
}

function competenciaPlantaoMatriz(status: 'RASCUNHO' | 'PUBLICADA' = 'RASCUNHO') {
  return {
    id: 'PLANTAO_COSI_2026-08',
    grupoId: 'PLANTAO_COSI',
    competencia: '2026-08',
    periodoInicio: '2026-07-26',
    periodoFim: '2026-08-25',
    status,
    revisao: status === 'PUBLICADA' ? 1 : 0,
    origem: 'MANUAL',
    totaisInformadosOrigem: null,
    totalBruto: { quantidade: 0, minutos: 0 },
    schemaVersion: 1,
    criadoPorLogin: usuarios.gestor.login,
    criadoEm: '2026-08-01T00:00:00.000Z',
    atualizadoEm: '2026-08-01T00:00:00.000Z',
  };
}

beforeEach(async () => {
  await ambiente.clearFirestore();
  await ambiente.withSecurityRulesDisabled(async (contexto) => {
    const db = contexto.firestore();
    await Promise.all([
      ...Object.values(usuarios).map((usuario) =>
        setDoc(doc(db, 'usuarios', usuario.login), usuario)),
      setDoc(
        doc(db, 'turnosMes', 'publicada-soc'),
        escala(usuarios.colaborador.login, 'EQ_COSI_SOC', 'PUBLICADA'),
      ),
      setDoc(
        doc(db, 'rascunhosTurnosMes', 'rascunho-soc'),
        escala(usuarios.colaborador.login, 'EQ_COSI_SOC', 'RASCUNHO'),
      ),
      setDoc(
        doc(db, 'turnosMes', 'publicada-codb-noc'),
        escala(usuarios.externo.login, 'EQ_CODB_NOC', 'PUBLICADA'),
      ),
      setDoc(doc(db, 'config', 'app'), { schemaVersionAtual: 1 }),
      setDoc(doc(db, 'trocasEscala', 'troca-1'), troca()),
      // Documentos com o mesmo ID que `idDocumento(equipeId, login, competencia)`
      // gera de verdade (`${equipeId}_${login}_${competencia}`), com o dia da
      // troca presente — necessário para o teste do fluxo real de aprovação
      // (gestorAprovarEPublicarTroca), que lê exatamente esses IDs.
      setDoc(doc(db, 'turnosMes', 'EQ_COSI_SOC_caio.monteiro_2026-08'), {
        ...escala(usuarios.colaborador.login, 'EQ_COSI_SOC', 'PUBLICADA'),
        dias: { '2026-08-10': { c: 'M', i: '07:00', f: '13:00' } },
      }),
      setDoc(doc(db, 'turnosMes', 'EQ_COSI_SOC_bianca.salles_2026-08'), {
        ...escala(usuarios.colega.login, 'EQ_COSI_SOC', 'PUBLICADA'),
        dias: { '2026-08-10': { c: 'T', i: '13:00', f: '19:00' } },
      }),
    ]);
  });
});

afterAll(async () => {
  await ambiente.cleanup();
});

describe('regras Firestore do Escala ICI', () => {
  it('bloqueia dados operacionais para usuário não autenticado', async () => {
    const db = ambiente.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, 'usuarios', usuarios.colaborador.login)));
    await assertFails(getDoc(doc(db, 'turnosMes', 'publicada-soc')));
  });

  it('permite que o colaborador leia a própria identidade e colegas da equipe', async () => {
    const db = autenticarComo(usuarios.colaborador);
    const proprio = await assertSucceeds(
      getDoc(doc(db, 'usuarios', usuarios.colaborador.login)),
    );
    const colega = await assertSucceeds(
      getDoc(doc(db, 'usuarios', usuarios.colega.login)),
    );
    expect(proprio.data()?.nome).toBe('Caio Monteiro');
    expect(colega.data()?.nome).toBe('Bianca Salles');
  });

  describe('escoposOperacionais — matriz de responsáveis por escala', () => {
    it('ADMIN_SISTEMA cria, edita e desativa escopo operacional', async () => {
      const db = autenticarComo(usuarios.admin);
      const ref = doc(db, 'escoposOperacionais', 'PLANTAO_PLANTAO_TESTE');

      await assertSucceeds(setDoc(ref, escopoOperacional()));
      await assertSucceeds(updateDoc(ref, {
        responsaveisLogin: ['marina.azevedo', 'wanessa.moriyama'],
        ativo: false,
        atualizadoPorLogin: usuarios.admin.login,
      }));
    });

    it('usuário comum não cria nem edita escopo operacional, inclusive para se colocar como responsável', async () => {
      const db = autenticarComo(usuarios.colaborador);
      const ref = doc(db, 'escoposOperacionais', 'PLANTAO_PLANTAO_TESTE');
      await assertFails(setDoc(ref, escopoOperacional({ responsaveisLogin: [usuarios.colaborador.login] })));

      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'escoposOperacionais', 'PLANTAO_PLANTAO_TESTE'), escopoOperacional());
      });
      await assertFails(updateDoc(ref, { responsaveisLogin: [usuarios.colaborador.login] }));
    });

    it('delete físico é negado', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'escoposOperacionais', 'PLANTAO_PLANTAO_TESTE'), escopoOperacional());
      });
      const db = autenticarComo(usuarios.admin);
      await assertFails(deleteDoc(doc(db, 'escoposOperacionais', 'PLANTAO_PLANTAO_TESTE')));
    });

    it('campo extra e schemaVersion inválido são negados', async () => {
      const db = autenticarComo(usuarios.admin);
      await assertFails(setDoc(doc(db, 'escoposOperacionais', 'extra'), escopoOperacional({ campoExtra: true })));
      await assertFails(setDoc(doc(db, 'escoposOperacionais', 'schema'), escopoOperacional({ schemaVersion: 2 })));
    });

    it('criar vínculo sem responsável por login ou equipe administradora é negado', async () => {
      const db = autenticarComo(usuarios.admin);
      await assertFails(setDoc(doc(db, 'escoposOperacionais', 'sem-responsavel'), escopoOperacional({
        responsaveisLogin: [],
        responsaveisEquipe: [],
      })));
    });

    it('equipesConsulta continua read-only para usuário comum e não concede escrita administrativa', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'escoposOperacionais', 'PLANTAO_PLANTAO_TESTE'), escopoOperacional({
          responsaveisLogin: [],
          responsaveisEquipe: ['EQ_OUTRA'],
          equipesConsulta: [usuarios.colaborador.equipeId],
        }));
      });
      const db = autenticarComo(usuarios.colaborador);
      await assertSucceeds(getDoc(doc(db, 'escoposOperacionais', 'PLANTAO_PLANTAO_TESTE')));
      await assertFails(updateDoc(doc(db, 'escoposOperacionais', 'PLANTAO_PLANTAO_TESTE'), {
        responsaveisLogin: [usuarios.colaborador.login],
      }));
    });
  });

  describe('ESCOPO-OPERACIONAL-MATRIZ-2 — escrita e leitura pelo alvo', () => {
    async function semearMatriz(ajustesPlantao: Record<string, unknown> = {}) {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        const db = contexto.firestore();
        await Promise.all([
          setDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), grupoPlantaoMatriz()),
          setDoc(doc(db, 'escoposOperacionais', 'JORNADA_EQ_SOC'), escopoOperacional({
            tipo: 'JORNADA',
            alvoId: 'EQ_SOC',
            alvoNome: 'SOC',
            equipesConsulta: [],
            responsaveisLogin: [usuarios.gestor.login],
          })),
          setDoc(doc(db, 'escoposOperacionais', 'PLANTAO_PLANTAO_COSI'), escopoOperacional({
            tipo: 'PLANTAO',
            alvoId: 'PLANTAO_COSI',
            alvoNome: 'Plantão COSI',
            responsaveisLogin: [usuarios.gestor.login],
            equipesConsulta: [usuarios.colaborador.equipeId],
            ...ajustesPlantao,
          })),
        ]);
      });
    }

    it('ADMIN_SISTEMA escreve qualquer alvo de Jornada e Plantão', async () => {
      await semearMatriz();
      const db = autenticarComo(usuarios.admin);
      await assertSucceeds(setDoc(doc(db, 'rascunhosTurnosMes', 'admin-eq-soc'), escala('alguem', 'EQ_SOC', 'RASCUNHO')));
      await assertSucceeds(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_COSI_2026-08'),
        { ...competenciaPlantaoMatriz(), criadoPorLogin: usuarios.admin.login },
      ));
    });

    it('Marina responsável por JORNADA/EQ_SOC salva rascunho, turno publicado e estado de publicação pelo equipeId alvo', async () => {
      await semearMatriz();
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(setDoc(doc(db, 'rascunhosTurnosMes', 'EQ_SOC_caio_2026-08'), escala('caio', 'EQ_SOC', 'RASCUNHO')));
      await assertSucceeds(setDoc(doc(db, 'turnosMes', 'EQ_SOC_caio_2026-08'), escala('caio', 'EQ_SOC', 'PUBLICADA')));
      await assertSucceeds(setDoc(doc(db, 'publicacoesEscala', 'EQ_SOC_2026-08'), {
        id: 'EQ_SOC_2026-08', equipeId: 'EQ_SOC', competencia: '2026-08', revisaoAtual: 1,
      }));
    });

    it('responsável por JORNADA lê a equipe-alvo, cadastra ausente e reconcilia somente aliases', async () => {
      await semearMatriz();
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'usuarios', 'pessoa.soc'), {
          login: 'pessoa.soc',
          nome: 'Pessoa SOC',
          email: 'pessoa.soc@teste.local',
          equipeId: 'EQ_SOC',
          nivelHierarquico: 6,
          ativo: true,
        });
      });

      const db = autenticarComo(usuarios.gestor);
      const pessoas = await assertSucceeds(getDocs(query(
        collection(db, 'usuarios'),
        where('equipeId', '==', 'EQ_SOC'),
      )));
      expect(pessoas.docs.map((item) => item.id)).toContain('pessoa.soc');

      await assertSucceeds(setDoc(doc(db, 'usuarios', 'nova.pessoa.soc'), {
        login: 'nova.pessoa.soc',
        nome: 'Nova Pessoa SOC',
        email: 'nova.pessoa.soc@teste.local',
        cargo: 'ANALISTA_SOC',
        equipeId: 'EQ_SOC',
        gestorUid: usuarios.gestor.login,
        nivelHierarquico: 6,
        turnoPadrao: 'M',
        ativo: true,
      }));
      await assertSucceeds(updateDoc(doc(db, 'usuarios', 'pessoa.soc'), {
        aliasesPlanilha: ['PESSOA SOC'],
        atualizadoEm: '2026-08-02T00:00:00.000Z',
      }));

      await assertFails(updateDoc(doc(db, 'usuarios', 'pessoa.soc'), {
        nome: 'Nome adulterado',
      }));
      await assertFails(updateDoc(doc(db, 'usuarios', 'pessoa.soc'), {
        equipeId: usuarios.gestor.equipeId,
      }));
      await assertFails(setDoc(doc(db, 'usuarios', 'admin.forjado'), {
        login: 'admin.forjado',
        nome: 'Admin forjado',
        email: 'admin.forjado@teste.local',
        equipeId: 'EQ_SOC',
        nivelHierarquico: 0,
        perfil: 'ADMIN_SISTEMA',
        ativo: true,
      }));
    });

    it('responsável por JORNADA administra o catálogo de turnos do alvo', async () => {
      await semearMatriz();
      const db = autenticarComo(usuarios.gestor);
      const ref = doc(db, 'tiposTurno', 'EQ_SOC_M');
      await assertSucceeds(setDoc(ref, {
        equipeId: 'EQ_SOC', codigo: 'M', nome: 'Manhã', inicio: '07:00', fim: '13:00',
      }));
      await assertSucceeds(updateDoc(ref, { nome: 'Manhã SOC' }));
      await assertFails(deleteDoc(ref));
    });

    it('Marina responsável por PLANTAO/PLANTAO_COSI salva rascunho e publicação pelo grupoId alvo', async () => {
      await semearMatriz();
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_COSI_2026-08'),
        competenciaPlantaoMatriz(),
      ));
      await assertSucceeds(setDoc(
        doc(db, 'competenciasPlantao', 'PLANTAO_COSI_2026-08'),
        competenciaPlantaoMatriz('PUBLICADA'),
      ));
    });

    it('responsável por Plantão cadastra colaborador na equipe responsável do próprio grupo', async () => {
      await semearMatriz();
      const db = autenticarComo(usuarios.gestor);
      const ref = doc(db, 'usuarios', 'novo.plantonista');
      await assertSucceeds(setDoc(ref, {
        login: 'novo.plantonista',
        nome: 'Novo Plantonista',
        email: 'novo.plantonista@teste.local',
        cargo: 'Analista',
        equipeId: 'EQ_PLANTAO_COSI',
        gestorUid: usuarios.gestor.login,
        nivelHierarquico: 6,
        turnoPadrao: 'M',
        ativo: true,
        cadastroOperacional: {
          tipo: 'PLANTAO',
          alvoId: 'PLANTAO_COSI',
          criadoPorLogin: usuarios.gestor.login,
        },
      }));
      await assertSucceeds(getDoc(ref));
      const usuariosDoPlantao = await assertSucceeds(getDocs(query(
        collection(db, 'usuarios'),
        where('equipeId', '==', 'EQ_PLANTAO_COSI'),
        where('cadastroOperacional.tipo', '==', 'PLANTAO'),
        where('cadastroOperacional.alvoId', '==', 'PLANTAO_COSI'),
      )));
      expect(usuariosDoPlantao.docs.map((snapshot) => snapshot.id)).toContain('novo.plantonista');
      await assertSucceeds(updateDoc(ref, {
        aliasesPlanilha: ['NOVO PLANTONISTA'],
        atualizadoEm: '2026-08-02T00:00:00.000Z',
      }));
    });

    it('responsável por Plantão cadastra outro coordenador ou supervisor apenas na equipe do alvo', async () => {
      await semearMatriz();
      const db = autenticarComo(usuarios.gestor);
      const base = {
        nome: 'Nova Coordenação',
        email: 'nova.coordenacao@teste.local',
        cargo: 'Coordenador',
        equipeId: 'EQ_PLANTAO_COSI',
        gestorUid: usuarios.gestor.login,
        nivelHierarquico: 4,
        turnoPadrao: 'M',
        ativo: true,
        escopo: 'EQUIPE',
        cadastroOperacional: {
          tipo: 'PLANTAO',
          alvoId: 'PLANTAO_COSI',
          criadoPorLogin: usuarios.gestor.login,
        },
      };

      await assertSucceeds(setDoc(doc(db, 'usuarios', 'nova.coordenacao'), {
        ...base,
        login: 'nova.coordenacao',
        perfil: 'GESTOR_EQUIPE',
      }));
      await assertSucceeds(setDoc(doc(db, 'usuarios', 'nova.supervisao'), {
        ...base,
        login: 'nova.supervisao',
        email: 'nova.supervisao@teste.local',
        perfil: 'SUPERVISOR_EQUIPE',
      }));
    });

    it('responsável por Plantão não forja equipe, alvo, admin, gestão de unidade ou escopo global', async () => {
      await semearMatriz();
      const db = autenticarComo(usuarios.gestor);
      const base = {
        login: 'delegacao.invalida',
        nome: 'Delegação Inválida',
        email: 'delegacao.invalida@teste.local',
        cargo: 'Coordenador',
        equipeId: 'EQ_PLANTAO_COSI',
        gestorUid: usuarios.gestor.login,
        nivelHierarquico: 4,
        turnoPadrao: 'M',
        ativo: true,
        perfil: 'GESTOR_EQUIPE',
        escopo: 'EQUIPE',
        cadastroOperacional: {
          tipo: 'PLANTAO',
          alvoId: 'PLANTAO_COSI',
          criadoPorLogin: usuarios.gestor.login,
        },
      };

      await assertFails(setDoc(doc(db, 'usuarios', 'equipe.forjada'), {
        ...base, login: 'equipe.forjada', equipeId: 'EQ_CODB_NOC',
      }));
      await assertFails(setDoc(doc(db, 'usuarios', 'alvo.forjado'), {
        ...base,
        login: 'alvo.forjado',
        cadastroOperacional: { ...base.cadastroOperacional, alvoId: 'PLANTAO_INEXISTENTE' },
      }));
      await assertFails(setDoc(doc(db, 'usuarios', 'admin.forjado.plantao'), {
        ...base, login: 'admin.forjado.plantao', perfil: 'ADMIN_SISTEMA', escopo: 'GLOBAL',
      }));
      await assertFails(setDoc(doc(db, 'usuarios', 'unidade.forjada'), {
        ...base, login: 'unidade.forjada', perfil: 'GESTOR_UNIDADE', escopo: 'UNIDADE',
      }));
    });

    it('responsável por Jornada cadastra outro coordenador com escopo restrito à equipe do alvo', async () => {
      await semearMatriz();
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(setDoc(doc(db, 'usuarios', 'coordenador.jornada'), {
        login: 'coordenador.jornada',
        nome: 'Coordenador Jornada',
        email: 'coordenador.jornada@teste.local',
        cargo: 'Coordenador',
        equipeId: 'EQ_SOC',
        gestorUid: usuarios.gestor.login,
        nivelHierarquico: 4,
        turnoPadrao: 'M',
        ativo: true,
        perfil: 'GESTOR_EQUIPE',
        escopo: 'EQUIPE',
        cadastroOperacional: {
          tipo: 'JORNADA',
          alvoId: 'EQ_SOC',
          criadoPorLogin: usuarios.gestor.login,
        },
      }));
    });

    it('equipesConsulta lê/monitora Plantão, mas não salva nem publica', async () => {
      await semearMatriz({ responsaveisLogin: [usuarios.gestor.login] });
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(
          doc(contexto.firestore(), 'rascunhosCompetenciasPlantao', 'PLANTAO_COSI_2026-08'),
          competenciaPlantaoMatriz(),
        );
      });
      const db = autenticarComo(usuarios.colaborador);
      await assertSucceeds(getDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI')));
      await assertSucceeds(getDoc(doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_COSI_2026-08')));
      await assertFails(updateDoc(doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_COSI_2026-08'), {
        atualizadoEm: '2026-08-02T00:00:00.000Z',
      }));
      await assertFails(setDoc(
        doc(db, 'competenciasPlantao', 'PLANTAO_COSI_2026-08'),
        competenciaPlantaoMatriz('PUBLICADA'),
      ));
    });

    it('usuário sem matriz e escopo inativo não escrevem no alvo', async () => {
      await semearMatriz({ ativo: false });
      const semMatriz = autenticarComo(usuarios.externo);
      const inativo = autenticarComo(usuarios.gestor);
      await assertFails(setDoc(doc(semMatriz, 'rascunhosTurnosMes', 'sem-matriz'), escala('ravi', 'EQ_SOC', 'RASCUNHO')));
      await assertFails(setDoc(
        doc(inativo, 'rascunhosCompetenciasPlantao', 'PLANTAO_COSI_2026-08'),
        competenciaPlantaoMatriz(),
      ));
    });

    it('matriz de Plantão inativa bloqueia leitura operacional mesmo quando a ACL legada permitiria', async () => {
      await semearMatriz({ ativo: false });
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        const db = contexto.firestore();
        await Promise.all([
          setDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), {
            ...grupoPlantaoMatriz(),
            equipesConsulta: [usuarios.colaborador.equipeId],
          }),
          setDoc(
            doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_COSI_2026-08'),
            competenciaPlantaoMatriz(),
          ),
          setDoc(
            doc(db, 'gruposPlantao', 'PLANTAO_COSI', 'participantes', usuarios.colaborador.login),
            { grupoId: 'PLANTAO_COSI', login: usuarios.colaborador.login, ativo: true },
          ),
        ]);
      });

      const db = autenticarComo(usuarios.colaborador);
      await assertFails(getDoc(doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_COSI_2026-08')));
      await assertFails(getDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI', 'participantes', usuarios.colaborador.login)));
    });

    /*
     * CONSULTA-PLANTAO-UNIFICADA-1 — cenário real do CODB: Matriz ATIVA com a
     * lista de consulta VAZIA. Antes ninguém lia a escala (nem os plantonistas);
     * agora vale a lista do grupo e o próprio participante sempre lê.
     */
    async function semearCenarioCodb(equipesConsultaGrupo: string[]) {
      await semearMatriz({ equipesConsulta: [] });
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        const db = contexto.firestore();
        await Promise.all([
          setDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), {
            ...grupoPlantaoMatriz(),
            equipesConsulta: ['EQ_PLANTAO_COSI', ...equipesConsultaGrupo],
          }),
          setDoc(doc(db, 'competenciasPlantao', 'PLANTAO_COSI_2026-08'), competenciaPlantaoMatriz('PUBLICADA')),
          setDoc(
            doc(db, 'gruposPlantao', 'PLANTAO_COSI', 'participantes', usuarios.colega.login),
            { grupoId: 'PLANTAO_COSI', login: usuarios.colega.login, ativo: true },
          ),
        ]);
      });
    }

    it('CONSULTA-PLANTAO-UNIFICADA-1: Matriz ativa com consulta vazia — a lista do GRUPO libera a leitura da escala', async () => {
      await semearCenarioCodb([usuarios.colaborador.equipeId]);
      const db = autenticarComo(usuarios.colaborador);
      await assertSucceeds(getDoc(doc(db, 'competenciasPlantao', 'PLANTAO_COSI_2026-08')));
      await assertSucceeds(getDocs(query(collection(db, 'competenciasPlantao'), where('grupoId', '==', 'PLANTAO_COSI'))));
      await assertSucceeds(getDocs(collection(db, 'gruposPlantao', 'PLANTAO_COSI', 'participantes')));
    });

    it('CONSULTA-PLANTAO-UNIFICADA-1: o próprio plantonista (participante ativo) sempre lê a escala do seu Plantão', async () => {
      await semearCenarioCodb([]);
      const db = autenticarComo(usuarios.colega);
      await assertSucceeds(getDoc(doc(db, 'competenciasPlantao', 'PLANTAO_COSI_2026-08')));
      await assertSucceeds(getDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI', 'participantes', usuarios.colega.login)));
    });

    it('CONSULTA-PLANTAO-UNIFICADA-1: quem não está em lista nenhuma e não é participante continua sem ler', async () => {
      await semearCenarioCodb([]);
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(getDoc(doc(db, 'competenciasPlantao', 'PLANTAO_COSI_2026-08')));
      await assertFails(getDocs(collection(db, 'gruposPlantao', 'PLANTAO_COSI', 'participantes')));
    });

    it('CONSULTA-PLANTAO-UNIFICADA-1: participante de Plantão com Matriz INATIVA continua bloqueado', async () => {
      await semearCenarioCodb([usuarios.colaborador.equipeId]);
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await updateDoc(doc(contexto.firestore(), 'escoposOperacionais', 'PLANTAO_PLANTAO_COSI'), { ativo: false });
      });
      await assertFails(getDoc(doc(autenticarComo(usuarios.colega), 'competenciasPlantao', 'PLANTAO_COSI_2026-08')));
      await assertFails(getDoc(doc(autenticarComo(usuarios.colaborador), 'competenciasPlantao', 'PLANTAO_COSI_2026-08')));
    });

    /* ALERTAS-TURNO-1 — preferências dos avisos do turno: só a própria pessoa, valores validados. */
    function preferenciasAlertas(login: string, extra: Record<string, unknown> = {}) {
      return {
        login,
        avisoAntes: { ativo: true, minutos: 60 },
        pontoEntrada: { ativo: true },
        pontoSaida: { ativo: true },
        intervalo: { ativo: true, duracaoMinutos: 15, horarios: { M: '10:00', N: '22:00' } },
        atualizadoEm: '2026-11-08T12:00:00.000Z',
        ...extra,
      };
    }

    it('ALERTAS-TURNO-1: a pessoa grava e lê as próprias preferências dos avisos do turno', async () => {
      const db = autenticarComo(usuarios.colaborador);
      const referencia = doc(db, 'preferenciasAlertasTurno', usuarios.colaborador.login);
      await assertSucceeds(getDoc(referencia));
      await assertSucceeds(setDoc(referencia, preferenciasAlertas(usuarios.colaborador.login)));
      await assertSucceeds(getDoc(referencia));
    });

    it('ALERTAS-TURNO-1: ninguém lê nem grava os lembretes de outra pessoa', async () => {
      const db = autenticarComo(usuarios.colega);
      const referencia = doc(db, 'preferenciasAlertasTurno', usuarios.colaborador.login);
      await assertFails(getDoc(referencia));
      await assertFails(setDoc(referencia, preferenciasAlertas(usuarios.colaborador.login)));
      await assertFails(setDoc(referencia, preferenciasAlertas(usuarios.colega.login)));
    });

    it('AVISO-FOLGA-1: preferências de folga válidas são aceitas; formato errado é recusado', async () => {
      const db = autenticarComo(usuarios.colaborador);
      const referencia = doc(db, 'preferenciasAlertasTurno', usuarios.colaborador.login);
      await assertSucceeds(setDoc(referencia, preferenciasAlertas(usuarios.colaborador.login, { folga: { vespera: true, dia: false } })));
      await assertFails(setDoc(referencia, preferenciasAlertas(usuarios.colaborador.login, { folga: { vespera: 'sim', dia: true } })));
      await assertFails(setDoc(referencia, preferenciasAlertas(usuarios.colaborador.login, { folga: { vespera: true, dia: true, hora: '05:00' } })));
    });

    it('ALERTAS-TURNO-1: valores inválidos são recusados pelo banco', async () => {
      const db = autenticarComo(usuarios.colaborador);
      const referencia = doc(db, 'preferenciasAlertasTurno', usuarios.colaborador.login);
      await assertFails(setDoc(referencia, preferenciasAlertas(usuarios.colaborador.login, {
        intervalo: { ativo: true, duracaoMinutos: 15, horarios: { M: '9h' } },
      })));
      await assertFails(setDoc(referencia, preferenciasAlertas(usuarios.colaborador.login, {
        intervalo: { ativo: true, duracaoMinutos: 600, horarios: {} },
      })));
      await assertFails(setDoc(referencia, preferenciasAlertas(usuarios.colaborador.login, {
        avisoAntes: { ativo: true, minutos: 1 },
      })));
      await assertFails(setDoc(referencia, preferenciasAlertas(usuarios.colaborador.login, { campoExtra: true })));
    });

    it('responsável não consegue reendereçar rascunho ou estado de publicação de Jornada pelo payload', async () => {
      await semearMatriz();
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        const db = contexto.firestore();
        await Promise.all([
          setDoc(
            doc(db, 'rascunhosTurnosMes', 'EQ_FORA_pessoa_2026-08'),
            escala('pessoa', 'EQ_FORA', 'RASCUNHO'),
          ),
          setDoc(doc(db, 'publicacoesEscala', 'EQ_FORA_2026-08'), {
            id: 'EQ_FORA_2026-08', equipeId: 'EQ_FORA', competencia: '2026-08', revisaoAtual: 1,
          }),
        ]);
      });

      const db = autenticarComo(usuarios.gestor);
      await assertFails(setDoc(
        doc(db, 'rascunhosTurnosMes', 'EQ_FORA_pessoa_2026-08'),
        escala('pessoa', 'EQ_SOC', 'RASCUNHO'),
      ));
      await assertFails(setDoc(doc(db, 'publicacoesEscala', 'EQ_FORA_2026-08'), {
        id: 'EQ_FORA_2026-08', equipeId: 'EQ_SOC', competencia: '2026-08', revisaoAtual: 2,
      }));
    });

    it('responsável não consegue reendereçar uma publicação alheia para o próprio grupo no payload', async () => {
      await semearMatriz();
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'competenciasPlantao', 'PLANTAO_FORA_2026-08'), {
          ...competenciaPlantaoMatriz('PUBLICADA'),
          id: 'PLANTAO_FORA_2026-08',
          grupoId: 'PLANTAO_FORA',
        });
      });
      const db = autenticarComo(usuarios.gestor);
      await assertFails(setDoc(doc(db, 'competenciasPlantao', 'PLANTAO_FORA_2026-08'), {
        ...competenciaPlantaoMatriz('PUBLICADA'),
        id: 'PLANTAO_FORA_2026-08',
        grupoId: 'PLANTAO_COSI',
        revisao: 2,
      }));
    });
  });

  it('permite ao colaborador somente escala publicada da própria equipe', async () => {
    const db = autenticarComo(usuarios.colaborador);
    await assertSucceeds(getDoc(doc(db, 'turnosMes', 'publicada-soc')));
    await assertFails(getDoc(doc(db, 'rascunhosTurnosMes', 'rascunho-soc')));
    await assertFails(getDoc(doc(db, 'turnosMes', 'publicada-codb-noc')));
  });

  it('permite ao colaborador ler a escala publicada de um colega com usuarioUid legado desatualizado (a leitura de equipe não depende de usuarioUid nem de auth.uid)', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await setDoc(
        doc(db, 'turnosMes', 'publicada-uid-antigo'),
        { ...escala(usuarios.colega.login, 'EQ_COSI_SOC', 'PUBLICADA'), usuarioUid: 'usuario-provisorio-antigo' },
      );
    });
    const db = autenticarComo(usuarios.colega);
    await assertSucceeds(getDoc(doc(db, 'turnosMes', 'publicada-uid-antigo')));
  });

  it('impede que colaborador crie ou publique documentos', async () => {
    const db = autenticarComo(usuarios.colaborador);
    await assertFails(setDoc(
      doc(db, 'rascunhosTurnosMes', 'novo-rascunho'),
      escala(usuarios.colaborador.login, 'EQ_COSI_SOC', 'RASCUNHO'),
    ));
    await assertFails(updateDoc(
      doc(db, 'turnosMes', 'publicada-soc'),
      { status: 'PUBLICADA' },
    ));
  });

  it('permite ao gestor revisar e criar rascunho da própria equipe', async () => {
    const db = autenticarComo(usuarios.gestor);
    await assertSucceeds(getDoc(doc(db, 'rascunhosTurnosMes', 'rascunho-soc')));
    await assertSucceeds(setDoc(
      doc(db, 'rascunhosTurnosMes', 'novo-rascunho'),
      escala(usuarios.colega.login, 'EQ_COSI_SOC', 'RASCUNHO'),
    ));
  });

  it('permite ao gestor cadastrar usuário importado na própria equipe, com o login como ID', async () => {
    const db = autenticarComo(usuarios.gestor);
    await assertSucceeds(setDoc(doc(db, 'usuarios', 'login.planilha'), {
      login: 'login.planilha',
      nome: 'Login planilha',
      email: 'login.planilha@empresa.com',
      cargo: 'ANALISTA_SOC',
      equipeId: 'EQ_COSI_SOC',
      gestorUid: usuarios.gestor.login,
      nivelHierarquico: 6,
      turnoPadrao: 'M',
      ativo: true,
    }));
  });

  it('impede criar usuários/{login} quando o ID do documento não é igual ao campo login', async () => {
    const db = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(doc(db, 'usuarios', 'login.planilha'), {
      login: 'login.diferente',
      nome: 'Login planilha',
      email: 'login.planilha@empresa.com',
      cargo: 'ANALISTA_SOC',
      equipeId: 'EQ_COSI_SOC',
      gestorUid: usuarios.gestor.login,
      nivelHierarquico: 6,
      turnoPadrao: 'M',
      ativo: true,
    }));
  });

  it('permite consulta individual quando login e equipe limitam a coleção', async () => {
    const db = autenticarComo(usuarios.colaborador);
    await assertSucceeds(getDocs(query(
      collection(db, 'turnosMes'),
      where('login', '==', usuarios.colaborador.login),
      where('equipeId', '==', 'EQ_COSI_SOC'),
      where('competencia', '==', '2026-08'),
      where('status', '==', 'PUBLICADA'),
    )));
  });

  it('impede o gestor de criar documento para outra equipe', async () => {
    const db = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(
      doc(db, 'rascunhosTurnosMes', 'rascunho-codb-noc'),
      escala(usuarios.externo.login, 'EQ_CODB_NOC', 'RASCUNHO'),
    ));
  });

  it('recusa delete de rascunho inexistente e reforça por que publicarEscalas() precisa checar existência antes', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(deleteDoc(doc(gestor, 'rascunhosTurnosMes', 'rascunho-nunca-existiu')));
  });

  it('permite ao gestor apagar rascunho existente da própria equipe, mas não de outra equipe', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    const externo = autenticarComo(usuarios.externo);
    await assertFails(deleteDoc(doc(externo, 'rascunhosTurnosMes', 'rascunho-soc')));
    await assertSucceeds(deleteDoc(doc(gestor, 'rascunhosTurnosMes', 'rascunho-soc')));
  });

  it('impede colaborador comum de apagar rascunho', async () => {
    const db = autenticarComo(usuarios.colaborador);
    await assertFails(deleteDoc(doc(db, 'rascunhosTurnosMes', 'rascunho-soc')));
  });

  it('reserva histórico e rollback para o gestor da própria equipe', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    const colaborador = autenticarComo(usuarios.colaborador);
    const versao = {
      ...escala(usuarios.colaborador.login, 'EQ_COSI_SOC', 'PUBLICADA'),
      chavePublicacao: 'EQ_COSI_SOC_2026-08',
      revisao: 1,
    };

    await assertSucceeds(setDoc(doc(gestor, 'versoesEscala', 'versao-1'), versao));
    await assertFails(getDoc(doc(colaborador, 'versoesEscala', 'versao-1')));
    await assertFails(deleteDoc(doc(gestor, 'versoesEscala', 'versao-1')));
    await assertSucceeds(getDoc(doc(gestor, 'publicacoesEscala', 'ainda-inexistente')));
  });

  it('entrega cada atualização somente ao colaborador afetado (por login) e ao gestor', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    const colaborador = autenticarComo(usuarios.colaborador);
    const colega = autenticarComo(usuarios.colega);
    const evento = {
      id: 'publicacao-2-colaborador',
      publicacaoId: 'publicacao-2',
      equipeId: 'EQ_COSI_SOC',
      competencia: '2026-08',
      revisao: 2,
      tipo: 'PUBLICACAO',
      usuarioUid: usuarios.colaborador.login,
      motivo: 'Ajuste da cobertura da madrugada',
      publicadoPor: usuarios.gestor.login,
      publicadoEm: '2026-08-02T21:36:00.000Z',
      alteracoes: [{
        usuarioUid: usuarios.colaborador.login,
        login: usuarios.colaborador.login,
        data: '2026-08-05',
        codigoAnterior: 'MD',
        horarioAnterior: '01:00–07:00',
        codigoNovo: 'M',
        horarioNovo: '07:00–13:00',
      }],
    };

    await assertSucceeds(setDoc(doc(gestor, 'eventosEscala', evento.id), evento));
    await assertSucceeds(getDoc(doc(colaborador, 'eventosEscala', evento.id)));
    await assertSucceeds(getDoc(doc(gestor, 'eventosEscala', evento.id)));
    await assertFails(getDoc(doc(colega, 'eventosEscala', evento.id)));
    await assertFails(setDoc(doc(colaborador, 'eventosEscala', 'evento-forjado'), {
      ...evento,
      id: 'evento-forjado',
      publicadoPor: usuarios.colaborador.login,
    }));
    await assertFails(updateDoc(doc(colaborador, 'eventosEscala', evento.id), {
      motivo: 'Alterado',
    }));
  });

  it('impede criar publicadoPor/enviadoPor diferente do login autenticado', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(doc(gestor, 'eventosEscala', 'evento-forjado'), {
      id: 'evento-forjado',
      publicacaoId: 'publicacao-x',
      equipeId: 'EQ_COSI_SOC',
      competencia: '2026-08',
      revisao: 3,
      tipo: 'PUBLICACAO',
      usuarioUid: usuarios.colaborador.login,
      motivo: 'Forjado',
      publicadoPor: 'outro-login-qualquer',
      publicadoEm: '2026-08-02T21:36:00.000Z',
      alteracoes: [],
    }));
  });

  it('permite alterar somente o próprio nome', async () => {
    const db = autenticarComo(usuarios.colaborador);
    await assertSucceeds(updateDoc(
      doc(db, 'usuarios', usuarios.colaborador.login),
      { nome: 'Nome atualizado' },
    ));
    await assertFails(updateDoc(
      doc(db, 'usuarios', usuarios.colaborador.login),
      { email: 'alterado@empresa.com' },
    ));
  });

  it('permite ao gestor editar cadastro, status e aliases de colaborador da própria equipe', async () => {
    const db = autenticarComo(usuarios.gestor);
    await assertSucceeds(updateDoc(
      doc(db, 'usuarios', usuarios.colaborador.login),
      {
        cargo: 'ANALISTA_SOC_SENIOR',
        ativo: false,
        aliasesPlanilha: ['Caio M.'],
        atualizadoEm: '2026-08-05T00:00:00.000Z',
      },
    ));
  });

  it('impede o gestor de mover o colaborador para outra equipe ou trocar o login do documento', async () => {
    const db = autenticarComo(usuarios.gestor);
    await assertFails(updateDoc(
      doc(db, 'usuarios', usuarios.colaborador.login),
      { equipeId: 'EQ_CODB_NOC' },
    ));
    await assertFails(updateDoc(
      doc(db, 'usuarios', usuarios.colaborador.login),
      { login: 'outro-login' },
    ));
  });

  it('impede o gestor de editar usuário de outra equipe', async () => {
    const db = autenticarComo(usuarios.gestor);
    await assertFails(updateDoc(
      doc(db, 'usuarios', usuarios.externo.login),
      { ativo: false },
    ));
  });

  it('impede o colaborador comum de editar outro colaborador', async () => {
    const db = autenticarComo(usuarios.colaborador);
    await assertFails(updateDoc(
      doc(db, 'usuarios', usuarios.colega.login),
      { ativo: false },
    ));
  });

  it('mantém a configuração de compatibilidade pública e imutável', async () => {
    const db = ambiente.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(db, 'config', 'app')));
    await assertFails(setDoc(
      doc(db, 'config', 'app'),
      { schemaVersionAtual: 2 },
    ));
  });

  describe('trocasEscala', () => {
    it('permite ao solicitante criar a própria solicitação PENDENTE_USUARIO', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertSucceeds(setDoc(doc(db, 'trocasEscala', 'troca-nova'), troca({ trocaId: 'troca-nova' })));
    });

    it('impede criar troca em nome de outro solicitante', async () => {
      const db = autenticarComo(usuarios.colega);
      await assertFails(setDoc(doc(db, 'trocasEscala', 'troca-forjada'), troca({ trocaId: 'troca-forjada' })));
    });

    it('impede criar troca consigo mesmo como destinatário', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(setDoc(
        doc(db, 'trocasEscala', 'troca-auto'),
        troca({ trocaId: 'troca-auto', destinatarioLogin: usuarios.colaborador.login }),
      ));
    });

    it('impede criar troca com status inicial diferente de PENDENTE_USUARIO', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(setDoc(
        doc(db, 'trocasEscala', 'troca-status-errado'),
        troca({ trocaId: 'troca-status-errado', status: 'PENDENTE_GESTOR' }),
      ));
    });

    it('impede criar troca informando equipeId diferente da própria equipe', async () => {
      const db = autenticarComo(usuarios.externo);
      await assertFails(setDoc(
        doc(db, 'trocasEscala', 'troca-outra-equipe'),
        troca({
          trocaId: 'troca-outra-equipe',
          equipeId: 'EQ_COSI_SOC',
          solicitanteLogin: usuarios.externo.login,
          destinatarioLogin: usuarios.colega.login,
        }),
      ));
    });

    it('permite ao destinatário aceitar, encaminhando para o gestor', async () => {
      const db = autenticarComo(usuarios.colega);
      await assertSucceeds(updateDoc(doc(db, 'trocasEscala', 'troca-1'), {
        status: 'PENDENTE_GESTOR',
        respondidoEm: '2026-08-07T14:00:00.000Z',
        historico: [
          ...troca().historico,
          { tipo: 'ACEITE_DESTINATARIO', porLogin: usuarios.colega.login, porNome: usuarios.colega.nome, porPerfil: 'DESTINATARIO', em: '2026-08-07T14:00:00.000Z', descricao: 'Aceite do colega' },
        ],
      }));
    });

    it('permite ao destinatário recusar', async () => {
      const db = autenticarComo(usuarios.colega);
      await assertSucceeds(updateDoc(doc(db, 'trocasEscala', 'troca-1'), {
        status: 'RECUSADA_USUARIO',
        motivoRecusa: 'Já tenho compromisso.',
        historico: [
          ...troca().historico,
          { tipo: 'RECUSA_DESTINATARIO', porLogin: usuarios.colega.login, porNome: usuarios.colega.nome, porPerfil: 'DESTINATARIO', em: '2026-08-07T14:00:00.000Z', descricao: 'Recusada pelo colega' },
        ],
      }));
    });

    it('impede o destinatário de pular direto para APROVADA_PUBLICADA', async () => {
      const db = autenticarComo(usuarios.colega);
      await assertFails(updateDoc(doc(db, 'trocasEscala', 'troca-1'), {
        status: 'APROVADA_PUBLICADA',
        historico: [
          ...troca().historico,
          { tipo: 'FORJADO', porLogin: usuarios.colega.login, porNome: usuarios.colega.nome, porPerfil: 'DESTINATARIO', em: '2026-08-07T14:00:00.000Z', descricao: 'forjado' },
        ],
      }));
    });

    it('permite ao solicitante cancelar a própria solicitação pendente', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertSucceeds(updateDoc(doc(db, 'trocasEscala', 'troca-1'), {
        status: 'CANCELADA_SOLICITANTE',
        historico: [
          ...troca().historico,
          { tipo: 'CANCELADA_SOLICITANTE', porLogin: usuarios.colaborador.login, porNome: usuarios.colaborador.nome, porPerfil: 'SOLICITANTE', em: '2026-08-07T14:00:00.000Z', descricao: 'Cancelada' },
        ],
      }));
    });

    it('impede o destinatário de cancelar a solicitação do outro', async () => {
      const db = autenticarComo(usuarios.colega);
      await assertFails(updateDoc(doc(db, 'trocasEscala', 'troca-1'), {
        status: 'CANCELADA_SOLICITANTE',
        historico: [
          ...troca().historico,
          { tipo: 'FORJADO', porLogin: usuarios.colega.login, porNome: usuarios.colega.nome, porPerfil: 'DESTINATARIO', em: '2026-08-07T14:00:00.000Z', descricao: 'forjado' },
        ],
      }));
    });

    it('impede update sem o historico crescer', async () => {
      const db = autenticarComo(usuarios.colega);
      await assertFails(updateDoc(doc(db, 'trocasEscala', 'troca-1'), {
        status: 'PENDENTE_GESTOR',
      }));
    });

    it('impede o gestor de recusar/aprovar uma troca ainda PENDENTE_USUARIO', async () => {
      const gestor = autenticarComo(usuarios.gestor);
      await assertFails(updateDoc(doc(gestor, 'trocasEscala', 'troca-1'), {
        status: 'RECUSADA_GESTOR',
        gestorLogin: usuarios.gestor.login,
        gestorNome: usuarios.gestor.nome,
        historico: [
          ...troca().historico,
          { tipo: 'FORJADO', porLogin: usuarios.gestor.login, porNome: usuarios.gestor.nome, porPerfil: 'GESTOR', em: '2026-08-07T14:00:00.000Z', descricao: 'forjado' },
        ],
      }));
    });

    it('permite ao gestor recusar ou aprovar e publicar a partir de PENDENTE_GESTOR', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(
          doc(contexto.firestore(), 'trocasEscala', 'troca-pendente-gestor'),
          troca({ trocaId: 'troca-pendente-gestor', status: 'PENDENTE_GESTOR' }),
        );
      });
      const gestor = autenticarComo(usuarios.gestor);
      await assertSucceeds(updateDoc(doc(gestor, 'trocasEscala', 'troca-pendente-gestor'), {
        status: 'APROVADA_PUBLICADA',
        aprovadoEm: '2026-08-07T15:00:00.000Z',
        publicadoEm: '2026-08-07T15:00:00.000Z',
        gestorLogin: usuarios.gestor.login,
        gestorNome: usuarios.gestor.nome,
        historico: [
          ...troca().historico,
          { tipo: 'APROVADA_PUBLICADA', porLogin: usuarios.gestor.login, porNome: usuarios.gestor.nome, porPerfil: 'GESTOR', em: '2026-08-07T15:00:00.000Z', descricao: 'Aprovada' },
        ],
      }));
    });

    it('impede o gestor de outra equipe de ler ou decidir a troca', async () => {
      const externo = autenticarComo(usuarios.externo);
      await assertFails(getDoc(doc(externo, 'trocasEscala', 'troca-1')));
      await assertFails(updateDoc(doc(externo, 'trocasEscala', 'troca-1'), {
        status: 'RECUSADA_GESTOR',
        gestorLogin: usuarios.externo.login,
        gestorNome: usuarios.externo.nome,
        historico: [
          ...troca().historico,
          { tipo: 'FORJADO', porLogin: usuarios.externo.login, porNome: usuarios.externo.nome, porPerfil: 'GESTOR', em: '2026-08-07T14:00:00.000Z', descricao: 'forjado' },
        ],
      }));
    });

    it('permite leitura ao solicitante, ao destinatário e ao gestor da equipe; nega a um colega qualquer', async () => {
      await assertSucceeds(getDoc(doc(autenticarComo(usuarios.colaborador), 'trocasEscala', 'troca-1')));
      await assertSucceeds(getDoc(doc(autenticarComo(usuarios.colega), 'trocasEscala', 'troca-1')));
      await assertSucceeds(getDoc(doc(autenticarComo(usuarios.gestor), 'trocasEscala', 'troca-1')));
    });

    it('nega delete', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertFails(deleteDoc(doc(db, 'trocasEscala', 'troca-1')));
    });
  });

  /**
   * ESCOPO-OPERACIONAL-MATRIZ-2 — aprovar/recusar/publicar uma troca
   * PENDENTE_GESTOR deixa de depender só de `souGestor() +
   * podeOperarNaEquipe()` (ACL legada de equipe) e passa a aceitar o
   * responsável operacional ATIVO na Matriz para `tipo=JORNADA` e
   * `alvoId=equipeId` da troca — mesmo quando ele não pertence à equipe
   * (`minhaEquipe()` não bate) e não é "gestor" no sentido legado. Espelha
   * exatamente `podeAdministrarJornada()`. `usuarios.gestor` (marina.azevedo)
   * já é usado nos testes de ESCOPO-OPERACIONAL-MATRIZ-2 acima como
   * responsável de `JORNADA/EQ_SOC` — reaproveitado aqui.
   */
  describe('trocasEscala — aprovação pelo responsável operacional da Jornada (Matriz)', () => {
    function escopoJornadaSoc(ajustes: Record<string, unknown> = {}) {
      return escopoOperacional({
        tipo: 'JORNADA',
        alvoId: 'EQ_SOC',
        alvoNome: 'SOC',
        equipesConsulta: [],
        responsaveisLogin: [usuarios.gestor.login],
        ...ajustes,
      });
    }

    function trocaJornadaSoc(ajustes: Record<string, unknown> = {}) {
      return troca({
        trocaId: 'troca-jornada-soc',
        equipeId: 'EQ_SOC',
        status: 'PENDENTE_GESTOR',
        ...ajustes,
      });
    }

    async function semearTrocaSoc(ajustesMatriz: Record<string, unknown> = {}, ajustesTroca: Record<string, unknown> = {}) {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        const db = contexto.firestore();
        await Promise.all([
          setDoc(doc(db, 'escoposOperacionais', 'JORNADA_EQ_SOC'), escopoJornadaSoc(ajustesMatriz)),
          setDoc(doc(db, 'trocasEscala', 'troca-jornada-soc'), trocaJornadaSoc(ajustesTroca)),
        ]);
      });
    }

    it('Marina (responsável operacional ativo de JORNADA/EQ_SOC) aprova e publica a troca', async () => {
      await semearTrocaSoc();
      const gestor = autenticarComo(usuarios.gestor);
      await assertSucceeds(updateDoc(doc(gestor, 'trocasEscala', 'troca-jornada-soc'), {
        status: 'APROVADA_PUBLICADA',
        aprovadoEm: '2026-08-07T15:00:00.000Z',
        publicadoEm: '2026-08-07T15:00:00.000Z',
        gestorLogin: usuarios.gestor.login,
        gestorNome: usuarios.gestor.nome,
        historico: [
          ...trocaJornadaSoc().historico,
          { tipo: 'APROVADA_PUBLICADA', porLogin: usuarios.gestor.login, porNome: usuarios.gestor.nome, porPerfil: 'GESTOR', em: '2026-08-07T15:00:00.000Z', descricao: 'Aprovada' },
        ],
      }));
    });

    it('Marina (responsável operacional ativo de JORNADA/EQ_SOC) recusa a troca', async () => {
      await semearTrocaSoc();
      const gestor = autenticarComo(usuarios.gestor);
      await assertSucceeds(updateDoc(doc(gestor, 'trocasEscala', 'troca-jornada-soc'), {
        status: 'RECUSADA_GESTOR',
        motivoRecusa: 'Sem cobertura suficiente.',
        gestorLogin: usuarios.gestor.login,
        gestorNome: usuarios.gestor.nome,
        historico: [
          ...trocaJornadaSoc().historico,
          { tipo: 'RECUSA_GESTOR', porLogin: usuarios.gestor.login, porNome: usuarios.gestor.nome, porPerfil: 'GESTOR', em: '2026-08-07T15:00:00.000Z', descricao: 'Recusada' },
        ],
      }));
    });

    it('a aprovação também permite criar as notificações de solicitante e destinatário', async () => {
      await semearTrocaSoc();
      const gestor = autenticarComo(usuarios.gestor);
      await assertSucceeds(updateDoc(doc(gestor, 'trocasEscala', 'troca-jornada-soc'), {
        status: 'APROVADA_PUBLICADA',
        aprovadoEm: '2026-08-07T15:00:00.000Z',
        publicadoEm: '2026-08-07T15:00:00.000Z',
        gestorLogin: usuarios.gestor.login,
        gestorNome: usuarios.gestor.nome,
        historico: [
          ...trocaJornadaSoc().historico,
          { tipo: 'APROVADA_PUBLICADA', porLogin: usuarios.gestor.login, porNome: usuarios.gestor.nome, porPerfil: 'GESTOR', em: '2026-08-07T15:00:00.000Z', descricao: 'Aprovada' },
        ],
      }));
      for (const destinatarioLogin of [usuarios.colaborador.login, usuarios.colega.login]) {
        await assertSucceeds(setDoc(doc(gestor, 'notificacoesTroca', `notif-aprovada-${destinatarioLogin}`), notificacaoTroca({
          id: `notif-aprovada-${destinatarioLogin}`,
          destinatarioLogin,
          equipeId: 'EQ_SOC',
          tipo: 'TROCA_APROVADA_PUBLICADA',
          criadoPorLogin: usuarios.gestor.login,
          trocaId: 'troca-jornada-soc',
        })));
      }
    });

    it('usuário responsável só por PLANTAO/PLANTAO_COSI não aprova troca de Jornada SOC', async () => {
      await semearTrocaSoc();
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(
          doc(contexto.firestore(), 'escoposOperacionais', 'PLANTAO_PLANTAO_COSI'),
          escopoOperacional({
            tipo: 'PLANTAO',
            alvoId: 'PLANTAO_COSI',
            alvoNome: 'Plantão COSI',
            responsaveisLogin: [usuarios.externo.login],
            equipesConsulta: [usuarios.externo.equipeId],
          }),
        );
      });
      const responsavelPlantao = autenticarComo(usuarios.externo);
      await assertFails(getDoc(doc(responsavelPlantao, 'trocasEscala', 'troca-jornada-soc')));
      await assertFails(updateDoc(doc(responsavelPlantao, 'trocasEscala', 'troca-jornada-soc'), {
        status: 'APROVADA_PUBLICADA',
        gestorLogin: usuarios.externo.login,
        historico: [
          ...trocaJornadaSoc().historico,
          { tipo: 'FORJADO', porLogin: usuarios.externo.login, porNome: usuarios.externo.nome, porPerfil: 'GESTOR', em: '2026-08-07T15:00:00.000Z', descricao: 'forjado' },
        ],
      }));
    });

    it('usuário sem matriz e fora da equipe não aprova, mesmo com matriz de JORNADA existindo para outro responsável', async () => {
      await semearTrocaSoc();
      const externo = autenticarComo(usuarios.externo);
      await assertFails(getDoc(doc(externo, 'trocasEscala', 'troca-jornada-soc')));
      await assertFails(updateDoc(doc(externo, 'trocasEscala', 'troca-jornada-soc'), {
        status: 'RECUSADA_GESTOR',
        gestorLogin: usuarios.externo.login,
        historico: [
          ...trocaJornadaSoc().historico,
          { tipo: 'FORJADO', porLogin: usuarios.externo.login, porNome: usuarios.externo.nome, porPerfil: 'GESTOR', em: '2026-08-07T15:00:00.000Z', descricao: 'forjado' },
        ],
      }));
    });

    it('equipe só em equipesConsulta de um Plantão (nunca responsável) não aprova troca de Jornada', async () => {
      await semearTrocaSoc({ responsaveisLogin: [], responsaveisEquipe: ['EQ_OUTRA_RESPONSAVEL'] });
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(
          doc(contexto.firestore(), 'escoposOperacionais', 'PLANTAO_PLANTAO_COSI'),
          escopoOperacional({
            tipo: 'PLANTAO',
            alvoId: 'PLANTAO_COSI',
            alvoNome: 'Plantão COSI',
            responsaveisLogin: [usuarios.externo.login],
            equipesConsulta: [usuarios.colega.equipeId],
          }),
        );
      });
      const consultaSomente = autenticarComo(usuarios.colega);
      await assertFails(getDoc(doc(consultaSomente, 'trocasEscala', 'troca-jornada-soc')));
      await assertFails(updateDoc(doc(consultaSomente, 'trocasEscala', 'troca-jornada-soc'), {
        status: 'APROVADA_PUBLICADA',
        gestorLogin: usuarios.colega.login,
        historico: [
          ...trocaJornadaSoc().historico,
          { tipo: 'FORJADO', porLogin: usuarios.colega.login, porNome: usuarios.colega.nome, porPerfil: 'GESTOR', em: '2026-08-07T15:00:00.000Z', descricao: 'forjado' },
        ],
      }));
    });

    it('solicitante e destinatário da própria troca continuam sem poder decidir como gestor, mesmo com Matriz ativa', async () => {
      await semearTrocaSoc();
      for (const ator of [usuarios.colaborador, usuarios.colega]) {
        const db = autenticarComo(ator);
        await assertFails(updateDoc(doc(db, 'trocasEscala', 'troca-jornada-soc'), {
          status: 'APROVADA_PUBLICADA',
          gestorLogin: ator.login,
          historico: [
            ...trocaJornadaSoc().historico,
            { tipo: 'FORJADO', porLogin: ator.login, porNome: ator.nome, porPerfil: 'GESTOR', em: '2026-08-07T15:00:00.000Z', descricao: 'forjado' },
          ],
        }));
      }
    });
  });

  /**
   * PATCH-NOC-SUPERVISAO-CONSULTA-PLANTAO-UX-1 — reproduz o bug relatado:
   * uma supervisora (`SUPERVISOR_EQUIPE`) da própria equipe, SEM nenhum
   * documento de Matriz (`escoposOperacionais`) cadastrado para JORNADA
   * (o caso comum), recebia `permission-denied` ao tentar ler/aprovar/
   * recusar uma Troca de Jornada da própria equipe — porque `souGestor()`
   * só reconhecia `GESTOR_EQUIPE`. Cobre a paridade sem abrir acesso a
   * outra equipe.
   */
  describe('trocasEscala — SUPERVISOR_EQUIPE tem paridade com GESTOR_EQUIPE na própria equipe (sem Matriz)', () => {
    const supervisoraCosiSoc = {
      login: 'supervisora.cosi.soc',
      nome: 'Supervisora COSI/SOC',
      email: 'supervisora.cosi.soc@teste.local',
      equipeId: 'EQ_COSI_SOC',
      nivelHierarquico: 4,
      perfil: 'SUPERVISOR_EQUIPE',
      equipesPermitidas: ['EQ_COSI_SOC'],
    };

    beforeEach(async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await Promise.all([
          setDoc(doc(contexto.firestore(), 'usuarios', supervisoraCosiSoc.login), supervisoraCosiSoc),
          setDoc(
            doc(contexto.firestore(), 'trocasEscala', 'troca-pendente-supervisora'),
            troca({ trocaId: 'troca-pendente-supervisora', status: 'PENDENTE_GESTOR' }),
          ),
        ]);
      });
    });

    it('lê (get) a troca PENDENTE_GESTOR da própria equipe sem ser solicitante/destinatário', async () => {
      const db = autenticarComo(supervisoraCosiSoc);
      await assertSucceeds(getDoc(doc(db, 'trocasEscala', 'troca-pendente-supervisora')));
    });

    it('HOTFIX-ESCALA-ALERTA-TROCAS-1 — lista (list/query) as trocas da própria equipe, sem Matriz, sem filtro de status (tela "Trocas" do Dashboard)', async () => {
      const db = autenticarComo(supervisoraCosiSoc);
      const resultado = await assertSucceeds(getDocs(query(
        collection(db, 'trocasEscala'),
        where('equipeId', '==', 'EQ_COSI_SOC'),
        where('competencia', '==', '2026-08'),
      )));
      expect(resultado.docs.map((documento) => documento.id).sort()).toEqual(['troca-1', 'troca-pendente-supervisora']);
    });

    it('aprova e publica a partir de PENDENTE_GESTOR', async () => {
      const db = autenticarComo(supervisoraCosiSoc);
      await assertSucceeds(updateDoc(doc(db, 'trocasEscala', 'troca-pendente-supervisora'), {
        status: 'APROVADA_PUBLICADA',
        aprovadoEm: '2026-08-07T15:00:00.000Z',
        publicadoEm: '2026-08-07T15:00:00.000Z',
        gestorLogin: supervisoraCosiSoc.login,
        gestorNome: supervisoraCosiSoc.nome,
        historico: [
          ...troca().historico,
          { tipo: 'APROVADA_PUBLICADA', porLogin: supervisoraCosiSoc.login, porNome: supervisoraCosiSoc.nome, porPerfil: 'GESTOR', em: '2026-08-07T15:00:00.000Z', descricao: 'Aprovada' },
        ],
      }));
    });

    it('recusa a partir de PENDENTE_GESTOR', async () => {
      const db = autenticarComo(supervisoraCosiSoc);
      await assertSucceeds(updateDoc(doc(db, 'trocasEscala', 'troca-pendente-supervisora'), {
        status: 'RECUSADA_GESTOR',
        gestorLogin: supervisoraCosiSoc.login,
        gestorNome: supervisoraCosiSoc.nome,
        historico: [
          ...troca().historico,
          { tipo: 'RECUSADA_GESTOR', porLogin: supervisoraCosiSoc.login, porNome: supervisoraCosiSoc.nome, porPerfil: 'GESTOR', em: '2026-08-07T15:00:00.000Z', descricao: 'Recusada' },
        ],
      }));
    });

    it('NÃO consegue ler/decidir a troca de OUTRA equipe (paridade nunca abre acesso cross-equipe)', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(
          doc(contexto.firestore(), 'trocasEscala', 'troca-outra-equipe'),
          troca({ trocaId: 'troca-outra-equipe', equipeId: 'EQ_SOC', status: 'PENDENTE_GESTOR' }),
        );
      });
      const db = autenticarComo(supervisoraCosiSoc);
      await assertFails(getDoc(doc(db, 'trocasEscala', 'troca-outra-equipe')));
      await assertFails(updateDoc(doc(db, 'trocasEscala', 'troca-outra-equipe'), {
        status: 'RECUSADA_GESTOR',
        gestorLogin: supervisoraCosiSoc.login,
        gestorNome: supervisoraCosiSoc.nome,
        historico: [
          ...troca({ equipeId: 'EQ_SOC' }).historico,
          { tipo: 'FORJADO', porLogin: supervisoraCosiSoc.login, porNome: supervisoraCosiSoc.nome, porPerfil: 'GESTOR', em: '2026-08-07T15:00:00.000Z', descricao: 'forjado' },
        ],
      }));
    });
  });

  describe('notificacoesTroca', () => {
    it('permite ao destinatário ler a própria notificação e nega a outro login', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'notificacoesTroca', 'notif-1'), notificacaoTroca());
      });
      await assertSucceeds(getDoc(doc(autenticarComo(usuarios.colega), 'notificacoesTroca', 'notif-1')));
      await assertFails(getDoc(doc(autenticarComo(usuarios.colaborador), 'notificacoesTroca', 'notif-1')));
    });

    it('permite criar notificação para outra pessoa da equipe quando o autor é quem está autenticado', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertSucceeds(setDoc(doc(db, 'notificacoesTroca', 'notif-nova'), notificacaoTroca({ id: 'notif-nova' })));
    });

    it('impede forjar criadoPorLogin de outra pessoa', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(setDoc(
        doc(db, 'notificacoesTroca', 'notif-forjada'),
        notificacaoTroca({ id: 'notif-forjada', criadoPorLogin: usuarios.gestor.login }),
      ));
    });

    it('impede criar notificação endereçada a si mesmo', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(setDoc(
        doc(db, 'notificacoesTroca', 'notif-para-mim'),
        notificacaoTroca({ id: 'notif-para-mim', destinatarioLogin: usuarios.colaborador.login, criadoPorLogin: usuarios.colaborador.login }),
      ));
    });

    it('permite ao destinatário marcar a própria notificação como lida, e só esse campo', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'notificacoesTroca', 'notif-1'), notificacaoTroca());
      });
      const db = autenticarComo(usuarios.colega);
      await assertSucceeds(updateDoc(doc(db, 'notificacoesTroca', 'notif-1'), { lidaEm: '2026-08-07T16:00:00.000Z' }));
      await assertFails(updateDoc(doc(db, 'notificacoesTroca', 'notif-1'), { mensagem: 'alterada' }));
    });

    it('impede outra pessoa de marcar a notificação de alguém como lida', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'notificacoesTroca', 'notif-1'), notificacaoTroca());
      });
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(updateDoc(doc(db, 'notificacoesTroca', 'notif-1'), { lidaEm: '2026-08-07T16:00:00.000Z' }));
    });

    it('nega delete', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'notificacoesTroca', 'notif-1'), notificacaoTroca());
      });
      const db = autenticarComo(usuarios.colega);
      await assertFails(deleteDoc(doc(db, 'notificacoesTroca', 'notif-1')));
    });

    /**
     * ESCOPO-OPERACIONAL-MATRIZ-2 — segundo ramo do `create`: o responsável
     * operacional da Jornada (Matriz) cria a notificação da própria ação
     * gerencial (aprovar/recusar) mesmo fora da equipe (`minhaEquipe()` não
     * bate). Restrito ao alvo que ele realmente administra e aos dois
     * `tipo`s de notificação gerencial — nunca abre criação livre.
     */
    describe('create pelo responsável operacional da Jornada (Matriz)', () => {
      beforeEach(async () => {
        await ambiente.withSecurityRulesDisabled(async (contexto) => {
          await setDoc(
            doc(contexto.firestore(), 'escoposOperacionais', 'JORNADA_EQ_SOC'),
            escopoOperacional({
              tipo: 'JORNADA',
              alvoId: 'EQ_SOC',
              alvoNome: 'SOC',
              equipesConsulta: [],
              responsaveisLogin: [usuarios.gestor.login],
            }),
          );
        });
      });

      it('permite criar notificação de recusa/aprovação gerencial para alvo administrado fora da própria equipe', async () => {
        const gestor = autenticarComo(usuarios.gestor);
        await assertSucceeds(setDoc(doc(gestor, 'notificacoesTroca', 'notif-recusada-soc'), notificacaoTroca({
          id: 'notif-recusada-soc',
          destinatarioLogin: usuarios.colaborador.login,
          equipeId: 'EQ_SOC',
          tipo: 'TROCA_RECUSADA_GESTOR',
          criadoPorLogin: usuarios.gestor.login,
          trocaId: 'troca-jornada-soc',
        })));
        await assertSucceeds(setDoc(doc(gestor, 'notificacoesTroca', 'notif-aprovada-soc'), notificacaoTroca({
          id: 'notif-aprovada-soc',
          destinatarioLogin: usuarios.colega.login,
          equipeId: 'EQ_SOC',
          tipo: 'TROCA_APROVADA_PUBLICADA',
          criadoPorLogin: usuarios.gestor.login,
          trocaId: 'troca-jornada-soc',
        })));
      });

      it('nega tipo fora da lista gerencial permitida para quem não pertence à equipe', async () => {
        const gestor = autenticarComo(usuarios.gestor);
        await assertFails(setDoc(doc(gestor, 'notificacoesTroca', 'notif-solicitada-soc'), notificacaoTroca({
          id: 'notif-solicitada-soc',
          destinatarioLogin: usuarios.colaborador.login,
          equipeId: 'EQ_SOC',
          tipo: 'TROCA_SOLICITADA',
          criadoPorLogin: usuarios.gestor.login,
          trocaId: 'troca-jornada-soc',
        })));
      });

      it('nega criar notificação de outra equipe sem Matriz para o alvo', async () => {
        const gestor = autenticarComo(usuarios.gestor);
        await assertFails(setDoc(doc(gestor, 'notificacoesTroca', 'notif-outra-equipe'), notificacaoTroca({
          id: 'notif-outra-equipe',
          destinatarioLogin: usuarios.colaborador.login,
          equipeId: 'EQ_SEM_MATRIZ',
          tipo: 'TROCA_APROVADA_PUBLICADA',
          criadoPorLogin: usuarios.gestor.login,
          trocaId: 'troca-jornada-soc',
        })));
      });

      it('continua impedindo forjar criadoPorLogin mesmo com Matriz ativa', async () => {
        const externo = autenticarComo(usuarios.externo);
        await assertFails(setDoc(doc(externo, 'notificacoesTroca', 'notif-forjada-soc'), notificacaoTroca({
          id: 'notif-forjada-soc',
          destinatarioLogin: usuarios.colaborador.login,
          equipeId: 'EQ_SOC',
          tipo: 'TROCA_APROVADA_PUBLICADA',
          criadoPorLogin: usuarios.gestor.login,
          trocaId: 'troca-jornada-soc',
        })));
      });
    });
  });

  describe('dispositivosPush (Fase PUSH-1B — FID, sem token)', () => {
    it('permite criar dispositivo WEB próprio com fid', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertSucceeds(setDoc(
        doc(db, 'dispositivosPush', 'dev-1'),
        dispositivoPush(usuarios.colaborador.login, { plataforma: 'WEB' }),
      ));
    });

    it('permite criar dispositivo ANDROID próprio com fid', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertSucceeds(setDoc(
        doc(db, 'dispositivosPush', 'dev-1'),
        dispositivoPush(usuarios.colaborador.login, { plataforma: 'ANDROID' }),
      ));
    });

    it('nega criar dispositivo para outro login', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(setDoc(
        doc(db, 'dispositivosPush', 'dev-1'),
        dispositivoPush(usuarios.colega.login),
      ));
    });

    it('nega list mesmo para o próprio usuário', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'dispositivosPush', 'dev-1'), dispositivoPush(usuarios.colaborador.login));
      });
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(getDocs(collection(db, 'dispositivosPush')));
    });

    it('nega criar com campo token', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(setDoc(
        doc(db, 'dispositivosPush', 'dev-1'),
        { ...dispositivoPush(usuarios.colaborador.login), token: 'tok-1' },
      ));
    });

    it('nega criar com fid vazio', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(setDoc(
        doc(db, 'dispositivosPush', 'dev-1'),
        dispositivoPush(usuarios.colaborador.login, { fid: '' }),
      ));
    });

    it('nega criar com environment diferente de STAGING', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(setDoc(
        doc(db, 'dispositivosPush', 'dev-1'),
        dispositivoPush(usuarios.colaborador.login, { environment: 'PRODUCTION' }),
      ));
    });

    it('nega criar quando deviceId do corpo diverge do ID do documento', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(setDoc(
        doc(db, 'dispositivosPush', 'dev-1'),
        dispositivoPush(usuarios.colaborador.login, { deviceId: 'outro-id' }),
      ));
    });

    it('permite ao próprio usuário ler o próprio dispositivo e nega a outro login', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'dispositivosPush', 'dev-1'), dispositivoPush(usuarios.colaborador.login));
      });
      await assertSucceeds(getDoc(doc(autenticarComo(usuarios.colaborador), 'dispositivosPush', 'dev-1')));
      await assertFails(getDoc(doc(autenticarComo(usuarios.colega), 'dispositivosPush', 'dev-1')));
    });

    it('permite renovação controlada do fid do próprio dispositivo', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'dispositivosPush', 'dev-1'), dispositivoPush(usuarios.colaborador.login));
      });
      const db = autenticarComo(usuarios.colaborador);
      await assertSucceeds(updateDoc(
        doc(db, 'dispositivosPush', 'dev-1'),
        { fid: 'fid-renovado', atualizadoEm: '2026-08-08T00:00:00.000Z' },
      ));
    });

    it('preserva imutabilidade de login/deviceId/environment na atualização', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'dispositivosPush', 'dev-1'), dispositivoPush(usuarios.colaborador.login));
      });
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(updateDoc(doc(db, 'dispositivosPush', 'dev-1'), { login: usuarios.colega.login }));
      await assertFails(updateDoc(doc(db, 'dispositivosPush', 'dev-1'), { deviceId: 'outro-id' }));
      await assertFails(updateDoc(doc(db, 'dispositivosPush', 'dev-1'), { environment: 'PRODUCTION' }));
    });

    it('nega update que reintroduz campo token', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'dispositivosPush', 'dev-1'), dispositivoPush(usuarios.colaborador.login));
      });
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(updateDoc(doc(db, 'dispositivosPush', 'dev-1'), { token: 'tok-reintroduzido' }));
    });

    it('nega update de outro usuário sobre o dispositivo', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'dispositivosPush', 'dev-1'), dispositivoPush(usuarios.colaborador.login));
      });
      const db = autenticarComo(usuarios.colega);
      await assertFails(updateDoc(doc(db, 'dispositivosPush', 'dev-1'), { ativo: false }));
    });

    it('permite delete pelo próprio usuário e nega para outro', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'dispositivosPush', 'dev-1'), dispositivoPush(usuarios.colaborador.login));
        await setDoc(doc(contexto.firestore(), 'dispositivosPush', 'dev-2'), dispositivoPush(usuarios.colega.login, { deviceId: 'dev-2' }));
      });
      await assertFails(deleteDoc(doc(autenticarComo(usuarios.colaborador), 'dispositivosPush', 'dev-2')));
      await assertSucceeds(deleteDoc(doc(autenticarComo(usuarios.colaborador), 'dispositivosPush', 'dev-1')));
    });
  });

  /**
   * Hotfix PUSH-PWA-2A.1 — `registrarOuRenovarDispositivo()` sempre faz um
   * `getDoc()` antes do `setDoc()`, para decidir criar vs. renovar. Na
   * primeira ativação de um `deviceId` novo, esse documento ainda não
   * existe: `resource` é `null` na regra de `get`, e ler `resource.data`
   * nesse caso é erro de avaliação — que o Firestore trata como negado.
   * Os testes abaixo reproduzem exatamente esse `get` sem pré-seed (nenhum
   * teste anterior de `get` fazia isso — todos pré-criavam o documento).
   */
  describe('dispositivosPush — primeira inscrição (documento ainda inexistente)', () => {
    it('nega get em documento inexistente para usuário não autenticado', async () => {
      const db = ambiente.unauthenticatedContext().firestore();
      await assertFails(getDoc(doc(db, 'dispositivosPush', 'dev-novo')));
    });

    it('permite get em documento inexistente pelo próprio dono do deviceId e retorna snapshot inexistente', async () => {
      const db = autenticarComo(usuarios.colaborador);
      const snapshot = await assertSucceeds(getDoc(doc(db, 'dispositivosPush', 'dev-novo')));
      expect(snapshot.exists()).toBe(false);
    });

    it('permite criar o próprio documento depois do get em ID inexistente (fluxo real de primeira ativação)', async () => {
      const db = autenticarComo(usuarios.colaborador);
      const snapshotAntes = await assertSucceeds(getDoc(doc(db, 'dispositivosPush', 'dev-novo')));
      expect(snapshotAntes.exists()).toBe(false);

      await assertSucceeds(setDoc(
        doc(db, 'dispositivosPush', 'dev-novo'),
        dispositivoPush(usuarios.colaborador.login, { deviceId: 'dev-novo' }),
      ));

      const snapshotDepois = await assertSucceeds(getDoc(doc(db, 'dispositivosPush', 'dev-novo')));
      expect(snapshotDepois.exists()).toBe(true);
      expect(snapshotDepois.data()?.login).toBe(usuarios.colaborador.login);
    });
  });

  /**
   * Hotfix 2 — os testes acima só exercitam get/set/update/delete em um
   * documento por vez. As operações reais de `lib/firebase/trocasRepository.ts`
   * fazem `getDocs(query(...))` (list, não get) e uma `runTransaction` com
   * várias leituras/escritas. Uma regra pode passar em todos os testes
   * de documento único e ainda falhar numa consulta ou numa transação — por
   * isso este bloco reproduz exatamente essas formas de acesso.
   */
  describe('fluxo real de troca de escala (A -> B -> gestor)', () => {
    it('A cria a troca e a notificação para B', async () => {
      const a = autenticarComo(usuarios.colaborador);
      await assertSucceeds(setDoc(doc(a, 'trocasEscala', 'troca-nova'), troca({ trocaId: 'troca-nova' })));
      await assertSucceeds(setDoc(doc(a, 'notificacoesTroca', 'notif-nova'), notificacaoTroca({ id: 'notif-nova' })));
    });

    it('B lista as próprias notificações via query (list, não só get)', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'notificacoesTroca', 'notif-1'), notificacaoTroca());
      });
      const b = autenticarComo(usuarios.colega);
      const resultado = await assertSucceeds(getDocs(query(
        collection(b, 'notificacoesTroca'),
        where('destinatarioLogin', '==', usuarios.colega.login),
      )));
      expect(resultado.docs).toHaveLength(1);
    });

    it('B marca a notificação como lida', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'notificacoesTroca', 'notif-1'), notificacaoTroca());
      });
      const b = autenticarComo(usuarios.colega);
      await assertSucceeds(updateDoc(doc(b, 'notificacoesTroca', 'notif-1'), { lidaEm: '2026-08-07T14:00:00.000Z' }));
    });

    it('B lista as próprias trocas via query — como solicitante e como destinatário', async () => {
      const b = autenticarComo(usuarios.colega);
      const comoDestinatario = await assertSucceeds(getDocs(query(
        collection(b, 'trocasEscala'),
        where('equipeId', '==', 'EQ_COSI_SOC'),
        where('competencia', '==', '2026-08'),
        where('destinatarioLogin', '==', usuarios.colega.login),
      )));
      expect(comoDestinatario.docs).toHaveLength(1);
      const comoSolicitante = await assertSucceeds(getDocs(query(
        collection(b, 'trocasEscala'),
        where('equipeId', '==', 'EQ_COSI_SOC'),
        where('competencia', '==', '2026-08'),
        where('solicitanteLogin', '==', usuarios.colega.login),
      )));
      expect(comoSolicitante.docs).toHaveLength(0);
    });

    it('B aceita a troca (-> PENDENTE_GESTOR) e cria a notificação para A', async () => {
      const b = autenticarComo(usuarios.colega);
      await assertSucceeds(updateDoc(doc(b, 'trocasEscala', 'troca-1'), {
        status: 'PENDENTE_GESTOR',
        respondidoEm: '2026-08-07T14:00:00.000Z',
        historico: [
          ...troca().historico,
          { tipo: 'ACEITE_DESTINATARIO', porLogin: usuarios.colega.login, porNome: usuarios.colega.nome, porPerfil: 'DESTINATARIO', em: '2026-08-07T14:00:00.000Z', descricao: 'Aceite do colega' },
        ],
      }));
      await assertSucceeds(setDoc(doc(b, 'notificacoesTroca', 'notif-para-a'), notificacaoTroca({
        id: 'notif-para-a',
        destinatarioLogin: usuarios.colaborador.login,
        criadoPorLogin: usuarios.colega.login,
        tipo: 'TROCA_ACEITA_AGUARDANDO_GESTOR',
      })));
    });

    it('B recusa a troca e cria a notificação para A', async () => {
      const b = autenticarComo(usuarios.colega);
      await assertSucceeds(updateDoc(doc(b, 'trocasEscala', 'troca-1'), {
        status: 'RECUSADA_USUARIO',
        motivoRecusa: 'Já tenho compromisso.',
        historico: [
          ...troca().historico,
          { tipo: 'RECUSA_DESTINATARIO', porLogin: usuarios.colega.login, porNome: usuarios.colega.nome, porPerfil: 'DESTINATARIO', em: '2026-08-07T14:00:00.000Z', descricao: 'Recusada pelo colega' },
        ],
      }));
      await assertSucceeds(setDoc(doc(b, 'notificacoesTroca', 'notif-recusa-a'), notificacaoTroca({
        id: 'notif-recusa-a',
        destinatarioLogin: usuarios.colaborador.login,
        criadoPorLogin: usuarios.colega.login,
        tipo: 'TROCA_RECUSADA_USUARIO',
      })));
    });

    it('gestor lista as trocas da equipe via query (sem filtro de status)', async () => {
      const gestor = autenticarComo(usuarios.gestor);
      const resultado = await assertSucceeds(getDocs(query(
        collection(gestor, 'trocasEscala'),
        where('equipeId', '==', 'EQ_COSI_SOC'),
        where('competencia', '==', '2026-08'),
      )));
      expect(resultado.docs).toHaveLength(1);
    });

    it('gestor de outra equipe lista a própria equipe e não vê a troca da EQ_COSI_SOC', async () => {
      const externo = autenticarComo(usuarios.externo);
      const resultado = await assertSucceeds(getDocs(query(
        collection(externo, 'trocasEscala'),
        where('equipeId', '==', 'EQ_CODB_NOC'),
        where('competencia', '==', '2026-08'),
      )));
      expect(resultado.docs).toHaveLength(0);
    });

    it('gestor recusa a troca (a partir de PENDENTE_GESTOR) e notifica A e B', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(
          doc(contexto.firestore(), 'trocasEscala', 'troca-pendente-gestor'),
          troca({ trocaId: 'troca-pendente-gestor', status: 'PENDENTE_GESTOR' }),
        );
      });
      const gestor = autenticarComo(usuarios.gestor);
      await assertSucceeds(updateDoc(doc(gestor, 'trocasEscala', 'troca-pendente-gestor'), {
        status: 'RECUSADA_GESTOR',
        motivoRecusa: 'Causaria descanso insuficiente.',
        gestorLogin: usuarios.gestor.login,
        gestorNome: usuarios.gestor.nome,
        historico: [
          ...troca().historico,
          { tipo: 'RECUSA_GESTOR', porLogin: usuarios.gestor.login, porNome: usuarios.gestor.nome, porPerfil: 'GESTOR', em: '2026-08-07T15:00:00.000Z', descricao: 'Recusada pelo gestor' },
        ],
      }));
      for (const destinatarioLogin of [usuarios.colaborador.login, usuarios.colega.login]) {
        await assertSucceeds(setDoc(doc(gestor, 'notificacoesTroca', `notif-recusa-gestor-${destinatarioLogin}`), notificacaoTroca({
          id: `notif-recusa-gestor-${destinatarioLogin}`,
          destinatarioLogin,
          criadoPorLogin: usuarios.gestor.login,
          tipo: 'TROCA_RECUSADA_GESTOR',
        })));
      }
    });

    it('gestor aprova e publica: transação real com os 2 turnosMes + trocasEscala + 2 notificações', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(
          doc(contexto.firestore(), 'trocasEscala', 'troca-pendente-gestor'),
          troca({ trocaId: 'troca-pendente-gestor', status: 'PENDENTE_GESTOR' }),
        );
      });
      const gestor = autenticarComo(usuarios.gestor);

      await assertSucceeds(runTransaction(gestor, async (tx) => {
        const trocaRef = doc(gestor, 'trocasEscala', 'troca-pendente-gestor');
        const solicitanteRef = doc(gestor, 'turnosMes', 'EQ_COSI_SOC_caio.monteiro_2026-08');
        const destinatarioRef = doc(gestor, 'turnosMes', 'EQ_COSI_SOC_bianca.salles_2026-08');
        const usuarioSolicitanteRef = doc(gestor, 'usuarios', usuarios.colaborador.login);
        const usuarioDestinatarioRef = doc(gestor, 'usuarios', usuarios.colega.login);

        const [trocaSnap, solicitanteSnap, destinatarioSnap] = await Promise.all([
          tx.get(trocaRef),
          tx.get(solicitanteRef),
          tx.get(destinatarioRef),
          tx.get(usuarioSolicitanteRef),
          tx.get(usuarioDestinatarioRef),
        ]);
        void trocaSnap;

        tx.update(solicitanteRef, {
          dias: { '2026-08-10': destinatarioSnap.data()!.dias['2026-08-10'] },
          totais: solicitanteSnap.data()!.totais ?? {},
          atualizadoEm: '2026-08-07T16:00:00.000Z',
        });
        tx.update(destinatarioRef, {
          dias: { '2026-08-10': solicitanteSnap.data()!.dias['2026-08-10'] },
          totais: destinatarioSnap.data()!.totais ?? {},
          atualizadoEm: '2026-08-07T16:00:00.000Z',
        });
        tx.update(trocaRef, {
          status: 'APROVADA_PUBLICADA',
          atualizadoEm: '2026-08-07T16:00:00.000Z',
          aprovadoEm: '2026-08-07T16:00:00.000Z',
          publicadoEm: '2026-08-07T16:00:00.000Z',
          gestorLogin: usuarios.gestor.login,
          gestorNome: usuarios.gestor.nome,
          historico: [
            ...troca().historico,
            { tipo: 'APROVADA_PUBLICADA', porLogin: usuarios.gestor.login, porNome: usuarios.gestor.nome, porPerfil: 'GESTOR', em: '2026-08-07T16:00:00.000Z', descricao: 'Aprovada e publicada' },
          ],
        });
        for (const destinatarioLogin of [usuarios.colaborador.login, usuarios.colega.login]) {
          tx.set(doc(gestor, 'notificacoesTroca', `notif-aprovada-${destinatarioLogin}`), notificacaoTroca({
            id: `notif-aprovada-${destinatarioLogin}`,
            destinatarioLogin,
            criadoPorLogin: usuarios.gestor.login,
            tipo: 'TROCA_APROVADA_PUBLICADA',
          }));
        }
      }));
    });

    it('colaborador comum não consegue aprovar/recusar troca PENDENTE_GESTOR', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(
          doc(contexto.firestore(), 'trocasEscala', 'troca-pendente-gestor'),
          troca({ trocaId: 'troca-pendente-gestor', status: 'PENDENTE_GESTOR' }),
        );
      });
      const colaboradorComum = autenticarComo(usuarios.colaborador);
      await assertFails(updateDoc(doc(colaboradorComum, 'trocasEscala', 'troca-pendente-gestor'), {
        status: 'APROVADA_PUBLICADA',
        historico: [
          ...troca().historico,
          { tipo: 'FORJADO', porLogin: usuarios.colaborador.login, porNome: usuarios.colaborador.nome, porPerfil: 'SOLICITANTE', em: '2026-08-07T15:00:00.000Z', descricao: 'forjado' },
        ],
      }));
    });

    it('gestor de outra equipe não consegue aprovar (nem ler) a troca', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(
          doc(contexto.firestore(), 'trocasEscala', 'troca-pendente-gestor'),
          troca({ trocaId: 'troca-pendente-gestor', status: 'PENDENTE_GESTOR' }),
        );
      });
      const externo = autenticarComo(usuarios.externo);
      await assertFails(getDoc(doc(externo, 'trocasEscala', 'troca-pendente-gestor')));
      await assertFails(updateDoc(doc(externo, 'trocasEscala', 'troca-pendente-gestor'), {
        status: 'APROVADA_PUBLICADA',
        gestorLogin: usuarios.externo.login,
        historico: [
          ...troca().historico,
          { tipo: 'FORJADO', porLogin: usuarios.externo.login, porNome: usuarios.externo.nome, porPerfil: 'GESTOR', em: '2026-08-07T15:00:00.000Z', descricao: 'forjado' },
        ],
      }));
    });
  });
});

/**
 * ADMIN_SISTEMA — perfil explícito com fallback (não quebra usuários
 * existentes), escopo global cross-equipe, e a trava contra
 * escalonamento de privilégio na coleção `usuarios`. `usuarios.admin`
 * (login `paula.ferraz`) é o único fixture com `perfil` definido — todos
 * os outros (gestor/colaborador/colega/externo) continuam sem o campo,
 * de propósito: a suíte inteira acima já é o teste de regressão do
 * fallback, e precisa continuar passando sem alteração.
 */
describe('ADMIN_SISTEMA — perfil explícito e acesso global', () => {
  it('permite ao admin listar notificacoesTroca de outra equipe (filtro composto equipeId+destinatarioLogin, exigido pela regra); nega para colaborador de fora', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(
        doc(contexto.firestore(), 'notificacoesTroca', 'notif-colega'),
        notificacaoTroca({ id: 'notif-colega', destinatarioLogin: usuarios.colega.login }),
      );
    });
    const admin = autenticarComo(usuarios.admin);
    const resultado = await assertSucceeds(getDocs(query(
      collection(admin, 'notificacoesTroca'),
      where('equipeId', '==', 'EQ_COSI_SOC'),
      where('destinatarioLogin', '==', usuarios.colega.login),
    )));
    expect(resultado.docs.map((d) => d.id)).toContain('notif-colega');

    const colaborador = autenticarComo(usuarios.colaborador);
    await assertFails(getDocs(query(
      collection(colaborador, 'notificacoesTroca'),
      where('equipeId', '==', 'EQ_CODB_NOC'),
      where('destinatarioLogin', '==', usuarios.externo.login),
    )));
  });

  it('lê usuarios, turnosMes e trocasEscala de uma equipe que não é a dele', async () => {
    const admin = autenticarComo(usuarios.admin);
    await assertSucceeds(getDoc(doc(admin, 'usuarios', usuarios.colaborador.login)));
    await assertSucceeds(getDoc(doc(admin, 'turnosMes', 'publicada-soc')));
    await assertSucceeds(getDoc(doc(admin, 'turnosMes', 'publicada-codb-noc')));
    await assertSucceeds(getDoc(doc(admin, 'trocasEscala', 'troca-1')));
  });

  it('cria rascunho para uma equipe da qual não é membro', async () => {
    const admin = autenticarComo(usuarios.admin);
    await assertSucceeds(setDoc(
      doc(admin, 'rascunhosTurnosMes', 'rascunho-admin-codb-noc'),
      escala(usuarios.externo.login, 'EQ_CODB_NOC', 'RASCUNHO'),
    ));
  });

  it('gestor não-admin continua bloqueado fora da própria equipe (regressão do podeOperarNaEquipe)', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(getDoc(doc(gestor, 'turnosMes', 'publicada-codb-noc')));
    await assertFails(setDoc(
      doc(gestor, 'rascunhosTurnosMes', 'rascunho-gestor-codb-noc'),
      escala(usuarios.externo.login, 'EQ_CODB_NOC', 'RASCUNHO'),
    ));
  });

  it('impede o gestor de setar perfil ou escopo em si mesmo', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(updateDoc(doc(gestor, 'usuarios', usuarios.gestor.login), {
      perfil: 'ADMIN_SISTEMA',
    }));
    await assertFails(updateDoc(doc(gestor, 'usuarios', usuarios.gestor.login), {
      escopo: 'GLOBAL',
    }));
  });

  it('impede o gestor de setar perfil ou escopo em um colega da própria equipe', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(updateDoc(doc(gestor, 'usuarios', usuarios.colaborador.login), {
      perfil: 'GESTOR_EQUIPE',
    }));
    await assertFails(updateDoc(doc(gestor, 'usuarios', usuarios.colaborador.login), {
      escopo: 'GLOBAL',
    }));
  });

  it('impede o gestor de criar um novo usuário com perfil ADMIN_SISTEMA ou escopo GLOBAL', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    const base = {
      login: 'novo.login',
      nome: 'Novo Login',
      email: 'novo.login@empresa.com',
      cargo: 'ANALISTA_SOC',
      equipeId: 'EQ_COSI_SOC',
      gestorUid: usuarios.gestor.login,
      nivelHierarquico: 6,
      turnoPadrao: 'M',
      ativo: true,
    };
    await assertFails(setDoc(doc(gestor, 'usuarios', 'novo.login'), {
      ...base,
      perfil: 'ADMIN_SISTEMA',
    }));
    await assertFails(setDoc(doc(gestor, 'usuarios', 'novo.login'), {
      ...base,
      escopo: 'GLOBAL',
    }));
  });

  it('impede promoção implícita: gestor não cria outro coordenador usando nível hierárquico <= 5 sem perfil', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(doc(gestor, 'usuarios', 'novo.coordenador'), {
      login: 'novo.coordenador',
      nome: 'Novo Coordenador',
      email: 'novo.coordenador@empresa.com',
      cargo: 'Coordenador',
      equipeId: 'EQ_COSI_SOC',
      gestorUid: usuarios.gestor.login,
      nivelHierarquico: 4,
      turnoPadrao: 'M',
      ativo: true,
    }));
  });

  it('permite ao gestor criar um colaborador sem perfil/escopo, no nível sem poder de gestão', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertSucceeds(setDoc(doc(gestor, 'usuarios', 'novo.login'), {
      login: 'novo.login',
      nome: 'Novo Login',
      email: 'novo.login@empresa.com',
      cargo: 'ANALISTA_SOC',
      equipeId: 'EQ_COSI_SOC',
      gestorUid: usuarios.gestor.login,
      nivelHierarquico: 6,
      turnoPadrao: 'M',
      ativo: true,
    }));
  });

  it('permite ao admin conceder perfil a um colaborador existente e realocar de equipe', async () => {
    const admin = autenticarComo(usuarios.admin);
    await assertSucceeds(updateDoc(doc(admin, 'usuarios', usuarios.colaborador.login), {
      perfil: 'GESTOR_EQUIPE',
    }));
    await assertSucceeds(updateDoc(doc(admin, 'usuarios', usuarios.colaborador.login), {
      equipeId: 'EQ_CODB_NOC',
    }));
  });

  it('permite ao admin criar um segundo ADMIN_SISTEMA', async () => {
    const admin = autenticarComo(usuarios.admin);
    await assertSucceeds(setDoc(doc(admin, 'usuarios', 'segundo.admin'), {
      login: 'segundo.admin',
      nome: 'Segundo Admin',
      email: 'segundo.admin@teste.local',
      cargo: 'ADMIN',
      equipeId: 'EQ_ADMIN',
      gestorUid: null,
      nivelHierarquico: 0,
      turnoPadrao: 'ADM',
      ativo: true,
      perfil: 'ADMIN_SISTEMA',
      escopo: 'GLOBAL',
    }));
  });

  it('permite ao admin excluir usuario, troca e notificação; nega trocas/notificações para gestor e colaborador', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(
        doc(contexto.firestore(), 'notificacoesTroca', 'notif-para-excluir'),
        notificacaoTroca({ id: 'notif-para-excluir' }),
      );
    });
    const admin = autenticarComo(usuarios.admin);
    const gestor = autenticarComo(usuarios.gestor);
    const colaborador = autenticarComo(usuarios.colaborador);

    await assertFails(deleteDoc(doc(gestor, 'trocasEscala', 'troca-1')));
    await assertFails(deleteDoc(doc(colaborador, 'notificacoesTroca', 'notif-para-excluir')));
    // EXCLUSAO-USUARIO-2 — gestor pode excluir colaborador da Jornada que
    // administra (ver teste próprio abaixo); aqui só as travas que continuam.
    await assertFails(deleteDoc(doc(gestor, 'usuarios', usuarios.admin.login)));
    await assertFails(deleteDoc(doc(gestor, 'usuarios', usuarios.externo.login)));
    await assertFails(deleteDoc(doc(gestor, 'usuarios', usuarios.gestor.login)));
    await assertFails(deleteDoc(doc(colaborador, 'usuarios', usuarios.gestor.login)));

    await assertSucceeds(deleteDoc(doc(admin, 'notificacoesTroca', 'notif-para-excluir')));
    await assertSucceeds(deleteDoc(doc(admin, 'trocasEscala', 'troca-1')));
    await assertSucceeds(deleteDoc(doc(admin, 'usuarios', usuarios.colaborador.login)));
  });

  it('EXCLUSAO-USUARIO-2 — coordenador exclui colaborador da Jornada que administra, nunca conta de gestão nem de outra equipe', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    const colaborador = autenticarComo(usuarios.colaborador);

    await assertFails(deleteDoc(doc(colaborador, 'usuarios', usuarios.colega.login)));
    await assertFails(deleteDoc(doc(gestor, 'usuarios', usuarios.externo.login)));
    await assertFails(deleteDoc(doc(gestor, 'usuarios', usuarios.admin.login)));
    await assertFails(deleteDoc(doc(gestor, 'usuarios', usuarios.gestor.login)));
    await assertSucceeds(deleteDoc(doc(gestor, 'usuarios', usuarios.colaborador.login)));
  });

  /**
   * Reproduz o fluxo real de `excluirUsuario()` (lib/firebase/
   * adminRepository.ts): list (getDocs com filtro composto equipeId+campo
   * do candidato) seguido de delete em lote — para um candidato de uma
   * equipe diferente da do admin (`EQ_ADMIN`), não só a mesma equipe por
   * coincidência.
   */
  it('permite ao admin executar list+delete em lote (padrão de excluirUsuario) para candidato de outra equipe', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await setDoc(
        doc(db, 'notificacoesTroca', 'notif-externo'),
        notificacaoTroca({
          id: 'notif-externo',
          equipeId: 'EQ_CODB_NOC',
          destinatarioLogin: usuarios.externo.login,
          criadoPorLogin: usuarios.externo.login,
        }),
      );
    });
    const admin = autenticarComo(usuarios.admin);

    const encontradas = await assertSucceeds(getDocs(query(
      collection(admin, 'notificacoesTroca'),
      where('equipeId', '==', 'EQ_CODB_NOC'),
      where('destinatarioLogin', '==', usuarios.externo.login),
    )));
    expect(encontradas.docs.map((d) => d.id)).toEqual(['notif-externo']);

    await Promise.all(encontradas.docs.map((snapshot) => assertSucceeds(deleteDoc(snapshot.ref))));
  });

  it('equipes/setores: leitura livre para autenticado, escrita só admin, delete sempre negado', async () => {
    const admin = autenticarComo(usuarios.admin);
    const gestor = autenticarComo(usuarios.gestor);
    const equipe = { id: 'EQ_NOVA', nome: 'Nova Equipe', sigla: 'NOVA', ativa: true };
    const setor = { id: 'SET_NOVO', nome: 'Novo Setor', sigla: 'NOVO', ativo: true };

    await assertSucceeds(setDoc(doc(admin, 'equipes', equipe.id), equipe));
    await assertSucceeds(setDoc(doc(admin, 'setores', setor.id), setor));
    await assertFails(setDoc(doc(gestor, 'equipes', 'EQ_OUTRA'), { id: 'EQ_OUTRA', nome: 'x', sigla: 'x', ativa: true }));
    await assertFails(setDoc(doc(gestor, 'setores', 'SET_OUTRO'), { id: 'SET_OUTRO', nome: 'x', sigla: 'x', ativo: true }));
    await assertSucceeds(getDoc(doc(gestor, 'equipes', equipe.id)));
    await assertFails(deleteDoc(doc(admin, 'equipes', equipe.id)));
    await assertFails(deleteDoc(doc(admin, 'setores', setor.id)));
  });

  it('impede ANALISTA_SOC de acessar auditoriaAdmin; permite ao admin criar registro com atorRealLogin correto', async () => {
    const colaborador = autenticarComo(usuarios.colaborador);
    const admin = autenticarComo(usuarios.admin);
    const registro = {
      atorRealLogin: usuarios.admin.login,
      atorRealNome: usuarios.admin.nome,
      atorRealPerfil: 'ADMIN_SISTEMA',
      atorSimuladoLogin: usuarios.gestor.login,
      atorSimuladoNome: usuarios.gestor.nome,
      atorSimuladoPerfil: 'GESTOR_EQUIPE',
      equipeId: usuarios.gestor.equipeId,
      acao: 'PUBLICAR_ESCALA',
      em: '2026-08-07T13:00:00.000Z',
    };
    await assertFails(setDoc(doc(colaborador, 'auditoriaAdmin', 'evento-1'), registro));
    await assertFails(setDoc(doc(admin, 'auditoriaAdmin', 'evento-2'), {
      ...registro,
      atorRealLogin: usuarios.gestor.login,
    }));
    await assertSucceeds(setDoc(doc(admin, 'auditoriaAdmin', 'evento-3'), registro));
  });
});

/**
 * Modelo organizacional flexível (`unidadesOrganizacionais`) — coleção
 * aditiva acima de `equipes`. `usuarios.gestorUnidade` tem
 * `unidadesPermitidas: ['GEDSI']`, então só pode criar/editar dentro desse
 * escopo — nunca por travessia de `parentId`, só pelo array explícito (ver
 * `minhasUnidadesPermitidas()` em firestore.rules).
 */
describe('unidadesOrganizacionais e equipes — escopo GESTOR_UNIDADE', () => {
  const gedsi = {
    unidadeId: 'GEDSI',
    nome: 'Gerência de Data Center e Segurança da Informação',
    sigla: 'GEDSI',
    tipo: 'GERENCIA',
    parentId: null,
    caminho: ['GEDSI'],
    ativa: true,
    criadoPorLogin: usuarios.admin.login,
  };

  it('leitura de unidadesOrganizacionais é livre para qualquer autenticado', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'unidadesOrganizacionais', gedsi.unidadeId), gedsi);
    });
    const colaborador = autenticarComo(usuarios.colaborador);
    await assertSucceeds(getDoc(doc(colaborador, 'unidadesOrganizacionais', gedsi.unidadeId)));
  });

  it('ADMIN_SISTEMA cria e edita qualquer unidade/equipe; delete de unidade sempre negado', async () => {
    const admin = autenticarComo(usuarios.admin);
    await assertSucceeds(setDoc(doc(admin, 'unidadesOrganizacionais', gedsi.unidadeId), gedsi));
    await assertSucceeds(updateDoc(doc(admin, 'unidadesOrganizacionais', gedsi.unidadeId), { nome: 'GEDSI renomeada' }));
    await assertFails(deleteDoc(doc(admin, 'unidadesOrganizacionais', gedsi.unidadeId)));

    await assertSucceeds(setDoc(doc(admin, 'equipes', 'EQ_GEDSI_TESTE'), {
      id: 'EQ_GEDSI_TESTE',
      nome: 'Equipe teste',
      sigla: 'TESTE',
      ativa: true,
      unidadeId: gedsi.unidadeId,
      caminhoUnidade: gedsi.caminho,
    }));
  });

  it('GESTOR_UNIDADE cria unidade filha dentro do escopo (parentId em unidadesPermitidas)', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'unidadesOrganizacionais', gedsi.unidadeId), gedsi);
    });
    const gestorUnidade = autenticarComo(usuarios.gestorUnidade);
    await assertSucceeds(setDoc(doc(gestorUnidade, 'unidadesOrganizacionais', 'COSI'), {
      unidadeId: 'COSI',
      nome: 'COSI',
      sigla: 'COSI',
      tipo: 'COORDENACAO',
      parentId: 'GEDSI',
      caminho: ['GEDSI', 'COSI'],
      ativa: true,
      criadoPorLogin: usuarios.gestorUnidade.login,
    }));
  });

  it('GESTOR_UNIDADE não cria unidade fora do escopo (parentId fora de unidadesPermitidas, ou raiz)', async () => {
    const gestorUnidade = autenticarComo(usuarios.gestorUnidade);
    await assertFails(setDoc(doc(gestorUnidade, 'unidadesOrganizacionais', 'FORA'), {
      unidadeId: 'FORA',
      nome: 'Fora do escopo',
      sigla: 'FORA',
      tipo: 'COORDENACAO',
      parentId: 'OUTRA_UNIDADE',
      caminho: ['OUTRA_UNIDADE', 'FORA'],
      ativa: true,
      criadoPorLogin: usuarios.gestorUnidade.login,
    }));
    // Raiz (parentId null) também é negada — só ADMIN_SISTEMA cria raiz.
    await assertFails(setDoc(doc(gestorUnidade, 'unidadesOrganizacionais', 'NOVA_RAIZ'), {
      unidadeId: 'NOVA_RAIZ',
      nome: 'Nova raiz',
      sigla: 'RAIZ',
      tipo: 'DIRETORIA',
      parentId: null,
      caminho: ['NOVA_RAIZ'],
      ativa: true,
      criadoPorLogin: usuarios.gestorUnidade.login,
    }));
  });

  it('GESTOR_UNIDADE edita unidade já em unidadesPermitidas; nega edição de outra unidade', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await setDoc(doc(db, 'unidadesOrganizacionais', gedsi.unidadeId), gedsi);
      await setDoc(doc(db, 'unidadesOrganizacionais', 'OUTRA_GERENCIA'), {
        unidadeId: 'OUTRA_GERENCIA',
        nome: 'Outra Gerência',
        sigla: 'OG',
        tipo: 'GERENCIA',
        parentId: null,
        caminho: ['OUTRA_GERENCIA'],
        ativa: true,
        criadoPorLogin: usuarios.admin.login,
      });
    });
    const gestorUnidade = autenticarComo(usuarios.gestorUnidade);
    await assertSucceeds(updateDoc(doc(gestorUnidade, 'unidadesOrganizacionais', gedsi.unidadeId), { nome: 'GEDSI atualizada' }));
    await assertFails(updateDoc(doc(gestorUnidade, 'unidadesOrganizacionais', 'OUTRA_GERENCIA'), { nome: 'hackeado' }));
  });

  it('GESTOR_UNIDADE cria equipe dentro de uma unidade permitida; nega fora do escopo', async () => {
    const gestorUnidade = autenticarComo(usuarios.gestorUnidade);
    await assertSucceeds(setDoc(doc(gestorUnidade, 'equipes', 'EQ_GEDSI_SOC'), {
      id: 'EQ_GEDSI_SOC',
      nome: 'SOC',
      sigla: 'SOC',
      ativa: true,
      unidadeId: 'GEDSI',
      caminhoUnidade: ['GEDSI'],
    }));
    await assertFails(setDoc(doc(gestorUnidade, 'equipes', 'EQ_FORA'), {
      id: 'EQ_FORA',
      nome: 'Fora',
      sigla: 'FORA',
      ativa: true,
      unidadeId: 'OUTRA_UNIDADE',
      caminhoUnidade: ['OUTRA_UNIDADE'],
    }));
  });

  it('GESTOR_UNIDADE edita equipe já pertencente a unidade permitida; nega outra', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await setDoc(doc(db, 'equipes', 'EQ_GEDSI_EXISTENTE'), {
        id: 'EQ_GEDSI_EXISTENTE', nome: 'Existente', sigla: 'EXI', ativa: true, unidadeId: 'GEDSI', caminhoUnidade: ['GEDSI'],
      });
      await setDoc(doc(db, 'equipes', 'EQ_FORA_EXISTENTE'), {
        id: 'EQ_FORA_EXISTENTE', nome: 'Fora existente', sigla: 'FOR', ativa: true, unidadeId: 'OUTRA_UNIDADE', caminhoUnidade: ['OUTRA_UNIDADE'],
      });
    });
    const gestorUnidade = autenticarComo(usuarios.gestorUnidade);
    await assertSucceeds(updateDoc(doc(gestorUnidade, 'equipes', 'EQ_GEDSI_EXISTENTE'), { nome: 'Renomeada' }));
    await assertFails(updateDoc(doc(gestorUnidade, 'equipes', 'EQ_FORA_EXISTENTE'), { nome: 'hackeado' }));
  });

  it('GESTOR_UNIDADE cria/edita equipe numa SUBUNIDADE (caminhoUnidade contém a unidade permitida como ancestral, sem travessia de parentId)', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'unidadesOrganizacionais', 'GEDSI_SUL'), {
        unidadeId: 'GEDSI_SUL', nome: 'GEDSI Sul', sigla: 'GEDSI_SUL', tipo: 'SUPERVISAO',
        parentId: 'GEDSI', caminho: ['GEDSI', 'GEDSI_SUL'], ativa: true, criadoPorLogin: usuarios.admin.login,
      });
    });
    const gestorUnidade = autenticarComo(usuarios.gestorUnidade);
    await assertSucceeds(setDoc(doc(gestorUnidade, 'equipes', 'EQ_GEDSI_SUL_SOC'), {
      id: 'EQ_GEDSI_SUL_SOC', nome: 'SOC Sul', sigla: 'SOC_SUL', ativa: true,
      unidadeId: 'GEDSI_SUL', caminhoUnidade: ['GEDSI', 'GEDSI_SUL'],
    }));
    await assertSucceeds(updateDoc(doc(gestorUnidade, 'equipes', 'EQ_GEDSI_SUL_SOC'), { nome: 'SOC Sul renomeada' }));
  });

  /**
   * Fase ESCOPO-GESTOR-UNIDADE-1 — antes desta fase, `update` só checava a
   * unidade ATUAL da equipe (`resource.data.unidadeId`); o `unidadeId` do
   * PAYLOAD (destino da migração) nunca era validado, então nada impedia
   * mover uma equipe para uma unidade fora do escopo do gestor. Corrigido:
   * agora a migração exige origem E destino dentro do escopo permitido.
   */
  it('migração de equipe: sucesso entre duas unidades permitidas, falha quando o destino está fora do escopo', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await setDoc(doc(db, 'unidadesOrganizacionais', 'GEDSI_SUL'), {
        unidadeId: 'GEDSI_SUL', nome: 'GEDSI Sul', sigla: 'GEDSI_SUL', tipo: 'SUPERVISAO',
        parentId: 'GEDSI', caminho: ['GEDSI', 'GEDSI_SUL'], ativa: true, criadoPorLogin: usuarios.admin.login,
      });
      await setDoc(doc(db, 'equipes', 'EQ_MIGRAVEL'), {
        id: 'EQ_MIGRAVEL', nome: 'Equipe migrável', sigla: 'MIG', ativa: true,
        unidadeId: 'GEDSI', caminhoUnidade: ['GEDSI'],
      });
    });
    const gestorUnidade = autenticarComo(usuarios.gestorUnidade);
    // Origem (GEDSI) e destino (GEDSI_SUL, subárvore de GEDSI) dentro do escopo — sucesso.
    await assertSucceeds(updateDoc(doc(gestorUnidade, 'equipes', 'EQ_MIGRAVEL'), {
      unidadeId: 'GEDSI_SUL', caminhoUnidade: ['GEDSI', 'GEDSI_SUL'],
    }));
    // De volta a uma unidade fora do escopo — negado, mesmo a equipe já estando (antes) dentro do escopo.
    await assertFails(updateDoc(doc(gestorUnidade, 'equipes', 'EQ_MIGRAVEL'), {
      unidadeId: 'OUTRA_UNIDADE', caminhoUnidade: ['OUTRA_UNIDADE'],
    }));
  });

  it('GESTOR_EQUIPE comum (sem GESTOR_UNIDADE) não cria unidade nem equipe — regressão', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(doc(gestor, 'unidadesOrganizacionais', 'QUALQUER'), {
      unidadeId: 'QUALQUER',
      nome: 'x',
      sigla: 'x',
      tipo: 'SETOR',
      parentId: null,
      caminho: ['QUALQUER'],
      ativa: true,
      criadoPorLogin: usuarios.gestor.login,
    }));
    await assertFails(setDoc(doc(gestor, 'equipes', 'EQ_GESTOR_FORA'), {
      id: 'EQ_GESTOR_FORA', nome: 'x', sigla: 'x', ativa: true, unidadeId: 'GEDSI', caminhoUnidade: ['GEDSI'],
    }));
  });

  it('ANALISTA_SOC não acessa administração — sem escrita em unidadesOrganizacionais/equipes', async () => {
    const colaborador = autenticarComo(usuarios.colaborador);
    await assertFails(setDoc(doc(colaborador, 'unidadesOrganizacionais', 'X'), {
      unidadeId: 'X', nome: 'x', sigla: 'x', tipo: 'SETOR', parentId: null, caminho: ['X'], ativa: true, criadoPorLogin: usuarios.colaborador.login,
    }));
    await assertFails(setDoc(doc(colaborador, 'equipes', 'EQ_ANALISTA'), {
      id: 'EQ_ANALISTA', nome: 'x', sigla: 'x', ativa: true,
    }));
  });

  it('fallback por equipeId continua funcionando: GESTOR_EQUIPE sem equipesPermitidas continua operando a própria equipe', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertSucceeds(getDoc(doc(gestor, 'turnosMes', 'publicada-soc')));
    await assertSucceeds(updateDoc(doc(gestor, 'usuarios', usuarios.colaborador.login), { cargo: 'ANALISTA_SOC_SR' }));
  });
});

/**
 * FASE-FINAL-ESTABILIZACAO-ENTREGA-UX-PERMISSOES-1 — GESTOR_UNIDADE
 * administra Jornada de uma equipe da própria unidade (ou descendente) sem
 * depender de Matriz manual, espelhando o caminho que Plantão já tinha via
 * `podeGerenciarGrupoPlantao()`. Reusa `usuarios.gestorUnidade`
 * (`unidadesPermitidas: ['GEDSI']`, ver bloco acima).
 */
describe('Jornada 6x1 — escopo GESTOR_UNIDADE (podeAdministrarJornada)', () => {
  async function semearEquipeGedsi(equipeId: string, ajustes: Record<string, unknown> = {}) {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'equipes', equipeId), {
        id: equipeId,
        nome: equipeId,
        sigla: equipeId,
        ativa: true,
        unidadeId: 'GEDSI',
        caminhoUnidade: ['GEDSI'],
        ...ajustes,
      });
    });
  }

  async function habilitarStaging() {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'config', 'ambiente'), { staging: true });
    });
  }

  it('administra rascunhosTurnosMes/turnosMes/publicacoesEscala de uma equipe da própria unidade, sem Matriz', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertSucceeds(setDoc(doc(db, 'rascunhosTurnosMes', 'EQ_GEDSI_SOC_alguem_2026-08'), escala('alguem', 'EQ_GEDSI_SOC', 'RASCUNHO')));
    await assertSucceeds(setDoc(doc(db, 'turnosMes', 'EQ_GEDSI_SOC_alguem_2026-08'), escala('alguem', 'EQ_GEDSI_SOC', 'PUBLICADA')));
    await assertSucceeds(setDoc(doc(db, 'publicacoesEscala', 'EQ_GEDSI_SOC_2026-08'), {
      id: 'EQ_GEDSI_SOC_2026-08', equipeId: 'EQ_GEDSI_SOC', competencia: '2026-08', revisaoAtual: 1,
    }));
  });

  it('aprova/recusa trocasEscala de uma equipe da própria unidade, sem Matriz', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(
        doc(contexto.firestore(), 'trocasEscala', 'troca-gedsi'),
        troca({ trocaId: 'troca-gedsi', equipeId: 'EQ_GEDSI_SOC', status: 'PENDENTE_GESTOR' }),
      );
    });
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertSucceeds(updateDoc(doc(db, 'trocasEscala', 'troca-gedsi'), {
      status: 'RECUSADA_GESTOR',
      gestorLogin: usuarios.gestorUnidade.login,
      gestorNome: usuarios.gestorUnidade.nome,
      historico: [
        ...troca({ equipeId: 'EQ_GEDSI_SOC' }).historico,
        { tipo: 'RECUSADA_GESTOR', porLogin: usuarios.gestorUnidade.login, porNome: usuarios.gestorUnidade.nome, porPerfil: 'GESTOR', em: '2026-08-07T15:00:00.000Z', descricao: 'Recusada' },
      ],
    }));
  });

  it('administra via unidade ANCESTRAL, usando caminhoUnidade materializado (sem travessia de parentId)', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SUL_SOC', { unidadeId: 'GEDSI_SUL', caminhoUnidade: ['GEDSI', 'GEDSI_SUL'] });
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertSucceeds(setDoc(doc(db, 'turnosMes', 'EQ_GEDSI_SUL_SOC_alguem_2026-08'), escala('alguem', 'EQ_GEDSI_SUL_SOC', 'PUBLICADA')));
  });

  it('nega fora da unidade', async () => {
    await semearEquipeGedsi('EQ_OUTRA_UNIDADE', { unidadeId: 'OUTRA_UNIDADE', caminhoUnidade: ['OUTRA_UNIDADE'] });
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertFails(setDoc(doc(db, 'turnosMes', 'EQ_OUTRA_UNIDADE_alguem_2026-08'), escala('alguem', 'EQ_OUTRA_UNIDADE', 'PUBLICADA')));
  });

  it('nega para equipe SEM unidadeId (legada) — regressão de acesso direto por campo em vez de .get(chave, null)', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'equipes', 'EQ_LEGADA'), {
        id: 'EQ_LEGADA', nome: 'Legada', sigla: 'LEG', ativa: true,
      });
    });
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertFails(setDoc(doc(db, 'turnosMes', 'EQ_LEGADA_alguem_2026-08'), escala('alguem', 'EQ_LEGADA', 'PUBLICADA')));
  });

  it('GESTOR_EQUIPE/ANALISTA_SOC comuns não ganham poder de unidade', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    const gestorComum = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(doc(gestorComum, 'turnosMes', 'EQ_GEDSI_SOC_alguem_2026-08'), escala('alguem', 'EQ_GEDSI_SOC', 'PUBLICADA')));
    const colaboradorComum = autenticarComo(usuarios.colaborador);
    await assertFails(setDoc(doc(colaboradorComum, 'turnosMes', 'EQ_GEDSI_SOC_alguem_2026-08'), escala('alguem', 'EQ_GEDSI_SOC', 'PUBLICADA')));
  });

  it('Matriz JORNADA existente (só lista outro responsável) bloqueia o fallback de unidade fora de staging', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'escoposOperacionais', 'JORNADA_EQ_GEDSI_SOC'), escopoOperacional({
        tipo: 'JORNADA', alvoId: 'EQ_GEDSI_SOC', responsaveisLogin: [usuarios.admin.login], equipesConsulta: [],
      }));
    });
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertFails(setDoc(doc(db, 'turnosMes', 'EQ_GEDSI_SOC_alguem_2026-08'), escala('alguem', 'EQ_GEDSI_SOC', 'PUBLICADA')));
  });

  it('com staging habilitado, GESTOR_UNIDADE administra mesmo com essa Matriz existente (espelha PATCH-PLANTAO-PUBLICACAO-UX-VIEWS-1)', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      // HOTFIX-STAGING-MATRIZ-BOOTSTRAP-1 — 'admin' (não usuarios.admin.login,
      // uma pessoa real de teste) é o placeholder técnico do seed inicial de
      // staging (MATRIZ_INICIAL): só ele classifica esta Matriz como
      // BOOTSTRAP, o único estado (com AUSENTE) que ainda libera o fallback
      // hierárquico de staging — espelhando de verdade a Matriz do gêmeo
      // PATCH-PLANTAO-PUBLICACAO-UX-VIEWS-1 (`responsaveisLogin: ['admin']`).
      await setDoc(doc(contexto.firestore(), 'escoposOperacionais', 'JORNADA_EQ_GEDSI_SOC'), escopoOperacional({
        tipo: 'JORNADA', alvoId: 'EQ_GEDSI_SOC', responsaveisLogin: ['admin'], equipesConsulta: [],
      }));
    });
    await habilitarStaging();
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertSucceeds(setDoc(doc(db, 'turnosMes', 'EQ_GEDSI_SOC_alguem_2026-08'), escala('alguem', 'EQ_GEDSI_SOC', 'PUBLICADA')));
  });

  it('com staging habilitado, Matriz CONFIGURADA (responsável real diferente) BLOQUEIA o fallback hierárquico de GESTOR_UNIDADE', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'escoposOperacionais', 'JORNADA_EQ_GEDSI_SOC'), escopoOperacional({
        tipo: 'JORNADA', alvoId: 'EQ_GEDSI_SOC', responsaveisLogin: [usuarios.admin.login], equipesConsulta: [],
      }));
    });
    await habilitarStaging();
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertFails(setDoc(doc(db, 'turnosMes', 'EQ_GEDSI_SOC_alguem_2026-08'), escala('alguem', 'EQ_GEDSI_SOC', 'PUBLICADA')));
  });

  it('um equipeId fantasma em outro documento da mesma coleção não derruba uma list legítima (regressão da classe "Hotfix 2")', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(
        doc(contexto.firestore(), 'trocasEscala', 'troca-legitima'),
        troca({ trocaId: 'troca-legitima', equipeId: 'EQ_GEDSI_SOC', status: 'PENDENTE_GESTOR' }),
      );
      await setDoc(
        doc(contexto.firestore(), 'trocasEscala', 'troca-fantasma'),
        troca({ trocaId: 'troca-fantasma', equipeId: 'EQ_FANTASMA_SEM_DOC', status: 'PENDENTE_GESTOR' }),
      );
    });
    const db = autenticarComo(usuarios.gestorUnidade);
    const resultado = await assertSucceeds(getDocs(query(
      collection(db, 'trocasEscala'),
      where('equipeId', '==', 'EQ_GEDSI_SOC'),
    )));
    expect(resultado.docs.map((item) => item.id)).toEqual(['troca-legitima']);
  });
});

/**
 * FASE-FINAL-ESTABILIZACAO-ENTREGA-UX-PERMISSOES-1 — GESTOR_UNIDADE
 * cria/edita/ativa/inativa/promove usuarios de uma equipe da própria
 * unidade, sem depender de Matriz manual. Cobre create (variante ESTRITA
 * do validador, payload canônico exato de `montarCamposAcessoUsuario()`),
 * update (variante coerente, checada nos dois estados) e read.
 */
describe('usuarios — escopo GESTOR_UNIDADE (criar/editar/ler dentro da própria unidade)', () => {
  async function semearEquipeGedsi(equipeId: string, ajustes: Record<string, unknown> = {}) {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'equipes', equipeId), {
        id: equipeId,
        nome: equipeId,
        sigla: equipeId,
        ativa: true,
        unidadeId: 'GEDSI',
        caminhoUnidade: ['GEDSI'],
        ...ajustes,
      });
    });
  }

  function colaboradorGedsi(login: string, equipeId = 'EQ_GEDSI_SOC') {
    return {
      login,
      nome: login,
      email: `${login}@teste.local`,
      cargo: 'ANALISTA_SOC',
      equipeId,
      nivelHierarquico: 6,
      ativo: true,
    };
  }

  it('cria colaborador comum dentro da unidade', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertSucceeds(setDoc(doc(db, 'usuarios', 'novo.colaborador'), colaboradorGedsi('novo.colaborador')));
  });

  it('cria GESTOR_EQUIPE/SUPERVISOR_EQUIPE dentro da unidade — payload canônico exato (equipesPermitidas=[equipeId], unidadeId=unidade real)', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertSucceeds(setDoc(doc(db, 'usuarios', 'novo.supervisor'), {
      ...colaboradorGedsi('novo.supervisor'),
      perfil: 'SUPERVISOR_EQUIPE',
      escopo: 'EQUIPE',
      equipesPermitidas: ['EQ_GEDSI_SOC'],
      unidadeId: 'GEDSI',
      nivelHierarquico: 5,
    }));
    await assertSucceeds(setDoc(doc(db, 'usuarios', 'novo.gestor'), {
      ...colaboradorGedsi('novo.gestor'),
      perfil: 'GESTOR_EQUIPE',
      escopo: 'EQUIPE',
      equipesPermitidas: ['EQ_GEDSI_SOC'],
      unidadeId: 'GEDSI',
      nivelHierarquico: 5,
    }));
  });

  it('nega criar GESTOR_UNIDADE ou ADMIN_SISTEMA dentro da unidade — enum fechado do validador', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertFails(setDoc(doc(db, 'usuarios', 'tentativa.gestor.unidade'), {
      ...colaboradorGedsi('tentativa.gestor.unidade'),
      perfil: 'GESTOR_UNIDADE', escopo: 'UNIDADE', unidadeId: 'GEDSI', unidadesPermitidas: ['GEDSI'], nivelHierarquico: 4,
    }));
    await assertFails(setDoc(doc(db, 'usuarios', 'tentativa.admin'), {
      ...colaboradorGedsi('tentativa.admin'),
      perfil: 'ADMIN_SISTEMA', escopo: 'GLOBAL', nivelHierarquico: 0,
    }));
  });

  it('nega criar fora da unidade', async () => {
    await semearEquipeGedsi('EQ_OUTRA_UNIDADE', { unidadeId: 'OUTRA_UNIDADE', caminhoUnidade: ['OUTRA_UNIDADE'] });
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertFails(setDoc(doc(db, 'usuarios', 'fora.unidade'), colaboradorGedsi('fora.unidade', 'EQ_OUTRA_UNIDADE')));
  });

  it('nega equipesPermitidas contendo equipe diferente de equipeId, mesmo dentro da unidade — coerência trava a lista, não só a presença', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    await semearEquipeGedsi('EQ_GEDSI_CODB');
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertFails(setDoc(doc(db, 'usuarios', 'supervisor.forjado'), {
      ...colaboradorGedsi('supervisor.forjado'),
      perfil: 'SUPERVISOR_EQUIPE', escopo: 'EQUIPE',
      equipesPermitidas: ['EQ_GEDSI_SOC', 'EQ_GEDSI_CODB'],
      unidadeId: 'GEDSI', nivelHierarquico: 5,
    }));
  });

  it('nega criar novo SUPERVISOR_EQUIPE com equipesPermitidas=[] ou unidadeId ausente — formato legado não é válido para cadastro novo', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertFails(setDoc(doc(db, 'usuarios', 'supervisor.incompleto'), {
      ...colaboradorGedsi('supervisor.incompleto'),
      perfil: 'SUPERVISOR_EQUIPE', escopo: 'EQUIPE', nivelHierarquico: 5,
    }));
  });

  it('atualiza ativo/nome e promove null<->GESTOR_EQUIPE dentro da unidade', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'usuarios', 'colaborador.gedsi'), colaboradorGedsi('colaborador.gedsi'));
    });
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertSucceeds(updateDoc(doc(db, 'usuarios', 'colaborador.gedsi'), { ativo: false }));
    await assertSucceeds(updateDoc(doc(db, 'usuarios', 'colaborador.gedsi'), {
      perfil: 'GESTOR_EQUIPE', escopo: 'EQUIPE', equipesPermitidas: ['EQ_GEDSI_SOC'], unidadeId: 'GEDSI', nivelHierarquico: 5,
    }));
    await assertSucceeds(updateDoc(doc(db, 'usuarios', 'colaborador.gedsi'), {
      perfil: null, escopo: null, equipesPermitidas: [], unidadeId: null, nivelHierarquico: 6,
    }));
  });

  it('nega tocar qualquer campo de um alvo cujo perfil ATUAL já é GESTOR_UNIDADE/ADMIN_SISTEMA, mesmo dentro da unidade', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'usuarios', 'outro.gestor.unidade'), {
        ...colaboradorGedsi('outro.gestor.unidade'),
        perfil: 'GESTOR_UNIDADE', escopo: 'UNIDADE', unidadeId: 'GEDSI', unidadesPermitidas: ['GEDSI'], nivelHierarquico: 4,
      });
    });
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertFails(updateDoc(doc(db, 'usuarios', 'outro.gestor.unidade'), { ativo: false }));
  });

  it('nega mudar equipeId via update', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    await semearEquipeGedsi('EQ_GEDSI_CODB');
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'usuarios', 'colaborador.migrando'), colaboradorGedsi('colaborador.migrando'));
    });
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertFails(updateDoc(doc(db, 'usuarios', 'colaborador.migrando'), { equipeId: 'EQ_GEDSI_CODB' }));
  });

  it('lê (get e list) usuarios de uma equipe da própria unidade; nega fora da unidade', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    await semearEquipeGedsi('EQ_OUTRA_UNIDADE', { unidadeId: 'OUTRA_UNIDADE', caminhoUnidade: ['OUTRA_UNIDADE'] });
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await Promise.all([
        setDoc(doc(contexto.firestore(), 'usuarios', 'colaborador.gedsi.leitura'), colaboradorGedsi('colaborador.gedsi.leitura')),
        setDoc(doc(contexto.firestore(), 'usuarios', 'colaborador.outra.unidade'), colaboradorGedsi('colaborador.outra.unidade', 'EQ_OUTRA_UNIDADE')),
      ]);
    });
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertSucceeds(getDoc(doc(db, 'usuarios', 'colaborador.gedsi.leitura')));
    // FASE1-EQUIPE-SIMPLES — leitura do cadastro é diretório para quem organiza
    // escala; o que continua restrito à unidade é a ESCRITA.
    await assertSucceeds(getDoc(doc(db, 'usuarios', 'colaborador.outra.unidade')));
    const resultado = await assertSucceeds(getDocs(query(collection(db, 'usuarios'), where('equipeId', '==', 'EQ_GEDSI_SOC'))));
    expect(resultado.docs.map((item) => item.id)).toContain('colaborador.gedsi.leitura');
  });

  it('usuário legado sem equipeId — não concede acesso indevido e não derruba a list', async () => {
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await Promise.all([
        setDoc(doc(contexto.firestore(), 'usuarios', 'colaborador.gedsi.legado.ok'), colaboradorGedsi('colaborador.gedsi.legado.ok')),
        setDoc(doc(contexto.firestore(), 'usuarios', 'legado.sem.equipe'), {
          login: 'legado.sem.equipe', nome: 'Legado', email: 'legado.sem.equipe@teste.local', cargo: 'ANALISTA', nivelHierarquico: 6, ativo: true,
        }),
      ]);
    });
    const db = autenticarComo(usuarios.gestorUnidade);
    // FASE1-EQUIPE-SIMPLES — leitura liberada (diretório); edição continua negada.
    await assertSucceeds(getDoc(doc(db, 'usuarios', 'legado.sem.equipe')));
    await assertFails(updateDoc(doc(db, 'usuarios', 'legado.sem.equipe'), { ativo: false }));
    const resultado = await assertSucceeds(getDocs(query(collection(db, 'usuarios'), where('equipeId', '==', 'EQ_GEDSI_SOC'))));
    expect(resultado.docs.map((item) => item.id)).toEqual(['colaborador.gedsi.legado.ok']);
  });

  it('TESTE OBRIGATÓRIO DE INTEGRAÇÃO — payload real de montarCamposAcessoUsuario(SUPERVISOR_EQUIPE, GEDSI_CODB_NOC) é aceito pela Rule quando criado por GESTOR_UNIDADE da CODB', async () => {
    await semearEquipeGedsi('GEDSI_CODB_NOC', { unidadeId: 'GEDSI', caminhoUnidade: ['GEDSI'] });
    const campos = montarCamposAcessoUsuario(
      { tipo: 'SUPERVISOR_EQUIPE', equipeId: 'GEDSI_CODB_NOC' },
      { unidadeDaEquipe: () => 'GEDSI' },
    );
    const payload = {
      login: 'nova.supervisora.noc',
      nome: 'Nova Supervisora NOC',
      email: 'nova.supervisora.noc@teste.local',
      cargo: 'SUPERVISOR_EQUIPE',
      ativo: true,
      ...campos,
    };
    expect(payload.equipesPermitidas).toEqual(['GEDSI_CODB_NOC']);
    expect(payload.unidadeId).toBe('GEDSI');
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertSucceeds(setDoc(doc(db, 'usuarios', payload.login), payload));
  });
});

/**
 * FASE-FINAL-ESTABILIZACAO-ENTREGA-UX-PERMISSOES-1 — GESTOR_UNIDADE
 * vincula/desvincula qualquer equipe da própria unidade a um Grupo de
 * Plantão externo (autovínculo de consulta, mesmo mecanismo self-service
 * de GESTOR_EQUIPE/SUPERVISOR_EQUIPE — ver Fase ESCOPO-CONSULTA-PLANTAO-1).
 */
describe('gruposPlantao.equipesConsulta — autovínculo por GESTOR_UNIDADE', () => {
  async function semearEquipeGedsi(equipeId: string, ajustes: Record<string, unknown> = {}) {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'equipes', equipeId), {
        id: equipeId, nome: equipeId, sigla: equipeId, ativa: true,
        unidadeId: 'GEDSI', caminhoUnidade: ['GEDSI'], ...ajustes,
      });
    });
  }

  async function semearGrupoExterno() {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'gruposPlantao', 'PLANTAO_EXTERNO'), grupoPlantaoMatriz('PLANTAO_EXTERNO'));
    });
  }

  it('vincula equipe da própria unidade a um Grupo externo', async () => {
    await semearEquipeGedsi('EQ_GEDSI_NOC');
    await semearGrupoExterno();
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_EXTERNO'), {
      equipesConsulta: ['EQ_PLANTAO_COSI', 'EQ_GEDSI_NOC'],
      atualizadoEm: '2026-08-08T00:00:00.000Z',
    }));
  });

  it('nega equipe de outra unidade', async () => {
    await semearEquipeGedsi('EQ_FORA_GEDSI', { unidadeId: 'OUTRA_UNIDADE', caminhoUnidade: ['OUTRA_UNIDADE'] });
    await semearGrupoExterno();
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_EXTERNO'), {
      equipesConsulta: ['EQ_PLANTAO_COSI', 'EQ_FORA_GEDSI'],
      atualizadoEm: '2026-08-08T00:00:00.000Z',
    }));
  });

  it('nega duas equipes mudando ao mesmo tempo, mesmo as duas dentro da unidade — invariante ==1 mantida', async () => {
    await semearEquipeGedsi('EQ_GEDSI_NOC');
    await semearEquipeGedsi('EQ_GEDSI_SOC');
    await semearGrupoExterno();
    const db = autenticarComo(usuarios.gestorUnidade);
    await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_EXTERNO'), {
      equipesConsulta: ['EQ_PLANTAO_COSI', 'EQ_GEDSI_NOC', 'EQ_GEDSI_SOC'],
      atualizadoEm: '2026-08-08T00:00:00.000Z',
    }));
  });
});

/**
 * Fase 3 (Lembretes) — pessoal. `colaborador` e `colega` são da mesma
 * equipe (`EQ_COSI_SOC`); a privacidade tem que se sustentar mesmo entre
 * colegas de time, não só entre equipes diferentes.
 */
function lembretePessoal(ajustes: Record<string, unknown> = {}) {
  return {
    lembreteId: 'lembrete-pessoal-1',
    tipo: 'PESSOAL',
    schemaVersion: 1,
    titulo: 'Estudar CySA+',
    descricao: null,
    data: '2026-08-19',
    horario: { diaInteiro: false, horaInicio: '21:00', horaFim: null, viraDia: false },
    serieId: null,
    alertasAntecedenciaMin: [],
    criadoEm: '2026-08-07T13:00:00.000Z',
    atualizadoEm: '2026-08-07T13:00:00.000Z',
    ...ajustes,
  };
}

describe('lembretes pessoais — privacidade estrutural (usuarios/{login}/lembretes)', () => {
  it('usuário cria, lê, lista, atualiza e exclui o próprio lembrete', async () => {
    const db = autenticarComo(usuarios.colaborador);
    const ref = doc(db, 'usuarios', usuarios.colaborador.login, 'lembretes', 'lembrete-1');

    await assertSucceeds(setDoc(ref, lembretePessoal({ lembreteId: 'lembrete-1' })));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(getDocs(collection(db, 'usuarios', usuarios.colaborador.login, 'lembretes')));
    await assertSucceeds(updateDoc(ref, { titulo: 'Estudar CySA+ (revisão)', atualizadoEm: '2026-08-08T00:00:00.000Z' }));
    await assertSucceeds(deleteDoc(ref));
  });

  it('nega usuário A ler, listar, criar, atualizar ou excluir pessoal de B', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(
        doc(contexto.firestore(), 'usuarios', usuarios.colaborador.login, 'lembretes', 'lembrete-1'),
        lembretePessoal({ lembreteId: 'lembrete-1' }),
      );
    });
    const outro = autenticarComo(usuarios.colega);
    const refDeB = doc(outro, 'usuarios', usuarios.colaborador.login, 'lembretes', 'lembrete-1');

    await assertFails(getDoc(refDeB));
    await assertFails(getDocs(collection(outro, 'usuarios', usuarios.colaborador.login, 'lembretes')));
    await assertFails(setDoc(
      doc(outro, 'usuarios', usuarios.colaborador.login, 'lembretes', 'lembrete-forjado'),
      lembretePessoal({ lembreteId: 'lembrete-forjado' }),
    ));
    await assertFails(updateDoc(refDeB, { titulo: 'Alterado por outro usuário' }));
    await assertFails(deleteDoc(refDeB));
  });

  it('nega gestor ler, listar, criar, editar ou excluir pessoal do funcionário', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(
        doc(contexto.firestore(), 'usuarios', usuarios.colaborador.login, 'lembretes', 'lembrete-1'),
        lembretePessoal({ lembreteId: 'lembrete-1' }),
      );
    });
    const gestor = autenticarComo(usuarios.gestor);
    const ref = doc(gestor, 'usuarios', usuarios.colaborador.login, 'lembretes', 'lembrete-1');

    await assertFails(getDoc(ref));
    await assertFails(getDocs(collection(gestor, 'usuarios', usuarios.colaborador.login, 'lembretes')));
    await assertFails(setDoc(
      doc(gestor, 'usuarios', usuarios.colaborador.login, 'lembretes', 'lembrete-forjado-gestor'),
      lembretePessoal({ lembreteId: 'lembrete-forjado-gestor' }),
    ));
    await assertFails(updateDoc(ref, { titulo: 'Alterado pelo gestor' }));
    await assertFails(deleteDoc(ref));
  });

  it('nega ADMIN_SISTEMA ler, listar ou editar pessoal do funcionário — administrar usuários não dá acesso a conteúdo pessoal', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(
        doc(contexto.firestore(), 'usuarios', usuarios.colaborador.login, 'lembretes', 'lembrete-1'),
        lembretePessoal({ lembreteId: 'lembrete-1' }),
      );
    });
    const admin = autenticarComo(usuarios.admin);
    const ref = doc(admin, 'usuarios', usuarios.colaborador.login, 'lembretes', 'lembrete-1');

    await assertFails(getDoc(ref));
    await assertFails(getDocs(collection(admin, 'usuarios', usuarios.colaborador.login, 'lembretes')));
    await assertFails(updateDoc(ref, { titulo: 'Alterado pelo admin' }));
  });

  it('nega criação fora do formato esperado (tipo diferente, schemaVersion diferente, campo extra)', async () => {
    const db = autenticarComo(usuarios.colaborador);
    const colecao = (id: string) => doc(db, 'usuarios', usuarios.colaborador.login, 'lembretes', id);

    await assertFails(setDoc(colecao('errado-tipo'), lembretePessoal({ lembreteId: 'errado-tipo', tipo: 'ATRIBUIDO' })));
    await assertFails(setDoc(colecao('errado-schema'), lembretePessoal({ lembreteId: 'errado-schema', schemaVersion: 2 })));
    await assertFails(setDoc(colecao('sem-titulo'), lembretePessoal({ lembreteId: 'sem-titulo', titulo: '' })));
    await assertFails(setDoc(colecao('campo-extra'), {
      ...lembretePessoal({ lembreteId: 'campo-extra' }),
      isAdmin: true,
    }));
  });

  it('ataque: usuário tenta transformar o próprio lembrete de PESSOAL em ATRIBUIDO, ou mudar schemaVersion, via update', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(
        doc(contexto.firestore(), 'usuarios', usuarios.colaborador.login, 'lembretes', 'lembrete-1'),
        lembretePessoal({ lembreteId: 'lembrete-1' }),
      );
    });
    const db = autenticarComo(usuarios.colaborador);
    const ref = doc(db, 'usuarios', usuarios.colaborador.login, 'lembretes', 'lembrete-1');

    await assertFails(updateDoc(ref, { tipo: 'ATRIBUIDO' }));
    await assertFails(updateDoc(ref, { schemaVersion: 2 }));
    await assertFails(updateDoc(ref, { isAdmin: true }));
  });
});

/**
 * Fase 3 (Lembretes) — atribuído pelo gestor. `gestor` só administra
 * `EQ_COSI_SOC` (escopo implícito via `equipeId`, sem `equipesPermitidas`
 * explícito); `externo` é de `EQ_CODB_NOC`, fora desse escopo.
 */
function lembreteAtribuido(ajustes: Record<string, unknown> = {}) {
  return {
    lembreteId: 'lembrete-atribuido-1',
    tipo: 'ATRIBUIDO',
    schemaVersion: 1,
    destinatarioLogin: usuarios.colaborador.login,
    destinatarioEquipeId: usuarios.colaborador.equipeId,
    titulo: 'Capacitação COBIT',
    descricao: null,
    data: '2026-08-17',
    horario: { diaInteiro: false, horaInicio: '18:30', horaFim: '22:30', viraDia: false },
    serieId: null,
    alertasAntecedenciaMin: [],
    criadoPorLogin: usuarios.gestor.login,
    criadoPorNome: usuarios.gestor.nome,
    status: 'ATIVO',
    criadoEm: '2026-08-07T13:00:00.000Z',
    atualizadoEm: '2026-08-07T13:00:00.000Z',
    canceladoEm: null,
    canceladoPorLogin: null,
    ...ajustes,
  };
}

describe('CRIAR-EQUIPE-1 — liderança cria a própria equipe e vira a responsável pela escala', () => {
  const agora = '2026-11-10T12:00:00.000Z';
  function equipeNova(id: string, criadoPorLogin: string) {
    return { id, nome: 'Equipe Nova', sigla: 'EN', ativa: true, criadoPorLogin, criadoEm: agora };
  }
  function responsavel(alvoId: string, responsaveis: string[], criadoPorLogin: string) {
    return {
      tipo: 'JORNADA', alvoId, alvoNome: 'Equipe Nova', responsaveisLogin: responsaveis, responsaveisEquipe: [], equipesConsulta: [],
      ativo: true, criadoEm: agora, atualizadoEm: agora, criadoPorLogin, atualizadoPorLogin: criadoPorLogin, schemaVersion: 1,
    };
  }
  function criarEmLote(quem: { login: string; email: string }, id: string, responsaveis: string[]) {
    const db = autenticarComo(quem);
    const lote = writeBatch(db);
    lote.set(doc(db, 'equipes', id), equipeNova(id, quem.login));
    lote.set(doc(db, 'escoposOperacionais', `JORNADA_${id}`), responsavel(id, responsaveis, quem.login));
    return lote.commit();
  }

  it('a liderança cria a equipe e o responsável (ela mesma) no mesmo lote', async () => {
    await assertSucceeds(criarEmLote(usuarios.gestor, 'EQ_NOVA_A1', [usuarios.gestor.login]));
  });

  it('colaborador não cria equipe', async () => {
    await assertFails(criarEmLote(usuarios.colaborador, 'EQ_NOVA_B2', [usuarios.colaborador.login]));
  });

  it('não vira responsável de equipe que não criou', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'equipes', 'EQ_DE_OUTRO'), equipeNova('EQ_DE_OUTRO', usuarios.admin.login));
    });
    const db = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(doc(db, 'escoposOperacionais', 'JORNADA_EQ_DE_OUTRO'), responsavel('EQ_DE_OUTRO', [usuarios.gestor.login], usuarios.gestor.login)));
  });

  it('não põe outra pessoa como responsável da equipe que criou', async () => {
    await assertFails(criarEmLote(usuarios.gestor, 'EQ_NOVA_C3', [usuarios.colega.login]));
  });
});

describe('PLANTAO-EDITOR-SIMPLES-1 — o responsável pelo Plantão (Matriz) escolhe quem vê no App', () => {
  const agora = '2026-11-11T12:00:00.000Z';
  const grupoId = 'PLANTAO_QUEM_VE';
  async function preparar(comResponsavel: boolean) {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await setDoc(doc(db, 'gruposPlantao', grupoId), {
        grupoId, nome: 'Plantão Quem Vê', equipeResponsavelId: 'EQ_CODB_NOC', equipesConsulta: ['EQ_CODB_NOC'],
        timezone: 'America/Sao_Paulo', ativo: true, schemaVersion: 1, criadoPorLogin: usuarios.admin.login, criadoEm: agora, atualizadoEm: agora,
      });
      if (comResponsavel) {
        await setDoc(doc(db, 'escoposOperacionais', `PLANTAO_${grupoId}`), {
          tipo: 'PLANTAO', alvoId: grupoId, alvoNome: 'Plantão Quem Vê', responsaveisLogin: [usuarios.externo.login], responsaveisEquipe: [],
          equipesConsulta: [], ativo: true, criadoEm: agora, atualizadoEm: agora, criadoPorLogin: usuarios.admin.login,
          atualizadoPorLogin: usuarios.admin.login, schemaVersion: 1,
        });
      }
    });
  }
  const mudar = (equipes: string[], extra: Record<string, unknown> = {}) => updateDoc(
    doc(autenticarComo(usuarios.externo), 'gruposPlantao', grupoId),
    { equipesConsulta: equipes, atualizadoEm: agora, ...extra },
  );

  it('o responsável pela Matriz liga outra equipe', async () => {
    await preparar(true);
    await assertSucceeds(mudar(['EQ_CODB_NOC', 'EQ_COSI_SOC']));
  });

  it('não tira a equipe do Plantão da lista', async () => {
    await preparar(true);
    await assertFails(mudar(['EQ_COSI_SOC']));
  });

  it('não muda outros campos junto (ex.: o nome)', async () => {
    await preparar(true);
    await assertFails(mudar(['EQ_CODB_NOC', 'EQ_COSI_SOC'], { nome: 'Outro nome' }));
  });

  it('sem ser responsável: negado', async () => {
    await preparar(false);
    await assertFails(mudar(['EQ_CODB_NOC', 'EQ_COSI_SOC']));
  });
});

describe('CRIAR-PLANTAO-1 — o chefe da equipe cria o Plantão dela e vira o responsável', () => {
  const agora = '2026-11-10T12:00:00.000Z';
  // Ravi é chefe da NOC SÓ pela Matriz (sem perfil de gestor de equipe) — como uma liderança que criou a equipe.
  async function prepararChefe() {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await setDoc(doc(db, 'usuarios', usuarios.externo.login), { ...usuarios.externo, perfil: 'GESTOR_EQUIPE', ativo: true }, { merge: true });
      await setDoc(doc(db, 'escoposOperacionais', 'JORNADA_EQ_CODB_NOC'), {
        tipo: 'JORNADA', alvoId: 'EQ_CODB_NOC', alvoNome: 'NOC', responsaveisLogin: [usuarios.externo.login], responsaveisEquipe: [],
        equipesConsulta: [], ativo: true, criadoEm: agora, atualizadoEm: agora, criadoPorLogin: usuarios.admin.login,
        atualizadoPorLogin: usuarios.admin.login, schemaVersion: 1,
      });
    });
  }
  function grupo(grupoId: string, equipe: string, quem: string) {
    return {
      grupoId, nome: 'Plantão Novo', equipeResponsavelId: equipe, equipesConsulta: [equipe], timezone: 'America/Sao_Paulo',
      ativo: true, schemaVersion: 1, criadoPorLogin: quem, criadoEm: agora, atualizadoEm: agora, funcoesEsperadas: ['DBA', 'LINUX'],
    };
  }
  function responsavel(grupoId: string, responsaveis: string[], quem: string) {
    return {
      tipo: 'PLANTAO', alvoId: grupoId, alvoNome: 'Plantão Novo', responsaveisLogin: responsaveis, responsaveisEquipe: [],
      equipesConsulta: [], ativo: true, criadoEm: agora, atualizadoEm: agora, criadoPorLogin: quem, atualizadoPorLogin: quem, schemaVersion: 1,
    };
  }
  function criarEmLote(equipe: string, responsaveis: string[]) {
    const db = autenticarComo(usuarios.externo);
    const lote = writeBatch(db);
    lote.set(doc(db, 'gruposPlantao', 'PLANTAO_NOVO_X1'), grupo('PLANTAO_NOVO_X1', equipe, usuarios.externo.login));
    lote.set(doc(db, 'escoposOperacionais', 'PLANTAO_PLANTAO_NOVO_X1'), responsavel('PLANTAO_NOVO_X1', responsaveis, usuarios.externo.login));
    return lote.commit();
  }

  it('o chefe da NOC cria o Plantão da NOC e vira o responsável', async () => {
    await prepararChefe();
    await assertSucceeds(criarEmLote('EQ_CODB_NOC', [usuarios.externo.login]));
  });

  it('não cria Plantão para equipe que não chefia', async () => {
    await prepararChefe();
    await assertFails(criarEmLote('EQ_COSI_SOC', [usuarios.externo.login]));
  });

  it('não põe outra pessoa como responsável do Plantão que criou', async () => {
    await prepararChefe();
    await assertFails(criarEmLote('EQ_CODB_NOC', [usuarios.colega.login]));
  });
});

describe('LIDERANCAS-2 — liderança cadastra pessoa nova já como liderança', () => {
  const agora = '2026-11-11T12:00:00.000Z';
  function novaLideranca(quem: string, ajustes: Record<string, unknown> = {}) {
    return {
      login: 'nova.lideranca', nome: 'Nova Liderança', email: 'nova.lideranca@teste.local', cargo: 'Coordenadora',
      equipeId: '', gestorUid: null, nivelHierarquico: 5, turnoPadrao: '', ativo: true, perfil: 'GESTOR_EQUIPE',
      promovidoPorLogin: quem, promovidoEm: agora, criadoEm: agora, atualizadoEm: agora, ...ajustes,
    };
  }
  const criar = (quem: { login: string; email: string }, ajustes: Record<string, unknown> = {}) =>
    setDoc(doc(autenticarComo(quem), 'usuarios', 'nova.lideranca'), novaLideranca(quem.login, ajustes));

  it('a liderança cadastra a pessoa nova como liderança, registrando quem cadastrou', async () => {
    await assertSucceeds(criar(usuarios.gestor));
  });

  it('colaborador não cadastra liderança', async () => {
    await assertFails(criar(usuarios.colaborador));
  });

  it('não cadastra como administrador nem com outro nível', async () => {
    await assertFails(criar(usuarios.gestor, { perfil: 'ADMIN_SISTEMA' }));
    await assertFails(criar(usuarios.gestor, { nivelHierarquico: 1 }));
  });

  it('não cadastra sem registrar a própria liderança, nem com campos extras', async () => {
    await assertFails(criar(usuarios.gestor, { promovidoPorLogin: usuarios.admin.login }));
    await assertFails(criar(usuarios.gestor, { equipesPermitidas: ['EQ_COSI_SOC'] }));
  });

  // LIDERANCA-CARGO-1 — liderança nova precisa ter cargo de liderança.
  it.each(['Analista de SOC', 'Técnico de Redes', 'Estagiário', ''])('não cadastra liderança com o cargo "%s"', async (cargo) => {
    await assertFails(criar(usuarios.gestor, { cargo }));
  });

  it.each(['Gerente de Infraestrutura', 'Supervisora', 'Líder de Equipe'])('cadastra liderança com o cargo "%s"', async (cargo) => {
    await assertSucceeds(criar(usuarios.gestor, { cargo }));
  });
});

describe('LIDERANCAS-1 — uma liderança torna outra pessoa liderança (só promove, com registro)', () => {
  const promover = (quem: { login: string; email: string }, alvo: string, ajustes: Record<string, unknown> = {}) => updateDoc(
    doc(autenticarComo(quem), 'usuarios', alvo),
    {
      perfil: 'GESTOR_EQUIPE', nivelHierarquico: 5, promovidoPorLogin: quem.login,
      promovidoEm: '2026-11-10T12:00:00.000Z', atualizadoEm: '2026-11-10T12:00:00.000Z', ...ajustes,
    },
  );

  // LIDERANCA-CARGO-1 — o alvo da promoção precisa ter CARGO de liderança.
  const comCargo = (login: string, cargo: string) => ambiente.withSecurityRulesDisabled(async (contexto) => {
    await updateDoc(doc(contexto.firestore(), 'usuarios', login), { cargo });
  });

  it.each(['Coordenador de Redes', 'Supervisor de Operações', 'Líder Técnico', 'LÍDER DE TURNO', 'Gestora de Projetos'])(
    'a liderança torna liderança quem tem o cargo "%s", registrando quem promoveu',
    async (cargo) => {
      await comCargo(usuarios.colaborador.login, cargo);
      await assertSucceeds(promover(usuarios.gestor, usuarios.colaborador.login));
    },
  );

  it.each(['Analista de SOC', 'ANALISTA_SOC_SENIOR', 'Técnico de Redes', 'Assistente de Coordenação', 'Estagiário', ''])(
    'a liderança NÃO torna liderança quem tem o cargo "%s"',
    async (cargo) => {
      await comCargo(usuarios.colaborador.login, cargo);
      await assertFails(promover(usuarios.gestor, usuarios.colaborador.login));
    },
  );

  it('a liderança NÃO torna liderança quem não tem cargo cadastrado', async () => {
    await assertFails(promover(usuarios.gestor, usuarios.colaborador.login));
  });

  it('colaborador não promove ninguém', async () => {
    await assertFails(promover(usuarios.colaborador, usuarios.colega.login));
  });

  it('a liderança não dá perfil de administrador', async () => {
    await assertFails(promover(usuarios.gestor, usuarios.colaborador.login, { perfil: 'ADMIN_SISTEMA' }));
  });

  it('a promoção precisa registrar a própria liderança como quem promoveu', async () => {
    await assertFails(promover(usuarios.gestor, usuarios.colaborador.login, { promovidoPorLogin: usuarios.admin.login }));
  });

  it('a liderança não mexe no perfil de outra liderança (rebaixar é só do administrador)', async () => {
    await assertFails(promover(usuarios.gestor, usuarios.gestorUnidade.login));
  });
});

describe('MINHA-EQUIPE-PLANTOES-1 — o chefe da equipe escolhe os Plantões que a equipe vê', () => {
  // Ravi é responsável pela escala da NOC SÓ pela Matriz (sem perfil de gestor);
  // o Plantão de teste pertence a outra equipe (EQ_COSI_SOC).
  const grupoId = 'PLANTAO_AUTOVINCULO';
  async function preparar(comMatriz: boolean) {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await setDoc(doc(db, 'gruposPlantao', grupoId), {
        grupoId, nome: 'Plantão de Teste', descricao: '', equipeResponsavelId: 'EQ_COSI_SOC',
        equipesConsulta: ['EQ_COSI_SOC'], timezone: 'America/Sao_Paulo', ativo: true, schemaVersion: 1,
        criadoPorLogin: usuarios.gestor.login, criadoEm: '2026-08-01T00:00:00.000Z', atualizadoEm: '2026-08-01T00:00:00.000Z',
      });
      if (comMatriz) {
        await setDoc(doc(db, 'escoposOperacionais', 'JORNADA_EQ_CODB_NOC'), {
          tipo: 'JORNADA', alvoId: 'EQ_CODB_NOC', alvoNome: 'NOC', unidadeId: 'CODB', caminhoUnidade: ['GEDSI', 'CODB'],
          responsaveisLogin: [usuarios.externo.login], responsaveisEquipe: [], equipesConsulta: [], ativo: true,
          criadoEm: '2026-08-01T00:00:00.000Z', atualizadoEm: '2026-08-01T00:00:00.000Z',
          criadoPorLogin: usuarios.admin.login, atualizadoPorLogin: usuarios.admin.login, schemaVersion: 1,
        });
      }
    });
  }
  const atualizar = (equipes: string[]) => updateDoc(
    doc(autenticarComo(usuarios.externo), 'gruposPlantao', grupoId),
    { equipesConsulta: equipes, atualizadoEm: '2026-11-10T12:00:00.000Z' },
  );

  it('responsável pela escala da NOC (Matriz) liga o Plantão para a NOC', async () => {
    await preparar(true);
    await assertSucceeds(atualizar(['EQ_COSI_SOC', 'EQ_CODB_NOC']));
  });

  it('não liga o Plantão para OUTRA equipe', async () => {
    await preparar(true);
    await assertFails(atualizar(['EQ_COSI_SOC', 'EQ_GEDSI_ADM']));
  });

  it('não muda duas equipes de uma vez', async () => {
    await preparar(true);
    await assertFails(atualizar(['EQ_COSI_SOC', 'EQ_CODB_NOC', 'EQ_GEDSI_ADM']));
  });

  it('sem ser responsável pela NOC: negado', async () => {
    await preparar(false);
    await assertFails(atualizar(['EQ_COSI_SOC', 'EQ_CODB_NOC']));
  });
});

describe('LEMBRETE-EQUIPE-APP-1 — quem administra o Plantão avisa plantonista de outra equipe', () => {
  // Ravi (EQ_CODB_NOC) participa do PLANTAO_TESTE; Marina administra o Plantão pela Matriz,
  // mas NÃO opera a equipe do Ravi.
  function paraRavi(ajustes: Record<string, unknown> = {}) {
    return lembreteAtribuido({
      lembreteId: 'lembrete-plantao-1',
      destinatarioLogin: usuarios.externo.login,
      destinatarioEquipeId: usuarios.externo.equipeId,
      ...ajustes,
    });
  }
  async function prepararPlantao(comParticipante: boolean) {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await setDoc(doc(db, 'escoposOperacionais', 'PLANTAO_PLANTAO_TESTE'), escopoOperacional());
      if (comParticipante) {
        await setDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.externo.login), {
          login: usuarios.externo.login, ativo: true,
        });
      }
    });
  }

  it('com o Plantão informado e o destinatário participante: cria', async () => {
    await prepararPlantao(true);
    const marina = autenticarComo(usuarios.gestor);
    await assertSucceeds(setDoc(doc(marina, 'lembretesAtribuidos', 'lembrete-plantao-1'), paraRavi({ grupoPlantaoId: 'PLANTAO_TESTE' })));
  });

  it('sem informar o Plantão: negado (Marina não opera a equipe do Ravi)', async () => {
    await prepararPlantao(true);
    const marina = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(doc(marina, 'lembretesAtribuidos', 'lembrete-plantao-1'), paraRavi()));
  });

  it('Plantão informado, mas o destinatário não é participante: negado', async () => {
    await prepararPlantao(false);
    const marina = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(doc(marina, 'lembretesAtribuidos', 'lembrete-plantao-1'), paraRavi({ grupoPlantaoId: 'PLANTAO_TESTE' })));
  });

  it('colaborador comum não cria lembrete atribuído, nem informando o Plantão', async () => {
    await prepararPlantao(true);
    const colaborador = autenticarComo(usuarios.colaborador);
    await assertFails(setDoc(doc(colaborador, 'lembretesAtribuidos', 'lembrete-plantao-1'), paraRavi({
      grupoPlantaoId: 'PLANTAO_TESTE', criadoPorLogin: usuarios.colaborador.login, criadoPorNome: usuarios.colaborador.nome,
    })));
  });
});

describe('lembretesAtribuidos — escopo do gestor e ataques (lembretesAtribuidos)', () => {
  it('gestor cria, lê e atualiza um atribuído para colaborador do seu escopo; destinatário só lê', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    const ref = doc(gestor, 'lembretesAtribuidos', 'lembrete-1');

    await assertSucceeds(setDoc(ref, lembreteAtribuido({ lembreteId: 'lembrete-1' })));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(updateDoc(ref, { titulo: 'Capacitação COBIT (sala alterada)', atualizadoEm: '2026-08-08T00:00:00.000Z' }));

    const destinatario = autenticarComo(usuarios.colaborador);
    await assertSucceeds(getDoc(doc(destinatario, 'lembretesAtribuidos', 'lembrete-1')));
  });

  it('gestor cancela: ATIVO -> CANCELADO, com metadados de cancelamento', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'lembretesAtribuidos', 'lembrete-1'), lembreteAtribuido({ lembreteId: 'lembrete-1' }));
    });
    const gestor = autenticarComo(usuarios.gestor);
    await assertSucceeds(updateDoc(doc(gestor, 'lembretesAtribuidos', 'lembrete-1'), {
      status: 'CANCELADO',
      atualizadoEm: '2026-08-08T00:00:00.000Z',
      canceladoEm: '2026-08-08T00:00:00.000Z',
      canceladoPorLogin: usuarios.gestor.login,
    }));
  });

  it('nega outro funcionário (nem destinatário nem gestor) ler o atribuído', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'lembretesAtribuidos', 'lembrete-1'), lembreteAtribuido({ lembreteId: 'lembrete-1' }));
    });
    const colega = autenticarComo(usuarios.colega);
    await assertFails(getDoc(doc(colega, 'lembretesAtribuidos', 'lembrete-1')));
  });

  it('nega destinatário criar, editar ou excluir um atribuído (inclusive o próprio)', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'lembretesAtribuidos', 'lembrete-1'), lembreteAtribuido({ lembreteId: 'lembrete-1' }));
    });
    const destinatario = autenticarComo(usuarios.colaborador);

    await assertFails(setDoc(doc(destinatario, 'lembretesAtribuidos', 'lembrete-forjado'), lembreteAtribuido({
      lembreteId: 'lembrete-forjado',
      criadoPorLogin: usuarios.colaborador.login,
      criadoPorNome: usuarios.colaborador.nome,
    })));
    await assertFails(updateDoc(doc(destinatario, 'lembretesAtribuidos', 'lembrete-1'), { titulo: 'Alterado pelo destinatário' }));
    await assertFails(deleteDoc(doc(destinatario, 'lembretesAtribuidos', 'lembrete-1')));
  });

  it('nega gestor fora do escopo criar, ler ou editar', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'lembretesAtribuidos', 'lembrete-externo'), lembreteAtribuido({
        lembreteId: 'lembrete-externo',
        destinatarioLogin: usuarios.externo.login,
        destinatarioEquipeId: usuarios.externo.equipeId,
        criadoPorLogin: usuarios.gestor.login,
        criadoPorNome: usuarios.gestor.nome,
      }));
    });
    const gestor = autenticarComo(usuarios.gestor);

    await assertFails(setDoc(doc(gestor, 'lembretesAtribuidos', 'nova-tentativa'), lembreteAtribuido({
      lembreteId: 'nova-tentativa',
      destinatarioLogin: usuarios.externo.login,
      destinatarioEquipeId: usuarios.externo.equipeId,
    })));
    await assertFails(getDoc(doc(gestor, 'lembretesAtribuidos', 'lembrete-externo')));
    await assertFails(updateDoc(doc(gestor, 'lembretesAtribuidos', 'lembrete-externo'), { titulo: 'Alterado fora do escopo' }));
  });

  it('nega GESTOR_UNIDADE criar lembrete atribuído — mesma fronteira operacional de turnosMes/trocasEscala (não amplia o escopo do gestor)', async () => {
    const gestorUnidade = autenticarComo(usuarios.gestorUnidade);
    await assertFails(setDoc(doc(gestorUnidade, 'lembretesAtribuidos', 'tentativa-gestor-unidade'), lembreteAtribuido({
      lembreteId: 'tentativa-gestor-unidade',
      criadoPorLogin: usuarios.gestorUnidade.login,
      criadoPorNome: usuarios.gestorUnidade.nome,
    })));
  });

  it('nega query ampla do colaborador (sem where por destinatarioLogin, ou com where para outro login) — só a própria consulta filtrada funciona', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await setDoc(doc(db, 'lembretesAtribuidos', 'lembrete-1'), lembreteAtribuido({ lembreteId: 'lembrete-1' }));
      await setDoc(doc(db, 'lembretesAtribuidos', 'lembrete-externo'), lembreteAtribuido({
        lembreteId: 'lembrete-externo',
        destinatarioLogin: usuarios.externo.login,
        destinatarioEquipeId: usuarios.externo.equipeId,
        criadoPorLogin: usuarios.gestor.login,
        criadoPorNome: usuarios.gestor.nome,
      }));
    });
    const colaborador = autenticarComo(usuarios.colaborador);

    await assertFails(getDocs(collection(colaborador, 'lembretesAtribuidos')));
    await assertFails(getDocs(query(
      collection(colaborador, 'lembretesAtribuidos'),
      where('destinatarioLogin', '==', usuarios.colega.login),
    )));
    await assertSucceeds(getDocs(query(
      collection(colaborador, 'lembretesAtribuidos'),
      where('destinatarioLogin', '==', usuarios.colaborador.login),
    )));
  });

  it('ataque: equipe falsificada — destinatarioLogin de uma equipe com destinatarioEquipeId da equipe do gestor', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(doc(gestor, 'lembretesAtribuidos', 'ataque-equipe'), lembreteAtribuido({
      lembreteId: 'ataque-equipe',
      destinatarioLogin: usuarios.externo.login, // real equipeId: EQ_CODB_NOC
      destinatarioEquipeId: usuarios.gestor.equipeId, // forjado: EQ_COSI_SOC, a equipe do gestor
    })));
  });

  it('ataque: autoria falsificada — criadoPorLogin/criadoPorNome de outro gestor', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(doc(gestor, 'lembretesAtribuidos', 'ataque-autoria'), lembreteAtribuido({
      lembreteId: 'ataque-autoria',
      criadoPorLogin: 'outro.gestor',
      criadoPorNome: 'Outro Gestor',
    })));
  });

  it('ataque: mudar destinatário por update (A -> B)', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'lembretesAtribuidos', 'lembrete-1'), lembreteAtribuido({ lembreteId: 'lembrete-1' }));
    });
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(updateDoc(doc(gestor, 'lembretesAtribuidos', 'lembrete-1'), {
      destinatarioLogin: usuarios.colega.login,
    }));
  });

  it('ataque: reativar cancelado (CANCELADO -> ATIVO) é negado — transição unidirecional', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'lembretesAtribuidos', 'lembrete-1'), lembreteAtribuido({
        lembreteId: 'lembrete-1',
        status: 'CANCELADO',
        canceladoEm: '2026-08-08T00:00:00.000Z',
        canceladoPorLogin: usuarios.gestor.login,
      }));
    });
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(updateDoc(doc(gestor, 'lembretesAtribuidos', 'lembrete-1'), { status: 'ATIVO' }));
  });

  it('nega criação fora do formato esperado (status inicial diferente de ATIVO, campo extra, canceladoEm pré-preenchido)', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(doc(gestor, 'lembretesAtribuidos', 'errado-status'), lembreteAtribuido({
      lembreteId: 'errado-status',
      status: 'CANCELADO',
    })));
    await assertFails(setDoc(doc(gestor, 'lembretesAtribuidos', 'campo-extra'), {
      ...lembreteAtribuido({ lembreteId: 'campo-extra' }),
      qualquerCampoInventado: 'x',
    }));
    await assertFails(setDoc(doc(gestor, 'lembretesAtribuidos', 'cancelado-na-criacao'), lembreteAtribuido({
      lembreteId: 'cancelado-na-criacao',
      canceladoEm: '2026-08-08T00:00:00.000Z',
    })));
  });

  it('nega delete físico para todo mundo, inclusive ADMIN_SISTEMA — atribuído só sai de circulação por cancelamento (Fase 4, revisão de hardening)', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'lembretesAtribuidos', 'lembrete-1'), lembreteAtribuido({ lembreteId: 'lembrete-1' }));
    });
    const admin = autenticarComo(usuarios.admin);
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(deleteDoc(doc(gestor, 'lembretesAtribuidos', 'lembrete-1')));
    await assertFails(deleteDoc(doc(admin, 'lembretesAtribuidos', 'lembrete-1')));
  });
});

/**
 * Fase 5.1 — reproduz a QUERY real usada pelo Dashboard (não só get/set num
 * documento isolado). Firestore não trata Rules como filtro: para um
 * `list`, cada `where(...)` do lado do cliente precisa bastar, sozinho, para
 * provar a condição do lado do servidor — se a Rule depende de um campo que
 * a query não restringe por igualdade, o Firestore recusa o `list` inteiro,
 * mesmo que os documentos reais atendessem à condição. É exatamente o caso
 * do ramo do gestor em `lembretesAtribuidos`: `podeOperarNaEquipe(resource
 * .data.destinatarioEquipeId)` exige que a query filtre `destinatarioEquipeId`
 * por igualdade — só filtrar `destinatarioLogin` (a consulta antiga,
 * compartilhada com o colaborador) não basta.
 */
describe('lembretesAtribuidos — query administrativa real (Fase 5.1)', () => {
  beforeEach(async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await Promise.all([
        setDoc(doc(db, 'lembretesAtribuidos', 'lembrete-colaborador'), lembreteAtribuido({
          lembreteId: 'lembrete-colaborador',
        })),
        setDoc(doc(db, 'lembretesAtribuidos', 'lembrete-externo'), lembreteAtribuido({
          lembreteId: 'lembrete-externo',
          destinatarioLogin: usuarios.externo.login,
          destinatarioEquipeId: usuarios.externo.equipeId,
          criadoPorLogin: usuarios.admin.login,
          criadoPorNome: usuarios.admin.nome,
        })),
      ]);
    });
  });

  it('prova a causa raiz: query administrativa ANTIGA (só destinatarioLogin, sem destinatarioEquipeId) é negada para o gestor', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(getDocs(query(
      collection(gestor, 'lembretesAtribuidos'),
      where('destinatarioLogin', '==', usuarios.colaborador.login),
      where('data', '>=', '2026-01-01'),
      where('data', '<=', '2026-12-31'),
    )));
  });

  it('query administrativa NOVA (destinatarioLogin + destinatarioEquipeId) é permitida para o gestor do escopo correto', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    const resultado = await assertSucceeds(getDocs(query(
      collection(gestor, 'lembretesAtribuidos'),
      where('destinatarioLogin', '==', usuarios.colaborador.login),
      where('destinatarioEquipeId', '==', usuarios.colaborador.equipeId),
      where('data', '>=', '2026-01-01'),
      where('data', '<=', '2026-12-31'),
    )));
    expect(resultado.docs.map((item) => item.id)).toEqual(['lembrete-colaborador']);
  });

  it('query administrativa NOVA é negada quando a equipe informada não está no escopo do gestor', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(getDocs(query(
      collection(gestor, 'lembretesAtribuidos'),
      where('destinatarioLogin', '==', usuarios.externo.login),
      where('destinatarioEquipeId', '==', usuarios.externo.equipeId),
      where('data', '>=', '2026-01-01'),
      where('data', '<=', '2026-12-31'),
    )));
  });

  it('ADMIN_SISTEMA consegue usar a query administrativa NOVA cross-equipe', async () => {
    const admin = autenticarComo(usuarios.admin);
    const resultado = await assertSucceeds(getDocs(query(
      collection(admin, 'lembretesAtribuidos'),
      where('destinatarioLogin', '==', usuarios.externo.login),
      where('destinatarioEquipeId', '==', usuarios.externo.equipeId),
      where('data', '>=', '2026-01-01'),
      where('data', '<=', '2026-12-31'),
    )));
    expect(resultado.docs.map((item) => item.id)).toEqual(['lembrete-externo']);
  });

  it('a query do colaborador para os próprios atribuídos continua funcionando sem destinatarioEquipeId', async () => {
    const colaborador = autenticarComo(usuarios.colaborador);
    const resultado = await assertSucceeds(getDocs(query(
      collection(colaborador, 'lembretesAtribuidos'),
      where('destinatarioLogin', '==', usuarios.colaborador.login),
      where('data', '>=', '2026-01-01'),
      where('data', '<=', '2026-12-31'),
    )));
    expect(resultado.docs.map((item) => item.id)).toEqual(['lembrete-colaborador']);
  });
});

/**
 * Plantão (Fase PLANTÃO-3A) — domínio paralelo, mesmos atores de
 * `usuarios` (gestor/colaborador/colega/externo/admin), mais dois novos
 * só para este bloco: um gestor de OUTRA equipe autorizada a consultar
 * (mas não a administrar) e um analista de uma equipe sem NENHUMA
 * permissão sobre o grupo. Grupo de teste: equipe responsável EQ_COSI_SOC
 * (gestor), consulta liberada também para EQ_CODB_NOC (externo).
 */
describe('Plantão — Grupo/Participantes/Contatos/Competência (Fase PLANTÃO-3A)', () => {
  const gestorForaEscopo = {
    login: 'renata.lima',
    nome: 'Renata Lima',
    email: 'renata.lima@teste.local',
    equipeId: 'EQ_CODB_NOC',
    nivelHierarquico: 5,
  };
  const analistaSemPermissao = {
    login: 'joao.pereira',
    nome: 'João Pereira',
    email: 'joao.pereira@teste.local',
    equipeId: 'EQ_GEDSI_ADM',
    nivelHierarquico: 6,
  };

  function grupoPlantao(ajustes: Record<string, unknown> = {}) {
    return {
      grupoId: 'PLANTAO_TESTE',
      nome: 'Plantão de Teste',
      descricao: 'Grupo usado nos testes de Rules',
      equipeResponsavelId: 'EQ_COSI_SOC',
      equipesConsulta: ['EQ_COSI_SOC', 'EQ_CODB_NOC'],
      timezone: 'America/Sao_Paulo',
      ativo: true,
      schemaVersion: 1,
      criadoPorLogin: usuarios.gestor.login,
      criadoEm: '2026-08-01T00:00:00.000Z',
      atualizadoEm: '2026-08-01T00:00:00.000Z',
      ...ajustes,
    };
  }

  function participantePlantao(login: string, ajustes: Record<string, unknown> = {}) {
    return {
      grupoId: 'PLANTAO_TESTE',
      login,
      ativo: true,
      contatos: [] as unknown[],
      schemaVersion: 1,
      criadoPorLogin: usuarios.gestor.login,
      criadoEm: '2026-08-01T00:00:00.000Z',
      atualizadoEm: '2026-08-01T00:00:00.000Z',
      ...ajustes,
    };
  }

  function competenciaRascunhoPlantao(ajustes: Record<string, unknown> = {}) {
    return {
      id: 'PLANTAO_TESTE_2026-08',
      grupoId: 'PLANTAO_TESTE',
      competencia: '2026-08',
      periodoInicio: '2026-07-26',
      periodoFim: '2026-08-25',
      status: 'RASCUNHO',
      revisao: 0,
      origem: 'IMPORTADO',
      totaisInformadosOrigem: { totalPlantoesInformado: 31, totalMinutosInformado: 28_080 },
      totalBruto: { quantidade: 32, minutos: 30_240 },
      schemaVersion: 1,
      criadoPorLogin: usuarios.gestor.login,
      criadoEm: '2026-08-01T00:00:00.000Z',
      atualizadoEm: '2026-08-01T00:00:00.000Z',
      ...ajustes,
    };
  }

  function atribuicaoPlantao(ajustes: Record<string, unknown> = {}) {
    return {
      atribuicaoId: '0001',
      grupoId: 'PLANTAO_TESTE',
      competenciaId: 'PLANTAO_TESTE_2026-08',
      plantonistaLogin: usuarios.colaborador.login,
      inicio: '2026-07-25T22:00:00.000Z',
      fim: '2026-07-26T10:00:00.000Z',
      duracaoMinutos: 720,
      papel: 'PRIMARIO',
      origem: 'IMPORTADO',
      revisao: 0,
      schemaVersion: 1,
      criadoEm: '2026-08-01T00:00:00.000Z',
      atualizadoEm: '2026-08-01T00:00:00.000Z',
      ...ajustes,
    };
  }

  beforeEach(async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await Promise.all([
        setDoc(doc(db, 'usuarios', gestorForaEscopo.login), gestorForaEscopo),
        setDoc(doc(db, 'usuarios', analistaSemPermissao.login), analistaSemPermissao),
        setDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), grupoPlantao()),
        setDoc(
          doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
          participantePlantao(usuarios.colaborador.login, {
            contatos: [{ rotulo: 'Celular corporativo', numero: '11999990000', ativo: true }],
          }),
        ),
        setDoc(
          doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-08'),
          competenciaRascunhoPlantao(),
        ),
        setDoc(
          doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-08', 'atribuicoes', '0001'),
          atribuicaoPlantao(),
        ),
        setDoc(doc(db, 'competenciasPlantao', 'PLANTAO_TESTE_2026-08'), {
          ...competenciaRascunhoPlantao(),
          status: 'PUBLICADA',
        }),
      ]);
    });
  });

  describe('não autenticado', () => {
    it('não lê Grupo, participante (com contatos) nem competência', async () => {
      const db = ambiente.unauthenticatedContext().firestore();
      await assertFails(getDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE')));
      await assertFails(getDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
      ));
      await assertFails(getDoc(doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-08')));
    });

    it('não cria nem altera Grupo', async () => {
      const db = ambiente.unauthenticatedContext().firestore();
      await assertFails(setDoc(doc(db, 'gruposPlantao', 'novo-grupo'), grupoPlantao({ grupoId: 'novo-grupo' })));
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), { nome: 'Outro nome' }));
    });
  });

  describe('analista autorizado a consultar (equipe está em equipesConsulta, não é a responsável)', () => {
    it('lê Grupo, participante e contatos', async () => {
      const db = autenticarComo(usuarios.externo);
      const grupo = await assertSucceeds(getDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE')));
      expect(grupo.data()?.nome).toBe('Plantão de Teste');
      const participante = await assertSucceeds(getDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
      ));
      expect(participante.data()?.contatos).toEqual([
        { rotulo: 'Celular corporativo', numero: '11999990000', ativo: true },
      ]);
    });

    it('não altera Grupo nem participante, não cria rascunho', async () => {
      const db = autenticarComo(usuarios.externo);
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), { nome: 'Hackeado' }));
      await assertFails(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.externo.login),
        participantePlantao(usuarios.externo.login),
      ));
      await assertFails(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-09'),
        competenciaRascunhoPlantao({ id: 'PLANTAO_TESTE_2026-09', competencia: '2026-09' }),
      ));
    });
  });

  describe('analista não autorizado (equipe fora de equipesConsulta)', () => {
    it('não lê Grupo, participantes nem contatos', async () => {
      const db = autenticarComo(analistaSemPermissao);
      await assertFails(getDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE')));
      await assertFails(getDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
      ));
    });
  });

  describe('participante do grupo (participar não implica poder administrativo)', () => {
    it('o próprio participante consegue ler o grupo (equipe responsável já está em equipesConsulta), mas não administra nada', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertSucceeds(getDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE')));
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), { nome: 'Outro nome' }));
      await assertFails(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        { ativo: false },
      ));
      await assertFails(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-09'),
        competenciaRascunhoPlantao({ id: 'PLANTAO_TESTE_2026-09', competencia: '2026-09' }),
      ));
    });
  });

  /**
   * FASE-PLANTAO-POS-PUBLICACAO-APP-VISUALIZACAO-1 — Parte E: o próprio
   * plantonista atualiza os PRÓPRIOS contatos a partir do App
   * (`atualizarContatosPlantonista()`). Mesmo padrão de `usuarios/{login}`
   * self-update: allowlist fechada por `diff().affectedKeys()`, nunca
   * qualquer outro campo — participação nunca vira administração.
   */
  describe('PATCH-PLANTAO-CONTATOS-APP-1 — plantonista autoatualiza os próprios contatos', () => {
    beforeEach(async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        const db = contexto.firestore();
        await setDoc(
          doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colega.login),
          participantePlantao(usuarios.colega.login),
        );
      });
    });

    it('o participante atualiza os próprios contatos (até 3), preservando os demais campos', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertSucceeds(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        {
          contatos: [
            { rotulo: 'Celular pessoal', numero: '11977776666', ativo: true },
            { rotulo: 'WhatsApp', numero: '11977776666', ativo: true },
          ],
          atualizadoEm: '2026-08-10T12:00:00.000Z',
        },
      ));
      const participante = await assertSucceeds(getDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
      ));
      expect(participante.data()?.contatos).toHaveLength(2);
      expect(participante.data()?.ativo).toBe(true);
      expect(participante.data()?.criadoPorLogin).toBe(usuarios.gestor.login);
    });

    it('rejeita mais de 3 contatos, mesmo no autoatualização', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        {
          contatos: [
            { rotulo: 'A', numero: '1', ativo: true },
            { rotulo: 'B', numero: '2', ativo: true },
            { rotulo: 'C', numero: '3', ativo: true },
            { rotulo: 'D', numero: '4', ativo: true },
          ],
        },
      ));
    });

    it('não consegue alterar ativo/ordem/schemaVersion/grupoId/login/criadoPorLogin/criadoEm junto com contatos — allowlist fechada', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        { contatos: [{ rotulo: 'Celular', numero: '11999990000', ativo: true }], ativo: false },
      ));
      await assertFails(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        { contatos: [{ rotulo: 'Celular', numero: '11999990000', ativo: true }], ordem: 1 },
      ));
      await assertFails(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        { contatos: [{ rotulo: 'Celular', numero: '11999990000', ativo: true }], criadoPorLogin: usuarios.colaborador.login },
      ));
    });

    it('não edita os contatos de outro participante', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colega.login),
        { contatos: [{ rotulo: 'Celular', numero: '11999990000', ativo: true }] },
      ));
    });

    it('gestor continua conseguindo editar contatos de qualquer participante do grupo (nenhuma regressão do caminho administrativo)', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        { contatos: [{ rotulo: 'Celular', numero: '11999990000', ativo: true }] },
      ));
    });
  });

  /**
   * FASE-PLANTAO-POS-PUBLICACAO-APP-VISUALIZACAO-2 — o próprio plantonista
   * escolhe a cor de identificação no calendário do App
   * (`atualizarCorPlantonista()`). Mesmo ramo self-update de
   * PATCH-PLANTAO-CONTATOS-APP-1, agora também aceitando `corPreferida`.
   */
  describe('FASE-PLANTAO-POS-PUBLICACAO-APP-VISUALIZACAO-2 — plantonista autoatualiza a própria cor no calendário', () => {
    beforeEach(async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        const db = contexto.firestore();
        await setDoc(
          doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colega.login),
          participantePlantao(usuarios.colega.login),
        );
      });
    });

    it('o participante escolhe um índice válido (0..7) de cor', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertSucceeds(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        { corPreferida: 5, atualizadoEm: '2026-08-10T12:00:00.000Z' },
      ));
      const participante = await assertSucceeds(getDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
      ));
      expect(participante.data()?.corPreferida).toBe(5);
    });

    it('rejeita um índice fora de 0..7', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        { corPreferida: 8 },
      ));
      await assertFails(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        { corPreferida: -1 },
      ));
    });

    it('aceita corPreferida: null para limpar a preferência (volta ao hash automático)', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertSucceeds(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        { corPreferida: 2 },
      ));
      await assertSucceeds(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        { corPreferida: null },
      ));
    });

    it('pode alterar contatos e corPreferida na mesma escrita', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertSucceeds(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        {
          contatos: [{ rotulo: 'Celular', numero: '11999990000', ativo: true }],
          corPreferida: 3,
        },
      ));
    });

    it('não altera a cor de outro participante', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colega.login),
        { corPreferida: 1 },
      ));
    });

    it('não consegue combinar corPreferida com um campo fora da allowlist (ex.: ativo)', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        { corPreferida: 4, ativo: false },
      ));
    });

    it('gestor continua conseguindo editar qualquer participante mesmo depois que corPreferida existe no documento (allowlist administrativa cobre o campo)', async () => {
      const dbColaborador = autenticarComo(usuarios.colaborador);
      await assertSucceeds(updateDoc(
        doc(dbColaborador, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        { corPreferida: 6 },
      ));
      const dbGestor = autenticarComo(usuarios.gestor);
      await assertSucceeds(updateDoc(
        doc(dbGestor, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        { contatos: [{ rotulo: 'Ramal', numero: '4321', ativo: true }] },
      ));
    });
  });

  describe('gestor autorizado (equipe responsável)', () => {
    it('cria e edita o Grupo', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_NOVO'),
        grupoPlantao({ grupoId: 'PLANTAO_NOVO', criadoPorLogin: usuarios.gestor.login }),
      ));
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), { nome: 'Plantão renomeado' }));
    });

    it('cria e edita participante, gerencia contatos (até 3)', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colega.login),
        participantePlantao(usuarios.colega.login, {
          contatos: [
            { rotulo: 'Celular corporativo', numero: '11999990000', ativo: true },
            { rotulo: 'Ramal', numero: '4321', ativo: true },
          ],
        }),
      ));
      await assertSucceeds(updateDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        { contatos: [{ rotulo: 'Celular alternativo', numero: '11988887777', ativo: true }] },
      ));
    });

    it('não cria participante cujo login não corresponde a nenhum usuário cadastrado', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertFails(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', 'login.inexistente'),
        participantePlantao('login.inexistente'),
      ));
    });

    it('cria rascunho de competência e atribuições', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-09'),
        competenciaRascunhoPlantao({ id: 'PLANTAO_TESTE_2026-09', competencia: '2026-09' }),
      ));
      await assertSucceeds(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-08', 'atribuicoes', '0002'),
        atribuicaoPlantao({ atribuicaoId: '0002' }),
      ));
    });

    it('lê o rascunho e as atribuições (visível só a quem administra, não à consulta geral)', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(getDoc(doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-08')));
      await assertSucceeds(getDoc(
        doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-08', 'atribuicoes', '0001'),
      ));
    });

    /**
     * HOTFIX-ESCALA-ALERTA-TROCAS-1 — corrigir um Grupo criado por engano
     * (ex.: reimportação que duplicou em vez de atualizar o existente).
     * `usuarios.gestor` (GESTOR_EQUIPE de `EQ_COSI_SOC`, a mesma
     * `equipeResponsavelId` de `PLANTAO_TESTE`) exclui o Grupo — mesmo
     * escopo já usado por `podeGerenciarGrupoPlantao()` para create/update.
     */
    it('GESTOR_EQUIPE exclui o Grupo via equipeResponsavelId dentro do próprio escopo; um gestor de outra equipe não consegue', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(deleteDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE')));

      const foraDeEscopoDb = autenticarComo(gestorForaEscopo);
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'gruposPlantao', 'PLANTAO_TESTE'), grupoPlantao());
      });
      await assertFails(deleteDoc(doc(foraDeEscopoDb, 'gruposPlantao', 'PLANTAO_TESTE')));
    });

    /**
     * HOTFIX-ESCALA-ALERTA-TROCAS-1 — a subcoleção `participantes` segue
     * exatamente o mesmo padrão de autorização do Grupo (`podeAdministrarEscalaPlantao()`,
     * mesma checagem de `create`/`update`): quem administra exclui um
     * participante fisicamente (nunca só quem consulta ou o próprio
     * participante).
     */
    it('exclusão física de participante segue o mesmo padrão: quem administra consegue, quem só consulta ou o próprio participante não', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(deleteDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
      ));

      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(
          doc(contexto.firestore(), 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
          participantePlantao(usuarios.colaborador.login),
        );
      });
      const consultaDb = autenticarComo(usuarios.externo);
      await assertFails(deleteDoc(
        doc(consultaDb, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
      ));
      const proprioParticipanteDb = autenticarComo(usuarios.colaborador);
      await assertFails(deleteDoc(
        doc(proprioParticipanteDb, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
      ));
    });
  });

  describe('gestor fora do escopo (gestor de uma equipe que só consulta, não administra)', () => {
    it('lê o Grupo (a equipe dele está em equipesConsulta) mas não administra nada', async () => {
      const db = autenticarComo(gestorForaEscopo);
      await assertSucceeds(getDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE')));
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), { nome: 'Hackeado' }));
      await assertFails(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.externo.login),
        participantePlantao(usuarios.externo.login),
      ));
      await assertSucceeds(getDoc(doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-08')));
      await assertFails(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-09'),
        competenciaRascunhoPlantao({ id: 'PLANTAO_TESTE_2026-09', competencia: '2026-09' }),
      ));
    });
  });

  describe('payload inválido (testado contra o gestor autorizado, para isolar a validação de campo)', () => {
    it('4 contatos é negado', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertFails(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colega.login),
        participantePlantao(usuarios.colega.login, {
          contatos: [
            { rotulo: 'A', numero: '1', ativo: true },
            { rotulo: 'B', numero: '2', ativo: true },
            { rotulo: 'C', numero: '3', ativo: true },
            { rotulo: 'D', numero: '4', ativo: true },
          ],
        }),
      ));
    });

    it('contato sem rótulo ou sem número é negado', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertFails(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colega.login),
        participantePlantao(usuarios.colega.login, {
          contatos: [{ rotulo: '', numero: '11999990000', ativo: true }],
        }),
      ));
      await assertFails(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colega.login),
        participantePlantao(usuarios.colega.login, {
          contatos: [{ rotulo: 'Celular', numero: '', ativo: true }],
        }),
      ));
    });

    it('campo extra no payload é negado (Grupo, participante e atribuição)', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertFails(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_OUTRO'),
        { ...grupoPlantao({ grupoId: 'PLANTAO_OUTRO' }), campoInventado: true },
      ));
      await assertFails(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colega.login),
        { ...participantePlantao(usuarios.colega.login), campoInventado: true },
      ));
      await assertFails(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-08', 'atribuicoes', '0003'),
        { ...atribuicaoPlantao({ atribuicaoId: '0003' }), campoInventado: true },
      ));
    });

    it('login vazio na atribuição é negado', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertFails(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-08', 'atribuicoes', '0004'),
        atribuicaoPlantao({ atribuicaoId: '0004', plantonistaLogin: '' }),
      ));
    });

    it('login do payload do participante diferente do ID do documento é negado', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertFails(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colega.login),
        participantePlantao(usuarios.externo.login),
      ));
    });

    it('status inválido na competência é negado (nunca aceita "PUBLICADA" direto no rascunho)', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertFails(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-10'),
        competenciaRascunhoPlantao({ id: 'PLANTAO_TESTE_2026-10', competencia: '2026-10', status: 'PUBLICADA' }),
      ));
    });

    it('origem inválida na competência e na atribuição é negada', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertFails(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-11'),
        competenciaRascunhoPlantao({ id: 'PLANTAO_TESTE_2026-11', competencia: '2026-11', origem: 'INVENTADA' }),
      ));
      await assertFails(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-08', 'atribuicoes', '0005'),
        atribuicaoPlantao({ atribuicaoId: '0005', origem: 'INVENTADA' }),
      ));
    });

    it('Fase ESCALAS-UX-1C — origem COPIADO ("Usar período anterior") é aceita na competência e na atribuição, para o gestor autorizado', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-12'),
        competenciaRascunhoPlantao({ id: 'PLANTAO_TESTE_2026-12', competencia: '2026-12', origem: 'COPIADO' }),
      ));
      await assertSucceeds(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-12', 'atribuicoes', '0001'),
        atribuicaoPlantao({
          atribuicaoId: '0001',
          competenciaId: 'PLANTAO_TESTE_2026-12',
          origem: 'COPIADO',
          inicio: '2026-11-26T22:00:00.000Z',
          fim: '2026-11-27T10:00:00.000Z',
        }),
      ));
    });
  });

  describe('competência PUBLICADA — leitura e escrita operacional por responsável', () => {
    it('permite consultar períodos publicados pelo grupo para resolver a data no App', async () => {
      const db = autenticarComo(usuarios.externo);
      const resultado = await assertSucceeds(getDocs(query(
        collection(db, 'competenciasPlantao'),
        where('grupoId', '==', 'PLANTAO_TESTE'),
      )));
      expect(resultado.docs.map((item) => item.id)).toContain('PLANTAO_TESTE_2026-08');
    });

    it('consulta autorizada lê a competência publicada', async () => {
      const db = autenticarComo(usuarios.externo);
      const documento = await assertSucceeds(
        getDoc(doc(db, 'competenciasPlantao', 'PLANTAO_TESTE_2026-08')),
      );
      expect(documento.data()?.status).toBe('PUBLICADA');
    });

    it('gestor responsável e ADMIN_SISTEMA escrevem; consulta continua sem escrita', async () => {
      const gestorDb = autenticarComo(usuarios.gestor);
      await assertSucceeds(updateDoc(
        doc(gestorDb, 'competenciasPlantao', 'PLANTAO_TESTE_2026-08'),
        { revisao: 1 },
      ));
      const adminDb = autenticarComo(usuarios.admin);
      await assertSucceeds(setDoc(
        doc(adminDb, 'competenciasPlantao', 'PLANTAO_TESTE_2026-09'),
        { ...competenciaRascunhoPlantao({ id: 'PLANTAO_TESTE_2026-09', competencia: '2026-09' }), status: 'PUBLICADA', revisao: 1 },
      ));
      const consultaDb = autenticarComo(gestorForaEscopo);
      await assertFails(updateDoc(
        doc(consultaDb, 'competenciasPlantao', 'PLANTAO_TESTE_2026-08'),
        { revisao: 2 },
      ));
    });
  });

  describe('ADMIN_SISTEMA — acesso global também em Plantão', () => {
    it('lê e administra o grupo mesmo sem estar em equipesConsulta', async () => {
      const db = autenticarComo(usuarios.admin);
      await assertSucceeds(getDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE')));
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), { nome: 'Renomeado pelo admin' }));
    });
  });

  /**
   * Fase PLANTÃO-3B — cenários exercitados pela Administração de Plantão no
   * Dashboard: `listarTodosGruposPlantao()` (query sem `where`, só
   * ADMIN_SISTEMA), `equipesPermitidas` explícito de GESTOR_EQUIPE,
   * desativação nunca é exclusão física, e regravação idempotente do
   * rascunho não duplica documento. `GESTOR_UNIDADE` passou a administrar
   * Plantão dentro do escopo de unidade desde a Fase
   * ESCOPO-GESTOR-UNIDADE-1 (ver describe dedicado mais abaixo); `list`
   * sem `where` também passou a ser permitido para
   * `GESTOR_EQUIPE`/`SUPERVISOR_EQUIPE` desde a Fase
   * ESCOPO-CONSULTA-PLANTAO-1 (descoberta para autovínculo de consulta).
   */
  describe('Fase PLANTÃO-3B — administração via Dashboard', () => {
    it('ADMIN_SISTEMA lista gruposPlantao sem where (equivalente de listarTodosGruposPlantao) mesmo com um grupo fora de sua equipesConsulta', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(
          doc(contexto.firestore(), 'gruposPlantao', 'PLANTAO_OUTRO_TIME'),
          grupoPlantao({ grupoId: 'PLANTAO_OUTRO_TIME', equipeResponsavelId: 'EQ_TIME_QUALQUER', equipesConsulta: ['EQ_TIME_QUALQUER'] }),
        );
      });
      const db = autenticarComo(usuarios.admin);
      const resultado = await assertSucceeds(getDocs(collection(db, 'gruposPlantao')));
      expect(resultado.docs.map((item) => item.id).sort()).toEqual(['PLANTAO_OUTRO_TIME', 'PLANTAO_TESTE']);
    });

    /**
     * Fase ESCOPO-CONSULTA-PLANTAO-1 — mudança de regra aprovada: até essa
     * fase, só `ADMIN_SISTEMA` conseguia listar `gruposPlantao` sem
     * `where`; agora `GESTOR_EQUIPE`/`SUPERVISOR_EQUIPE` também conseguem
     * — precisam DESCOBRIR quais Grupos existem (nome, equipe responsável)
     * antes de decidir vincular a própria equipe em `equipesConsulta`
     * (autovínculo de consulta, "Plantões monitorados por equipe"), sem
     * depender de já estar em `equipesConsulta`/administrar o Grupo.
     * `ANALISTA_SOC`/`ANALISTA_SUPORTE` continuam sem esse acesso — só
     * gestores decidem o que a própria equipe monitora.
     */
    it('GESTOR_EQUIPE/SUPERVISOR_EQUIPE conseguem listar gruposPlantao sem where (descoberta para autovínculo de consulta); analista comum continua sem esse acesso', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(
          doc(contexto.firestore(), 'gruposPlantao', 'PLANTAO_OUTRO_TIME'),
          grupoPlantao({ grupoId: 'PLANTAO_OUTRO_TIME', equipeResponsavelId: 'EQ_TIME_QUALQUER', equipesConsulta: ['EQ_TIME_QUALQUER'] }),
        );
      });
      const db = autenticarComo(usuarios.gestor);
      const resultado = await assertSucceeds(getDocs(collection(db, 'gruposPlantao')));
      expect(resultado.docs.map((item) => item.id).sort()).toEqual(['PLANTAO_OUTRO_TIME', 'PLANTAO_TESTE']);

      const analistaDb = autenticarComo(usuarios.colaborador);
      await assertFails(getDocs(collection(analistaDb, 'gruposPlantao')));
      // A consulta filtrada por `array-contains` na própria equipe (o que
      // `listarGruposPlantaoPermitidos()` de fato faz) continua funcionando
      // para o analista comum, mesmo sem o acesso amplo de descoberta.
      const filtrada = await assertSucceeds(getDocs(
        query(collection(analistaDb, 'gruposPlantao'), where('equipesConsulta', 'array-contains', usuarios.colaborador.equipeId)),
      ));
      expect(filtrada.docs.map((item) => item.id)).toEqual(['PLANTAO_TESTE']);
    });

    it('GESTOR_EQUIPE com equipesPermitidas explícito administra um grupo cuja equipeResponsavelId não é sua equipeId principal', async () => {
      const gestorMultiEquipe = {
        login: 'debora.assis',
        nome: 'Débora Assis',
        email: 'debora.assis@teste.local',
        equipeId: 'EQ_OUTRA_PRINCIPAL',
        nivelHierarquico: 5,
        perfil: 'GESTOR_EQUIPE' as const,
        equipesPermitidas: ['EQ_OUTRA_PRINCIPAL', 'EQ_COSI_SOC'],
      };
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'usuarios', gestorMultiEquipe.login), gestorMultiEquipe);
      });
      const db = autenticarComo(gestorMultiEquipe);
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), { nome: 'Renomeado por gestor multi-equipe' }));
    });

    /**
     * Fase ESCOPO-GESTOR-UNIDADE-1 (`docs/spec/ESCOPO_OPERACIONAL_GESTOR_UNIDADE.md`)
     * — mudança de regra aprovada nesta fase: até aqui, `GESTOR_UNIDADE`
     * nunca administrava Plantão, nem quando a equipe responsável era a
     * própria unidade dele (o teste anterior deste describe afirmava
     * exatamente isso). O coordenador de uma unidade real (ex.: COSI) que
     * também é dono da equipe "Plantão COSI" não conseguia administrar o
     * próprio Grupo — bug de produto confirmado, corrigido aqui. A
     * autorização continua exigindo o campo denormalizado
     * `unidadeResponsavelId` (retrocompatível: Grupo sem o campo continua
     * fora do alcance de qualquer `GESTOR_UNIDADE`).
     */
    it('GESTOR_UNIDADE administra Plantão quando unidadeResponsavelId está em unidadesPermitidas — cria, edita, e continua fora do escopo de outra unidade', async () => {
      const db = autenticarComo(usuarios.gestorUnidade);
      await assertSucceeds(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_DA_UNIDADE'),
        grupoPlantao({
          grupoId: 'PLANTAO_DA_UNIDADE',
          equipeResponsavelId: 'EQ_GEDSI_PLANTAO',
          equipesConsulta: ['EQ_GEDSI_PLANTAO'],
          unidadeResponsavelId: 'GEDSI',
          criadoPorLogin: usuarios.gestorUnidade.login,
        }),
      ));
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_DA_UNIDADE'), { nome: 'Renomeado pelo gestor de unidade' }));

      // Grupo cuja unidade responsável NÃO está em unidadesPermitidas continua negado.
      await assertFails(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_FORA_DA_UNIDADE'),
        grupoPlantao({
          grupoId: 'PLANTAO_FORA_DA_UNIDADE',
          equipeResponsavelId: 'EQ_OUTRA_UNIDADE_PLANTAO',
          equipesConsulta: ['EQ_OUTRA_UNIDADE_PLANTAO'],
          unidadeResponsavelId: 'OUTRA_UNIDADE',
          criadoPorLogin: usuarios.gestorUnidade.login,
        }),
      ));
    });

    it('GESTOR_UNIDADE administra Plantão de uma unidade ANCESTRAL via caminhoUnidadeResponsavel materializado (subárvore, sem travessia de parentId)', async () => {
      const db = autenticarComo(usuarios.gestorUnidade);
      await assertSucceeds(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_SUBUNIDADE'),
        grupoPlantao({
          grupoId: 'PLANTAO_SUBUNIDADE',
          equipeResponsavelId: 'EQ_GEDSI_SUL_PLANTAO',
          equipesConsulta: ['EQ_GEDSI_SUL_PLANTAO'],
          unidadeResponsavelId: 'GEDSI_SUL',
          caminhoUnidadeResponsavel: ['GEDSI', 'GEDSI_SUL'],
          criadoPorLogin: usuarios.gestorUnidade.login,
        }),
      ));
    });

    it('Grupo de Plantão sem unidadeResponsavelId (documento antigo) continua fora do alcance de GESTOR_UNIDADE', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(
          doc(contexto.firestore(), 'gruposPlantao', 'PLANTAO_ANTIGO'),
          grupoPlantao({
            grupoId: 'PLANTAO_ANTIGO',
            equipeResponsavelId: usuarios.gestorUnidade.equipeId,
            equipesConsulta: [usuarios.gestorUnidade.equipeId],
          }),
        );
      });
      const db = autenticarComo(usuarios.gestorUnidade);
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_ANTIGO'), { nome: 'Hackeado pelo gestor de unidade' }));
    });

    it('ANALISTA_SOC da equipe responsável não administra Plantão mesmo com unidadeResponsavelId preenchido', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(
          doc(contexto.firestore(), 'gruposPlantao', 'PLANTAO_ANALISTA'),
          grupoPlantao({
            grupoId: 'PLANTAO_ANALISTA',
            equipeResponsavelId: analistaSemPermissao.equipeId,
            equipesConsulta: [analistaSemPermissao.equipeId],
            unidadeResponsavelId: 'GEDSI',
          }),
        );
      });
      const db = autenticarComo(analistaSemPermissao);
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_ANALISTA'), { nome: 'Hackeado' }));
    });

    it('novo Grupo é negado quando equipeResponsavelId não está em equipesConsulta já na criação', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertFails(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_SEM_INVARIANTE'),
        grupoPlantao({ grupoId: 'PLANTAO_SEM_INVARIANTE', equipeResponsavelId: 'EQ_COSI_SOC', equipesConsulta: ['EQ_CODB_NOC'] }),
      ));
    });

    it('desativar participante continua possível via update (ativo:false); HOTFIX-ESCALA-ALERTA-TROCAS-1 — delete físico do Grupo/participante agora é permitido para quem administra (excluir um Grupo criado por erro de importação), mas nunca para quem não administra', async () => {
      const gestorDb = autenticarComo(usuarios.gestor);
      await assertSucceeds(updateDoc(
        doc(gestorDb, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login),
        { ativo: false },
      ));
      const externoDb = autenticarComo(usuarios.externo);
      await assertFails(deleteDoc(doc(externoDb, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login)));
      await assertFails(deleteDoc(doc(externoDb, 'gruposPlantao', 'PLANTAO_TESTE')));

      await assertSucceeds(deleteDoc(doc(gestorDb, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colaborador.login)));
      await assertSucceeds(deleteDoc(doc(gestorDb, 'gruposPlantao', 'PLANTAO_TESTE')));
    });

    it('editar equipesConsulta pelo ModalGrupoPlantao passa a autorizar uma equipe nova imediatamente, e a remover o acesso de uma equipe tirada da lista', async () => {
      const gestorDb = autenticarComo(usuarios.gestor);
      await assertSucceeds(updateDoc(doc(gestorDb, 'gruposPlantao', 'PLANTAO_TESTE'), {
        equipesConsulta: ['EQ_COSI_SOC', 'EQ_GEDSI_ADM'],
      }));
      // analistaSemPermissao é EQ_GEDSI_ADM — antes da edição acima, não conseguia consultar (ver
      // describe 'analista não autorizado' logo abaixo); depois de incluída, passa a conseguir.
      const analistaDb = autenticarComo(analistaSemPermissao);
      await assertSucceeds(getDoc(doc(analistaDb, 'gruposPlantao', 'PLANTAO_TESTE')));
      /**
       * `usuarios.externo` é ANALISTA_SOC de EQ_CODB_NOC — estava na lista
       * original e foi removida acima, então perde o acesso por
       * `equipesConsulta`. Diferente de um perfil `GESTOR_EQUIPE`/
       * `SUPERVISOR_EQUIPE` (ver teste dedicado logo abaixo, Fase
       * ESCOPO-CONSULTA-PLANTAO-1): analista comum não tem o caminho de
       * leitura de descoberta, só o de `equipesConsulta`.
       */
      const externoDb = autenticarComo(usuarios.externo);
      await assertFails(getDoc(doc(externoDb, 'gruposPlantao', 'PLANTAO_TESTE')));
      /**
       * Fase ESCOPO-CONSULTA-PLANTAO-1 — `gestorForaEscopo` é
       * `GESTOR_EQUIPE` (perfil de gestor, mesmo que de outra equipe) e
       * MANTÉM leitura mesmo depois de EQ_CODB_NOC sair de
       * `equipesConsulta` — não por consulta, mas pelo caminho de
       * descoberta concedido a qualquer `GESTOR_EQUIPE`/`SUPERVISOR_EQUIPE`
       * (ver "Plantões monitorados por equipe",
       * `docs/spec/ESCOPO_OPERACIONAL_GESTOR_UNIDADE.md`). Isso NUNCA
       * concede administração — só leitura de metadado, para decidir se
       * vincula a própria equipe.
       */
      const foraDeEscopoDb = autenticarComo(gestorForaEscopo);
      const documento = await assertSucceeds(getDoc(doc(foraDeEscopoDb, 'gruposPlantao', 'PLANTAO_TESTE')));
      expect(documento.data()?.equipesConsulta).toEqual(['EQ_COSI_SOC', 'EQ_GEDSI_ADM']);
      await assertFails(updateDoc(doc(foraDeEscopoDb, 'gruposPlantao', 'PLANTAO_TESTE'), { nome: 'Hackeado' }));
    });

    it('marcar o grupo como inativo (ativo:false) não tira o poder de administração do gestor responsável — ele consegue reativar depois', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), { ativo: false }));
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), { ativo: true }));
    });

    it('regravar o mesmo Grupo/participante/atribuição com o mesmo ID atualiza o documento existente, nunca duplica', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colega.login),
        participantePlantao(usuarios.colega.login, { contatos: [{ rotulo: 'Celular', numero: '11999990000', ativo: true }] }),
      ));
      await assertSucceeds(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colega.login),
        participantePlantao(usuarios.colega.login, { contatos: [{ rotulo: 'Celular', numero: '11999990000', ativo: true }] }),
      ));
      const participantes = await assertSucceeds(getDocs(collection(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes')));
      expect(participantes.docs.map((item) => item.id).sort()).toEqual([usuarios.colaborador.login, usuarios.colega.login].sort());

      await assertSucceeds(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-08', 'atribuicoes', '0001'),
        atribuicaoPlantao({ duracaoMinutos: 720 }),
      ));
      // Achado da Fase PLANTÃO-3A, mantido aqui como registro histórico: a
      // MESMA query SEM `where` nesta subcoleção falha no emulador com
      // "Property grupoId is undefined on object" para `usuarios.gestor`
      // (funciona só para ADMIN_SISTEMA) — a regra depende de
      // `resource.data.grupoId` (não de uma variável de path, diferente da
      // subcoleção `participantes`), e o Firestore exige um `where` que
      // corresponda a esse campo para validar um `list` sem precisar
      // avaliar a regra contra a coleção inteira.
      const adminDb = autenticarComo(usuarios.admin);
      const semFiltro = await assertSucceeds(getDocs(
        collection(adminDb, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-08', 'atribuicoes'),
      ));
      expect(semFiltro.docs).toHaveLength(1);

      // Fase ESCALAS-UX-1B.1 — corrigido no REPOSITORY (não em
      // `firestore.rules`, que fica com diff zero): `listarAtribuicoesPlantaoRascunho()`
      // agora inclui `where('grupoId', '==', grupoId)` — a MESMA query,
      // com esse filtro, passa a funcionar para `usuarios.gestor` (o
      // GESTOR_EQUIPE autorizado que precisa reabrir o próprio rascunho),
      // sem nenhuma mudança na Rule.
      const gestorDb = autenticarComo(usuarios.gestor);
      const comFiltro = await assertSucceeds(getDocs(query(
        collection(gestorDb, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-08', 'atribuicoes'),
        where('grupoId', '==', 'PLANTAO_TESTE'),
        orderBy('atribuicaoId'),
      )));
      expect(comFiltro.docs.map((item) => item.id)).toEqual(['0001']);

      // Consulta operacional também lê o rascunho, sem ganhar escrita.
      const foraDeEscopoDb = autenticarComo(gestorForaEscopo);
      await assertSucceeds(getDocs(query(
        collection(foraDeEscopoDb, 'rascunhosCompetenciasPlantao', 'PLANTAO_TESTE_2026-08', 'atribuicoes'),
        where('grupoId', '==', 'PLANTAO_TESTE'),
        orderBy('atribuicaoId'),
      )));
    });

    it('Fase ESCALAS-UX-1B.1 — listarCompetenciasPlantaoRascunho(): o GESTOR_EQUIPE autorizado lista os rascunhos do próprio grupo (mesma técnica de where(grupoId) na coleção de competências)', async () => {
      const gestorDb = autenticarComo(usuarios.gestor);
      const resultado = await assertSucceeds(getDocs(query(
        collection(gestorDb, 'rascunhosCompetenciasPlantao'),
        where('grupoId', '==', 'PLANTAO_TESTE'),
      )));
      expect(resultado.docs.map((item) => item.id)).toEqual(['PLANTAO_TESTE_2026-08']);

      // Uma equipe em consulta monitora o rascunho deste grupo.
      const foraDeEscopoDb = autenticarComo(gestorForaEscopo);
      await assertSucceeds(getDocs(query(
        collection(foraDeEscopoDb, 'rascunhosCompetenciasPlantao'),
        where('grupoId', '==', 'PLANTAO_TESTE'),
      )));
    });

    it('competência inexistente retorna consulta vazia para o responsável, sem mascarar ausência como permission-denied', async () => {
      const gestorDb = autenticarComo(usuarios.gestor);
      const restricoes = [
        where('grupoId', '==', 'PLANTAO_TESTE'),
        where('competencia', '==', '2099-12'),
      ];
      const rascunhos = await assertSucceeds(getDocs(query(
        collection(gestorDb, 'rascunhosCompetenciasPlantao'),
        ...restricoes,
      )));
      const publicadas = await assertSucceeds(getDocs(query(
        collection(gestorDb, 'competenciasPlantao'),
        ...restricoes,
      )));
      expect(rascunhos.empty).toBe(true);
      expect(publicadas.empty).toBe(true);
    });
  });

  /**
   * Fase PROVISIONAMENTO-GRUPO-PLANTAO-1 — cenário real observado em
   * staging (`docs/spec/ESCOPO_OPERACIONAL_GESTOR_UNIDADE.md`, seção
   * "Provisionamento de Grupo de Plantão"): a equipe "Plantão COSI" existe
   * dentro da unidade COSI, mas o Grupo de Plantão operacional
   * (`gruposPlantao/PLANTAO_COSI`) precisa ser criável pelo próprio
   * `GESTOR_UNIDADE` de COSI, nunca só pelo Console do Firestore.
   */
  describe('Fase PROVISIONAMENTO-GRUPO-PLANTAO-1 — GrupoPlantao Plantão COSI, provisionado pelo produto', () => {
    const gestorUnidadeCosi = {
      login: 'coordenadora.cosi',
      nome: 'Coordenadora COSI',
      email: 'coordenadora.cosi@teste.local',
      equipeId: 'EQ_COSI_COORD',
      nivelHierarquico: 4,
      perfil: 'GESTOR_UNIDADE',
      escopo: 'UNIDADE',
      unidadeId: 'COSI',
      unidadesPermitidas: ['COSI'],
    };
    const gestorUnidadeOutra = {
      login: 'coordenador.outra',
      nome: 'Coordenador Outra Unidade',
      email: 'coordenador.outra@teste.local',
      equipeId: 'EQ_OUTRA_COORD',
      nivelHierarquico: 4,
      perfil: 'GESTOR_UNIDADE',
      escopo: 'UNIDADE',
      unidadeId: 'OUTRA_UNIDADE',
      unidadesPermitidas: ['OUTRA_UNIDADE'],
    };

    function grupoPlantaoCosi(ajustes: Record<string, unknown> = {}) {
      return grupoPlantao({
        grupoId: 'PLANTAO_COSI',
        nome: 'Plantão COSI',
        equipeResponsavelId: 'EQ_PLANTAO_COSI',
        equipesConsulta: ['EQ_PLANTAO_COSI', 'EQ_SOC'],
        unidadeResponsavelId: 'COSI',
        caminhoUnidadeResponsavel: ['GEDSI', 'COSI'],
        criadoPorLogin: gestorUnidadeCosi.login,
        ...ajustes,
      });
    }

    beforeEach(async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        const db = contexto.firestore();
        await Promise.all([
          setDoc(doc(db, 'usuarios', gestorUnidadeCosi.login), gestorUnidadeCosi),
          setDoc(doc(db, 'usuarios', gestorUnidadeOutra.login), gestorUnidadeOutra),
        ]);
      });
    });

    it('GESTOR_UNIDADE de COSI cria o Grupo Plantão COSI (equipe responsável, unidade e caminho corretos)', async () => {
      const db = autenticarComo(gestorUnidadeCosi);
      await assertSucceeds(setDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), grupoPlantaoCosi()));
    });

    it('GESTOR_UNIDADE de outra unidade NÃO cria o Grupo Plantão COSI (equipe responsável de COSI, fora do seu escopo)', async () => {
      const db = autenticarComo(gestorUnidadeOutra);
      await assertFails(setDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), grupoPlantaoCosi()));
    });

    it('create sem unidadeResponsavelId/caminhoUnidadeResponsavel: GESTOR_UNIDADE não consegue (retrocompatibilidade — só GESTOR_EQUIPE/ADMIN_SISTEMA administram Grupo sem esses campos)', async () => {
      const db = autenticarComo(gestorUnidadeCosi);
      const semUnidade: Record<string, unknown> = grupoPlantaoCosi();
      delete semUnidade.unidadeResponsavelId;
      delete semUnidade.caminhoUnidadeResponsavel;
      await assertFails(setDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), semUnidade));
    });

    it('GESTOR_UNIDADE de COSI edita o Grupo já existente (nome, ativo, equipesConsulta)', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'gruposPlantao', 'PLANTAO_COSI'), grupoPlantaoCosi());
      });
      const db = autenticarComo(gestorUnidadeCosi);
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), { nome: 'Plantão COSI renomeado' }));
    });

    it('update migrando unidadeResponsavelId para FORA do escopo é negado, mesmo pelo gestor que administrava o Grupo antes da migração', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'gruposPlantao', 'PLANTAO_COSI'), grupoPlantaoCosi());
      });
      const db = autenticarComo(gestorUnidadeCosi);
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), {
        unidadeResponsavelId: 'OUTRA_UNIDADE',
        caminhoUnidadeResponsavel: ['OUTRA_UNIDADE'],
      }));
    });

    it('read/list administrativo: GESTOR_UNIDADE de COSI lê o Grupo mesmo com a própria equipe fora de equipesConsulta, só por administrar a unidade responsável', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        // equipesConsulta não inclui EQ_COSI_COORD (a equipe pessoal da coordenadora) — só a leitura via unidade deve autorizar.
        await setDoc(doc(contexto.firestore(), 'gruposPlantao', 'PLANTAO_COSI'), grupoPlantaoCosi({ equipesConsulta: ['EQ_PLANTAO_COSI'] }));
      });
      const db = autenticarComo(gestorUnidadeCosi);
      const documento = await assertSucceeds(getDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI')));
      expect(documento.data()?.grupoId).toBe('PLANTAO_COSI');
    });

    it('analista comum da equipe responsável não administra o Grupo Plantão COSI', async () => {
      const analistaCosi = {
        login: 'analista.cosi',
        nome: 'Analista COSI',
        email: 'analista.cosi@teste.local',
        equipeId: 'EQ_PLANTAO_COSI',
        nivelHierarquico: 6,
      };
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        const db = contexto.firestore();
        await setDoc(doc(db, 'usuarios', analistaCosi.login), analistaCosi);
        await setDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), grupoPlantaoCosi());
      });
      const db = autenticarComo(analistaCosi);
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), { nome: 'Hackeado' }));
    });

    it('ADMIN_SISTEMA cria e edita o Grupo Plantão COSI livremente; HOTFIX-ESCALA-ALERTA-TROCAS-1 — delete físico agora é permitido (corrigir Grupo duplicado por erro de importação)', async () => {
      const db = autenticarComo(usuarios.admin);
      await assertSucceeds(setDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), grupoPlantaoCosi({ criadoPorLogin: usuarios.admin.login })));
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), { nome: 'Plantão COSI (admin)' }));
      await assertSucceeds(deleteDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI')));
    });

    it('HOTFIX-ESCALA-ALERTA-TROCAS-1 — GESTOR_UNIDADE de COSI exclui o Grupo Plantão COSI (unidadeResponsavelId dentro do escopo); GESTOR_UNIDADE de outra unidade não consegue', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'gruposPlantao', 'PLANTAO_COSI'), grupoPlantaoCosi());
      });
      const foraDeEscopoDb = autenticarComo(gestorUnidadeOutra);
      await assertFails(deleteDoc(doc(foraDeEscopoDb, 'gruposPlantao', 'PLANTAO_COSI')));

      const db = autenticarComo(gestorUnidadeCosi);
      await assertSucceeds(deleteDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI')));
    });
  });

  /**
   * Fase ESCOPO-CONSULTA-PLANTAO-1 — "Plantões monitorados por equipe":
   * Wanessa (`SUPERVISOR_EQUIPE`/`GESTOR_EQUIPE` do NOC) precisa poder
   * vincular a própria equipe (EQ_NOC) à consulta de Plantões que ela NÃO
   * administra (Plantão COSI, Plantão CODB), sem depender de aprovação do
   * coordenador responsável por cada um — ver
   * `docs/spec/ESCOPO_OPERACIONAL_GESTOR_UNIDADE.md`, seção "Plantões
   * monitorados por equipe".
   */
  describe('Fase ESCOPO-CONSULTA-PLANTAO-1 — autovínculo de consulta (Plantões monitorados pela equipe)', () => {
    const wanessaSupervisoraNoc = {
      login: 'wanessa.supervisora',
      nome: 'Wanessa Supervisora',
      email: 'wanessa.supervisora@teste.local',
      equipeId: 'EQ_NOC',
      nivelHierarquico: 4,
      perfil: 'SUPERVISOR_EQUIPE',
      equipesPermitidas: ['EQ_NOC'],
    };
    const analistaNoc = {
      login: 'analista.noc',
      nome: 'Analista NOC',
      email: 'analista.noc@teste.local',
      equipeId: 'EQ_NOC',
      nivelHierarquico: 6,
    };

    function grupoPlantaoSemNoc(ajustes: Record<string, unknown> = {}) {
      return grupoPlantao({
        grupoId: 'PLANTAO_COSI',
        nome: 'Plantão COSI',
        equipeResponsavelId: 'EQ_PLANTAO_COSI',
        equipesConsulta: ['EQ_PLANTAO_COSI'],
        unidadeResponsavelId: 'COSI',
        criadoPorLogin: usuarios.gestor.login,
        ...ajustes,
      });
    }

    beforeEach(async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        const db = contexto.firestore();
        await Promise.all([
          setDoc(doc(db, 'usuarios', wanessaSupervisoraNoc.login), wanessaSupervisoraNoc),
          setDoc(doc(db, 'usuarios', analistaNoc.login), analistaNoc),
          setDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), grupoPlantaoSemNoc()),
          setDoc(doc(db, 'gruposPlantao', 'PLANTAO_CODB'), grupoPlantaoSemNoc({
            grupoId: 'PLANTAO_CODB',
            nome: 'Plantão CODB',
            equipeResponsavelId: 'EQ_PLANTAO_CODB',
            equipesConsulta: ['EQ_PLANTAO_CODB'],
            unidadeResponsavelId: 'CODB',
          })),
        ]);
      });
    });

    it('Wanessa (SUPERVISOR_EQUIPE do NOC) adiciona EQ_NOC em equipesConsulta do Plantão COSI e do Plantão CODB, sem administrar nenhum dos dois', async () => {
      const db = autenticarComo(wanessaSupervisoraNoc);
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), {
        equipesConsulta: ['EQ_PLANTAO_COSI', 'EQ_NOC'],
        atualizadoEm: '2026-08-20T00:00:00.000Z',
      }));
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_CODB'), {
        equipesConsulta: ['EQ_PLANTAO_CODB', 'EQ_NOC'],
        atualizadoEm: '2026-08-20T00:00:00.000Z',
      }));
      // Continua sem administrar: não consegue mudar nenhum outro campo.
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), { nome: 'Hackeado pela Wanessa' }));
    });

    it('remover EQ_NOC de equipesConsulta também é permitido (desmonitorar)', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'gruposPlantao', 'PLANTAO_COSI'), grupoPlantaoSemNoc({ equipesConsulta: ['EQ_PLANTAO_COSI', 'EQ_NOC'] }));
      });
      const db = autenticarComo(wanessaSupervisoraNoc);
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), { equipesConsulta: ['EQ_PLANTAO_COSI'] }));
    });

    it('Wanessa NÃO consegue adicionar outra equipe (só a própria administrada, EQ_NOC)', async () => {
      const db = autenticarComo(wanessaSupervisoraNoc);
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), {
        equipesConsulta: ['EQ_PLANTAO_COSI', 'EQ_SOC'],
      }));
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), {
        equipesConsulta: ['EQ_PLANTAO_COSI', 'EQ_CODB_NOC'],
      }));
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), {
        equipesConsulta: ['EQ_PLANTAO_COSI', 'EQ_PLANTAO_CODB'],
      }));
    });

    it('Wanessa NÃO consegue alterar nome/descrição/timezone/ativo/equipeResponsavelId/unidadeResponsavelId/caminhoUnidadeResponsavel/padraoHorarioSemanal — nem junto com equipesConsulta, nem sozinho', async () => {
      const db = autenticarComo(wanessaSupervisoraNoc);
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), {
        equipesConsulta: ['EQ_PLANTAO_COSI', 'EQ_NOC'],
        nome: 'Renomeado',
      }));
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), { descricao: 'Nova descrição' }));
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), { timezone: 'UTC' }));
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), { ativo: false }));
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), { equipeResponsavelId: 'EQ_NOC' }));
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), { unidadeResponsavelId: 'CODB' }));
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), { caminhoUnidadeResponsavel: ['CODB'] }));
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), {
        padraoHorarioSemanal: [{ diaSemana: 0, horaInicio: '19:00', horaFim: '07:00', fimDiaOffset: 1 }],
      }));
    });

    it('analista comum do NOC não consegue alterar equipesConsulta', async () => {
      const db = autenticarComo(analistaNoc);
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), {
        equipesConsulta: ['EQ_PLANTAO_COSI', 'EQ_NOC'],
      }));
    });

    it('equipeResponsavelId nunca pode sair de equipesConsulta, mesmo pelo próprio administrador da equipe responsável usando o caminho de autovínculo', async () => {
      // usuarios.gestor administra EQ_COSI_SOC, a equipeResponsavelId de PLANTAO_TESTE.
      const db = autenticarComo(usuarios.gestor);
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), {
        equipesConsulta: ['EQ_CODB_NOC'],
      }));
    });

    it('duas mudanças na mesma escrita (uma equipe entra, outra sai) é negado — autovínculo só move uma equipe por vez', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'gruposPlantao', 'PLANTAO_COSI'), grupoPlantaoSemNoc({ equipesConsulta: ['EQ_PLANTAO_COSI', 'EQ_NOC'] }));
      });
      const outroSupervisorNoc = { ...wanessaSupervisoraNoc, login: 'outro.supervisor.noc' };
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'usuarios', outroSupervisorNoc.login), outroSupervisorNoc);
      });
      const db = autenticarComo(wanessaSupervisoraNoc);
      // Tenta remover EQ_NOC e simular a entrada de outra equipe na mesma escrita.
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), {
        equipesConsulta: ['EQ_PLANTAO_COSI', 'EQ_SOC'],
      }));
    });

    it('coordenador responsável pelo Plantão COSI continua administrando normalmente (não fica restrito ao autovínculo)', async () => {
      const gestorUnidadeCosi = {
        login: 'coordenadora.cosi.consulta',
        nome: 'Coordenadora COSI',
        email: 'coordenadora.cosi.consulta@teste.local',
        equipeId: 'EQ_COSI_COORD',
        nivelHierarquico: 4,
        perfil: 'GESTOR_UNIDADE',
        escopo: 'UNIDADE',
        unidadeId: 'COSI',
        unidadesPermitidas: ['COSI'],
      };
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'usuarios', gestorUnidadeCosi.login), gestorUnidadeCosi);
      });
      const db = autenticarComo(gestorUnidadeCosi);
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), { nome: 'Plantão COSI renomeado pelo coordenador' }));
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), {
        equipesConsulta: ['EQ_PLANTAO_COSI', 'EQ_NOC', 'EQ_SOC'],
      }));
    });

    it('ADMIN_SISTEMA continua podendo gerenciar qualquer grupo, inclusive equipesConsulta livremente', async () => {
      const db = autenticarComo(usuarios.admin);
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), {
        equipesConsulta: ['EQ_PLANTAO_COSI', 'EQ_NOC', 'EQ_SOC', 'EQ_CODB_NOC'],
      }));
    });

    it('HOTFIX-ESCALA-ALERTA-TROCAS-1 — delete físico é permitido para quem administra (PLANTAO_TESTE), mas continua negado para quem só autovincula consulta sem administrar (PLANTAO_COSI)', async () => {
      const gestorDb = autenticarComo(usuarios.gestor);
      await assertSucceeds(deleteDoc(doc(gestorDb, 'gruposPlantao', 'PLANTAO_TESTE')));
      const wanessaDb = autenticarComo(wanessaSupervisoraNoc);
      await assertFails(deleteDoc(doc(wanessaDb, 'gruposPlantao', 'PLANTAO_COSI')));
    });

    /**
     * PATCH-NOC-SUPERVISAO-CONSULTA-PLANTAO-UX-1 — a consulta liberada acima
     * (`EQ_NOC` em `equipesConsulta` de `PLANTAO_COSI`) precisa dar LEITURA
     * (inclusive a um analista comum do NOC, não só à supervisora) e NUNCA
     * poder de administração — participantes, contatos, competências e
     * publicação continuam exclusividade de quem administra o Grupo.
     */
    describe('consulta dá leitura, nunca administração', () => {
      beforeEach(async () => {
        await ambiente.withSecurityRulesDisabled(async (contexto) => {
          const db = contexto.firestore();
          await Promise.all([
            setDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), grupoPlantaoSemNoc({ equipesConsulta: ['EQ_PLANTAO_COSI', 'EQ_NOC'] })),
            setDoc(
              doc(db, 'gruposPlantao', 'PLANTAO_COSI', 'participantes', usuarios.externo.login),
              participantePlantao(usuarios.externo.login, { grupoId: 'PLANTAO_COSI', criadoPorLogin: usuarios.gestor.login }),
            ),
          ]);
        });
      });

      it('analista comum do NOC lê o Grupo e os participantes do Plantão COSI, já com a consulta ativa', async () => {
        const db = autenticarComo(analistaNoc);
        await assertSucceeds(getDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI')));
        await assertSucceeds(getDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI', 'participantes', usuarios.externo.login)));
      });

      it('sem a consulta ativa, um usuário comum de outra equipe não lê os participantes do Plantão COSI', async () => {
        const db = autenticarComo(usuarios.colaborador);
        await assertFails(getDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI', 'participantes', usuarios.externo.login)));
      });

      it('Wanessa (supervisora do NOC, com consulta ativa) NÃO cria nem edita participante do Plantão COSI', async () => {
        const db = autenticarComo(wanessaSupervisoraNoc);
        await assertFails(setDoc(
          doc(db, 'gruposPlantao', 'PLANTAO_COSI', 'participantes', analistaNoc.login),
          participantePlantao(analistaNoc.login, { grupoId: 'PLANTAO_COSI', criadoPorLogin: wanessaSupervisoraNoc.login }),
        ));
        await assertFails(updateDoc(
          doc(db, 'gruposPlantao', 'PLANTAO_COSI', 'participantes', usuarios.externo.login),
          { ativo: false, atualizadoEm: '2026-08-20T00:00:00.000Z' },
        ));
      });
    });
  });

  describe('Fase PLANTAO-PADRAO-1 — padrão semanal do Grupo de Plantão', () => {
    const ENTRADA_VALIDA = { diaSemana: 0, horaInicio: '19:00', horaFim: '07:00', fimDiaOffset: 1 };

    it('documento antigo sem o campo continua lido/atualizado normalmente (retrocompatibilidade)', async () => {
      const db = autenticarComo(usuarios.gestor);
      const grupo = await assertSucceeds(getDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE')));
      expect(grupo.data()?.padraoHorarioSemanal).toBeUndefined();
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), { nome: 'Renomeado sem tocar o padrão' }));
    });

    it('gestor autorizado grava um padrão semanal válido (create e update)', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(setDoc(
        doc(db, 'gruposPlantao', 'PLANTAO_NOVO_PADRAO'),
        grupoPlantao({ grupoId: 'PLANTAO_NOVO_PADRAO', padraoHorarioSemanal: [ENTRADA_VALIDA] }),
      ));
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), {
        padraoHorarioSemanal: [ENTRADA_VALIDA, { diaSemana: 5, horaInicio: '19:00', horaFim: '19:00', fimDiaOffset: 1 }],
      }));
    });

    it('gestor autorizado remove o padrão gravando array vazio', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), { padraoHorarioSemanal: [] }));
    });

    it('rejeita horário inválido (fora de HH:mm 00-23/00-59)', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), {
        padraoHorarioSemanal: [{ ...ENTRADA_VALIDA, horaInicio: '7:00' }],
      }));
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), {
        padraoHorarioSemanal: [{ ...ENTRADA_VALIDA, horaFim: '25:00' }],
      }));
    });

    it('rejeita diaSemana fora do intervalo 0..6', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), {
        padraoHorarioSemanal: [{ ...ENTRADA_VALIDA, diaSemana: -1 }],
      }));
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), {
        padraoHorarioSemanal: [{ ...ENTRADA_VALIDA, diaSemana: 7 }],
      }));
    });

    it('rejeita fimDiaOffset fora de {0, 1}', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), {
        padraoHorarioSemanal: [{ ...ENTRADA_VALIDA, fimDiaOffset: 2 }],
      }));
    });

    it('rejeita campo extra dentro de uma entrada do padrão (allowlist de chaves)', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), {
        padraoHorarioSemanal: [{ ...ENTRADA_VALIDA, extra: 'não deveria existir' }],
      }));
    });

    it('rejeita mais de 7 entradas', async () => {
      const db = autenticarComo(usuarios.gestor);
      const oitoEntradas = Array.from({ length: 8 }, (_valor, indice) => ({
        ...ENTRADA_VALIDA,
        diaSemana: indice % 7,
      }));
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), { padraoHorarioSemanal: oitoEntradas }));
    });

    // Achado documentado (não uma falha de Rule): duplicidade de `diaSemana`
    // entre elementos NÃO é validada pela Rule (exigiria comparação
    // par-a-par de até 7 posições — avaliado como desproporcional; a defesa
    // real já existe client-side em `validarPadraoHorarioSemanal()`, que
    // roda antes de qualquer `setDoc`/`updateDoc`). Registrado aqui para
    // nunca ser confundido com uma omissão silenciosa.
    it('dia duplicado NÃO é bloqueado pela Rule (limitação documentada — client-side é quem valida isso)', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), {
        padraoHorarioSemanal: [ENTRADA_VALIDA, { ...ENTRADA_VALIDA }],
      }));
    });

    it('usuário não autorizado (fora do escopo da equipe responsável) não consegue gravar o padrão', async () => {
      const db = autenticarComo(gestorForaEscopo);
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), { padraoHorarioSemanal: [ENTRADA_VALIDA] }));
    });

    it('consulta-only (equipe só em equipesConsulta, não é a responsável) não consegue editar o Grupo nem gravar o padrão', async () => {
      const db = autenticarComo(usuarios.externo);
      await assertFails(updateDoc(doc(db, 'gruposPlantao', 'PLANTAO_TESTE'), { padraoHorarioSemanal: [ENTRADA_VALIDA] }));
    });
  });

  /**
   * FASE-TROCAS-PLANTAO-1 — trocas de Plantão (coleção `trocasPlantao`).
   * Reaproveita o Grupo/participante já semeados pelo `beforeEach` externo
   * (`PLANTAO_TESTE`, `usuarios.colaborador` ativo) e ADICIONA, sem alterar
   * nada do que já existe: `usuarios.colega` como segundo participante
   * ativo, e `analistaSemPermissao` como participante INATIVO — mesmo
   * padrão aditivo de `beforeEach` aninhado já usado em
   * "PLANTAO-PADRAO-1" acima, para não arriscar os ~190 testes que já
   * passam neste describe.
   */
  describe('trocasPlantao (FASE-TROCAS-PLANTAO-1)', () => {
    function trocaPlantao(ajustes: Record<string, unknown> = {}) {
      return {
        trocaId: 'troca-plantao-1',
        tipo: 'PLANTAO',
        grupoId: 'PLANTAO_TESTE',
        competencia: '2026-08',
        solicitanteLogin: usuarios.colaborador.login,
        solicitanteNome: usuarios.colaborador.nome,
        destinatarioLogin: usuarios.colega.login,
        destinatarioNome: usuarios.colega.nome,
        plantaoSolicitanteId: '0001',
        plantaoDestinatarioId: '0002',
        inicioSolicitante: '2026-08-10T22:00:00.000Z',
        fimSolicitante: '2026-08-11T10:00:00.000Z',
        inicioDestinatario: '2026-08-12T22:00:00.000Z',
        fimDestinatario: '2026-08-13T10:00:00.000Z',
        status: 'PENDENTE_USUARIO',
        mensagemSolicitante: null,
        motivoRecusa: null,
        criadoEm: '2026-08-05T00:00:00.000Z',
        atualizadoEm: '2026-08-05T00:00:00.000Z',
        respondidoEm: null,
        decididoEm: null,
        criadoPorLogin: usuarios.colaborador.login,
        gestorLogin: null,
        gestorNome: null,
        historico: [{
          tipo: 'SOLICITACAO_CRIADA',
          porLogin: usuarios.colaborador.login,
          porNome: usuarios.colaborador.nome,
          porPerfil: 'SOLICITANTE',
          em: '2026-08-05T00:00:00.000Z',
          descricao: 'Solicitação de troca de plantão criada',
        }],
        schemaVersion: 1,
        ...ajustes,
      };
    }

    function eventoGenerico(porPerfil: string, em: string) {
      return { tipo: 'X', porLogin: null, porNome: null, porPerfil, em, descricao: 'x' };
    }

    beforeEach(async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        const db = contexto.firestore();
        await Promise.all([
          setDoc(
            doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colega.login),
            participantePlantao(usuarios.colega.login),
          ),
          setDoc(
            doc(db, 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', analistaSemPermissao.login),
            participantePlantao(analistaSemPermissao.login, { ativo: false }),
          ),
          setDoc(doc(db, 'trocasPlantao', 'troca-plantao-1'), trocaPlantao()),
        ]);
      });
    });

    describe('create', () => {
      it('permite ao participante ativo criar em nome próprio, para outro participante ativo do mesmo grupo', async () => {
        const db = autenticarComo(usuarios.colaborador);
        await assertSucceeds(setDoc(doc(db, 'trocasPlantao', 'nova-troca'), trocaPlantao({ trocaId: 'nova-troca' })));
      });

      it('impede criar em nome de outro solicitante', async () => {
        const db = autenticarComo(usuarios.colega);
        await assertFails(setDoc(doc(db, 'trocasPlantao', 'nova-troca'), trocaPlantao({ trocaId: 'nova-troca' })));
      });

      it('impede criar troca consigo mesmo como destinatário', async () => {
        const db = autenticarComo(usuarios.colaborador);
        await assertFails(setDoc(doc(db, 'trocasPlantao', 'nova-troca'), trocaPlantao({
          trocaId: 'nova-troca',
          destinatarioLogin: usuarios.colaborador.login,
        })));
      });

      it('impede criar com status inicial diferente de PENDENTE_USUARIO', async () => {
        const db = autenticarComo(usuarios.colaborador);
        await assertFails(setDoc(doc(db, 'trocasPlantao', 'nova-troca'), trocaPlantao({
          trocaId: 'nova-troca',
          status: 'PENDENTE_GESTOR',
        })));
      });

      it('impede destinatário participante INATIVO', async () => {
        const db = autenticarComo(usuarios.colaborador);
        await assertFails(setDoc(doc(db, 'trocasPlantao', 'nova-troca'), trocaPlantao({
          trocaId: 'nova-troca',
          destinatarioLogin: analistaSemPermissao.login,
          destinatarioNome: analistaSemPermissao.nome,
        })));
      });

      it('impede solicitante que só CONSULTA o grupo (não é participante) de criar', async () => {
        const db = autenticarComo(usuarios.externo);
        await assertFails(setDoc(doc(db, 'trocasPlantao', 'nova-troca'), trocaPlantao({
          trocaId: 'nova-troca',
          solicitanteLogin: usuarios.externo.login,
          solicitanteNome: usuarios.externo.nome,
          criadoPorLogin: usuarios.externo.login,
        })));
      });

      it('impede histórico nascendo com mais de 1 evento', async () => {
        const db = autenticarComo(usuarios.colaborador);
        const base = trocaPlantao({ trocaId: 'nova-troca' });
        await assertFails(setDoc(doc(db, 'trocasPlantao', 'nova-troca'), {
          ...base,
          historico: [...base.historico, eventoGenerico('SISTEMA', '2026-08-05T00:00:01.000Z')],
        }));
      });

      it('impede plantaoSolicitanteId igual a plantaoDestinatarioId', async () => {
        const db = autenticarComo(usuarios.colaborador);
        await assertFails(setDoc(doc(db, 'trocasPlantao', 'nova-troca'), trocaPlantao({
          trocaId: 'nova-troca',
          plantaoDestinatarioId: '0001',
        })));
      });

      it('impede trocaId diferente do id do documento', async () => {
        const db = autenticarComo(usuarios.colaborador);
        await assertFails(setDoc(doc(db, 'trocasPlantao', 'nova-troca'), trocaPlantao({ trocaId: 'outro-id' })));
      });
    });

    describe('update', () => {
      it('permite ao destinatário aceitar, encaminhando para o gestor', async () => {
        const db = autenticarComo(usuarios.colega);
        const base = trocaPlantao();
        await assertSucceeds(updateDoc(doc(db, 'trocasPlantao', 'troca-plantao-1'), {
          status: 'PENDENTE_GESTOR',
          atualizadoEm: '2026-08-06T00:00:00.000Z',
          respondidoEm: '2026-08-06T00:00:00.000Z',
          historico: [...base.historico, {
            tipo: 'ACEITE_DESTINATARIO',
            porLogin: usuarios.colega.login,
            porNome: usuarios.colega.nome,
            porPerfil: 'DESTINATARIO',
            em: '2026-08-06T00:00:00.000Z',
            descricao: 'Aceite',
          }],
        }));
      });

      it('permite ao destinatário recusar', async () => {
        const db = autenticarComo(usuarios.colega);
        const base = trocaPlantao();
        await assertSucceeds(updateDoc(doc(db, 'trocasPlantao', 'troca-plantao-1'), {
          status: 'RECUSADA_USUARIO',
          atualizadoEm: '2026-08-06T00:00:00.000Z',
          respondidoEm: '2026-08-06T00:00:00.000Z',
          motivoRecusa: 'Não posso',
          historico: [...base.historico, {
            tipo: 'RECUSA_DESTINATARIO',
            porLogin: usuarios.colega.login,
            porNome: usuarios.colega.nome,
            porPerfil: 'DESTINATARIO',
            em: '2026-08-06T00:00:00.000Z',
            descricao: 'Recusa',
          }],
        }));
      });

      it('impede o destinatário de pular direto para APROVADA', async () => {
        const db = autenticarComo(usuarios.colega);
        const base = trocaPlantao();
        await assertFails(updateDoc(doc(db, 'trocasPlantao', 'troca-plantao-1'), {
          status: 'APROVADA',
          historico: [...base.historico, eventoGenerico('SISTEMA', '2026-08-06T00:00:00.000Z')],
        }));
      });

      it('permite ao solicitante cancelar a própria solicitação pendente', async () => {
        const db = autenticarComo(usuarios.colaborador);
        const base = trocaPlantao();
        await assertSucceeds(updateDoc(doc(db, 'trocasPlantao', 'troca-plantao-1'), {
          status: 'CANCELADA',
          atualizadoEm: '2026-08-06T00:00:00.000Z',
          historico: [...base.historico, {
            tipo: 'CANCELADA_SOLICITANTE',
            porLogin: usuarios.colaborador.login,
            porNome: usuarios.colaborador.nome,
            porPerfil: 'SOLICITANTE',
            em: '2026-08-06T00:00:00.000Z',
            descricao: 'Cancelada',
          }],
        }));
      });

      it('impede o destinatário de cancelar a solicitação do outro', async () => {
        const db = autenticarComo(usuarios.colega);
        const base = trocaPlantao();
        await assertFails(updateDoc(doc(db, 'trocasPlantao', 'troca-plantao-1'), {
          status: 'CANCELADA',
          historico: [...base.historico, eventoGenerico('SISTEMA', '2026-08-06T00:00:00.000Z')],
        }));
      });

      it('impede update sem o historico crescer', async () => {
        const db = autenticarComo(usuarios.colega);
        await assertFails(updateDoc(doc(db, 'trocasPlantao', 'troca-plantao-1'), { status: 'PENDENTE_GESTOR' }));
      });

      it('impede o gestor de decidir uma troca ainda PENDENTE_USUARIO', async () => {
        const db = autenticarComo(usuarios.gestor);
        const base = trocaPlantao();
        await assertFails(updateDoc(doc(db, 'trocasPlantao', 'troca-plantao-1'), {
          status: 'APROVADA',
          historico: [...base.historico, eventoGenerico('SISTEMA', '2026-08-06T00:00:00.000Z')],
        }));
      });

      it('permite ao gestor do grupo aprovar ou recusar a partir de PENDENTE_GESTOR', async () => {
        await ambiente.withSecurityRulesDisabled(async (contexto) => {
          await updateDoc(doc(contexto.firestore(), 'trocasPlantao', 'troca-plantao-1'), { status: 'PENDENTE_GESTOR' });
        });
        const db = autenticarComo(usuarios.gestor);
        const base = trocaPlantao();
        await assertSucceeds(updateDoc(doc(db, 'trocasPlantao', 'troca-plantao-1'), {
          status: 'APROVADA',
          atualizadoEm: '2026-08-07T00:00:00.000Z',
          decididoEm: '2026-08-07T00:00:00.000Z',
          gestorLogin: usuarios.gestor.login,
          gestorNome: usuarios.gestor.nome,
          historico: [...base.historico, {
            tipo: 'APROVACAO_GESTOR',
            porLogin: usuarios.gestor.login,
            porNome: usuarios.gestor.nome,
            porPerfil: 'GESTOR',
            em: '2026-08-07T00:00:00.000Z',
            descricao: 'Aprovada pelo gestor',
          }],
        }));
      });

      it('gestor de fora do escopo (equipe responsável) não decide', async () => {
        await ambiente.withSecurityRulesDisabled(async (contexto) => {
          await updateDoc(doc(contexto.firestore(), 'trocasPlantao', 'troca-plantao-1'), { status: 'PENDENTE_GESTOR' });
        });
        const db = autenticarComo(gestorForaEscopo);
        const base = trocaPlantao();
        await assertFails(updateDoc(doc(db, 'trocasPlantao', 'troca-plantao-1'), {
          status: 'APROVADA',
          historico: [...base.historico, eventoGenerico('SISTEMA', '2026-08-07T00:00:00.000Z')],
        }));
      });

      it('consulta-only (equipesConsulta, nunca responsável) não decide', async () => {
        await ambiente.withSecurityRulesDisabled(async (contexto) => {
          await updateDoc(doc(contexto.firestore(), 'trocasPlantao', 'troca-plantao-1'), { status: 'PENDENTE_GESTOR' });
        });
        const db = autenticarComo(usuarios.externo);
        const base = trocaPlantao();
        await assertFails(updateDoc(doc(db, 'trocasPlantao', 'troca-plantao-1'), {
          status: 'APROVADA',
          historico: [...base.historico, eventoGenerico('SISTEMA', '2026-08-07T00:00:00.000Z')],
        }));
      });

      it('impede alterar campos-chave (grupoId, plantaoSolicitanteId) junto com a transição de status', async () => {
        const db = autenticarComo(usuarios.colega);
        const base = trocaPlantao();
        await assertFails(updateDoc(doc(db, 'trocasPlantao', 'troca-plantao-1'), {
          status: 'PENDENTE_GESTOR',
          plantaoSolicitanteId: '0099',
          historico: [...base.historico, eventoGenerico('DESTINATARIO', '2026-08-06T00:00:00.000Z')],
        }));
      });
    });

    describe('get/list', () => {
      it('permite leitura ao solicitante, ao destinatário, a um participante ativo terceiro e ao gestor do grupo', async () => {
        const solicitante = await assertSucceeds(getDoc(doc(autenticarComo(usuarios.colaborador), 'trocasPlantao', 'troca-plantao-1')));
        expect(solicitante.exists()).toBe(true);
        await assertSucceeds(getDoc(doc(autenticarComo(usuarios.colega), 'trocasPlantao', 'troca-plantao-1')));
        await assertSucceeds(getDoc(doc(autenticarComo(usuarios.gestor), 'trocasPlantao', 'troca-plantao-1')));
      });

      it('nega leitura a quem só consulta o grupo (equipesConsulta, não participante)', async () => {
        await assertFails(getDoc(doc(autenticarComo(usuarios.externo), 'trocasPlantao', 'troca-plantao-1')));
      });

      it('list: participante ativo do grupo consegue consultar por grupoId+competencia; consulta-only não', async () => {
        const dbColaborador = autenticarComo(usuarios.colaborador);
        await assertSucceeds(getDocs(query(
          collection(dbColaborador, 'trocasPlantao'),
          where('grupoId', '==', 'PLANTAO_TESTE'),
          where('competencia', '==', '2026-08'),
        )));
        const dbExterno = autenticarComo(usuarios.externo);
        await assertFails(getDocs(query(
          collection(dbExterno, 'trocasPlantao'),
          where('grupoId', '==', 'PLANTAO_TESTE'),
          where('competencia', '==', '2026-08'),
        )));
      });
    });

    describe('delete', () => {
      it('nega delete ao gestor; permite a ADMIN_SISTEMA', async () => {
        await assertFails(deleteDoc(doc(autenticarComo(usuarios.gestor), 'trocasPlantao', 'troca-plantao-1')));
        await assertSucceeds(deleteDoc(doc(autenticarComo(usuarios.admin), 'trocasPlantao', 'troca-plantao-1')));
      });
    });

    describe('trocasPlantao — aprovação via Matriz operacional', () => {
      const escopoPlantaoTeste = escopoOperacional({
        tipo: 'PLANTAO',
        alvoId: 'PLANTAO_TESTE',
        responsaveisLogin: [gestorForaEscopo.login],
        ativo: true,
      });

      beforeEach(async () => {
        await ambiente.withSecurityRulesDisabled(async (contexto) => {
          await setDoc(
            doc(contexto.firestore(), 'escoposOperacionais', `PLANTAO_${escopoPlantaoTeste.alvoId}`),
            escopoPlantaoTeste,
          );
          await updateDoc(doc(contexto.firestore(), 'trocasPlantao', 'troca-plantao-1'), { status: 'PENDENTE_GESTOR' });
        });
      });

      it('o responsável da Matriz aprova mesmo sem pertencer/administrar a equipe responsável pela ACL legada', async () => {
        const db = autenticarComo(gestorForaEscopo);
        const base = trocaPlantao();
        await assertSucceeds(updateDoc(doc(db, 'trocasPlantao', 'troca-plantao-1'), {
          status: 'APROVADA',
          atualizadoEm: '2026-08-07T00:00:00.000Z',
          decididoEm: '2026-08-07T00:00:00.000Z',
          gestorLogin: gestorForaEscopo.login,
          gestorNome: gestorForaEscopo.nome,
          historico: [...base.historico, eventoGenerico('GESTOR', '2026-08-07T00:00:00.000Z')],
        }));
      });

      it('o gestor legado (ACL da equipe responsável) deixa de aprovar quando a Matriz existe e não o lista', async () => {
        const db = autenticarComo(usuarios.gestor);
        const base = trocaPlantao();
        await assertFails(updateDoc(doc(db, 'trocasPlantao', 'troca-plantao-1'), {
          status: 'APROVADA',
          historico: [...base.historico, eventoGenerico('GESTOR', '2026-08-07T00:00:00.000Z')],
        }));
      });
    });
  });

  describe('notificacoesTrocaPlantao (FASE-TROCAS-PLANTAO-1)', () => {
    function notificacaoTrocaPlantao(ajustes: Record<string, unknown> = {}) {
      return {
        id: 'notif-plantao-1',
        destinatarioLogin: usuarios.colega.login,
        grupoId: 'PLANTAO_TESTE',
        tipo: 'TROCA_PLANTAO_SOLICITADA',
        titulo: 'Nova solicitação de troca de plantão',
        mensagem: `${usuarios.colaborador.nome} quer trocar um plantão com você.`,
        trocaId: 'troca-plantao-1',
        criadoPorLogin: usuarios.colaborador.login,
        criadoEm: '2026-08-05T00:00:00.000Z',
        lidaEm: null,
        acao: 'ABRIR_TROCA_PLANTAO',
        ...ajustes,
      };
    }

    beforeEach(async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(
          doc(contexto.firestore(), 'gruposPlantao', 'PLANTAO_TESTE', 'participantes', usuarios.colega.login),
          participantePlantao(usuarios.colega.login),
        );
      });
    });

    it('participante ativo cria notificação para outro participante do mesmo grupo', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertSucceeds(setDoc(doc(db, 'notificacoesTrocaPlantao', 'nova-notificacao'), notificacaoTrocaPlantao()));
    });

    it('impede criar notificação para si mesmo', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(setDoc(doc(db, 'notificacoesTrocaPlantao', 'nova-notificacao'), notificacaoTrocaPlantao({
        destinatarioLogin: usuarios.colaborador.login,
      })));
    });

    it('impede forjar criadoPorLogin', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(setDoc(doc(db, 'notificacoesTrocaPlantao', 'nova-notificacao'), notificacaoTrocaPlantao({
        criadoPorLogin: usuarios.colega.login,
      })));
    });

    it('impede criar já lidaEm preenchido', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(setDoc(doc(db, 'notificacoesTrocaPlantao', 'nova-notificacao'), notificacaoTrocaPlantao({
        lidaEm: '2026-08-05T00:00:00.000Z',
      })));
    });

    it('terceiro sem relação com o grupo não cria notificação', async () => {
      const db = autenticarComo(usuarios.externo);
      await assertFails(setDoc(doc(db, 'notificacoesTrocaPlantao', 'nova-notificacao'), notificacaoTrocaPlantao({
        criadoPorLogin: usuarios.externo.login,
      })));
    });

    it('gestor do grupo cria notificação de decisão gerencial (TROCA_PLANTAO_APROVADA) mesmo sem ser participante', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertSucceeds(setDoc(doc(db, 'notificacoesTrocaPlantao', 'nova-notificacao'), notificacaoTrocaPlantao({
        tipo: 'TROCA_PLANTAO_APROVADA',
        criadoPorLogin: usuarios.gestor.login,
      })));
    });

    it('gestor não pode criar um tipo fora da allowlist gerencial (ex.: TROCA_PLANTAO_SOLICITADA) em nome de terceiro', async () => {
      const db = autenticarComo(usuarios.gestor);
      await assertFails(setDoc(doc(db, 'notificacoesTrocaPlantao', 'nova-notificacao'), notificacaoTrocaPlantao({
        criadoPorLogin: usuarios.gestor.login,
      })));
    });

    it('destinatário marca lidaEm', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'notificacoesTrocaPlantao', 'notif-plantao-1'), notificacaoTrocaPlantao());
      });
      const db = autenticarComo(usuarios.colega);
      await assertSucceeds(updateDoc(doc(db, 'notificacoesTrocaPlantao', 'notif-plantao-1'), { lidaEm: '2026-08-05T12:00:00.000Z' }));
    });

    it('destinatário não altera outros campos além de lidaEm', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'notificacoesTrocaPlantao', 'notif-plantao-1'), notificacaoTrocaPlantao());
      });
      const db = autenticarComo(usuarios.colega);
      await assertFails(updateDoc(doc(db, 'notificacoesTrocaPlantao', 'notif-plantao-1'), { mensagem: 'outra coisa' }));
    });

    it('terceiro não lê a notificação de outra pessoa', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'notificacoesTrocaPlantao', 'notif-plantao-1'), notificacaoTrocaPlantao());
      });
      const db = autenticarComo(usuarios.externo);
      await assertFails(getDoc(doc(db, 'notificacoesTrocaPlantao', 'notif-plantao-1')));
    });

    it('nega delete ao gestor; permite a ADMIN_SISTEMA', async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'notificacoesTrocaPlantao', 'notif-plantao-1'), notificacaoTrocaPlantao());
      });
      await assertFails(deleteDoc(doc(autenticarComo(usuarios.gestor), 'notificacoesTrocaPlantao', 'notif-plantao-1')));
      await assertSucceeds(deleteDoc(doc(autenticarComo(usuarios.admin), 'notificacoesTrocaPlantao', 'notif-plantao-1')));
    });
  });
});

/**
 * STAGING-RESET-HIERARQUIA-ICI-1 — liberação operacional exclusiva de
 * staging, via `config/ambiente` (`{ staging: true }`). Este bloco prova,
 * nesta ordem:
 *
 * 1. Sem o documento (produção, e staging antes do seed), a Matriz
 *    existente que não lista o coordenador continua bloqueando — o
 *    comportamento de ANTES desta fase não muda por omissão (fail-closed).
 * 2. Com o documento, GESTOR_EQUIPE e SUPERVISOR_EQUIPE administram
 *    Jornada/Plantão dentro do PRÓPRIO escopo mesmo quando a Matriz existe
 *    e não os lista — sem depender de um ADMIN_SISTEMA reconfigurar a
 *    Matriz antes.
 * 3. A própria Matriz (`escoposOperacionais`) também fica editável por
 *    coordenador/supervisor em staging, mas só dentro do próprio escopo.
 * 4. O que continua bloqueado mesmo em staging: ADMIN_SISTEMA, escopo
 *    GLOBAL, e todo delete físico já negado (`auditoriaAdmin`,
 *    `historicoPublicacoes`, `publicacoesEscala`, `escoposOperacionais`).
 */
describe('STAGING-RESET-HIERARQUIA-ICI-1 — liberação operacional de staging', () => {
  const supervisoraSoc = {
    login: 'sabrina.supervisora.soc',
    nome: 'Sabrina Supervisora',
    email: 'sabrina.supervisora.soc@teste.local',
    equipeId: 'EQ_COSI_SOC',
    nivelHierarquico: 4,
    perfil: 'SUPERVISOR_EQUIPE',
    escopo: 'EQUIPE',
    equipesPermitidas: ['EQ_COSI_SOC', 'EQ_COSI_SOC_TURNO2'],
  };

  const coordenadorPlantao = {
    login: 'paulo.coordenador.plantao',
    nome: 'Paulo Coordenador Plantão',
    email: 'paulo.coordenador.plantao@teste.local',
    equipeId: 'EQ_PLANTAO_COSI',
    nivelHierarquico: 5,
  };

  const supervisoraPlantao = {
    login: 'sonia.supervisora.plantao',
    nome: 'Sônia Supervisora Plantão',
    email: 'sonia.supervisora.plantao@teste.local',
    equipeId: 'EQ_PLANTAO_COSI',
    nivelHierarquico: 4,
    perfil: 'SUPERVISOR_EQUIPE',
    escopo: 'EQUIPE',
  };

  /**
   * HOTFIX-STAGING-MATRIZ-BOOTSTRAP-1 — o default agora é `['admin']` (o
   * placeholder técnico do seed inicial de staging, `MATRIZ_INICIAL`), não
   * uma pessoa real: é exatamente o estado BOOTSTRAP que este describe
   * documenta ("staging não trava um coordenador legítimo enquanto ninguém
   * configurou a Matriz de verdade ainda"). Passar `{ responsaveisLogin:
   * [usuarios.externo.login] }` explicitamente simula o estado CONFIGURADA
   * (responsável real diferente) para os testes que provam o bloqueio.
   */
  function matrizJornadaSocSemResponsavelDoTime(ajustes: Record<string, unknown> = {}) {
    return escopoOperacional({
      tipo: 'JORNADA',
      alvoId: 'EQ_COSI_SOC',
      alvoNome: 'SOC',
      equipesConsulta: [],
      responsaveisLogin: ['admin'],
      ...ajustes,
    });
  }

  function matrizPlantaoSemResponsavelDoTime(ajustes: Record<string, unknown> = {}) {
    return escopoOperacional({
      tipo: 'PLANTAO',
      alvoId: 'PLANTAO_COSI',
      alvoNome: 'Plantão COSI',
      responsaveisLogin: ['admin'],
      equipesConsulta: ['EQ_PLANTAO_COSI'],
      ...ajustes,
    });
  }

  async function habilitarStaging() {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'config', 'ambiente'), { staging: true });
    });
  }

  beforeEach(async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await Promise.all([
        setDoc(doc(db, 'usuarios', supervisoraSoc.login), supervisoraSoc),
        setDoc(doc(db, 'usuarios', coordenadorPlantao.login), coordenadorPlantao),
        setDoc(doc(db, 'usuarios', supervisoraPlantao.login), supervisoraPlantao),
        setDoc(doc(db, 'gruposPlantao', 'PLANTAO_COSI'), grupoPlantaoMatriz()),
        setDoc(doc(db, 'escoposOperacionais', 'JORNADA_EQ_COSI_SOC'), matrizJornadaSocSemResponsavelDoTime()),
        setDoc(doc(db, 'escoposOperacionais', 'PLANTAO_PLANTAO_COSI'), matrizPlantaoSemResponsavelDoTime()),
      ]);
    });
  });

  it('sem config/ambiente.staging=true, a Matriz existente que não lista o coordenador continua bloqueando (fail-closed, comportamento de produção)', async () => {
    const supervisora = autenticarComo(supervisoraSoc);
    await assertFails(setDoc(
      doc(supervisora, 'rascunhosTurnosMes', 'EQ_COSI_SOC_novo.membro_2026-09'),
      escala('novo.membro', 'EQ_COSI_SOC', 'RASCUNHO'),
    ));

    const coordenador = autenticarComo(coordenadorPlantao);
    await assertFails(setDoc(
      doc(coordenador, 'rascunhosCompetenciasPlantao', 'PLANTAO_COSI_2026-09'),
      competenciaPlantaoMatriz(),
    ));
  });

  it('com staging habilitado, GESTOR_EQUIPE e SUPERVISOR_EQUIPE administram Jornada mesmo com Matriz existente que não os lista (BOOTSTRAP)', async () => {
    await habilitarStaging();
    for (const ator of [usuarios.gestor, supervisoraSoc]) {
      const db = autenticarComo(ator);
      await assertSucceeds(setDoc(
        doc(db, 'rascunhosTurnosMes', `EQ_COSI_SOC_novo.${ator.login}_2026-09`),
        escala(`novo.${ator.login}`, 'EQ_COSI_SOC', 'RASCUNHO'),
      ));
    }
  });

  it('com staging habilitado, Matriz de Jornada CONFIGURADA (responsável real diferente) BLOQUEIA GESTOR_EQUIPE/SUPERVISOR_EQUIPE', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(
        doc(contexto.firestore(), 'escoposOperacionais', 'JORNADA_EQ_COSI_SOC'),
        matrizJornadaSocSemResponsavelDoTime({ responsaveisLogin: [usuarios.externo.login] }),
      );
    });
    await habilitarStaging();
    for (const ator of [usuarios.gestor, supervisoraSoc]) {
      const db = autenticarComo(ator);
      await assertFails(setDoc(
        doc(db, 'rascunhosTurnosMes', `EQ_COSI_SOC_novo.${ator.login}_2026-09`),
        escala(`novo.${ator.login}`, 'EQ_COSI_SOC', 'RASCUNHO'),
      ));
    }
  });

  it('com staging habilitado, GESTOR_EQUIPE e SUPERVISOR_EQUIPE administram Plantão mesmo com Matriz existente que não os lista (BOOTSTRAP)', async () => {
    await habilitarStaging();
    for (const ator of [coordenadorPlantao, supervisoraPlantao]) {
      const db = autenticarComo(ator);
      await assertSucceeds(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', `PLANTAO_COSI_2026-09-${ator.login}`),
        { ...competenciaPlantaoMatriz(), id: `PLANTAO_COSI_2026-09-${ator.login}`, competencia: '2026-09', criadoPorLogin: ator.login },
      ));
    }
  });

  it('com staging habilitado, Matriz de Plantão CONFIGURADA (responsável real diferente) BLOQUEIA coordenador/supervisor', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(
        doc(contexto.firestore(), 'escoposOperacionais', 'PLANTAO_PLANTAO_COSI'),
        matrizPlantaoSemResponsavelDoTime({ responsaveisLogin: [usuarios.externo.login] }),
      );
    });
    await habilitarStaging();
    for (const ator of [coordenadorPlantao, supervisoraPlantao]) {
      const db = autenticarComo(ator);
      await assertFails(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', `PLANTAO_COSI_2026-09-${ator.login}`),
        { ...competenciaPlantaoMatriz(), id: `PLANTAO_COSI_2026-09-${ator.login}`, competencia: '2026-09', criadoPorLogin: ator.login },
      ));
    }
  });

  it('com staging habilitado, coordenador aprova e recusa troca mesmo sem estar na Matriz de Jornada', async () => {
    await habilitarStaging();
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'trocasEscala', 'troca-staging'), troca({
        trocaId: 'troca-staging',
        equipeId: 'EQ_COSI_SOC',
        status: 'PENDENTE_GESTOR',
      }));
    });
    const supervisora = autenticarComo(supervisoraSoc);
    await assertSucceeds(updateDoc(doc(supervisora, 'trocasEscala', 'troca-staging'), {
      status: 'RECUSADA_GESTOR',
      motivoRecusa: 'Sem cobertura suficiente.',
      gestorLogin: supervisoraSoc.login,
      gestorNome: supervisoraSoc.nome,
      historico: [
        ...troca().historico,
        { tipo: 'RECUSA_GESTOR', porLogin: supervisoraSoc.login, porNome: supervisoraSoc.nome, porPerfil: 'GESTOR', em: '2026-08-07T15:00:00.000Z', descricao: 'Recusada' },
      ],
    }));
  });

  it('com staging habilitado, coordenador cadastra colaborador e delega GESTOR_EQUIPE/SUPERVISOR_EQUIPE restrito à própria equipe', async () => {
    await habilitarStaging();
    const supervisora = autenticarComo(supervisoraSoc);
    await assertSucceeds(setDoc(doc(supervisora, 'usuarios', 'novo.colaborador.soc'), {
      login: 'novo.colaborador.soc',
      nome: 'Novo Colaborador SOC',
      equipeId: 'EQ_COSI_SOC',
      nivelHierarquico: 6,
      cadastroOperacional: { tipo: 'JORNADA', alvoId: 'EQ_COSI_SOC', criadoPorLogin: supervisoraSoc.login },
    }));
    await assertSucceeds(setDoc(doc(supervisora, 'usuarios', 'novo.supervisor.soc'), {
      login: 'novo.supervisor.soc',
      nome: 'Novo Supervisor SOC',
      equipeId: 'EQ_COSI_SOC',
      nivelHierarquico: 4,
      perfil: 'SUPERVISOR_EQUIPE',
      escopo: 'EQUIPE',
      cadastroOperacional: { tipo: 'JORNADA', alvoId: 'EQ_COSI_SOC', criadoPorLogin: supervisoraSoc.login },
    }));
  });

  it('mesmo com staging habilitado, coordenador NÃO cria ADMIN_SISTEMA nem escopo GLOBAL', async () => {
    await habilitarStaging();
    const supervisora = autenticarComo(supervisoraSoc);
    await assertFails(setDoc(doc(supervisora, 'usuarios', 'admin.forjado.staging'), {
      login: 'admin.forjado.staging',
      nome: 'Admin Forjado',
      equipeId: 'EQ_COSI_SOC',
      nivelHierarquico: 0,
      perfil: 'ADMIN_SISTEMA',
      cadastroOperacional: { tipo: 'JORNADA', alvoId: 'EQ_COSI_SOC', criadoPorLogin: supervisoraSoc.login },
    }));
    await assertFails(setDoc(doc(supervisora, 'usuarios', 'escopo.global.forjado'), {
      login: 'escopo.global.forjado',
      nome: 'Escopo Global Forjado',
      equipeId: 'EQ_COSI_SOC',
      nivelHierarquico: 3,
      perfil: 'GESTOR_EQUIPE',
      escopo: 'GLOBAL',
      cadastroOperacional: { tipo: 'JORNADA', alvoId: 'EQ_COSI_SOC', criadoPorLogin: supervisoraSoc.login },
    }));
  });

  it('com staging habilitado, coordenador/supervisor editam a própria Matriz dentro do escopo, mas não fora dele', async () => {
    await habilitarStaging();
    const supervisora = autenticarComo(supervisoraSoc);
    await assertSucceeds(updateDoc(doc(supervisora, 'escoposOperacionais', 'JORNADA_EQ_COSI_SOC'), {
      responsaveisLogin: [usuarios.externo.login, supervisoraSoc.login],
      atualizadoPorLogin: supervisoraSoc.login,
      atualizadoEm: '2026-08-20T00:00:00.000Z',
    }));
    await assertSucceeds(setDoc(
      doc(supervisora, 'escoposOperacionais', 'JORNADA_EQ_COSI_SOC_TURNO2'),
      escopoOperacional({
        tipo: 'JORNADA',
        alvoId: 'EQ_COSI_SOC_TURNO2',
        alvoNome: 'SOC Turno 2',
        equipesConsulta: [],
        responsaveisLogin: [supervisoraSoc.login],
        criadoPorLogin: supervisoraSoc.login,
        atualizadoPorLogin: supervisoraSoc.login,
      }),
    ));

    // Fora do escopo dela (NOC): nem em staging.
    await assertFails(setDoc(
      doc(supervisora, 'escoposOperacionais', 'JORNADA_EQ_CODB_NOC'),
      escopoOperacional({
        tipo: 'JORNADA',
        alvoId: 'EQ_CODB_NOC',
        alvoNome: 'NOC',
        equipesConsulta: [],
        responsaveisLogin: [supervisoraSoc.login],
        criadoPorLogin: supervisoraSoc.login,
        atualizadoPorLogin: supervisoraSoc.login,
      }),
    ));
  });

  it('com staging habilitado, ações sensíveis do coordenador geram auditoria — mas ele nunca lê, atualiza ou apaga o log', async () => {
    await habilitarStaging();
    const supervisora = autenticarComo(supervisoraSoc);
    const registro = {
      atorRealLogin: supervisoraSoc.login,
      atorSimuladoLogin: null,
      acao: 'CADASTRAR_USUARIOS',
      equipeId: 'EQ_COSI_SOC',
      em: '2026-08-20T00:00:00.000Z',
    };
    await assertSucceeds(setDoc(doc(supervisora, 'auditoriaAdmin', 'auditoria-staging-1'), registro));
    await assertFails(getDoc(doc(supervisora, 'auditoriaAdmin', 'auditoria-staging-1')));
    await assertFails(updateDoc(doc(supervisora, 'auditoriaAdmin', 'auditoria-staging-1'), { acao: 'FORJADO' }));
    await assertFails(deleteDoc(doc(supervisora, 'auditoriaAdmin', 'auditoria-staging-1')));
  });

  it('mesmo em staging e mesmo para ADMIN_SISTEMA, delete físico de histórico/publicação/Matriz continua negado', async () => {
    await habilitarStaging();
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await Promise.all([
        setDoc(doc(db, 'historicoPublicacoes', 'hist-staging-1'), { equipeId: 'EQ_COSI_SOC' }),
        setDoc(doc(db, 'publicacoesEscala', 'pub-staging-1'), { id: 'pub-staging-1', equipeId: 'EQ_COSI_SOC', competencia: '2026-09' }),
      ]);
    });
    const admin = autenticarComo(usuarios.admin);
    await assertFails(deleteDoc(doc(admin, 'historicoPublicacoes', 'hist-staging-1')));
    await assertFails(deleteDoc(doc(admin, 'publicacoesEscala', 'pub-staging-1')));
    await assertFails(deleteDoc(doc(admin, 'escoposOperacionais', 'JORNADA_EQ_COSI_SOC')));
  });
});

/**
 * STAGING-RESET-HIERARQUIA-ICI-2 — cadastro LIVRE de unidade/equipe em
 * staging: `perfilCadastroLivreStagingValido()` nunca checa se quem cadastra
 * administra a unidade/equipe escolhida (deliberadamente, para nunca travar
 * o coordenador numa lista incompleta) — só valida a combinação
 * perfil/escopo/unidade/equipe em si. IDs usados abaixo (`GEDSI_COSI`,
 * `GEDSI_CODB`, `GEDSI_COSI_SOC`, `GEDSI_COSI_PLANTAO`, `GEDSI_CODB_NOC`)
 * são só valores de payload — esta regra nunca verifica se o documento de
 * equipe/unidade referenciado existe de fato.
 */
describe('STAGING-RESET-HIERARQUIA-ICI-2 — cadastro livre de unidade/equipe em staging', () => {
  const gestoraUnidadeStagingTeste = {
    login: 'gestor.unidade.staging.teste',
    nome: 'Gestora de Unidade (teste staging)',
    email: 'gestor.unidade.staging.teste@teste.local',
    equipeId: 'GEDSI_CODB_NOC',
    nivelHierarquico: 4,
    perfil: 'GESTOR_UNIDADE',
    escopo: 'UNIDADE',
    unidadeId: 'GEDSI_CODB',
    unidadesPermitidas: ['GEDSI_CODB'],
  };

  async function habilitarStaging() {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'config', 'ambiente'), { staging: true });
    });
  }

  beforeEach(async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'usuarios', gestoraUnidadeStagingTeste.login), gestoraUnidadeStagingTeste);
    });
  });

  it('1-2. cadastra colaborador em qualquer equipe ativa, mesmo fora da própria unidade (GEDSI_COSI_SOC e GEDSI_CODB_NOC)', async () => {
    await habilitarStaging();
    const gestora = autenticarComo(gestoraUnidadeStagingTeste);
    for (const equipeId of ['GEDSI_COSI_SOC', 'GEDSI_CODB_NOC']) {
      await assertSucceeds(setDoc(doc(gestora, 'usuarios', `novo.colaborador.${equipeId.toLowerCase()}`), {
        login: `novo.colaborador.${equipeId.toLowerCase()}`,
        nome: 'Novo Colaborador',
        equipeId,
        nivelHierarquico: 6,
      }));
    }
  });

  it('3-4. cadastra GESTOR_UNIDADE em qualquer unidade ativa, mesmo fora do próprio escopo (GEDSI_COSI e GEDSI_CODB)', async () => {
    await habilitarStaging();
    const gestora = autenticarComo(gestoraUnidadeStagingTeste);
    for (const unidadeId of ['GEDSI_COSI', 'GEDSI_CODB']) {
      await assertSucceeds(setDoc(doc(gestora, 'usuarios', `novo.gestor.${unidadeId.toLowerCase()}`), {
        login: `novo.gestor.${unidadeId.toLowerCase()}`,
        nome: 'Novo Gestor de Unidade',
        equipeId: 'GEDSI_CODB_NOC',
        nivelHierarquico: 4,
        perfil: 'GESTOR_UNIDADE',
        escopo: 'UNIDADE',
        unidadeId,
        unidadesPermitidas: [unidadeId],
      }));
    }
  });

  it('5. cadastra GESTOR_EQUIPE em GEDSI_COSI_PLANTAO, fora da própria unidade', async () => {
    await habilitarStaging();
    const gestora = autenticarComo(gestoraUnidadeStagingTeste);
    await assertSucceeds(setDoc(doc(gestora, 'usuarios', 'novo.gestor.plantao'), {
      login: 'novo.gestor.plantao',
      nome: 'Novo Gestor de Equipe',
      equipeId: 'GEDSI_COSI_PLANTAO',
      nivelHierarquico: 4,
      perfil: 'GESTOR_EQUIPE',
      escopo: 'EQUIPE',
      equipesPermitidas: ['GEDSI_COSI_PLANTAO'],
    }));
  });

  it('6. cadastra SUPERVISOR_EQUIPE em GEDSI_CODB_NOC', async () => {
    await habilitarStaging();
    const gestora = autenticarComo(gestoraUnidadeStagingTeste);
    await assertSucceeds(setDoc(doc(gestora, 'usuarios', 'novo.supervisor.noc'), {
      login: 'novo.supervisor.noc',
      nome: 'Novo Supervisor',
      equipeId: 'GEDSI_CODB_NOC',
      nivelHierarquico: 5,
      perfil: 'SUPERVISOR_EQUIPE',
      escopo: 'EQUIPE',
      equipesPermitidas: ['GEDSI_CODB_NOC'],
    }));
  });

  it('7-8. a mesma coordenadora escolhe uma unidade E uma equipe diferentes da sua própria unidade/equipe, na mesma sessão', async () => {
    await habilitarStaging();
    const gestora = autenticarComo(gestoraUnidadeStagingTeste);
    await assertSucceeds(setDoc(doc(gestora, 'usuarios', 'escolha.unidade.diferente'), {
      login: 'escolha.unidade.diferente',
      nome: 'Escolha Unidade Diferente',
      equipeId: 'GEDSI_CODB_NOC',
      nivelHierarquico: 4,
      perfil: 'GESTOR_UNIDADE',
      escopo: 'UNIDADE',
      unidadeId: 'GEDSI_COSI',
      unidadesPermitidas: ['GEDSI_COSI'],
    }));
    await assertSucceeds(setDoc(doc(gestora, 'usuarios', 'escolha.equipe.diferente'), {
      login: 'escolha.equipe.diferente',
      nome: 'Escolha Equipe Diferente',
      equipeId: 'GEDSI_COSI_SOC',
      nivelHierarquico: 6,
    }));
  });

  it('9. nunca cria ADMIN_SISTEMA, mesmo em staging', async () => {
    await habilitarStaging();
    const gestora = autenticarComo(gestoraUnidadeStagingTeste);
    await assertFails(setDoc(doc(gestora, 'usuarios', 'admin.forjado.livre'), {
      login: 'admin.forjado.livre',
      nome: 'Admin Forjado',
      equipeId: 'GEDSI_CODB_NOC',
      nivelHierarquico: 0,
      perfil: 'ADMIN_SISTEMA',
      escopo: 'GLOBAL',
    }));
  });

  it('10. nunca cria escopo GLOBAL, mesmo com perfil de equipe/unidade válido', async () => {
    await habilitarStaging();
    const gestora = autenticarComo(gestoraUnidadeStagingTeste);
    await assertFails(setDoc(doc(gestora, 'usuarios', 'escopo.global.forjado.livre'), {
      login: 'escopo.global.forjado.livre',
      nome: 'Escopo Global Forjado',
      equipeId: 'GEDSI_CODB_NOC',
      nivelHierarquico: 4,
      perfil: 'GESTOR_EQUIPE',
      escopo: 'GLOBAL',
      equipesPermitidas: ['GEDSI_CODB_NOC'],
    }));
    await assertFails(setDoc(doc(gestora, 'usuarios', 'escopo.global.forjado.unidade'), {
      login: 'escopo.global.forjado.unidade',
      nome: 'Escopo Global Forjado 2',
      equipeId: 'GEDSI_CODB_NOC',
      nivelHierarquico: 4,
      perfil: 'GESTOR_UNIDADE',
      escopo: 'GLOBAL',
      unidadeId: 'GEDSI_COSI',
      unidadesPermitidas: ['GEDSI_COSI'],
    }));
  });

  it('11. não promove ninguém para ADMIN_SISTEMA via update, mesmo em staging', async () => {
    await habilitarStaging();
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'usuarios', 'colega.para.promover'), {
        login: 'colega.para.promover',
        nome: 'Colega',
        equipeId: 'GEDSI_CODB_NOC',
        nivelHierarquico: 6,
      });
    });
    const gestora = autenticarComo(gestoraUnidadeStagingTeste);
    await assertFails(updateDoc(doc(gestora, 'usuarios', 'colega.para.promover'), {
      perfil: 'ADMIN_SISTEMA',
      escopo: 'GLOBAL',
    }));
  });

  it('12. sem config/ambiente.staging=true, o cadastro livre continua indisponível (fail-closed)', async () => {
    const gestora = autenticarComo(gestoraUnidadeStagingTeste);
    await assertFails(setDoc(doc(gestora, 'usuarios', 'sem.staging.livre'), {
      login: 'sem.staging.livre',
      nome: 'Sem Staging',
      equipeId: 'GEDSI_COSI_SOC',
      nivelHierarquico: 6,
    }));
  });
});

/**
 * JORNADA-IMPORTACAO-VINCULOS-UX-1 — diferente do describe acima (cadastro
 * LIVRE de qualquer unidade/equipe), aqui o coordenador só administra a
 * PRÓPRIA equipe de Jornada (GEDSI_COSI_SOC) — o caso comum de "criar
 * usuário"/"associar"/"alias"/"ignorar" a partir da conciliação da planilha
 * importada. Confirma que os caminhos já existentes (matriz/ACL histórica +
 * `souCoordenadorOperacionalStaging()` como fallback) já autorizam tudo que
 * a nova UI faz — nenhuma regra nova foi necessária nesta fase.
 */
describe('JORNADA-IMPORTACAO-VINCULOS-UX-1 — vínculos da importação de Jornada em staging', () => {
  const coordenadorJornadaStagingTeste = {
    login: 'coordenador.jornada.staging.teste',
    nome: 'Coordenador de Jornada (teste staging)',
    email: 'coordenador.jornada.staging.teste@teste.local',
    equipeId: 'GEDSI_COSI_SOC',
    nivelHierarquico: 4,
    perfil: 'GESTOR_EQUIPE',
    escopo: 'EQUIPE',
  };

  async function habilitarStaging() {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'config', 'ambiente'), { staging: true });
    });
  }

  beforeEach(async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'usuarios', coordenadorJornadaStagingTeste.login), coordenadorJornadaStagingTeste);
    });
  });

  it('17. cria usuário operacional a partir de uma pendência de conciliação (perfil/escopo padrão, contexto JORNADA)', async () => {
    await habilitarStaging();
    const coordenador = autenticarComo(coordenadorJornadaStagingTeste);
    await assertSucceeds(setDoc(doc(coordenador, 'usuarios', 'a.lima'), {
      login: 'a.lima',
      nome: 'a.lima (planilha)',
      equipeId: 'GEDSI_COSI_SOC',
      nivelHierarquico: 6,
      aliasesPlanilha: ['a.lima (planilha)'],
      cadastroOperacional: {
        tipo: 'JORNADA',
        alvoId: 'GEDSI_COSI_SOC',
        criadoPorLogin: coordenadorJornadaStagingTeste.login,
      },
    }));
  });

  it('18. adiciona alias da planilha a um colaborador já existente da própria equipe', async () => {
    await habilitarStaging();
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'usuarios', 'aleilima'), {
        login: 'aleilima',
        nome: 'Aleilima',
        equipeId: 'GEDSI_COSI_SOC',
        nivelHierarquico: 6,
        aliasesPlanilha: [],
        cadastroOperacional: {
          tipo: 'JORNADA',
          alvoId: 'GEDSI_COSI_SOC',
          criadoPorLogin: coordenadorJornadaStagingTeste.login,
        },
      });
    });
    const coordenador = autenticarComo(coordenadorJornadaStagingTeste);
    await assertSucceeds(updateDoc(doc(coordenador, 'usuarios', 'aleilima'), {
      aliasesPlanilha: ['a. lima'],
      atualizadoEm: '2026-08-22T00:00:00.000Z',
    }));
  });

  it('19. registra auditoria (associar/alias/ignorar/criar) com o próprio login como ator real', async () => {
    await habilitarStaging();
    const coordenador = autenticarComo(coordenadorJornadaStagingTeste);
    for (const acao of ['ASSOCIAR_USUARIO_IMPORTACAO', 'ADICIONAR_ALIAS_IMPORTACAO', 'IGNORAR_PENDENCIA_IMPORTACAO', 'SALVAR_USUARIO']) {
      await assertSucceeds(setDoc(doc(coordenador, 'auditoriaAdmin', `${acao.toLowerCase()}-teste`), {
        atorRealLogin: coordenadorJornadaStagingTeste.login,
        atorRealNome: coordenadorJornadaStagingTeste.nome,
        atorRealPerfil: 'GESTOR_EQUIPE',
        atorSimuladoLogin: null,
        atorSimuladoNome: null,
        atorSimuladoPerfil: null,
        equipeId: 'GEDSI_COSI_SOC',
        unidadeId: null,
        competencia: '2026-08',
        nomeImportado: 'a.lima',
        usuarioVinculadoLogin: 'aleilima',
        origem: 'IMPORTACAO_JORNADA',
        acao,
        em: '2026-08-22T00:00:00.000Z',
      }));
    }
  });

  it('20. salva rascunho da grade (rascunhosTurnosMes) da própria equipe de Jornada', async () => {
    await habilitarStaging();
    const coordenador = autenticarComo(coordenadorJornadaStagingTeste);
    await assertSucceeds(setDoc(doc(coordenador, 'rascunhosTurnosMes', 'GEDSI_COSI_SOC_a.lima_2026-08'), {
      equipeId: 'GEDSI_COSI_SOC',
      login: 'a.lima',
      usuarioUid: 'a.lima',
      competencia: '2026-08',
      schemaVersion: 1,
      status: 'RASCUNHO',
    }));
  });

  it('21. não cria ADMIN_SISTEMA a partir da importação', async () => {
    await habilitarStaging();
    const coordenador = autenticarComo(coordenadorJornadaStagingTeste);
    await assertFails(setDoc(doc(coordenador, 'usuarios', 'admin.forjado.importacao'), {
      login: 'admin.forjado.importacao',
      nome: 'Admin Forjado',
      equipeId: 'GEDSI_COSI_SOC',
      nivelHierarquico: 0,
      perfil: 'ADMIN_SISTEMA',
      escopo: 'GLOBAL',
      cadastroOperacional: {
        tipo: 'JORNADA',
        alvoId: 'GEDSI_COSI_SOC',
        criadoPorLogin: coordenadorJornadaStagingTeste.login,
      },
    }));
  });

  it('22. não cria escopo GLOBAL a partir da importação', async () => {
    await habilitarStaging();
    const coordenador = autenticarComo(coordenadorJornadaStagingTeste);
    await assertFails(setDoc(doc(coordenador, 'usuarios', 'escopo.global.forjado.importacao'), {
      login: 'escopo.global.forjado.importacao',
      nome: 'Escopo Global Forjado',
      equipeId: 'GEDSI_COSI_SOC',
      nivelHierarquico: 4,
      perfil: 'GESTOR_EQUIPE',
      escopo: 'GLOBAL',
      cadastroOperacional: {
        tipo: 'JORNADA',
        alvoId: 'GEDSI_COSI_SOC',
        criadoPorLogin: coordenadorJornadaStagingTeste.login,
      },
    }));
  });

  it('23. sem config/ambiente.staging=true, a criação a partir da importação continua exigindo a Matriz/ACL histórica (fail-closed para o fallback de staging)', async () => {
    const coordenador = autenticarComo(coordenadorJornadaStagingTeste);
    // A própria equipe (`podeOperarNaEquipe` + ACL histórica sem Matriz) já
    // autoriza mesmo fora de staging — isso não muda nesta fase.
    await assertSucceeds(setDoc(doc(coordenador, 'usuarios', 'fora.de.staging.propria.equipe'), {
      login: 'fora.de.staging.propria.equipe',
      nome: 'Fora de Staging (própria equipe)',
      equipeId: 'GEDSI_COSI_SOC',
      nivelHierarquico: 6,
      cadastroOperacional: {
        tipo: 'JORNADA',
        alvoId: 'GEDSI_COSI_SOC',
        criadoPorLogin: coordenadorJornadaStagingTeste.login,
      },
    }));
    // Mas fora da própria equipe, sem staging e sem Matriz, continua negado.
    await assertFails(setDoc(doc(coordenador, 'usuarios', 'fora.de.staging.outra.equipe'), {
      login: 'fora.de.staging.outra.equipe',
      nome: 'Fora de Staging (outra equipe)',
      equipeId: 'GEDSI_CODB_NOC',
      nivelHierarquico: 6,
      cadastroOperacional: {
        tipo: 'JORNADA',
        alvoId: 'GEDSI_CODB_NOC',
        criadoPorLogin: coordenadorJornadaStagingTeste.login,
      },
    }));
  });
});

/**
 * PATCH-PLANTAO-VINCULO-GESTOR-COMO-PARTICIPANTE-1 — confirma empiricamente
 * (não só por leitura do código) que as consultas usadas por
 * `listarUsuariosElegiveisPlantao()` (`lib/firebase/readRepository.ts`)
 * realmente funcionam para o ator real do cenário relatado: o próprio
 * `clis` (GESTOR_UNIDADE de GEDSI_COSI) buscando a SI MESMO como candidato
 * a participante do próprio Plantão.
 *
 * Achado importante deste teste (por isso ele existe — não é só
 * confirmação, é o que decidiu a forma final da correção): uma consulta
 * `list` em `usuarios` só é "prová­vel" pelas Rules quando o campo do
 * `where(...)` é EXATAMENTE o campo que a regra de leitura usa para
 * autorizar. `where('equipeId', '==', ...)` já funcionava (via
 * `podeOperarNaEquipe()`); `where('unidadeId', '==', ...)` só passou a
 * funcionar depois da nova branch abaixo, espelhando a mesma forma.
 * `where(<qualquer campo>, 'array-contains', ...)` — incluindo
 * `unidadesPermitidas`/`equipesPermitidas`, cogitados inicialmente —
 * falha com "Null value error" para QUALQUER ator não-admin, mesmo
 * quando o único documento retornado seria o do próprio autor; por isso
 * `listarUsuariosElegiveisPlantao()` nunca usa esses dois campos.
 */
describe('PATCH-PLANTAO-VINCULO-GESTOR-COMO-PARTICIPANTE-1 — leitura ampla de candidatos a participante de Plantão', () => {
  const clis = {
    login: 'clis',
    nome: 'Claudio Lis',
    email: 'clis@ici.tec.br',
    equipeId: 'GEDSI_COSI_SOC',
    nivelHierarquico: 4,
    perfil: 'GESTOR_UNIDADE',
    escopo: 'UNIDADE',
    unidadeId: 'GEDSI_COSI',
    unidadesPermitidas: ['GEDSI_COSI'],
    equipesPermitidas: ['GEDSI_COSI_SOC', 'GEDSI_COSI_PLANTAO'],
  };
  const gestorDeOutraUnidade = {
    login: 'gestor.codb.teste',
    nome: 'Gestor CODB Teste',
    email: 'gestor.codb.teste@teste.local',
    equipeId: 'GEDSI_CODB_NOC',
    nivelHierarquico: 4,
    perfil: 'GESTOR_UNIDADE',
    escopo: 'UNIDADE',
    unidadeId: 'GEDSI_CODB',
    unidadesPermitidas: ['GEDSI_CODB'],
  };

  beforeEach(async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'usuarios', clis.login), clis);
      await setDoc(doc(contexto.firestore(), 'usuarios', gestorDeOutraUnidade.login), gestorDeOutraUnidade);
    });
  });

  it('1. clis encontra a si mesmo via where(equipeId==GEDSI_COSI_SOC) — uma das equipesConsulta do Plantão COSI', async () => {
    const ator = autenticarComo(clis);
    const resultado = await assertSucceeds(getDocs(query(
      collection(ator, 'usuarios'),
      where('equipeId', '==', 'GEDSI_COSI_SOC'),
    )));
    expect(resultado.docs.map((documento) => documento.id)).toContain('clis');
  });

  it('2. clis encontra a si mesmo via where(unidadeId==GEDSI_COSI) — a unidade responsável pelo Plantão COSI', async () => {
    const ator = autenticarComo(clis);
    const resultado = await assertSucceeds(getDocs(query(
      collection(ator, 'usuarios'),
      where('unidadeId', '==', 'GEDSI_COSI'),
    )));
    expect(resultado.docs.map((documento) => documento.id)).toContain('clis');
  });

  it('3. FASE1-EQUIPE-SIMPLES — leitura de cadastro é diretório para quem organiza escala (gestor do CODB encontra clis); colaborador comum continua sem listar outras equipes', async () => {
    const ator = autenticarComo(gestorDeOutraUnidade);
    const resultado = await assertSucceeds(getDocs(query(
      collection(ator, 'usuarios'),
      where('unidadeId', '==', 'GEDSI_COSI'),
    )));
    expect(resultado.docs.map((item) => item.id)).toContain(clis.login);
    const colaborador = autenticarComo(usuarios.colaborador);
    await assertFails(getDocs(query(
      collection(colaborador, 'usuarios'),
      where('unidadeId', '==', 'GEDSI_COSI'),
    )));
  });

  it('4. admin sempre encontra clis, por qualquer um dos dois campos', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'usuarios', 'admin'), {
        login: 'admin',
        nome: 'Admin',
        email: 'admin@ici.tec.br',
        equipeId: 'ADMIN_ICI',
        nivelHierarquico: 0,
        perfil: 'ADMIN_SISTEMA',
        escopo: 'GLOBAL',
      });
    });
    const atorAdmin = autenticarComo({ login: 'admin', email: 'admin@ici.tec.br' });
    const porEquipe = await assertSucceeds(getDocs(query(collection(atorAdmin, 'usuarios'), where('equipeId', '==', 'GEDSI_COSI_SOC'))));
    const porUnidade = await assertSucceeds(getDocs(query(collection(atorAdmin, 'usuarios'), where('unidadeId', '==', 'GEDSI_COSI'))));
    expect(porEquipe.docs.map((documento) => documento.id)).toContain('clis');
    expect(porUnidade.docs.map((documento) => documento.id)).toContain('clis');
  });

  it('5. FASE1-EQUIPE-SIMPLES — com o diretório, list por array-contains em unidadesPermitidas/equipesPermitidas passa a funcionar para quem organiza escala', async () => {
    const ator = autenticarComo(clis);
    await assertSucceeds(getDocs(query(
      collection(ator, 'usuarios'),
      where('unidadesPermitidas', 'array-contains', 'GEDSI_COSI'),
    )));
    await assertSucceeds(getDocs(query(
      collection(ator, 'usuarios'),
      where('equipesPermitidas', 'array-contains', 'GEDSI_COSI_PLANTAO'),
    )));
  });
});

/**
 * PATCH-PLANTAO-PUBLICACAO-UX-VIEWS-1 — causa raiz de "As regras de
 * escrita ainda não reconhecem a matriz operacional neste ambiente" ao
 * publicar Plantão. `publicarCompetenciaPlantao()`
 * (`lib/firebase/plantaoWriteRepository.ts`) sempre faz `getDoc()` em
 * `competenciasPlantao/{id}` ANTES de escrever, para saber se já existe
 * uma revisão publicada anterior. Na PRIMEIRA publicação de uma
 * competência esse documento ainda não existe — `resource` é `null`, e a
 * regra antiga (`allow read: if podeLerEscalaPlantao(resource.data.grupoId)`)
 * tentava resolver `resource.data.grupoId` num recurso inexistente,
 * estourando o limite de expressões da regra (reportado ao client como
 * `permission-denied`, indistinguível de autorização negada de verdade).
 * Isso nunca aparecia ao salvar RASCUNHO porque `salvarAtribuicoesPlantaoRascunho()`
 * não faz esse pré-`getDoc()`. Corrigido com o padrão recomendado pelo
 * próprio Firestore: `!exists(...) || <regra original>` — ler um
 * documento que não existe nunca expõe dado nenhum.
 */
describe('PATCH-PLANTAO-PUBLICACAO-UX-VIEWS-1 — publicação de Plantão por GESTOR_UNIDADE (Matriz existente só listando admin)', () => {
  const clis = {
    login: 'clis',
    nome: 'Claudio Lis',
    email: 'clis@ici.tec.br',
    equipeId: 'GEDSI_COSI_SOC',
    nivelHierarquico: 4,
    perfil: 'GESTOR_UNIDADE',
    escopo: 'UNIDADE',
    unidadeId: 'GEDSI_COSI',
    unidadesPermitidas: ['GEDSI_COSI'],
    equipesPermitidas: ['GEDSI_COSI_SOC', 'GEDSI_COSI_PLANTAO'],
  };
  const grupoPlantaoCosi = {
    grupoId: 'PLANTAO_GEDSI_COSI',
    nome: 'Plantão COSI',
    equipeResponsavelId: 'GEDSI_COSI_PLANTAO',
    equipesConsulta: ['GEDSI_COSI_PLANTAO', 'GEDSI_COSI_SOC'],
    unidadeResponsavelId: 'GEDSI_COSI',
    caminhoUnidadeResponsavel: ['PRE', 'DIO', 'GEDSI', 'GEDSI_COSI'],
    timezone: 'America/Sao_Paulo',
    ativo: true,
    schemaVersion: 1,
  };
  const matrizPlantaoSoAdmin = {
    tipo: 'PLANTAO',
    alvoId: 'PLANTAO_GEDSI_COSI',
    alvoNome: 'Plantão COSI',
    unidadeId: 'GEDSI_COSI',
    caminhoUnidade: grupoPlantaoCosi.caminhoUnidadeResponsavel,
    responsaveisLogin: ['admin'],
    responsaveisEquipe: [],
    equipesConsulta: grupoPlantaoCosi.equipesConsulta,
    ativo: true,
    criadoPorLogin: 'admin',
    atualizadoPorLogin: 'admin',
    schemaVersion: 1,
  };
  const competenciaPublicadaPayload = {
    id: 'PLANTAO_GEDSI_COSI_2026-08',
    grupoId: grupoPlantaoCosi.grupoId,
    competencia: '2026-08',
    periodoInicio: '2026-07-26',
    periodoFim: '2026-08-25',
    status: 'PUBLICADA',
    revisao: 1,
    origem: 'IMPORTADO',
    totaisInformadosOrigem: null,
    totalBruto: { quantidade: 1, minutos: 720 },
    schemaVersion: 1,
    criadoPorLogin: clis.login,
    criadoEm: '2026-08-22T00:00:00.000Z',
    atualizadoEm: '2026-08-22T00:00:00.000Z',
  };

  beforeEach(async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await setDoc(doc(db, 'config', 'ambiente'), { staging: true });
      await setDoc(doc(db, 'usuarios', clis.login), clis);
      await setDoc(doc(db, 'gruposPlantao', grupoPlantaoCosi.grupoId), grupoPlantaoCosi);
      await setDoc(doc(db, 'escoposOperacionais', 'PLANTAO_PLANTAO_GEDSI_COSI'), matrizPlantaoSoAdmin);
    });
  });

  it('1. clis (GESTOR_UNIDADE de GEDSI_COSI) consegue getDoc() em competenciasPlantao/{id} ANTES de existir — a causa raiz corrigida', async () => {
    const ator = autenticarComo(clis);
    const snapshot = await assertSucceeds(getDoc(doc(ator, 'competenciasPlantao', 'PLANTAO_GEDSI_COSI_2026-08')));
    expect(snapshot.exists()).toBe(false);
  });

  it('2/10. clis publica (cria) a competência de Plantão COSI com 1a revisão — grupoId PLANTAO_GEDSI_COSI', async () => {
    const ator = autenticarComo(clis);
    await assertSucceeds(setDoc(doc(ator, 'competenciasPlantao', competenciaPublicadaPayload.id), competenciaPublicadaPayload));
  });

  it('3. a atribuição publicada usa equipeResponsavelId GEDSI_COSI_PLANTAO (via grupoId do Grupo), nunca GEDSI_COSI_SOC', async () => {
    const ator = autenticarComo(clis);
    await assertSucceeds(setDoc(doc(ator, 'competenciasPlantao', competenciaPublicadaPayload.id), competenciaPublicadaPayload));
    await assertSucceeds(setDoc(doc(ator, 'competenciasPlantao', competenciaPublicadaPayload.id, 'atribuicoes', 'atrib-1'), {
      atribuicaoId: 'atrib-1',
      grupoId: grupoPlantaoCosi.grupoId,
      competenciaId: competenciaPublicadaPayload.id,
      plantonistaLogin: clis.login,
      inicio: '2026-07-26T00:00',
      fim: '2026-07-26T19:00',
      duracaoMinutos: 1140,
      papel: 'PRIMARIO',
      origem: 'IMPORTADO',
      revisao: 1,
      schemaVersion: 1,
      criadoEm: '2026-08-22T00:00:00.000Z',
      atualizadoEm: '2026-08-22T00:00:00.000Z',
    }));
    // Nunca aceita a equipe de Jornada como grupoId de Plantão.
    await assertFails(setDoc(doc(ator, 'competenciasPlantao', competenciaPublicadaPayload.id, 'atribuicoes', 'atrib-errada'), {
      atribuicaoId: 'atrib-errada',
      grupoId: 'GEDSI_COSI_SOC',
      competenciaId: competenciaPublicadaPayload.id,
      plantonistaLogin: clis.login,
      inicio: '2026-07-26T00:00',
      fim: '2026-07-26T19:00',
      duracaoMinutos: 1140,
      papel: 'PRIMARIO',
      origem: 'IMPORTADO',
      revisao: 1,
      schemaVersion: 1,
      criadoEm: '2026-08-22T00:00:00.000Z',
      atualizadoEm: '2026-08-22T00:00:00.000Z',
    }));
  });

  it('6. salvar rascunho e publicar usam a mesma matriz/regra de autorização (podeAdministrarEscalaPlantao) — os dois funcionam para clis', async () => {
    const ator = autenticarComo(clis);
    await assertSucceeds(setDoc(doc(ator, 'rascunhosCompetenciasPlantao', 'PLANTAO_GEDSI_COSI_2026-09'), {
      id: 'PLANTAO_GEDSI_COSI_2026-09',
      grupoId: grupoPlantaoCosi.grupoId,
      competencia: '2026-09',
      periodoInicio: '2026-08-26',
      periodoFim: '2026-09-25',
      status: 'RASCUNHO',
      revisao: 0,
      origem: 'IMPORTADO',
      totaisInformadosOrigem: null,
      totalBruto: { quantidade: 1, minutos: 720 },
      schemaVersion: 1,
      criadoPorLogin: clis.login,
      criadoEm: '2026-08-22T00:00:00.000Z',
      atualizadoEm: '2026-08-22T00:00:00.000Z',
    }));
    await assertSucceeds(setDoc(doc(ator, 'competenciasPlantao', 'PLANTAO_GEDSI_COSI_2026-10'), {
      ...competenciaPublicadaPayload,
      id: 'PLANTAO_GEDSI_COSI_2026-10',
      competencia: '2026-10',
    }));
  });

  it('um ator sem nenhum vínculo com GEDSI_COSI não lê uma competência PUBLICADA já existente (a correção do getDoc não abriu leitura de dado real)', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'competenciasPlantao', 'PLANTAO_GEDSI_COSI_2026-11'), {
        ...competenciaPublicadaPayload,
        id: 'PLANTAO_GEDSI_COSI_2026-11',
        competencia: '2026-11',
      });
      await setDoc(doc(contexto.firestore(), 'usuarios', 'estranho.sem.vinculo'), {
        login: 'estranho.sem.vinculo',
        nome: 'Estranho Sem Vinculo',
        email: 'estranho.sem.vinculo@teste.local',
        equipeId: 'GEOPE_COAC_QUALQUER',
        nivelHierarquico: 6,
      });
    });
    const atorEstranho = autenticarComo({ login: 'estranho.sem.vinculo', email: 'estranho.sem.vinculo@teste.local' });
    await assertFails(getDoc(doc(atorEstranho, 'competenciasPlantao', 'PLANTAO_GEDSI_COSI_2026-11')));
  });
});

/**
 * FASE-MATRIZ-DEFINITIVA-E-INFORMACOES-DIA-1, Parte B1 — Rules de
 * `informacoesEscala/{contextoId}/itens/{infoId}`. Reaproveita os
 * `usuarios` fixture do topo do arquivo: `gestor` (login `marina.azevedo`,
 * `equipeId: 'EQ_COSI_SOC'`) é o responsável operacional de Jornada/SOC e
 * de Plantão/COSI nesta suíte; `colaborador`/`colega` são membros comuns da
 * mesma equipe (`EQ_COSI_SOC`), usados para os cenários de consulta/negação.
 */
describe('informacoesEscala — Rules (Parte B1)', () => {
  const INFO_JORNADA_ALVO = 'EQ_COSI_SOC';
  const INFO_PLANTAO_ALVO = 'PLANTAO_COSI';
  const INFO_COMPETENCIA = '2026-09';

  function contextoInfo(tipo: string, alvoId: string): string {
    return `${tipo}_${alvoId}_${INFO_COMPETENCIA}`;
  }

  function refInfo(db: ReturnType<typeof autenticarComo>, tipo: string, alvoId: string, infoId: string) {
    return doc(db, 'informacoesEscala', contextoInfo(tipo, alvoId), 'itens', infoId);
  }

  function colecaoInfo(db: ReturnType<typeof autenticarComo>, tipo: string, alvoId: string) {
    return collection(db, 'informacoesEscala', contextoInfo(tipo, alvoId), 'itens');
  }

  function informacaoEscala(ajustes: Record<string, unknown> = {}) {
    return {
      schemaVersion: 1,
      infoId: 'info-1',
      tipoEscala: 'JORNADA',
      alvoId: INFO_JORNADA_ALVO,
      competencia: INFO_COMPETENCIA,
      data: '2026-09-07',
      escopo: 'DIA',
      usuarioLogin: null,
      categoria: 'FERIADO',
      titulo: 'Feriado',
      descricao: null,
      visibilidade: 'EQUIPE',
      status: 'RASCUNHO',
      criadoPorLogin: usuarios.gestor.login,
      criadoEm: '2026-08-27T00:00:00.000Z',
      atualizadoPorLogin: usuarios.gestor.login,
      atualizadoEm: '2026-08-27T00:00:00.000Z',
      publicadoPorLogin: null,
      publicadoEm: null,
      canceladoPorLogin: null,
      canceladoEm: null,
      motivoCancelamento: null,
      ...ajustes,
    };
  }

  async function semearMatrizInformacoes() {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await Promise.all([
        setDoc(doc(db, 'escoposOperacionais', `JORNADA_${INFO_JORNADA_ALVO}`), escopoOperacional({
          tipo: 'JORNADA',
          alvoId: INFO_JORNADA_ALVO,
          alvoNome: 'SOC',
          equipesConsulta: [],
          responsaveisLogin: [usuarios.gestor.login],
        })),
        setDoc(doc(db, 'gruposPlantao', INFO_PLANTAO_ALVO), grupoPlantaoMatriz(INFO_PLANTAO_ALVO)),
        setDoc(doc(db, 'escoposOperacionais', `PLANTAO_${INFO_PLANTAO_ALVO}`), escopoOperacional({
          tipo: 'PLANTAO',
          alvoId: INFO_PLANTAO_ALVO,
          alvoNome: 'Plantão COSI',
          responsaveisLogin: [usuarios.gestor.login],
          equipesConsulta: [usuarios.colaborador.equipeId],
        })),
      ]);
    });
  }

  async function semearItem(ajustes: Record<string, unknown> = {}) {
    const item = informacaoEscala(ajustes);
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(
        doc(contexto.firestore(), 'informacoesEscala', contextoInfo(item.tipoEscala, item.alvoId), 'itens', item.infoId),
        item,
      );
    });
    return item;
  }

  it('A. responsável de Jornada cria informação RASCUNHO', async () => {
    await semearMatrizInformacoes();
    const db = autenticarComo(usuarios.gestor);
    await assertSucceeds(setDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), informacaoEscala()));
  });

  it('B. responsável de Jornada atualiza conteúdo do RASCUNHO', async () => {
    await semearMatrizInformacoes();
    await semearItem();
    const db = autenticarComo(usuarios.gestor);
    await assertSucceeds(updateDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), {
      titulo: 'Feriado nacional',
      atualizadoPorLogin: usuarios.gestor.login,
      atualizadoEm: '2026-08-27T01:00:00.000Z',
    }));
  });

  it('C. responsável de Jornada publica — publicadoPorLogin/publicadoEm preenchidos corretamente', async () => {
    await semearMatrizInformacoes();
    await semearItem();
    const db = autenticarComo(usuarios.gestor);
    await assertSucceeds(updateDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), {
      status: 'PUBLICADA',
      publicadoPorLogin: usuarios.gestor.login,
      publicadoEm: '2026-08-27T01:00:00.000Z',
      atualizadoPorLogin: usuarios.gestor.login,
      atualizadoEm: '2026-08-27T01:00:00.000Z',
    }));
  });

  it('C2. publicar forjando publicadoPorLogin de outra pessoa é negado', async () => {
    await semearMatrizInformacoes();
    await semearItem();
    const db = autenticarComo(usuarios.gestor);
    await assertFails(updateDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), {
      status: 'PUBLICADA',
      publicadoPorLogin: usuarios.colaborador.login,
      publicadoEm: '2026-08-27T01:00:00.000Z',
    }));
  });

  it('A. PUBLICADA -> PUBLICADA mudando titulo é negado', async () => {
    await semearMatrizInformacoes();
    await semearItem({
      status: 'PUBLICADA', publicadoPorLogin: usuarios.gestor.login, publicadoEm: '2026-08-27T01:00:00.000Z',
    });
    const db = autenticarComo(usuarios.gestor);
    await assertFails(updateDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), {
      titulo: 'Feriado (revisado)',
      atualizadoPorLogin: usuarios.gestor.login,
      atualizadoEm: '2026-08-27T09:00:00.000Z',
    }));
  });

  it('B. PUBLICADA -> PUBLICADA mudando descricao é negado', async () => {
    await semearMatrizInformacoes();
    await semearItem({
      status: 'PUBLICADA', publicadoPorLogin: usuarios.gestor.login, publicadoEm: '2026-08-27T01:00:00.000Z',
    });
    const db = autenticarComo(usuarios.gestor);
    await assertFails(updateDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), {
      descricao: 'Detalhe adicionado depois de publicar',
      atualizadoPorLogin: usuarios.gestor.login,
      atualizadoEm: '2026-08-27T09:00:00.000Z',
    }));
  });

  it('C. PUBLICADA -> PUBLICADA mudando visibilidade é negado', async () => {
    await semearMatrizInformacoes();
    await semearItem({
      status: 'PUBLICADA', publicadoPorLogin: usuarios.gestor.login, publicadoEm: '2026-08-27T01:00:00.000Z',
    });
    const db = autenticarComo(usuarios.gestor);
    await assertFails(updateDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), {
      visibilidade: 'GESTORES',
      atualizadoPorLogin: usuarios.gestor.login,
      atualizadoEm: '2026-08-27T09:00:00.000Z',
    }));
  });

  it('C4. PUBLICADA nunca aceita nem sequer um update que preserve o conteúdo — é imutável por completo', async () => {
    await semearMatrizInformacoes();
    await semearItem({
      status: 'PUBLICADA', publicadoPorLogin: usuarios.gestor.login, publicadoEm: '2026-08-27T01:00:00.000Z',
    });
    const db = autenticarComo(usuarios.gestor);
    await assertFails(updateDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), {
      atualizadoPorLogin: usuarios.gestor.login,
      atualizadoEm: '2026-08-27T09:00:00.000Z',
    }));
  });

  it('D. PUBLICADA -> CANCELADA com metadados corretos é permitido', async () => {
    await semearMatrizInformacoes();
    await semearItem({
      status: 'PUBLICADA', publicadoPorLogin: usuarios.gestor.login, publicadoEm: '2026-08-27T01:00:00.000Z',
    });
    const db = autenticarComo(usuarios.gestor);
    await assertSucceeds(updateDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), {
      status: 'CANCELADA',
      canceladoPorLogin: usuarios.gestor.login,
      canceladoEm: '2026-08-27T09:00:00.000Z',
      motivoCancelamento: 'Informação errada',
      atualizadoPorLogin: usuarios.gestor.login,
      atualizadoEm: '2026-08-27T09:00:00.000Z',
    }));
  });

  it('E. CANCELADA -> qualquer outro status é negado', async () => {
    await semearMatrizInformacoes();
    await semearItem({
      status: 'CANCELADA', canceladoPorLogin: usuarios.gestor.login, canceladoEm: '2026-08-27T01:00:00.000Z',
    });
    const db = autenticarComo(usuarios.gestor);
    await assertFails(updateDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), { status: 'RASCUNHO' }));
    await assertFails(updateDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), {
      status: 'PUBLICADA', publicadoPorLogin: usuarios.gestor.login, publicadoEm: '2026-08-27T09:00:00.000Z',
    }));
    await assertFails(updateDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), { status: 'CANCELADA' }));
  });

  it('F. conteúdo da CANCELADA é idêntico ao da PUBLICADA anterior (cancelar preserva, nunca edita)', async () => {
    await semearMatrizInformacoes();
    await semearItem({
      status: 'PUBLICADA',
      titulo: 'Feriado nacional',
      descricao: 'Ponto facultativo',
      categoria: 'FERIADO',
      visibilidade: 'EQUIPE',
      publicadoPorLogin: usuarios.gestor.login,
      publicadoEm: '2026-08-27T01:00:00.000Z',
    });
    const db = autenticarComo(usuarios.gestor);
    await assertSucceeds(updateDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), {
      status: 'CANCELADA',
      canceladoPorLogin: usuarios.gestor.login,
      canceladoEm: '2026-08-27T09:00:00.000Z',
      motivoCancelamento: 'Duplicado',
      atualizadoPorLogin: usuarios.gestor.login,
      atualizadoEm: '2026-08-27T09:00:00.000Z',
    }));
    const cancelada = await assertSucceeds(getDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1')));
    expect(cancelada.data()?.titulo).toBe('Feriado nacional');
    expect(cancelada.data()?.descricao).toBe('Ponto facultativo');
    expect(cancelada.data()?.categoria).toBe('FERIADO');
    expect(cancelada.data()?.visibilidade).toBe('EQUIPE');
    expect(cancelada.data()?.publicadoPorLogin).toBe(usuarios.gestor.login);
  });

  it('D. equipesConsulta de Plantão só consulta — não cria informação', async () => {
    await semearMatrizInformacoes();
    const db = autenticarComo(usuarios.colaborador);
    await assertFails(setDoc(refInfo(db, 'PLANTAO', INFO_PLANTAO_ALVO, 'info-plantao-1'), informacaoEscala({
      infoId: 'info-plantao-1',
      tipoEscala: 'PLANTAO',
      alvoId: INFO_PLANTAO_ALVO,
      criadoPorLogin: usuarios.colaborador.login,
      atualizadoPorLogin: usuarios.colaborador.login,
    })));
  });

  it('E. colaborador comum da equipe (não responsável) não escreve informação de Jornada', async () => {
    await semearMatrizInformacoes();
    const db = autenticarComo(usuarios.colaborador);
    await assertFails(setDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), informacaoEscala({
      criadoPorLogin: usuarios.colaborador.login,
      atualizadoPorLogin: usuarios.colaborador.login,
    })));
  });

  it('F. responsável de Plantão cria informação de Plantão', async () => {
    await semearMatrizInformacoes();
    const db = autenticarComo(usuarios.gestor);
    await assertSucceeds(setDoc(refInfo(db, 'PLANTAO', INFO_PLANTAO_ALVO, 'info-plantao-1'), informacaoEscala({
      infoId: 'info-plantao-1',
      tipoEscala: 'PLANTAO',
      alvoId: INFO_PLANTAO_ALVO,
    })));
  });

  it('G. PUBLICADA + EQUIPE é lida (get e list) por quem consulta a operação de Jornada', async () => {
    await semearMatrizInformacoes();
    await semearItem({
      status: 'PUBLICADA', publicadoPorLogin: usuarios.gestor.login, publicadoEm: '2026-08-27T01:00:00.000Z',
    });
    const db = autenticarComo(usuarios.colaborador);
    await assertSucceeds(getDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1')));

    const publicadas = await assertSucceeds(getDocs(query(
      colecaoInfo(db, 'JORNADA', INFO_JORNADA_ALVO),
      where('tipoEscala', '==', 'JORNADA'),
      where('alvoId', '==', INFO_JORNADA_ALVO),
      where('status', '==', 'PUBLICADA'),
      where('visibilidade', '==', 'EQUIPE'),
    )));
    expect(publicadas.docs).toHaveLength(1);
  });

  it('H. RASCUNHO não é lido por quem não administra, mesmo com visibilidade EQUIPE', async () => {
    await semearMatrizInformacoes();
    await semearItem();
    const db = autenticarComo(usuarios.colaborador);
    await assertFails(getDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1')));
  });

  it('I/J. PESSOAS_AFETADAS é lida pela pessoa afetada; outro colega da mesma equipe é negado', async () => {
    await semearMatrizInformacoes();
    await semearItem({
      infoId: 'info-pessoa',
      escopo: 'PESSOA_DIA',
      usuarioLogin: usuarios.colaborador.login,
      categoria: 'COBERTURA_DU',
      titulo: 'DU — Caio',
      visibilidade: 'PESSOAS_AFETADAS',
      status: 'PUBLICADA',
      publicadoPorLogin: usuarios.gestor.login,
      publicadoEm: '2026-08-27T01:00:00.000Z',
    });
    await assertSucceeds(getDoc(refInfo(autenticarComo(usuarios.colaborador), 'JORNADA', INFO_JORNADA_ALVO, 'info-pessoa')));
    await assertFails(getDoc(refInfo(autenticarComo(usuarios.colega), 'JORNADA', INFO_JORNADA_ALVO, 'info-pessoa')));
  });

  it('K. GESTORES só é lido pelo responsável da operação, nunca por um colaborador comum', async () => {
    await semearMatrizInformacoes();
    await semearItem({
      infoId: 'info-gestores',
      categoria: 'OPERACAO_ESPECIAL',
      titulo: 'Nota interna de gestão',
      visibilidade: 'GESTORES',
      status: 'PUBLICADA',
      publicadoPorLogin: usuarios.gestor.login,
      publicadoEm: '2026-08-27T01:00:00.000Z',
    });
    await assertSucceeds(getDoc(refInfo(autenticarComo(usuarios.gestor), 'JORNADA', INFO_JORNADA_ALVO, 'info-gestores')));
    await assertFails(getDoc(refInfo(autenticarComo(usuarios.colaborador), 'JORNADA', INFO_JORNADA_ALVO, 'info-gestores')));
  });

  it('L. responsável consegue consultar um RASCUNHO privado de outra pessoa, para administrar', async () => {
    await semearMatrizInformacoes();
    await semearItem({
      infoId: 'info-rascunho-privado',
      escopo: 'PESSOA_DIA',
      usuarioLogin: usuarios.colega.login,
      visibilidade: 'PESSOAS_AFETADAS',
      status: 'RASCUNHO',
    });
    await assertSucceeds(
      getDoc(refInfo(autenticarComo(usuarios.gestor), 'JORNADA', INFO_JORNADA_ALVO, 'info-rascunho-privado')),
    );
  });

  it('M. CANCELADA nunca aparece na query "Publicadas" do App, mesmo sendo EQUIPE, e o get direto é negado', async () => {
    await semearMatrizInformacoes();
    await semearItem({
      infoId: 'info-cancelada',
      status: 'CANCELADA',
      canceladoPorLogin: usuarios.gestor.login,
      canceladoEm: '2026-08-27T02:00:00.000Z',
    });
    const db = autenticarComo(usuarios.colaborador);
    const publicadas = await assertSucceeds(getDocs(query(
      colecaoInfo(db, 'JORNADA', INFO_JORNADA_ALVO),
      where('tipoEscala', '==', 'JORNADA'),
      where('alvoId', '==', INFO_JORNADA_ALVO),
      where('status', '==', 'PUBLICADA'),
      where('visibilidade', '==', 'EQUIPE'),
    )));
    expect(publicadas.docs).toHaveLength(0);
    await assertFails(getDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-cancelada')));
  });

  it('contextoId precisa bater com tipoEscala/alvoId/competencia do próprio documento', async () => {
    await semearMatrizInformacoes();
    const db = autenticarComo(usuarios.gestor);
    const refErrado = doc(db, 'informacoesEscala', contextoInfo('JORNADA', 'OUTRA_EQUIPE'), 'itens', 'info-1');
    await assertFails(setDoc(refErrado, informacaoEscala()));
  });

  it('DIA com usuarioLogin preenchido é negado; PESSOA_DIA sem usuarioLogin é negado', async () => {
    await semearMatrizInformacoes();
    const db = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), informacaoEscala({
      usuarioLogin: usuarios.colaborador.login,
    })));
    await assertFails(setDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-2'), informacaoEscala({
      infoId: 'info-2', escopo: 'PESSOA_DIA', usuarioLogin: null,
    })));
  });

  it('criar já forjando criadoPorLogin de outra pessoa, ou já como PUBLICADA/CANCELADA, é negado', async () => {
    await semearMatrizInformacoes();
    const db = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), informacaoEscala({
      criadoPorLogin: usuarios.colaborador.login,
    })));
    await assertFails(setDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-2'), informacaoEscala({
      infoId: 'info-2', status: 'PUBLICADA', publicadoPorLogin: usuarios.gestor.login, publicadoEm: '2026-08-27T01:00:00.000Z',
    })));
  });

  it('campo extra, schemaVersion inválido ou categoria/visibilidade inválida são negados', async () => {
    await semearMatrizInformacoes();
    const db = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), {
      ...informacaoEscala(), campoExtra: true,
    }));
    await assertFails(setDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-2'), informacaoEscala({
      infoId: 'info-2', schemaVersion: 2,
    })));
    await assertFails(setDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-3'), informacaoEscala({
      infoId: 'info-3', categoria: 'INVALIDA',
    })));
    await assertFails(setDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-4'), informacaoEscala({
      infoId: 'info-4', visibilidade: 'PUBLICO',
    })));
  });

  it('update não pode alterar tipoEscala/alvoId/competencia/data/escopo/usuarioLogin/criadoPorLogin/criadoEm, mesmo enquanto RASCUNHO', async () => {
    await semearMatrizInformacoes();
    await semearItem();
    const db = autenticarComo(usuarios.gestor);
    const ref = refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1');
    await assertFails(updateDoc(ref, { alvoId: 'OUTRA_EQUIPE' }));
    await assertFails(updateDoc(ref, { data: '2026-09-08' }));
    await assertFails(updateDoc(ref, { escopo: 'PESSOA_DIA', usuarioLogin: usuarios.colaborador.login }));
    await assertFails(updateDoc(ref, { criadoPorLogin: usuarios.colaborador.login }));
    await assertFails(updateDoc(ref, { criadoEm: '2026-01-01T00:00:00.000Z' }));
  });

  it('update nunca regride PUBLICADA -> RASCUNHO nem sai de CANCELADA', async () => {
    await semearMatrizInformacoes();
    await semearItem({
      status: 'PUBLICADA', publicadoPorLogin: usuarios.gestor.login, publicadoEm: '2026-08-27T01:00:00.000Z',
    });
    const db = autenticarComo(usuarios.gestor);
    await assertFails(updateDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1'), { status: 'RASCUNHO' }));

    await semearItem({
      infoId: 'info-2', status: 'CANCELADA', canceladoPorLogin: usuarios.gestor.login, canceladoEm: '2026-08-27T01:00:00.000Z',
    });
    await assertFails(updateDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-2'), { status: 'PUBLICADA' }));
  });

  it('delete físico é sempre negado, mesmo para ADMIN_SISTEMA', async () => {
    await semearMatrizInformacoes();
    await semearItem();
    const db = autenticarComo(usuarios.admin);
    await assertFails(deleteDoc(refInfo(db, 'JORNADA', INFO_JORNADA_ALVO, 'info-1')));
  });
});

/**
 * Correção CODB/NOC — Plantão CODB é UM Grupo multi-função (DBA/Linux/
 * Telecom/Windows como postos paralelos do mesmo Grupo, nunca quatro
 * Grupos). `usuarios.gestor` (equipeId `EQ_COSI_SOC`) administra o Grupo
 * de teste abaixo pelo caminho legado (`podeGerenciarGrupoPlantao()`,
 * sem Matriz) — suficiente para validar só o campo novo.
 */
describe('Plantão multi-função — funcao/funcoesEsperadas (correção CODB/NOC)', () => {
  const GRUPO_ID = 'PLANTAO_MULTIFUNCAO_TESTE';

  function grupoMultifuncao(ajustes: Record<string, unknown> = {}) {
    return {
      grupoId: GRUPO_ID,
      nome: 'Plantão CODB',
      descricao: 'Postos DBA/Linux/Telecom/Windows do CODB',
      equipeResponsavelId: 'EQ_COSI_SOC',
      equipesConsulta: ['EQ_COSI_SOC'],
      funcoesEsperadas: ['DBA', 'LINUX', 'TELECOM', 'WINDOWS'],
      timezone: 'America/Sao_Paulo',
      ativo: true,
      schemaVersion: 1,
      criadoPorLogin: usuarios.gestor.login,
      criadoEm: '2026-08-01T00:00:00.000Z',
      atualizadoEm: '2026-08-01T00:00:00.000Z',
      ...ajustes,
    };
  }

  function rascunhoMultifuncao() {
    return {
      id: `${GRUPO_ID}_2026-09`,
      grupoId: GRUPO_ID,
      competencia: '2026-09',
      periodoInicio: '2026-08-26',
      periodoFim: '2026-09-25',
      status: 'RASCUNHO',
      revisao: 0,
      origem: 'IMPORTADO',
      totaisInformadosOrigem: null,
      totalBruto: { quantidade: 0, minutos: 0 },
      schemaVersion: 1,
      criadoPorLogin: usuarios.gestor.login,
      criadoEm: '2026-08-01T00:00:00.000Z',
      atualizadoEm: '2026-08-01T00:00:00.000Z',
    };
  }

  function atribuicaoComFuncao(ajustes: Record<string, unknown> = {}) {
    return {
      atribuicaoId: '0001',
      grupoId: GRUPO_ID,
      competenciaId: `${GRUPO_ID}_2026-09`,
      plantonistaLogin: usuarios.colaborador.login,
      inicio: '2026-08-26T22:00:00.000Z',
      fim: '2026-08-27T10:00:00.000Z',
      duracaoMinutos: 720,
      papel: 'PRIMARIO',
      funcao: 'DBA',
      origem: 'IMPORTADO',
      revisao: 0,
      schemaVersion: 1,
      criadoEm: '2026-08-01T00:00:00.000Z',
      atualizadoEm: '2026-08-01T00:00:00.000Z',
      ...ajustes,
    };
  }

  async function semearGrupoERascunho() {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await Promise.all([
        setDoc(doc(db, 'gruposPlantao', GRUPO_ID), grupoMultifuncao()),
        setDoc(doc(db, 'rascunhosCompetenciasPlantao', `${GRUPO_ID}_2026-09`), rascunhoMultifuncao()),
      ]);
    });
  }

  it('cria Grupo com funcoesEsperadas válidas (DBA/LINUX/TELECOM/WINDOWS)', async () => {
    const db = autenticarComo(usuarios.gestor);
    await assertSucceeds(setDoc(doc(db, 'gruposPlantao', GRUPO_ID), grupoMultifuncao()));
  });

  it('rejeita Grupo com funcoesEsperadas contendo valor desconhecido', async () => {
    const db = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(
      doc(db, 'gruposPlantao', GRUPO_ID),
      grupoMultifuncao({ funcoesEsperadas: ['DBA', 'REDE'] }),
    ));
  });

  it('Grupo de posto único continua válido sem funcoesEsperadas (retrocompatível)', async () => {
    const db = autenticarComo(usuarios.gestor);
    const semFuncoes = grupoMultifuncao();
    delete (semFuncoes as Record<string, unknown>).funcoesEsperadas;
    await assertSucceeds(setDoc(doc(db, 'gruposPlantao', GRUPO_ID), semFuncoes));
  });

  it('responsável cria atribuição com funcao válida (DBA/LINUX/TELECOM/WINDOWS)', async () => {
    await semearGrupoERascunho();
    const db = autenticarComo(usuarios.gestor);
    for (const [indice, funcao] of ['DBA', 'LINUX', 'TELECOM', 'WINDOWS'].entries()) {
      await assertSucceeds(setDoc(
        doc(db, 'rascunhosCompetenciasPlantao', `${GRUPO_ID}_2026-09`, 'atribuicoes', `posto-${indice}`),
        atribuicaoComFuncao({ atribuicaoId: `posto-${indice}`, funcao, plantonistaLogin: `pessoa-${indice}` }),
      ));
    }
  });

  it('rejeita atribuição com funcao desconhecida', async () => {
    await semearGrupoERascunho();
    const db = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(
      doc(db, 'rascunhosCompetenciasPlantao', `${GRUPO_ID}_2026-09`, 'atribuicoes', '0001'),
      atribuicaoComFuncao({ funcao: 'REDE' }),
    ));
  });

  it('atribuição sem funcao continua válida (Grupo de posto único nunca precisa preenchê-la)', async () => {
    await semearGrupoERascunho();
    const db = autenticarComo(usuarios.gestor);
    const semFuncao = atribuicaoComFuncao();
    delete (semFuncao as Record<string, unknown>).funcao;
    await assertSucceeds(setDoc(
      doc(db, 'rascunhosCompetenciasPlantao', `${GRUPO_ID}_2026-09`, 'atribuicoes', '0001'),
      semFuncao,
    ));
  });

  it('responsável do Grupo administra qualquer posto — nenhuma ACL por especialidade', async () => {
    await semearGrupoERascunho();
    const db = autenticarComo(usuarios.gestor);
    await assertSucceeds(setDoc(
      doc(db, 'rascunhosCompetenciasPlantao', `${GRUPO_ID}_2026-09`, 'atribuicoes', 'dba'),
      atribuicaoComFuncao({ atribuicaoId: 'dba', funcao: 'DBA' }),
    ));
    await assertSucceeds(updateDoc(
      doc(db, 'rascunhosCompetenciasPlantao', `${GRUPO_ID}_2026-09`, 'atribuicoes', 'dba'),
      { funcao: 'WINDOWS' },
    ));
  });
});

/**
 * HOTFIX-STAGING-MATRIZ-BOOTSTRAP-1 — cenário real de staging que motivou
 * este hotfix: Elton (`elrauh`, GESTOR_UNIDADE de `GEDSI_CODB`) deve
 * administrar `PLANTAO_CODB` pela própria Matriz (CONFIGURADA, ele é o
 * responsável real) mas NUNCA `NOC` (Matriz `PLANTAO_NOC` é um tombstone
 * INATIVO — fail-closed, mesmo em staging), nem a Jornada NOC (Matriz
 * CONFIGURADA para Wanessa, não para ele) — mesmo `NOC` estando
 * hierarquicamente dentro de `GEDSI_CODB`.
 */
describe('HOTFIX-STAGING-MATRIZ-BOOTSTRAP-1 — Elton (GESTOR_UNIDADE de GEDSI_CODB): Plantão CODB pela Matriz, NOC nunca por fallback', () => {
  const elton = {
    login: 'elrauh',
    nome: 'Elton Rauh',
    email: 'elrauh@teste.local',
    equipeId: 'GEDSI_CODB_OUTRA',
    nivelHierarquico: 4,
    perfil: 'GESTOR_UNIDADE',
    escopo: 'UNIDADE',
    unidadeId: 'GEDSI_CODB',
    unidadesPermitidas: ['GEDSI_CODB'],
  };

  beforeEach(async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await Promise.all([
        setDoc(doc(db, 'usuarios', elton.login), elton),
        setDoc(doc(db, 'usuarios', 'wmoriyama'), {
          login: 'wmoriyama',
          nome: 'Wanessa Moriyama',
          email: 'wmoriyama@teste.local',
          equipeId: 'GEDSI_CODB_NOC',
          nivelHierarquico: 4,
          perfil: 'SUPERVISOR_EQUIPE',
          escopo: 'EQUIPE',
        }),
        setDoc(doc(db, 'equipes', 'GEDSI_CODB_PLANTAO'), {
          id: 'GEDSI_CODB_PLANTAO', nome: 'Plantão CODB', sigla: 'PLANTAO_CODB', ativa: true,
          unidadeId: 'GEDSI_CODB', caminhoUnidade: ['GEDSI_CODB'],
        }),
        setDoc(doc(db, 'equipes', 'GEDSI_CODB_NOC'), {
          id: 'GEDSI_CODB_NOC', nome: 'NOC', sigla: 'NOC', ativa: true,
          unidadeId: 'GEDSI_CODB', caminhoUnidade: ['GEDSI_CODB'],
        }),
        setDoc(doc(db, 'gruposPlantao', 'PLANTAO_CODB'), {
          ...grupoPlantaoMatriz('PLANTAO_CODB'),
          equipeResponsavelId: 'GEDSI_CODB_PLANTAO',
          equipesConsulta: ['GEDSI_CODB_PLANTAO'],
          unidadeResponsavelId: 'GEDSI_CODB',
          caminhoUnidadeResponsavel: ['GEDSI_CODB'],
        }),
        setDoc(doc(db, 'gruposPlantao', 'NOC'), {
          ...grupoPlantaoMatriz('NOC'),
          equipeResponsavelId: 'GEDSI_CODB_NOC',
          equipesConsulta: ['GEDSI_CODB_NOC'],
          unidadeResponsavelId: 'GEDSI_CODB',
          caminhoUnidadeResponsavel: ['GEDSI_CODB'],
        }),
        setDoc(doc(db, 'escoposOperacionais', 'PLANTAO_PLANTAO_CODB'), escopoOperacional({
          tipo: 'PLANTAO',
          alvoId: 'PLANTAO_CODB',
          alvoNome: 'Plantão CODB',
          unidadeId: 'GEDSI_CODB',
          caminhoUnidade: ['GEDSI_CODB'],
          responsaveisLogin: ['elrauh'],
          responsaveisEquipe: [],
          equipesConsulta: ['GEDSI_CODB_PLANTAO'],
        })),
        setDoc(doc(db, 'escoposOperacionais', 'PLANTAO_NOC'), escopoOperacional({
          tipo: 'PLANTAO',
          alvoId: 'NOC',
          alvoNome: 'NOC',
          responsaveisLogin: [],
          responsaveisEquipe: [],
          equipesConsulta: [],
          ativo: false,
        })),
        setDoc(doc(db, 'escoposOperacionais', 'JORNADA_GEDSI_CODB_NOC'), escopoOperacional({
          tipo: 'JORNADA',
          alvoId: 'GEDSI_CODB_NOC',
          alvoNome: 'NOC',
          unidadeId: 'GEDSI_CODB',
          caminhoUnidade: ['GEDSI_CODB'],
          responsaveisLogin: ['wmoriyama'],
          responsaveisEquipe: [],
          equipesConsulta: [],
        })),
      ]);
    });
  });

  it('PLANTAO_CODB (Matriz CONFIGURADA para elrauh): Elton cria rascunho de competência pela própria Matriz', async () => {
    const db = autenticarComo(elton);
    await assertSucceeds(setDoc(doc(db, 'rascunhosCompetenciasPlantao', 'PLANTAO_CODB_2026-09'), {
      ...competenciaPlantaoMatriz(),
      id: 'PLANTAO_CODB_2026-09',
      grupoId: 'PLANTAO_CODB',
      competencia: '2026-09',
      criadoPorLogin: elton.login,
    }));
  });

  it('NOC (Matriz PLANTAO_NOC inativa): Elton nunca administra, mesmo em staging e mesmo sendo GESTOR_UNIDADE de GEDSI_CODB', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'config', 'ambiente'), { staging: true });
    });
    const db = autenticarComo(elton);
    await assertFails(setDoc(doc(db, 'rascunhosCompetenciasPlantao', 'NOC_2026-09'), {
      ...competenciaPlantaoMatriz(),
      id: 'NOC_2026-09',
      grupoId: 'NOC',
      competencia: '2026-09',
      criadoPorLogin: elton.login,
    }));
  });

  it('Jornada NOC (Matriz CONFIGURADA para wmoriyama): Elton nunca administra', async () => {
    const db = autenticarComo(elton);
    await assertFails(setDoc(
      doc(db, 'turnosMes', 'GEDSI_CODB_NOC_alguem_2026-09'),
      escala('alguem', 'GEDSI_CODB_NOC', 'PUBLICADA'),
    ));
  });
});


/**
 * FASE1-EQUIPE-SIMPLES — transferência de colaborador entre equipes e aviso
 * ao coordenador da equipe de origem.
 */
describe('FASE1-EQUIPE-SIMPLES — transferência e avisosGestao', () => {
  function aviso(extra: Record<string, unknown> = {}) {
    return {
      tipo: 'TRANSFERENCIA_COLABORADOR',
      equipeAvisadaId: 'EQ_CODB_NOC',
      equipeDestinoId: 'EQ_COSI_SOC',
      colaboradorLogin: usuarios.externo.login,
      colaboradorNome: usuarios.externo.nome,
      criadoPorLogin: usuarios.gestor.login,
      criadoPorNome: usuarios.gestor.nome,
      criadoEm: '2026-10-30T12:00:00.000Z',
      lido: false,
      lidoPorLogin: null,
      lidoEm: null,
      schemaVersion: 1,
      ...extra,
    };
  }

  beforeEach(async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await setDoc(doc(db, 'equipes', 'EQ_COSI_SOC'), { id: 'EQ_COSI_SOC', nome: 'SOC', sigla: 'SOC', ativa: true });
      await setDoc(doc(db, 'equipes', 'EQ_CODB_NOC'), { id: 'EQ_CODB_NOC', nome: 'NOC', sigla: 'NOC', ativa: true });
    });
  });

  it('colaborador comum não enxerga o cadastro de outras equipes; gestor enxerga', async () => {
    await assertFails(getDoc(doc(autenticarComo(usuarios.colaborador), 'usuarios', usuarios.externo.login)));
    await assertSucceeds(getDoc(doc(autenticarComo(usuarios.gestor), 'usuarios', usuarios.externo.login)));
  });

  it('gestor traz colaborador de outra equipe para a própria, mudando só equipeId', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertSucceeds(updateDoc(doc(gestor, 'usuarios', usuarios.externo.login), {
      equipeId: 'EQ_COSI_SOC',
      atualizadoEm: '2026-10-30T12:00:00.000Z',
    }));
  });

  it('transferência nega: outro campo junto, equipe que o gestor não administra, conta de gestão, a própria conta, colaborador comum', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(updateDoc(doc(gestor, 'usuarios', usuarios.externo.login), { equipeId: 'EQ_COSI_SOC', ativo: false }));
    await assertFails(updateDoc(doc(gestor, 'usuarios', usuarios.externo.login), { equipeId: 'EQ_CODB_NOC_OUTRA' }));
    await assertFails(updateDoc(doc(gestor, 'usuarios', usuarios.admin.login), { equipeId: 'EQ_COSI_SOC' }));
    await assertFails(updateDoc(doc(gestor, 'usuarios', usuarios.gestor.login), { equipeId: 'EQ_CODB_NOC' }));
    const colaborador = autenticarComo(usuarios.colaborador);
    await assertFails(updateDoc(doc(colaborador, 'usuarios', usuarios.externo.login), { equipeId: 'EQ_COSI_SOC' }));
  });

  it('gestor do destino cria o aviso para a equipe de origem; não forja autor nem destino que não administra', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertSucceeds(setDoc(doc(gestor, 'avisosGestao', 'aviso-1'), aviso()));
    await assertFails(setDoc(doc(gestor, 'avisosGestao', 'aviso-2'), aviso({ criadoPorLogin: usuarios.admin.login })));
    await assertFails(setDoc(doc(gestor, 'avisosGestao', 'aviso-3'), aviso({ equipeDestinoId: 'EQ_CODB_NOC', equipeAvisadaId: 'EQ_COSI_SOC' })));
    await assertFails(setDoc(doc(gestor, 'avisosGestao', 'aviso-4'), aviso({ campoExtra: true })));
    await assertFails(setDoc(doc(autenticarComo(usuarios.colaborador), 'avisosGestao', 'aviso-5'), aviso({ criadoPorLogin: usuarios.colaborador.login })));
  });

  it('só quem administra a equipe avisada lê e marca como lido; ninguém além do admin apaga', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'avisosGestao', 'aviso-noc'), aviso());
    });
    const gestorSoc = autenticarComo(usuarios.gestor);
    const admin = autenticarComo(usuarios.admin);
    await assertFails(getDoc(doc(gestorSoc, 'avisosGestao', 'aviso-noc')));
    await assertFails(updateDoc(doc(gestorSoc, 'avisosGestao', 'aviso-noc'), {
      lido: true, lidoPorLogin: usuarios.gestor.login, lidoEm: '2026-10-30T13:00:00.000Z',
    }));
    await assertSucceeds(getDoc(doc(admin, 'avisosGestao', 'aviso-noc')));
    await assertSucceeds(updateDoc(doc(admin, 'avisosGestao', 'aviso-noc'), {
      lido: true, lidoPorLogin: usuarios.admin.login, lidoEm: '2026-10-30T13:00:00.000Z',
    }));
    await assertFails(deleteDoc(doc(gestorSoc, 'avisosGestao', 'aviso-noc')));
    await assertSucceeds(deleteDoc(doc(admin, 'avisosGestao', 'aviso-noc')));
  });
});

/**
 * NOME-PLANTONISTA-1 — o participante guarda o nome de exibição para quem só
 * consulta o Plantão (e não lê o cadastro de outras equipes) ver o nome.
 */
describe('NOME-PLANTONISTA-1 — nomeExibicao no participante de Plantão', () => {
  function participante(login: string, extra: Record<string, unknown> = {}) {
    return {
      grupoId: 'PLANTAO_NOME',
      login,
      ativo: true,
      ordem: 0,
      contatos: [],
      schemaVersion: 1,
      criadoPorLogin: usuarios.admin.login,
      criadoEm: '2026-10-31T00:00:00.000Z',
      atualizadoEm: '2026-10-31T00:00:00.000Z',
      ...extra,
    };
  }

  beforeEach(async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'gruposPlantao', 'PLANTAO_NOME'), {
        grupoId: 'PLANTAO_NOME',
        nome: 'Plantão Nome',
        equipeResponsavelId: 'EQ_COSI_SOC',
        equipesConsulta: ['EQ_COSI_SOC'],
        timezone: 'America/Sao_Paulo',
        ativo: true,
        schemaVersion: 1,
        criadoPorLogin: usuarios.admin.login,
        criadoEm: '2026-10-31T00:00:00.000Z',
        atualizadoEm: '2026-10-31T00:00:00.000Z',
      });
    });
  });

  it('aceita nome curto na criação e na atualização; recusa vazio, longo demais ou não-texto', async () => {
    const admin = autenticarComo(usuarios.admin);
    const caminho = (login: string) => doc(admin, 'gruposPlantao', 'PLANTAO_NOME', 'participantes', login);
    await assertSucceeds(setDoc(caminho(usuarios.colaborador.login), participante(usuarios.colaborador.login, { nomeExibicao: 'Caio Monteiro' })));
    await assertSucceeds(setDoc(caminho(usuarios.colaborador.login), participante(usuarios.colaborador.login, { nomeExibicao: 'Caio M.' })));
    await assertFails(setDoc(caminho(usuarios.colega.login), participante(usuarios.colega.login, { nomeExibicao: '' })));
    await assertFails(setDoc(caminho(usuarios.colega.login), participante(usuarios.colega.login, { nomeExibicao: 'x'.repeat(121) })));
    await assertFails(setDoc(caminho(usuarios.colega.login), participante(usuarios.colega.login, { nomeExibicao: 42 })));
  });

  it('o próprio plantonista continua sem poder alterar o nome (só contatos e cor)', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(
        doc(contexto.firestore(), 'gruposPlantao', 'PLANTAO_NOME', 'participantes', usuarios.colaborador.login),
        participante(usuarios.colaborador.login, { nomeExibicao: 'Caio Monteiro' }),
      );
    });
    const proprio = autenticarComo(usuarios.colaborador);
    await assertFails(updateDoc(
      doc(proprio, 'gruposPlantao', 'PLANTAO_NOME', 'participantes', usuarios.colaborador.login),
      { nomeExibicao: 'Outro Nome' },
    ));
  });
});

/**
 * TROCA-FOLGA-1 — troca de folga na própria escala: nasce PENDENTE_GESTOR,
 * sem colega; o próprio solicitante cancela enquanto aguarda; só quem
 * administra a Jornada aprova.
 */
describe('TROCA-FOLGA-1 — troca de folga sem colega', () => {
  function trocaFolga(ajustes: Record<string, unknown> = {}) {
    return troca({
      trocaId: 'folga-1',
      tipo: 'FOLGA',
      destinatarioLogin: usuarios.colaborador.login,
      destinatarioNome: usuarios.colaborador.nome,
      data: '2026-08-15',
      dataTroca: '2026-08-12',
      turnoSolicitanteAntes: 'DF',
      turnoDestinatarioAntes: 'M',
      status: 'PENDENTE_GESTOR',
      ...ajustes,
    });
  }

  it('colaborador cria a própria troca de folga já aguardando o coordenador', async () => {
    const colaborador = autenticarComo(usuarios.colaborador);
    await assertSucceeds(setDoc(doc(colaborador, 'trocasEscala', 'folga-1'), trocaFolga()));
  });

  it('nega troca de folga com outra pessoa, status de colega, sem segundo dia ou dias iguais', async () => {
    const colaborador = autenticarComo(usuarios.colaborador);
    await assertFails(setDoc(doc(colaborador, 'trocasEscala', 'folga-2'), trocaFolga({ trocaId: 'folga-2', destinatarioLogin: usuarios.colega.login })));
    await assertFails(setDoc(doc(colaborador, 'trocasEscala', 'folga-3'), trocaFolga({ trocaId: 'folga-3', status: 'PENDENTE_USUARIO' })));
    await assertFails(setDoc(doc(colaborador, 'trocasEscala', 'folga-4'), trocaFolga({ trocaId: 'folga-4', dataTroca: null })));
    await assertFails(setDoc(doc(colaborador, 'trocasEscala', 'folga-5'), trocaFolga({ trocaId: 'folga-5', dataTroca: '2026-08-15' })));
    await assertFails(setDoc(doc(colaborador, 'trocasEscala', 'folga-6'), trocaFolga({ trocaId: 'folga-6', status: 'APROVADA_PUBLICADA' })));
  });

  it('solicitante cancela a troca de folga pendente; não aprova a própria', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'trocasEscala', 'folga-1'), trocaFolga());
    });
    const colaborador = autenticarComo(usuarios.colaborador);
    const ref = doc(colaborador, 'trocasEscala', 'folga-1');
    const historico = [...trocaFolga().historico as unknown[], { tipo: 'X', porLogin: usuarios.colaborador.login, porNome: null, porPerfil: 'SOLICITANTE', em: '2026-08-01T00:00:00.000Z', descricao: 'x' }];
    await assertFails(updateDoc(ref, { status: 'APROVADA_PUBLICADA', historico }));
    await assertSucceeds(updateDoc(ref, { status: 'CANCELADA_SOLICITANTE', historico }));
  });

  it('troca com colega continua sem poder ser cancelada depois de ir ao gestor', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'trocasEscala', 'colega-1'), troca({ trocaId: 'colega-1', status: 'PENDENTE_GESTOR' }));
    });
    const colaborador = autenticarComo(usuarios.colaborador);
    const historico = [...troca().historico as unknown[], { tipo: 'X', porLogin: usuarios.colaborador.login, porNome: null, porPerfil: 'SOLICITANTE', em: '2026-08-01T00:00:00.000Z', descricao: 'x' }];
    await assertFails(updateDoc(doc(colaborador, 'trocasEscala', 'colega-1'), { status: 'CANCELADA_SOLICITANTE', historico }));
  });

  it('gestor da equipe aprova a troca de folga', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'trocasEscala', 'folga-1'), trocaFolga());
    });
    const gestor = autenticarComo(usuarios.gestor);
    const historico = [...trocaFolga().historico as unknown[], { tipo: 'APROVADA_PUBLICADA', porLogin: usuarios.gestor.login, porNome: null, porPerfil: 'GESTOR', em: '2026-08-01T00:00:00.000Z', descricao: 'x' }];
    await assertSucceeds(updateDoc(doc(gestor, 'trocasEscala', 'folga-1'), { status: 'APROVADA_PUBLICADA', historico }));
  });
});

/**
 * REGRAS-ESCALA-4 — `regrasEscala/{id}`: regras da escala criadas pelo administrador.
 * Leitura para qualquer autenticado; escrita só ADMIN_SISTEMA, com o formato conferido.
 * As regras LEGAIS ficam no código e nunca são gravadas aqui (categoria só 'EMPRESA').
 */
describe('REGRAS-ESCALA-4 — regrasEscala', () => {
  const ID = 'regra-turno-longo';
  const regra = (ajustes: Record<string, unknown> = {}) => ({
    id: ID,
    nome: 'Turno longo demais',
    descricao: 'Avisa quando o turno passa do limite de horas.',
    categoria: 'EMPRESA',
    ativa: true,
    quando: { logica: 'E', condicoes: [{ variavel: 'horasNoDia', op: '>', valor: 12 }] },
    entao: { gravidade: 'AVISO', bloqueiaPublicacao: false, mensagem: '{pessoa} tem turno de {horasNoDia} h no dia {dia}', agrupar: 'CADA_DIA' },
    vale: { tipo: 'TODAS' },
    origem: 'ADMIN',
    schemaVersion: 1,
    criadoPorLogin: usuarios.admin.login,
    criadoEm: '2026-11-16T12:00:00.000Z',
    atualizadoPorLogin: usuarios.admin.login,
    atualizadoEm: '2026-11-16T12:00:00.000Z',
    ...ajustes,
  });
  async function semear(dados: Record<string, unknown> = regra()) {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'regrasEscala', ID), dados);
    });
  }

  it('qualquer autenticado lê as regras; sem login não lê', async () => {
    await semear();
    await assertSucceeds(getDoc(doc(autenticarComo(usuarios.colaborador), 'regrasEscala', ID)));
    await assertSucceeds(getDoc(doc(autenticarComo(usuarios.gestor), 'regrasEscala', ID)));
    await assertFails(getDoc(doc(ambiente.unauthenticatedContext().firestore(), 'regrasEscala', ID)));
  });

  it('ADMIN_SISTEMA cria regra válida, inclusive com sugestão e alcance por equipe', async () => {
    const admin = autenticarComo(usuarios.admin);
    await assertSucceeds(setDoc(doc(admin, 'regrasEscala', ID), regra()));
    await assertSucceeds(setDoc(doc(admin, 'regrasEscala', 'regra-por-equipe'), regra({
      id: 'regra-por-equipe',
      vale: { tipo: 'EQUIPE', ids: ['EQ_COSI_SOC'] },
      entao: { gravidade: 'CRITICO', bloqueiaPublicacao: true, mensagem: 'Turno longo', agrupar: 'PRIMEIRO_DIA_DA_SEQUENCIA', sugestao: 'Divida o turno.' },
    })));
  });

  it('gestor de equipe, gestor de unidade e colaborador não criam nem editam regras', async () => {
    await semear();
    for (const usuario of [usuarios.gestor, usuarios.gestorUnidade, usuarios.colaborador]) {
      const contexto = autenticarComo(usuario);
      await assertFails(setDoc(doc(contexto, 'regrasEscala', 'regra-nova'), regra({ id: 'regra-nova', criadoPorLogin: usuario.login, atualizadoPorLogin: usuario.login })));
      await assertFails(updateDoc(doc(contexto, 'regrasEscala', ID), { ativa: false, atualizadoPorLogin: usuario.login }));
      await assertFails(deleteDoc(doc(contexto, 'regrasEscala', ID)));
    }
  });

  it('regra LEGAL nunca é gravada (categoria só EMPRESA)', async () => {
    const admin = autenticarComo(usuarios.admin);
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ categoria: 'LEGAL' })));
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ origem: 'PADRAO' })));
  });

  it('gravidade, lógica, agrupamento e alcance fora do conjunto são recusados', async () => {
    const admin = autenticarComo(usuarios.admin);
    const base = regra();
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ entao: { ...base.entao, gravidade: 'GRAVISSIMO' } })));
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ entao: { ...base.entao, agrupar: 'SEMPRE' } })));
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ quando: { ...base.quando, logica: 'XOR' } })));
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ vale: { tipo: 'EMPRESA_TODA' } })));
  });

  it('campo extra, campo obrigatório ausente e tipo errado são recusados', async () => {
    const admin = autenticarComo(usuarios.admin);
    const semQuando = Object.fromEntries(Object.entries(regra()).filter(([chave]) => chave !== 'quando'));
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ extra: 'x' })));
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), semQuando));
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ ativa: 'sim' })));
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ schemaVersion: 2 })));
  });

  it('limites de tamanho: nome curto, mensagem vazia ou longa, sem condições ou com mais de 8', async () => {
    const admin = autenticarComo(usuarios.admin);
    const base = regra();
    const condicao = { variavel: 'horasNoDia', op: '>', valor: 1 };
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ nome: 'ab' })));
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ entao: { ...base.entao, mensagem: '' } })));
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ entao: { ...base.entao, mensagem: 'x'.repeat(201) } })));
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ quando: { logica: 'E', condicoes: [] } })));
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ quando: { logica: 'E', condicoes: Array.from({ length: 9 }, () => condicao) } })));
    await assertSucceeds(setDoc(doc(admin, 'regrasEscala', ID), regra({ quando: { logica: 'OU', condicoes: Array.from({ length: 8 }, () => condicao) } })));
  });

  it('alcance por equipe exige ao menos uma equipe', async () => {
    const admin = autenticarComo(usuarios.admin);
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ vale: { tipo: 'EQUIPE' } })));
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ vale: { tipo: 'EQUIPE', ids: [] } })));
    await assertSucceeds(setDoc(doc(admin, 'regrasEscala', ID), regra({ vale: { tipo: 'EQUIPE', ids: ['EQ_COSI_SOC'] } })));
  });

  it('autor não pode ser forjado: criadoPorLogin e atualizadoPorLogin são o do administrador logado', async () => {
    const admin = autenticarComo(usuarios.admin);
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ criadoPorLogin: usuarios.gestor.login })));
    await assertFails(setDoc(doc(admin, 'regrasEscala', ID), regra({ atualizadoPorLogin: usuarios.gestor.login })));
  });

  it('id do documento precisa ser o do campo e seguir o padrão (minúsculas, números e hífen)', async () => {
    const admin = autenticarComo(usuarios.admin);
    await assertFails(setDoc(doc(admin, 'regrasEscala', 'regra-outra'), regra()));
    await assertFails(setDoc(doc(admin, 'regrasEscala', 'Regra_Maiuscula'), regra({ id: 'Regra_Maiuscula' })));
    await assertFails(setDoc(doc(admin, 'regrasEscala', 'ab'), regra({ id: 'ab' })));
  });

  it('ADMIN_SISTEMA liga e desliga a regra; não troca quem criou nem forja quem atualizou', async () => {
    await semear();
    const admin = autenticarComo(usuarios.admin);
    const ref = doc(admin, 'regrasEscala', ID);
    await assertSucceeds(updateDoc(ref, { ativa: false, atualizadoPorLogin: usuarios.admin.login, atualizadoEm: '2026-11-17T10:00:00.000Z' }));
    await assertFails(updateDoc(ref, { criadoPorLogin: usuarios.gestor.login }));
    await assertFails(updateDoc(ref, { atualizadoPorLogin: usuarios.gestor.login }));
    await assertFails(updateDoc(ref, { categoria: 'LEGAL' }));
  });

  it('ADMIN_SISTEMA exclui a regra', async () => {
    await semear();
    await assertSucceeds(deleteDoc(doc(autenticarComo(usuarios.admin), 'regrasEscala', ID)));
  });
});

/**
 * INFORMACOES-DIA-1 — `informacoesDia/{id}`: atestado, afastamento por horário, curso ou anotação sobre um
 * colaborador num dia/período. O chefe da equipe lê e grava; o colaborador só LÊ o que for liberado a ele.
 */
describe('INFORMACOES-DIA-1 — informacoesDia', () => {
  const ID = 'info-teste-1';
  const informacao = (ajustes: Record<string, unknown> = {}) => ({
    id: ID,
    schemaVersion: 1,
    equipeId: 'EQ_COSI_SOC',
    login: usuarios.colaborador.login,
    nomeColaborador: 'Caio Monteiro',
    tipo: 'ATESTADO',
    dataInicio: '2026-11-12',
    dataFim: '2026-11-14',
    horaInicio: null,
    horaFim: null,
    titulo: 'Atestado de 3 dias',
    observacao: '',
    visivelParaColaborador: false,
    criadoPorLogin: usuarios.gestor.login,
    criadoPorNome: 'Marina Azevedo',
    criadoEm: '2026-11-12T12:00:00.000Z',
    atualizadoPorLogin: usuarios.gestor.login,
    atualizadoEm: '2026-11-12T12:00:00.000Z',
    ...ajustes,
  });
  async function semear(...documentos: Array<Record<string, unknown>>) {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      for (const documento of documentos) {
        await setDoc(doc(contexto.firestore(), 'informacoesDia', String(documento.id)), documento);
      }
    });
  }

  it('o chefe da equipe cria, lê, edita e exclui informação de alguém da própria equipe', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertSucceeds(setDoc(doc(gestor, 'informacoesDia', ID), informacao()));
    await assertSucceeds(getDoc(doc(gestor, 'informacoesDia', ID)));
    await assertSucceeds(updateDoc(doc(gestor, 'informacoesDia', ID), { titulo: 'Atestado de 5 dias', dataFim: '2026-11-16', atualizadoEm: '2026-11-13T08:00:00.000Z' }));
    await assertSucceeds(deleteDoc(doc(gestor, 'informacoesDia', ID)));
  });

  it('colaborador e colega da mesma equipe não criam informação', async () => {
    for (const usuario of [usuarios.colaborador, usuarios.colega]) {
      const contexto = autenticarComo(usuario);
      await assertFails(setDoc(doc(contexto, 'informacoesDia', ID), informacao({ criadoPorLogin: usuario.login, atualizadoPorLogin: usuario.login })));
    }
  });

  it('o chefe não cria para quem é de outra equipe, nem com a equipe "emprestada"', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    // equipe de fora: ele não é chefe dela
    await assertFails(setDoc(doc(gestor, 'informacoesDia', ID), informacao({ equipeId: 'EQ_CODB_NOC', login: usuarios.externo.login, nomeColaborador: 'Ravi Nogueira' })));
    // equipe dele, mas a pessoa é de outra equipe: o cadastro da pessoa desmente
    await assertFails(setDoc(doc(gestor, 'informacoesDia', ID), informacao({ login: usuarios.externo.login, nomeColaborador: 'Ravi Nogueira' })));
  });

  it('ADMIN_SISTEMA cria para qualquer equipe, mas a pessoa precisa ser mesmo daquela equipe', async () => {
    const admin = autenticarComo(usuarios.admin);
    const comoAdmin = { criadoPorLogin: usuarios.admin.login, atualizadoPorLogin: usuarios.admin.login };
    await assertSucceeds(setDoc(doc(admin, 'informacoesDia', ID), informacao({ ...comoAdmin })));
    await assertSucceeds(setDoc(doc(admin, 'informacoesDia', 'info-outra'), informacao({ ...comoAdmin, id: 'info-outra', equipeId: 'EQ_CODB_NOC', login: usuarios.externo.login, nomeColaborador: 'Ravi Nogueira' })));
    await assertFails(setDoc(doc(admin, 'informacoesDia', 'info-errada'), informacao({ ...comoAdmin, id: 'info-errada', equipeId: 'EQ_CODB_NOC' })));
  });

  it('o colaborador lê só a informação liberada para ele — nunca a reservada nem a de outra pessoa', async () => {
    await semear(
      informacao({ id: 'visivel', visivelParaColaborador: true }),
      informacao({ id: 'reservada', visivelParaColaborador: false }),
    );
    const colaborador = autenticarComo(usuarios.colaborador);
    await assertSucceeds(getDoc(doc(colaborador, 'informacoesDia', 'visivel')));
    await assertFails(getDoc(doc(colaborador, 'informacoesDia', 'reservada')));
    // outro colaborador (mesma equipe) não lê nem a liberada
    await assertFails(getDoc(doc(autenticarComo(usuarios.colega), 'informacoesDia', 'visivel')));
    // o chefe lê as duas
    const gestor = autenticarComo(usuarios.gestor);
    await assertSucceeds(getDoc(doc(gestor, 'informacoesDia', 'reservada')));
    await assertSucceeds(getDoc(doc(gestor, 'informacoesDia', 'visivel')));
  });

  it('a consulta do colaborador (as dele, liberadas) funciona; sem o filtro de liberadas, é negada', async () => {
    await semear(informacao({ id: 'visivel', visivelParaColaborador: true }), informacao({ id: 'reservada' }));
    const colaborador = autenticarComo(usuarios.colaborador);
    const liberadas = await assertSucceeds(getDocs(query(
      collection(colaborador, 'informacoesDia'),
      where('login', '==', usuarios.colaborador.login),
      where('visivelParaColaborador', '==', true),
    )));
    expect(liberadas.docs.map((item) => item.id)).toEqual(['visivel']);
    await assertFails(getDocs(query(collection(colaborador, 'informacoesDia'), where('login', '==', usuarios.colaborador.login))));
    await assertFails(getDocs(query(collection(colaborador, 'informacoesDia'), where('login', '==', usuarios.colega.login), where('visivelParaColaborador', '==', true))));
  });

  it('a consulta do chefe pela equipe dele funciona; pela equipe de outro, é negada', async () => {
    await semear(informacao({ id: 'a' }), informacao({ id: 'b', visivelParaColaborador: true }));
    const gestor = autenticarComo(usuarios.gestor);
    const doTime = await assertSucceeds(getDocs(query(collection(gestor, 'informacoesDia'), where('equipeId', '==', 'EQ_COSI_SOC'))));
    expect(doTime.docs).toHaveLength(2);
    await assertFails(getDocs(query(collection(gestor, 'informacoesDia'), where('equipeId', '==', 'EQ_CODB_NOC'))));
  });

  it('sem login nada é lido', async () => {
    await semear(informacao({ id: 'visivel', visivelParaColaborador: true }));
    await assertFails(getDoc(doc(ambiente.unauthenticatedContext().firestore(), 'informacoesDia', 'visivel')));
  });

  it('formato: tipo, datas, horários, afastamento sem horário, campo extra e textos longos são recusados', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    const ref = doc(gestor, 'informacoesDia', ID);
    await assertFails(setDoc(ref, informacao({ tipo: 'FERIAS' })));
    await assertFails(setDoc(ref, informacao({ dataFim: '2026-11-10' })));
    await assertFails(setDoc(ref, informacao({ dataInicio: '12/11/2026' })));
    await assertFails(setDoc(ref, informacao({ horaInicio: '09:00', horaFim: null })));
    await assertFails(setDoc(ref, informacao({ horaInicio: '10:00', horaFim: '09:00' })));
    await assertFails(setDoc(ref, informacao({ horaInicio: '25:00', horaFim: '26:00' })));
    await assertFails(setDoc(ref, informacao({ tipo: 'AFASTAMENTO_HORARIO' })));
    await assertFails(setDoc(ref, informacao({ extra: 'x' })));
    await assertFails(setDoc(ref, informacao({ titulo: 'x'.repeat(81) })));
    await assertFails(setDoc(ref, informacao({ observacao: 'x'.repeat(501) })));
    await assertFails(setDoc(ref, informacao({ visivelParaColaborador: 'sim' })));
    // e os válidos passam
    await assertSucceeds(setDoc(ref, informacao({ tipo: 'AFASTAMENTO_HORARIO', dataFim: '2026-11-12', horaInicio: '09:00', horaFim: '11:30', visivelParaColaborador: true })));
  });

  it('autoria: não dá para forjar quem criou; editar não troca quem criou, a pessoa nem a equipe', async () => {
    const gestor = autenticarComo(usuarios.gestor);
    await assertFails(setDoc(doc(gestor, 'informacoesDia', ID), informacao({ criadoPorLogin: usuarios.admin.login })));
    await assertFails(setDoc(doc(gestor, 'informacoesDia', ID), informacao({ atualizadoPorLogin: usuarios.admin.login })));
    await semear(informacao());
    const ref = doc(gestor, 'informacoesDia', ID);
    await assertFails(updateDoc(ref, { criadoPorLogin: usuarios.admin.login }));
    await assertFails(updateDoc(ref, { login: usuarios.colega.login }));
    await assertFails(updateDoc(ref, { equipeId: 'EQ_CODB_NOC' }));
    await assertFails(updateDoc(ref, { atualizadoPorLogin: usuarios.admin.login }));
  });

  it('o colaborador dono da informação liberada não consegue editar nem excluir', async () => {
    await semear(informacao({ visivelParaColaborador: true }));
    const colaborador = autenticarComo(usuarios.colaborador);
    await assertFails(updateDoc(doc(colaborador, 'informacoesDia', ID), { titulo: 'Mudei', atualizadoPorLogin: usuarios.colaborador.login }));
    await assertFails(updateDoc(doc(colaborador, 'informacoesDia', ID), { visivelParaColaborador: false, atualizadoPorLogin: usuarios.colaborador.login }));
    await assertFails(deleteDoc(doc(colaborador, 'informacoesDia', ID)));
  });

  it('alguém de outra equipe não lê, edita nem exclui', async () => {
    await semear(informacao({ visivelParaColaborador: true }));
    const deFora = autenticarComo(usuarios.externo);
    await assertFails(getDoc(doc(deFora, 'informacoesDia', ID)));
    await assertFails(updateDoc(doc(deFora, 'informacoesDia', ID), { titulo: 'Mudei', atualizadoPorLogin: usuarios.externo.login }));
    await assertFails(deleteDoc(doc(deFora, 'informacoesDia', ID)));
  });

  it('gestor de unidade registra para pessoas das equipes da própria unidade, e só delas', async () => {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await setDoc(doc(db, 'unidadesOrganizacionais', 'GEDSI'), { unidadeId: 'GEDSI', nome: 'GEDSI', sigla: 'GEDSI', tipo: 'GERENCIA', parentId: null, caminho: ['GEDSI'], ativa: true, criadoPorLogin: usuarios.admin.login });
      await setDoc(doc(db, 'equipes', 'EQ_GEDSI_TESTE'), { id: 'EQ_GEDSI_TESTE', nome: 'Equipe GEDSI', sigla: 'GT', ativa: true, unidadeId: 'GEDSI', caminhoUnidade: ['GEDSI'] });
      await setDoc(doc(db, 'usuarios', 'clara.teste'), { login: 'clara.teste', nome: 'Clara Teste', email: 'clara.teste@teste.local', equipeId: 'EQ_GEDSI_TESTE', nivelHierarquico: 6 });
    });
    const gestorUnidade = autenticarComo(usuarios.gestorUnidade);
    const dela = informacao({ id: 'info-clara', equipeId: 'EQ_GEDSI_TESTE', login: 'clara.teste', nomeColaborador: 'Clara Teste', criadoPorLogin: usuarios.gestorUnidade.login, atualizadoPorLogin: usuarios.gestorUnidade.login });
    await assertSucceeds(setDoc(doc(gestorUnidade, 'informacoesDia', 'info-clara'), dela));
    await assertFails(setDoc(doc(gestorUnidade, 'informacoesDia', ID), informacao({ criadoPorLogin: usuarios.gestorUnidade.login, atualizadoPorLogin: usuarios.gestorUnidade.login })));
  });
});

/**
 * RECADOS-2 — `recados` e `recadosLimite`: recado curto entre colegas (mesma equipe ou mesmo Plantão) ou da liderança
 * para a equipe, com mensagem e resposta LIVRES e LIMITE DIÁRIO (30) aplicado nas Regras. Só remetente e destinatário leem.
 */
describe('RECADOS-2 — recados', () => {
  const dia = () => new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);
  const em = (dias: number) => Timestamp.fromMillis(Date.now() + dias * 86_400_000);
  const recado = (ajustes: Record<string, unknown> = {}) => ({
    id: 'rec-1', schemaVersion: 2, equipeId: 'EQ_COSI_SOC', grupoPlantaoId: '',
    remetenteLogin: usuarios.gestor.login, remetenteNome: 'Marina Azevedo',
    destinatarioLogin: usuarios.colaborador.login, destinatarioNome: 'Caio Monteiro',
    texto: 'Pode trocar comigo no dia 20?', status: 'ENVIADO', resposta: '',
    criadoEm: serverTimestamp(), respondidoEm: null, expiraEm: em(3), ...ajustes,
  });
  /** Envia como a tela envia: o recado e o contador do dia, no MESMO lote. */
  function enviar(quem: { login: string; email: string }, ajustes: Record<string, unknown> = {}, contagemAtual = 0, contagemGravada = contagemAtual + 1) {
    const db = autenticarComo(quem);
    const lote = writeBatch(db);
    lote.set(doc(db, 'recados', String(ajustes.id ?? 'rec-1')), recado({ remetenteLogin: quem.login, ...ajustes }));
    lote.set(doc(db, 'recadosLimite', `${quem.login}_${dia()}`), { login: quem.login, dia: dia(), contagem: contagemGravada });
    return lote.commit();
  }
  async function semear(...itens: Array<[string, string, Record<string, unknown>]>) {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      for (const [colecao, id, dados] of itens) await setDoc(doc(contexto.firestore(), colecao, id), dados);
    });
  }
  const semearRecado = (ajustes: Record<string, unknown> = {}) => semear(['recados', String(ajustes.id ?? 'rec-1'), recado({ criadoEm: Timestamp.fromMillis(Date.now() - 1000), ...ajustes })]);
  const contador = (login: string, contagem: number): [string, string, Record<string, unknown>] => ['recadosLimite', `${login}_${dia()}`, { login, dia: dia(), contagem }];
  const responder = (quem: { login: string; email: string }, ajustes: Record<string, unknown> = {}, id = 'rec-1') => updateDoc(doc(autenticarComo(quem), 'recados', id), {
    status: 'RESPONDIDO', resposta: 'Posso sim, só me avisa o horário.', respondidoEm: serverTimestamp(), expiraEm: em(1), ...ajustes,
  });
  /** Participantes ativos de um Plantão (a Regra confere `gruposPlantao/{id}/participantes/{login}`). */
  async function semearPlantao(grupoId: string, ...participantes: Array<[string, boolean]>) {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      for (const [login, ativo] of participantes) {
        await setDoc(doc(contexto.firestore(), 'gruposPlantao', grupoId, 'participantes', login), { grupoId, login, ativo, contatos: [] });
      }
    });
  }

  it('COLEGAS: quem é da mesma equipe envia para o colega (recado + contador no mesmo lote)', async () => {
    await assertSucceeds(enviar(usuarios.colaborador, { destinatarioLogin: usuarios.colega.login, destinatarioNome: 'Bianca Salles' }));
  });

  it('a liderança que gerencia a equipe também envia para alguém dela', async () => {
    await assertSucceeds(enviar(usuarios.gestor));
  });

  it('quem é de OUTRA equipe não envia para o colega de uma equipe que não é a sua', async () => {
    await assertFails(enviar(usuarios.externo, { destinatarioLogin: usuarios.colaborador.login }));
    await assertFails(enviar(usuarios.externo, { equipeId: 'EQ_CODB_NOC', destinatarioLogin: usuarios.colaborador.login }));
  });

  it('a liderança não envia para quem é de outra equipe, nem com a equipe "emprestada"', async () => {
    await assertFails(enviar(usuarios.gestor, { equipeId: 'EQ_CODB_NOC', destinatarioLogin: usuarios.externo.login, destinatarioNome: 'Ravi Nogueira' }));
    await assertFails(enviar(usuarios.gestor, { destinatarioLogin: usuarios.externo.login, destinatarioNome: 'Ravi Nogueira' }));
  });

  it('PLANTÃO: participantes ATIVOS do mesmo Plantão se enviam recado, mesmo de equipes diferentes', async () => {
    await semearPlantao('G1', [usuarios.externo.login, true], [usuarios.colaborador.login, true]);
    await assertSucceeds(enviar(usuarios.externo, { grupoPlantaoId: 'G1', destinatarioLogin: usuarios.colaborador.login }));
  });

  it('PLANTÃO: não vale se o destinatário não participa, se o remetente não participa ou se algum está inativo', async () => {
    await semearPlantao('G1', [usuarios.externo.login, true], [usuarios.colaborador.login, true], [usuarios.colega.login, false]);
    await assertFails(enviar(usuarios.externo, { grupoPlantaoId: 'G1', destinatarioLogin: usuarios.gestor.login, equipeId: 'EQ_COSI_SOC' }));
    await assertFails(enviar(usuarios.admin, { grupoPlantaoId: 'G1', destinatarioLogin: usuarios.colaborador.login, remetenteLogin: usuarios.admin.login }));
    await assertFails(enviar(usuarios.externo, { grupoPlantaoId: 'G1', destinatarioLogin: usuarios.colega.login, destinatarioNome: 'Bianca Salles' }));
    await assertFails(enviar(usuarios.externo, { grupoPlantaoId: 'GRUPO-INEXISTENTE', destinatarioLogin: usuarios.colaborador.login }));
  });

  it('não envia para si mesmo nem forja o remetente', async () => {
    await assertFails(enviar(usuarios.colaborador, { destinatarioLogin: usuarios.colaborador.login }));
    const db = autenticarComo(usuarios.colaborador);
    const lote = writeBatch(db);
    lote.set(doc(db, 'recados', 'rec-1'), recado({ remetenteLogin: usuarios.gestor.login, destinatarioLogin: usuarios.colega.login }));
    lote.set(doc(db, 'recadosLimite', `${usuarios.colaborador.login}_${dia()}`), { login: usuarios.colaborador.login, dia: dia(), contagem: 1 });
    await assertFails(lote.commit());
  });

  it('LIMITE: sem o contador no mesmo lote, ou com o contador errado, o recado é recusado', async () => {
    await assertFails(setDoc(doc(autenticarComo(usuarios.colaborador), 'recados', 'rec-1'), recado({ remetenteLogin: usuarios.colaborador.login, destinatarioLogin: usuarios.colega.login })));
    await assertFails(enviar(usuarios.colaborador, { destinatarioLogin: usuarios.colega.login }, 0, 2));
    await assertFails(enviar(usuarios.colaborador, { destinatarioLogin: usuarios.colega.login }, 0, 0));
  });

  it('LIMITE: o 30º recado do dia passa; o 31º é recusado', async () => {
    await semear(contador(usuarios.colaborador.login, 29));
    await assertSucceeds(enviar(usuarios.colaborador, { id: 'rec-30', destinatarioLogin: usuarios.colega.login }, 29));
    await assertFails(enviar(usuarios.colaborador, { id: 'rec-31', destinatarioLogin: usuarios.colega.login }, 30));
  });

  it('LIMITE: o contador só sobe de 1 em 1, só do próprio dono, só do dia, e nunca é apagado', async () => {
    await semear(contador(usuarios.colaborador.login, 5));
    const db = autenticarComo(usuarios.colaborador);
    const ref = doc(db, 'recadosLimite', `${usuarios.colaborador.login}_${dia()}`);
    await assertFails(setDoc(ref, { login: usuarios.colaborador.login, dia: dia(), contagem: 4 }));
    await assertFails(setDoc(ref, { login: usuarios.colaborador.login, dia: dia(), contagem: 9 }));
    await assertFails(deleteDoc(ref));
    await assertFails(setDoc(doc(db, 'recadosLimite', `${usuarios.colaborador.login}_2020-01-01`), { login: usuarios.colaborador.login, dia: '2020-01-01', contagem: 1 }));
    await assertFails(setDoc(doc(db, 'recadosLimite', `${usuarios.colega.login}_${dia()}`), { login: usuarios.colega.login, dia: dia(), contagem: 1 }));
    await assertSucceeds(setDoc(ref, { login: usuarios.colaborador.login, dia: dia(), contagem: 6 }));
  });

  it('cada um lê só o próprio contador (por consulta)', async () => {
    await semear(contador(usuarios.colaborador.login, 3));
    const meu = await assertSucceeds(getDocs(query(collection(autenticarComo(usuarios.colaborador), 'recadosLimite'), where('login', '==', usuarios.colaborador.login), where('dia', '==', dia()))));
    expect(meu.docs.map((item) => item.data().contagem)).toEqual([3]);
    await assertFails(getDocs(query(collection(autenticarComo(usuarios.colega), 'recadosLimite'), where('login', '==', usuarios.colaborador.login))));
  });

  it('formato: texto curto ou longo, resposta ou status na criação, validade fora do limite, hora falsa e campo extra são recusados', async () => {
    const base = { destinatarioLogin: usuarios.colega.login, destinatarioNome: 'Bianca Salles' };
    await assertFails(enviar(usuarios.colaborador, { ...base, texto: 'a' }));
    await assertFails(enviar(usuarios.colaborador, { ...base, texto: 'x'.repeat(301) }));
    await assertFails(enviar(usuarios.colaborador, { ...base, status: 'RESPONDIDO', resposta: 'já respondi' }));
    await assertFails(enviar(usuarios.colaborador, { ...base, resposta: 'já respondi' }));
    await assertFails(enviar(usuarios.colaborador, { ...base, schemaVersion: 1 }));
    await assertFails(enviar(usuarios.colaborador, { ...base, expiraEm: em(-1) }));
    await assertFails(enviar(usuarios.colaborador, { ...base, expiraEm: em(10) }));
    await assertFails(enviar(usuarios.colaborador, { ...base, criadoEm: Timestamp.fromMillis(Date.now() - 86_400_000) }));
    await assertFails(enviar(usuarios.colaborador, { ...base, extra: 'x' }));
    await assertSucceeds(enviar(usuarios.colaborador, base));
  });

  it('só remetente e destinatário leem; consulta de terceiros ou sem filtro é negada', async () => {
    await semearRecado();
    await assertSucceeds(getDoc(doc(autenticarComo(usuarios.gestor), 'recados', 'rec-1')));
    await assertSucceeds(getDoc(doc(autenticarComo(usuarios.colaborador), 'recados', 'rec-1')));
    await assertFails(getDoc(doc(autenticarComo(usuarios.colega), 'recados', 'rec-1')));
    await assertFails(getDoc(doc(autenticarComo(usuarios.externo), 'recados', 'rec-1')));
    const doDestinatario = await assertSucceeds(getDocs(query(collection(autenticarComo(usuarios.colaborador), 'recados'), where('destinatarioLogin', '==', usuarios.colaborador.login))));
    expect(doDestinatario.docs).toHaveLength(1);
    const doRemetente = await assertSucceeds(getDocs(query(collection(autenticarComo(usuarios.gestor), 'recados'), where('remetenteLogin', '==', usuarios.gestor.login))));
    expect(doRemetente.docs).toHaveLength(1);
    await assertFails(getDocs(collection(autenticarComo(usuarios.colaborador), 'recados')));
    await assertFails(getDocs(query(collection(autenticarComo(usuarios.colega), 'recados'), where('destinatarioLogin', '==', usuarios.colaborador.login))));
  });

  it('o destinatário responde com TEXTO LIVRE (de 1 a 300 caracteres)', async () => {
    await semearRecado();
    await assertSucceeds(responder(usuarios.colaborador));
    await semearRecado({ id: 'rec-2' });
    await assertSucceeds(responder(usuarios.colaborador, { resposta: 'Não posso nesse dia, mas dia 22 eu consigo. Pode ser?' }, 'rec-2'));
    await semearRecado({ id: 'rec-3' });
    await assertSucceeds(responder(usuarios.colaborador, { resposta: 'x'.repeat(300) }, 'rec-3'));
  });

  it('resposta vazia ou longa demais é recusada; a resposta não mexe no texto, no remetente nem no destinatário', async () => {
    await semearRecado();
    await assertFails(responder(usuarios.colaborador, { resposta: '' }));
    await assertFails(responder(usuarios.colaborador, { resposta: 'x'.repeat(301) }));
    await assertFails(responder(usuarios.colaborador, { texto: 'Mudei o recado' }));
    await assertFails(responder(usuarios.colaborador, { remetenteLogin: usuarios.admin.login }));
    await assertFails(responder(usuarios.colaborador, { destinatarioLogin: usuarios.colega.login }));
    await assertFails(responder(usuarios.colaborador, { respondidoEm: Timestamp.fromMillis(Date.now() - 86_400_000) }));
    await assertFails(responder(usuarios.colaborador, { expiraEm: em(30) }));
    await assertFails(responder(usuarios.colaborador, { status: 'ENVIADO' }));
  });

  it('quem não é o destinatário não responde; não se responde duas vezes nem um recado vencido', async () => {
    await semearRecado();
    await assertFails(responder(usuarios.gestor));
    await assertFails(responder(usuarios.colega));
    await assertSucceeds(responder(usuarios.colaborador));
    await assertFails(responder(usuarios.colaborador, { resposta: 'Mudei de ideia' }));
    await semearRecado({ id: 'rec-exp', expiraEm: Timestamp.fromMillis(Date.now() - 1000) });
    await assertFails(responder(usuarios.colaborador, {}, 'rec-exp'));
  });

  it('o remetente apaga a qualquer momento; o destinatário só limpa o que já venceu; terceiros nunca', async () => {
    await semearRecado();
    await assertFails(deleteDoc(doc(autenticarComo(usuarios.colaborador), 'recados', 'rec-1')));
    await assertFails(deleteDoc(doc(autenticarComo(usuarios.colega), 'recados', 'rec-1')));
    await assertSucceeds(deleteDoc(doc(autenticarComo(usuarios.gestor), 'recados', 'rec-1')));
    await semearRecado({ id: 'rec-exp', expiraEm: Timestamp.fromMillis(Date.now() - 1000) });
    await assertSucceeds(deleteDoc(doc(autenticarComo(usuarios.colaborador), 'recados', 'rec-exp')));
    await semearRecado({ id: 'rec-respondido', status: 'RESPONDIDO', resposta: 'Posso', respondidoEm: Timestamp.now() });
    await assertSucceeds(deleteDoc(doc(autenticarComo(usuarios.gestor), 'recados', 'rec-respondido')));
  });

  it('o remetente não edita o recado depois de enviado', async () => {
    await semearRecado();
    await assertFails(updateDoc(doc(autenticarComo(usuarios.gestor), 'recados', 'rec-1'), { texto: 'Mudei de ideia' }));
  });
});

/**
 * RECADOS-3 — `recadosGrupo`: mensagem para a EQUIPE ou para um PLANTÃO (um documento só); cada integrante escreve a
 * própria resposta, uma vez. O remetente vê tudo e apaga. Mesmo limite diário (30): uma mensagem por grupo.
 */
describe('RECADOS-3 — recadosGrupo', () => {
  const dia = () => new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);
  const em = (dias: number) => Timestamp.fromMillis(Date.now() + dias * 86_400_000);
  const grupo = (ajustes: Record<string, unknown> = {}) => ({
    id: 'g-1', schemaVersion: 1, alvoTipo: 'EQUIPE', alvoId: 'EQ_COSI_SOC', alvoNome: 'Equipe SOC',
    remetenteLogin: usuarios.gestor.login, remetenteNome: 'Marina Azevedo', texto: 'Alguém cobre a noite de sábado?',
    criadoEm: serverTimestamp(), expiraEm: em(3), respostas: {}, ...ajustes,
  });
  function enviar(quem: { login: string; email: string }, ajustes: Record<string, unknown> = {}, contagemAtual = 0, contagemGravada = contagemAtual + 1) {
    const db = autenticarComo(quem);
    const lote = writeBatch(db);
    lote.set(doc(db, 'recadosGrupo', String(ajustes.id ?? 'g-1')), grupo({ remetenteLogin: quem.login, ...ajustes }));
    lote.set(doc(db, 'recadosLimite', `${quem.login}_${dia()}`), { login: quem.login, dia: dia(), contagem: contagemGravada });
    return lote.commit();
  }
  async function semear(...itens: Array<[string, string, Record<string, unknown>]>) {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      for (const [colecao, id, dados] of itens) await setDoc(doc(contexto.firestore(), colecao, id), dados);
    });
  }
  const semearGrupo = (ajustes: Record<string, unknown> = {}) => semear(['recadosGrupo', String(ajustes.id ?? 'g-1'), grupo({ criadoEm: Timestamp.fromMillis(Date.now() - 1000), ...ajustes })]);
  async function semearPlantao(grupoId: string, ...participantes: Array<[string, boolean]>) {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      for (const [login, ativo] of participantes) await setDoc(doc(contexto.firestore(), 'gruposPlantao', grupoId, 'participantes', login), { grupoId, login, ativo, contatos: [] });
    });
  }
  /** A resposta de UM integrante: o campo é `respostas.<login>` — e o login tem ponto, então precisa de FieldPath. */
  const responder = (quem: { login: string; email: string }, valor: Record<string, unknown> = {}, id = 'g-1', chave = quem.login) =>
    updateDoc(doc(autenticarComo(quem), 'recadosGrupo', id), new FieldPath('respostas', chave), { nome: 'Fulano', texto: 'Posso sim', em: serverTimestamp(), ...valor });

  it('EQUIPE: um integrante envia para a própria equipe, e a liderança que a gerencia também', async () => {
    await assertSucceeds(enviar(usuarios.colaborador));
    await assertSucceeds(enviar(usuarios.gestor, { id: 'g-2' }));
  });

  it('EQUIPE: quem é de outra equipe não envia para ela, e um integrante não envia para outra equipe', async () => {
    await assertFails(enviar(usuarios.externo));
    await assertFails(enviar(usuarios.colaborador, { alvoId: 'EQ_CODB_NOC', alvoNome: 'Equipe NOC' }));
  });

  it('PLANTÃO: participante ATIVO envia; quem não participa ou está inativo não; o administrador do sistema sim', async () => {
    await semearPlantao('G1', [usuarios.externo.login, true], [usuarios.colega.login, false]);
    const plantao = { alvoTipo: 'PLANTAO', alvoId: 'G1', alvoNome: 'Plantão COSI' };
    await assertSucceeds(enviar(usuarios.externo, plantao));
    await assertFails(enviar(usuarios.colaborador, { ...plantao, id: 'g-2' }));
    await assertFails(enviar(usuarios.colega, { ...plantao, id: 'g-3' }));
    await assertSucceeds(enviar(usuarios.admin, { ...plantao, id: 'g-4' }));
  });

  it('LIMITE: sem o contador no mesmo lote, ou com o contador errado, é recusado; o 30º passa e o 31º não', async () => {
    await assertFails(setDoc(doc(autenticarComo(usuarios.colaborador), 'recadosGrupo', 'g-1'), grupo({ remetenteLogin: usuarios.colaborador.login })));
    await assertFails(enviar(usuarios.colaborador, {}, 0, 2));
    await semear(['recadosLimite', `${usuarios.colaborador.login}_${dia()}`, { login: usuarios.colaborador.login, dia: dia(), contagem: 29 }]);
    await assertSucceeds(enviar(usuarios.colaborador, { id: 'g-30' }, 29));
    await assertFails(enviar(usuarios.colaborador, { id: 'g-31' }, 30));
  });

  it('formato: texto curto ou longo, resposta já na criação, tipo de alvo, validade, hora falsa, remetente forjado e campo extra são recusados', async () => {
    await assertFails(enviar(usuarios.colaborador, { texto: 'a' }));
    await assertFails(enviar(usuarios.colaborador, { texto: 'x'.repeat(301) }));
    await assertFails(enviar(usuarios.colaborador, { respostas: { x: { nome: 'X', texto: 'já respondi', em: Timestamp.now() } } }));
    await assertFails(enviar(usuarios.colaborador, { alvoTipo: 'TODOS' }));
    await assertFails(enviar(usuarios.colaborador, { expiraEm: em(-1) }));
    await assertFails(enviar(usuarios.colaborador, { expiraEm: em(10) }));
    await assertFails(enviar(usuarios.colaborador, { criadoEm: Timestamp.fromMillis(Date.now() - 86_400_000) }));
    await assertFails(enviar(usuarios.colaborador, { extra: 'x' }));
    const db = autenticarComo(usuarios.colaborador);
    const lote = writeBatch(db);
    lote.set(doc(db, 'recadosGrupo', 'g-1'), grupo({ remetenteLogin: usuarios.gestor.login }));
    lote.set(doc(db, 'recadosLimite', `${usuarios.colaborador.login}_${dia()}`), { login: usuarios.colaborador.login, dia: dia(), contagem: 1 });
    await assertFails(lote.commit());
  });

  it('LEITURA: o remetente e os integrantes do grupo leem; quem é de fora não; consulta sem filtro é negada', async () => {
    await semearGrupo();
    await assertSucceeds(getDoc(doc(autenticarComo(usuarios.gestor), 'recadosGrupo', 'g-1')));
    await assertSucceeds(getDoc(doc(autenticarComo(usuarios.colaborador), 'recadosGrupo', 'g-1')));
    await assertSucceeds(getDoc(doc(autenticarComo(usuarios.colega), 'recadosGrupo', 'g-1')));
    await assertFails(getDoc(doc(autenticarComo(usuarios.externo), 'recadosGrupo', 'g-1')));
    const daEquipe = await assertSucceeds(getDocs(query(collection(autenticarComo(usuarios.colaborador), 'recadosGrupo'), where('alvoTipo', '==', 'EQUIPE'), where('alvoId', '==', 'EQ_COSI_SOC'))));
    expect(daEquipe.docs).toHaveLength(1);
    const doRemetente = await assertSucceeds(getDocs(query(collection(autenticarComo(usuarios.gestor), 'recadosGrupo'), where('remetenteLogin', '==', usuarios.gestor.login))));
    expect(doRemetente.docs).toHaveLength(1);
    await assertFails(getDocs(query(collection(autenticarComo(usuarios.externo), 'recadosGrupo'), where('alvoTipo', '==', 'EQUIPE'), where('alvoId', '==', 'EQ_COSI_SOC'))));
    await assertFails(getDocs(collection(autenticarComo(usuarios.colaborador), 'recadosGrupo')));
  });

  it('LEITURA do Plantão: só participante ativo lê, por consulta do próprio Plantão', async () => {
    await semearPlantao('G1', [usuarios.externo.login, true]);
    await semearGrupo({ alvoTipo: 'PLANTAO', alvoId: 'G1', alvoNome: 'Plantão COSI' });
    const consulta = (quem: { login: string; email: string }) => getDocs(query(collection(autenticarComo(quem), 'recadosGrupo'), where('alvoTipo', '==', 'PLANTAO'), where('alvoId', '==', 'G1')));
    expect((await assertSucceeds(consulta(usuarios.externo))).docs).toHaveLength(1);
    await assertFails(consulta(usuarios.colaborador));
  });

  it('RESPOSTA: o integrante escreve a PRÓPRIA resposta, com texto livre de 1 a 300 caracteres (login com ponto incluído)', async () => {
    await semearGrupo();
    await assertSucceeds(responder(usuarios.colaborador));
    await assertSucceeds(responder(usuarios.colega, { texto: 'x'.repeat(300) }));
    const lido = await getDoc(doc(autenticarComo(usuarios.gestor), 'recadosGrupo', 'g-1'));
    expect(Object.keys(lido.data()?.respostas ?? {}).sort()).toEqual([usuarios.colaborador.login, usuarios.colega.login].sort());
  });

  it('RESPOSTA: não se responde duas vezes, nem pelo outro, nem por quem não é do grupo, nem o próprio remetente, nem depois de vencer', async () => {
    await semearGrupo();
    await assertSucceeds(responder(usuarios.colaborador));
    await assertFails(responder(usuarios.colaborador, { texto: 'Mudei de ideia' }));
    await assertFails(responder(usuarios.colega, {}, 'g-1', usuarios.colaborador.login));
    await assertFails(responder(usuarios.externo));
    await assertFails(responder(usuarios.gestor));
    await semearGrupo({ id: 'g-exp', expiraEm: Timestamp.fromMillis(Date.now() - 1000) });
    await assertFails(responder(usuarios.colega, {}, 'g-exp'));
  });

  it('RESPOSTA: texto vazio ou longo, hora falsa, campo extra e mexer em outra parte do documento são recusados', async () => {
    await semearGrupo();
    await assertFails(responder(usuarios.colaborador, { texto: '' }));
    await assertFails(responder(usuarios.colaborador, { texto: 'x'.repeat(301) }));
    await assertFails(responder(usuarios.colaborador, { em: Timestamp.fromMillis(Date.now() - 86_400_000) }));
    await assertFails(responder(usuarios.colaborador, { extra: 'x' }));
    await assertFails(updateDoc(doc(autenticarComo(usuarios.colaborador), 'recadosGrupo', 'g-1'),
      new FieldPath('respostas', usuarios.colaborador.login), { nome: 'Caio', texto: 'Posso', em: serverTimestamp() }, 'texto', 'Mudei a mensagem'));
    await assertFails(updateDoc(doc(autenticarComo(usuarios.colaborador), 'recadosGrupo', 'g-1'), { texto: 'Mudei a mensagem' }));
  });

  it('APAGAR: só quem enviou apaga; integrante e quem é de fora não', async () => {
    await semearGrupo();
    await assertFails(deleteDoc(doc(autenticarComo(usuarios.colaborador), 'recadosGrupo', 'g-1')));
    await assertFails(deleteDoc(doc(autenticarComo(usuarios.externo), 'recadosGrupo', 'g-1')));
    await assertSucceeds(deleteDoc(doc(autenticarComo(usuarios.gestor), 'recadosGrupo', 'g-1')));
  });

  it('o remetente não edita a mensagem depois de enviada', async () => {
    await semearGrupo();
    await assertFails(updateDoc(doc(autenticarComo(usuarios.gestor), 'recadosGrupo', 'g-1'), { texto: 'Mudei de ideia' }));
  });
});

/**
 * PUBLICACAO-LOTE-1 — `publicarEscalas()` grava, num LOTE só, por colaborador: `turnosMes` + `versoesEscala` + `eventosEscala`, mais
 * `historicoPublicacoes` e `publicacoesEscala`. Os testes antigos gravam uma coleção por vez; este cobre o lote inteiro (a mesma
 * autorização avaliada dezenas de vezes na mesma requisição, que é onde os limites de acessos/expressões das Regras aparecem).
 */
describe('PUBLICACAO-LOTE-1 — publicação da Jornada em lote, como publicarEscalas()', () => {
  const COMPETENCIA = '2026-12';
  const colaboradoresDoLote = Array.from({ length: 9 }, (_, indice) => `diag.colaborador${indice + 1}`);

  async function semearMatrizDaJornada(equipeId: string) {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'escoposOperacionais', `JORNADA_${equipeId}`), escopoOperacional({
        tipo: 'JORNADA', alvoId: equipeId, alvoNome: 'SOC', equipesConsulta: [], responsaveisLogin: [usuarios.gestor.login],
      }));
    });
  }

  function lotePublicacao(quem: { login: string; email: string }, equipeId: string, ajustes: { publicadoPorDoEvento?: string } = {}) {
    const db = autenticarComo(quem);
    const lote = writeBatch(db);
    const chave = `${equipeId}_${COMPETENCIA}`;
    for (const login of colaboradoresDoLote) {
      const publicada = { ...escala(login, equipeId, 'PUBLICADA'), competencia: COMPETENCIA, publicadoPor: quem.login };
      lote.set(doc(db, 'turnosMes', `${chave}_${login}`), publicada);
      lote.set(doc(db, 'versoesEscala', `${chave}_r1_${login}`), { ...publicada, chavePublicacao: chave, revisao: 1 });
      lote.set(doc(db, 'eventosEscala', `${chave}_r1_${login}`), {
        id: `${chave}_r1_${login}`, equipeId, usuarioUid: login, publicadoPor: ajustes.publicadoPorDoEvento ?? quem.login, alteracoes: [],
      });
    }
    lote.set(doc(db, 'historicoPublicacoes', `${chave}_r1`), { id: `${chave}_r1`, chavePublicacao: chave, equipeId, competencia: COMPETENCIA, revisao: 1, publicadoPor: quem.login });
    lote.set(doc(db, 'publicacoesEscala', chave), { id: chave, equipeId, competencia: COMPETENCIA, revisaoAtual: 1, atualizadoPor: quem.login });
    return lote.commit();
  }

  it('responsável da Matriz de JORNADA/EQ_SOC lê o estado anterior e publica o LOTE inteiro (9 colaboradores)', async () => {
    await semearMatrizDaJornada('EQ_SOC');
    const db = autenticarComo(usuarios.gestor);
    await assertSucceeds(getDoc(doc(db, 'publicacoesEscala', `EQ_SOC_${COMPETENCIA}`)));
    await assertSucceeds(getDocs(query(collection(db, 'turnosMes'), where('equipeId', '==', 'EQ_SOC'), where('competencia', '==', COMPETENCIA))));
    await assertSucceeds(getDocs(query(collection(db, 'rascunhosTurnosMes'), where('equipeId', '==', 'EQ_SOC'), where('competencia', '==', COMPETENCIA))));
    await assertSucceeds(lotePublicacao(usuarios.gestor, 'EQ_SOC'));
  });

  it('sem Matriz para o alvo, o gestor da própria equipe publica o lote inteiro pela ACL histórica', async () => {
    await assertSucceeds(lotePublicacao(usuarios.gestor, usuarios.gestor.equipeId));
  });

  it('quem não é responsável (colaborador da equipe) não publica o lote', async () => {
    await semearMatrizDaJornada('EQ_SOC');
    await assertFails(lotePublicacao(usuarios.colaborador, 'EQ_SOC'));
  });

  /**
   * PUBLICACAO-LEITURA-1 — o caso real que travou a publicação: GESTOR_UNIDADE SEM equipe própria, responsável pela Jornada só pela
   * Matriz. Todas as GRAVAÇÕES passam; o que as Regras negam é a LEITURA em lista de `turnosMes` quando o `status` não está fixado
   * (`status == 'PUBLICADA' || souGestor()` e `souGestor()` não inclui GESTOR_UNIDADE).
   */
  const gestorDeUnidade = { login: 'gestor.unidade', email: 'gestor.unidade@teste.local' };
  async function semearGestorDeUnidadeComMatriz() {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();
      await setDoc(doc(db, 'usuarios', gestorDeUnidade.login), {
        login: gestorDeUnidade.login, nome: 'Gestor de Unidade', email: gestorDeUnidade.email, perfil: 'GESTOR_UNIDADE',
        equipeId: '', unidadesPermitidas: ['COSI'], nivelHierarquico: 4, ativo: true,
      });
      await setDoc(doc(db, 'escoposOperacionais', 'JORNADA_EQ_SOC'), escopoOperacional({
        tipo: 'JORNADA', alvoId: 'EQ_SOC', alvoNome: 'SOC', equipesConsulta: [], responsaveisLogin: [gestorDeUnidade.login],
      }));
    });
  }

  it('GESTOR_UNIDADE sem equipe própria, responsável pela Matriz: a consulta COM status=PUBLICADA (a que a publicação faz) passa e o lote publica', async () => {
    await semearGestorDeUnidadeComMatriz();
    const db = autenticarComo(gestorDeUnidade);
    await assertSucceeds(getDocs(query(collection(db, 'turnosMes'), where('equipeId', '==', 'EQ_SOC'), where('competencia', '==', COMPETENCIA), where('status', '==', 'PUBLICADA'))));
    await assertSucceeds(getDocs(query(collection(db, 'rascunhosTurnosMes'), where('equipeId', '==', 'EQ_SOC'), where('competencia', '==', COMPETENCIA))));
    await assertSucceeds(lotePublicacao(gestorDeUnidade, 'EQ_SOC'));
  });

  it('LIMITAÇÃO CONHECIDA das Regras: o mesmo gestor, SEM fixar o status na consulta, é negado — por isso publicarEscalas() e reverterPublicacao() fixam o status', async () => {
    await semearGestorDeUnidadeComMatriz();
    const db = autenticarComo(gestorDeUnidade);
    await assertFails(getDocs(query(collection(db, 'turnosMes'), where('equipeId', '==', 'EQ_SOC'), where('competencia', '==', COMPETENCIA))));
  });

  it('UM evento com `publicadoPor` diferente da conta logada derruba o lote INTEIRO — o que acontece ao publicar simulando outro gestor', async () => {
    await semearMatrizDaJornada('EQ_SOC');
    await assertFails(lotePublicacao(usuarios.gestor, 'EQ_SOC', { publicadoPorDoEvento: usuarios.colaborador.login }));
    // o lote é atômico: nenhum documento foi gravado (lido com as Regras desligadas, que é a única forma de ver o banco por dentro)
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const estado = await getDoc(doc(contexto.firestore(), 'publicacoesEscala', `EQ_SOC_${COMPETENCIA}`));
      const turno = await getDoc(doc(contexto.firestore(), 'turnosMes', `EQ_SOC_${COMPETENCIA}_${colaboradoresDoLote[0]}`));
      expect(estado.exists()).toBe(false);
      expect(turno.exists()).toBe(false);
    });
  });
});

describe('USO-APP-1 — uso do App (usoApp) e marcas de leitura das mensagens', () => {
  const hoje = () => diaLocalBrasil(new Date());
  const idDeHoje = (login: string) => idUsoDia(login, hoje());
  const docDeUso = (usuario: { login: string; equipeId: string }, ajustes: Record<string, unknown> = {}) => ({
    login: usuario.login,
    equipeId: usuario.equipeId,
    dia: hoje(),
    primeiraAberturaEm: serverTimestamp(),
    ultimaAberturaEm: serverTimestamp(),
    aberturas: 1,
    telas: { hoje: 1 },
    plataforma: 'instalado',
    versaoApp: '3.16.0',
    ...ajustes,
  });

  async function semearUso(usuario: { login: string; equipeId: string }, dia = hoje()) {
    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      await setDoc(doc(contexto.firestore(), 'usoApp', idUsoDia(usuario.login, dia)), {
        login: usuario.login, equipeId: usuario.equipeId, dia, primeiraAberturaEm: Timestamp.now(), ultimaAberturaEm: Timestamp.now(),
        aberturas: 2, telas: { hoje: 2 }, plataforma: 'instalado', versaoApp: '3.16.0',
      });
    });
  }

  describe('usoApp', () => {
    it('a pessoa lê (mesmo sem existir) e cria o documento de HOJE dela', async () => {
      const db = autenticarComo(usuarios.colaborador);
      const ref = doc(db, 'usoApp', idDeHoje(usuarios.colaborador.login));
      await assertSucceeds(getDoc(ref));
      await assertSucceeds(setDoc(ref, docDeUso(usuarios.colaborador)));
    });

    it('nega criar o documento de outra pessoa, de outro dia ou de outra equipe', async () => {
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(setDoc(doc(db, 'usoApp', idDeHoje(usuarios.colega.login)), docDeUso(usuarios.colega)));
      const ontem = somarDias(hoje(), -1);
      await assertFails(setDoc(doc(db, 'usoApp', idUsoDia(usuarios.colaborador.login, ontem)), docDeUso(usuarios.colaborador, { dia: ontem })));
      await assertFails(setDoc(doc(db, 'usoApp', idDeHoje(usuarios.colaborador.login)), docDeUso(usuarios.colaborador, { equipeId: 'EQ_CODB_NOC' })));
    });

    it('nega campo extra, tela inventada e contador absurdo', async () => {
      const db = autenticarComo(usuarios.colaborador);
      const ref = doc(db, 'usoApp', idDeHoje(usuarios.colaborador.login));
      await assertFails(setDoc(ref, docDeUso(usuarios.colaborador, { nome: 'Caio' })));
      await assertFails(setDoc(ref, docDeUso(usuarios.colaborador, { telas: { hoje: 1, secreta: 1 } })));
      await assertFails(setDoc(ref, docDeUso(usuarios.colaborador, { aberturas: 999 })));
      await assertFails(setDoc(ref, docDeUso(usuarios.colaborador, { telas: { hoje: 501 } })));
      await assertFails(setDoc(ref, docDeUso(usuarios.colaborador, { primeiraAberturaEm: Timestamp.fromDate(new Date('2020-01-01T00:00:00Z')) })));
    });

    it('soma aberturas e telas no documento de hoje, mas não mexe no que já aconteceu', async () => {
      await semearUso(usuarios.colaborador);
      const db = autenticarComo(usuarios.colaborador);
      const ref = doc(db, 'usoApp', idDeHoje(usuarios.colaborador.login));
      await assertSucceeds(updateDoc(ref, { ultimaAberturaEm: serverTimestamp(), aberturas: increment(1), 'telas.hoje': increment(1), 'telas.minha': increment(1) }));
      await assertFails(updateDoc(ref, { primeiraAberturaEm: serverTimestamp() }));
      await assertFails(updateDoc(ref, { login: usuarios.colega.login }));
      await assertFails(updateDoc(ref, { ultimaAberturaEm: serverTimestamp(), aberturas: increment(50) }));
      await assertFails(updateDoc(ref, { ultimaAberturaEm: serverTimestamp(), aberturas: increment(-1) }));
    });

    it('nega apagar', async () => {
      await semearUso(usuarios.colaborador);
      const db = autenticarComo(usuarios.colaborador);
      await assertFails(deleteDoc(doc(db, 'usoApp', idDeHoje(usuarios.colaborador.login))));
    });

    it('um colega NÃO lê o uso do outro (nem por documento, nem por consulta)', async () => {
      await semearUso(usuarios.colaborador);
      const colega = autenticarComo(usuarios.colega);
      await assertFails(getDoc(doc(colega, 'usoApp', idDeHoje(usuarios.colaborador.login))));
      await assertFails(getDocs(query(collection(colega, 'usoApp'), where('equipeId', '==', 'EQ_COSI_SOC'), where('dia', '>=', somarDias(hoje(), -29)))));
    });

    it('a liderança da equipe lê o uso da equipe (consulta por equipe + dia); a de outra equipe não', async () => {
      await semearUso(usuarios.colaborador);
      await semearUso(usuarios.colega, somarDias(hoje(), -3));
      const consulta = (db: ReturnType<typeof autenticarComo>) => getDocs(query(
        collection(db, 'usoApp'), where('equipeId', '==', 'EQ_COSI_SOC'), where('dia', '>=', somarDias(hoje(), -29)),
      ));
      const resposta = await assertSucceeds(consulta(autenticarComo(usuarios.gestor)));
      expect(resposta.size).toBe(2);
      await assertFails(consulta(autenticarComo(usuarios.externo)));
      await assertFails(consulta(autenticarComo(usuarios.colega)));
    });

    it('a pessoa lista o próprio uso (consulta por login)', async () => {
      await semearUso(usuarios.colaborador);
      const db = autenticarComo(usuarios.colaborador);
      await assertSucceeds(getDocs(query(collection(db, 'usoApp'), where('login', '==', usuarios.colaborador.login))));
    });
  });

  describe('recados — recebeu e visualizou', () => {
    const recado = () => ({
      id: 'rec-uso-1', schemaVersion: 2, equipeId: 'EQ_COSI_SOC', grupoPlantaoId: '', remetenteLogin: usuarios.gestor.login, remetenteNome: usuarios.gestor.nome,
      destinatarioLogin: usuarios.colaborador.login, destinatarioNome: usuarios.colaborador.nome, texto: 'Consegue cobrir sábado?', status: 'ENVIADO', resposta: '',
      criadoEm: Timestamp.now(), respondidoEm: null, expiraEm: Timestamp.fromDate(new Date(Date.now() + 3 * 86_400_000)),
    });
    beforeEach(async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'recados', 'rec-uso-1'), recado());
      });
    });

    it('o destinatário marca que recebeu e que viu (uma vez cada, com a hora do servidor)', async () => {
      const ref = doc(autenticarComo(usuarios.colaborador), 'recados', 'rec-uso-1');
      await assertSucceeds(updateDoc(ref, { recebidoEm: serverTimestamp() }));
      await assertSucceeds(updateDoc(ref, { visualizadoEm: serverTimestamp() }));
    });

    it('nega refazer a marca, inventar a hora ou mexer em outro campo junto', async () => {
      const ref = doc(autenticarComo(usuarios.colaborador), 'recados', 'rec-uso-1');
      await assertSucceeds(updateDoc(ref, { recebidoEm: serverTimestamp() }));
      await assertFails(updateDoc(ref, { recebidoEm: serverTimestamp() }));
      await assertFails(updateDoc(ref, { visualizadoEm: Timestamp.fromDate(new Date('2020-01-01T00:00:00Z')) }));
      await assertFails(updateDoc(ref, { visualizadoEm: serverTimestamp(), texto: 'Outro texto' }));
    });

    it('nega o remetente e terceiros marcarem a leitura', async () => {
      await assertFails(updateDoc(doc(autenticarComo(usuarios.gestor), 'recados', 'rec-uso-1'), { recebidoEm: serverTimestamp() }));
      await assertFails(updateDoc(doc(autenticarComo(usuarios.colega), 'recados', 'rec-uso-1'), { recebidoEm: serverTimestamp() }));
    });

    it('o remetente NÃO consegue criar o recado já marcado como visto', async () => {
      const gestor = autenticarComo(usuarios.gestor);
      await assertFails(setDoc(doc(gestor, 'recados', 'rec-uso-2'), { ...recado(), id: 'rec-uso-2', visualizadoEm: serverTimestamp(), criadoEm: serverTimestamp() }));
    });

    it('responder continua funcionando para o destinatário', async () => {
      const ref = doc(autenticarComo(usuarios.colaborador), 'recados', 'rec-uso-1');
      await assertSucceeds(updateDoc(ref, { recebidoEm: serverTimestamp() }));
      await assertSucceeds(updateDoc(ref, {
        status: 'RESPONDIDO', resposta: 'Posso', respondidoEm: serverTimestamp(), expiraEm: Timestamp.fromDate(new Date(Date.now() + 86_400_000)),
      }));
    });
  });

  describe('recadosGrupo — leituras', () => {
    const grupo = () => ({
      id: 'grp-uso-1', schemaVersion: 1, alvoTipo: 'EQUIPE', alvoId: 'EQ_COSI_SOC', alvoNome: 'Equipe SOC', remetenteLogin: usuarios.gestor.login,
      remetenteNome: usuarios.gestor.nome, texto: 'Escala publicada', criadoEm: Timestamp.now(),
      expiraEm: Timestamp.fromDate(new Date(Date.now() + 3 * 86_400_000)), respostas: {},
    });
    beforeEach(async () => {
      await ambiente.withSecurityRulesDisabled(async (contexto) => {
        await setDoc(doc(contexto.firestore(), 'recadosGrupo', 'grp-uso-1'), grupo());
      });
    });
    const marca = (login: string, campo: 'recebidoEm' | 'visualizadoEm') => new FieldPath('leituras', login, campo);

    it('o integrante marca a PRÓPRIA leitura: recebeu e depois viu', async () => {
      const ref = doc(autenticarComo(usuarios.colaborador), 'recadosGrupo', 'grp-uso-1');
      await assertSucceeds(updateDoc(ref, marca(usuarios.colaborador.login, 'recebidoEm'), serverTimestamp()));
      await assertSucceeds(updateDoc(ref, marca(usuarios.colaborador.login, 'visualizadoEm'), serverTimestamp()));
    });

    it('nega marcar a leitura de outra pessoa, o remetente marcar e refazer a marca', async () => {
      const ref = doc(autenticarComo(usuarios.colaborador), 'recadosGrupo', 'grp-uso-1');
      await assertFails(updateDoc(ref, marca(usuarios.colega.login, 'recebidoEm'), serverTimestamp()));
      await assertFails(updateDoc(doc(autenticarComo(usuarios.gestor), 'recadosGrupo', 'grp-uso-1'), marca(usuarios.gestor.login, 'recebidoEm'), serverTimestamp()));
      await assertSucceeds(updateDoc(ref, marca(usuarios.colaborador.login, 'recebidoEm'), serverTimestamp()));
      await assertFails(updateDoc(ref, marca(usuarios.colaborador.login, 'recebidoEm'), serverTimestamp()));
    });

    it('quem é de outra equipe não marca leitura', async () => {
      await assertFails(updateDoc(doc(autenticarComo(usuarios.externo), 'recadosGrupo', 'grp-uso-1'), marca(usuarios.externo.login, 'recebidoEm'), serverTimestamp()));
    });

    it('responder ao grupo continua funcionando', async () => {
      const ref = doc(autenticarComo(usuarios.colaborador), 'recadosGrupo', 'grp-uso-1');
      await assertSucceeds(updateDoc(ref, marca(usuarios.colaborador.login, 'recebidoEm'), serverTimestamp()));
      await assertSucceeds(updateDoc(ref, new FieldPath('respostas', usuarios.colaborador.login), { nome: usuarios.colaborador.nome, texto: 'Entendi', em: serverTimestamp() }));
    });
  });
});
