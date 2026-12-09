import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, CalendarCheck, ChevronDown, Eye, Globe, RefreshCw, Smartphone, UserX, UsersRound,
} from 'lucide-react';

import { listarUsoDaEquipe } from '@/lib/firebase/usoAppRepository';
import { observarRecadosEnviados, observarRecadosGrupoEnviados } from '@/lib/firebase/recadosRepository';
import type { Usuario } from '@/lib/modelos';
import type { Recado, RecadoGrupo } from '@/lib/recados';
import {
  acompanharMensagens, avaliarAdocao, JANELA_PADRAO_DIAS, ROTULO_ESTADO_MENSAGEM, ROTULO_PERFIL_USO, ROTULO_SITUACAO_USO, ROTULO_TELA,
  resumirUso, rotuloUltimoAcesso, somarDias, diaLocalBrasil,
  type MensagemAcompanhada, type PerfilDeUso, type PessoaUso, type SituacaoUso, type UsoDia,
} from '@/lib/usoApp';
import { iniciais, usePessoas } from './pessoasLideranca';
import { mensagensDeExemplo, usoDeExemplo } from './usoAppDemo';

type FiltroPessoas = 'todos' | 'hoje' | 'consulta' | 'sem';

const CLASSE_SITUACAO: Record<SituacaoUso, string> = { HOJE: 'success', SEMANA: 'neutral', PARADO: 'warning', SEM_ACESSO: 'danger' };
const CLASSE_PERFIL: Record<PerfilDeUso, string> = { SO_CONSULTA: 'info', USA_RECURSOS: 'success', POUCOS_ACESSOS: 'neutral', SEM_ACESSO: 'danger' };
const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const;

function rotuloDia(dia: string): string {
  const [ano, mes, numero] = dia.split('-').map(Number);
  const semana = DIAS_SEMANA[new Date(Date.UTC(ano ?? 1970, (mes ?? 1) - 1, numero ?? 1, 12)).getUTCDay()] ?? '';
  return `${semana} ${String(numero).padStart(2, '0')}/${String(mes).padStart(2, '0')}`;
}

function percentualDe(parte: number, total: number): number {
  return total === 0 ? 0 : Math.round((parte / total) * 100);
}

/**
 * USO-APP-1 — "o app está sendo usado?": quem abriu, o que olha (só ver a escala ou usa os recursos) e se as mensagens
 * chegam e são vistas. Lê o uso da equipe (um documento por pessoa por dia, só contadores) e acompanha, em tempo real, as
 * mensagens que a própria liderança enviou. Nada aqui mostra o que a pessoa escreveu ou fez.
 */
export function UsoAppPage({ autor, equipes, modoDemo, pessoasDemo }: {
  autor: Usuario;
  /** As equipes que a liderança administra. */
  equipes: ReadonlyArray<{ id: string; nome: string }>;
  modoDemo: boolean;
  pessoasDemo?: readonly Usuario[];
}) {
  const [agora, setAgora] = useState(() => new Date());
  const [docs, setDocs] = useState<UsoDia[]>([]);
  const [carregando, setCarregando] = useState(!modoDemo);
  const [erro, setErro] = useState('');
  const [atualizadoEm, setAtualizadoEm] = useState<Date | null>(null);
  const [janela, setJanela] = useState<7 | 30>(30);
  const [filtro, setFiltro] = useState<FiltroPessoas>('todos');
  const [recadosPessoa, setRecadosPessoa] = useState<Recado[]>([]);
  const [recadosGrupo, setRecadosGrupo] = useState<RecadoGrupo[]>([]);
  const [aberta, setAberta] = useState<string | null>(null);
  const { pessoas: todasAsPessoas, erro: erroPessoas } = usePessoas(pessoasDemo);

  const chaveEquipes = equipes.map((equipe) => equipe.id).join('|');
  const idsEquipes = useMemo(() => (chaveEquipes === '' ? [] : chaveEquipes.split('|')), [chaveEquipes]);
  const equipe = useMemo(() => new Map(equipes.map((item) => [item.id, item.nome])), [equipes]);
  const membros = useMemo(
    () => (todasAsPessoas ?? []).filter((pessoa) => idsEquipes.includes(pessoa.equipeId) && pessoa.ativo !== false && pessoa.login !== autor.login),
    [todasAsPessoas, idsEquipes, autor.login],
  );
  const hojeIso = diaLocalBrasil(agora);

  // Demonstração: tudo derivado na memória (nada de estado novo, nada de banco).
  const docsDemo = useMemo(() => (modoDemo ? usoDeExemplo(membros, agora) : []), [modoDemo, membros, agora]);
  const mensagensDemo = useMemo(
    () => (modoDemo ? mensagensDeExemplo(membros, { login: autor.login, nome: autor.nome }, agora) : { pessoas: [], grupos: [] }),
    [modoDemo, membros, autor.login, autor.nome, agora],
  );
  const docsUsados = modoDemo ? docsDemo : docs;
  const recadosPessoaUsados = modoDemo ? mensagensDemo.pessoas : recadosPessoa;
  const recadosGrupoUsados = modoDemo ? mensagensDemo.grupos : recadosGrupo;

  const carregar = useCallback(async () => {
    if (modoDemo || idsEquipes.length === 0) return;
    const desde = somarDias(diaLocalBrasil(new Date()), -(JANELA_PADRAO_DIAS - 1));
    const resultados = await Promise.allSettled(idsEquipes.map((id) => listarUsoDaEquipe(id, desde)));
    const lidos = resultados.flatMap((resultado) => (resultado.status === 'fulfilled' ? resultado.value : []));
    const falhas = resultados.filter((resultado) => resultado.status === 'rejected').length;
    setDocs(lidos);
    setErro(falhas === resultados.length ? 'Não foi possível carregar o uso agora. Tente atualizar.' : '');
    setAgora(new Date());
    setAtualizadoEm(new Date());
    setCarregando(false);
  }, [modoDemo, idsEquipes]);

  // só o que mexe em estado DENTRO de uma resposta assíncrona (nunca direto no efeito)
  useEffect(() => {
    if (modoDemo || todasAsPessoas === null) return undefined;
    const primeira = window.setTimeout(() => void carregar(), 0);
    const relogio = window.setInterval(() => void carregar(), 5 * 60_000);
    return () => { window.clearTimeout(primeira); window.clearInterval(relogio); };
  }, [carregar, todasAsPessoas, modoDemo]);

  function atualizarAgora() {
    setCarregando(true);
    void carregar();
  }

  // as mensagens que EU enviei (tempo real, sem custo extra de escrita)
  useEffect(() => {
    if (modoDemo) return undefined;
    const falhou = () => undefined;
    const parar = [
      observarRecadosEnviados(autor.login, setRecadosPessoa, falhou),
      observarRecadosGrupoEnviados(autor.login, setRecadosGrupo, falhou),
    ];
    return () => parar.forEach((fn) => fn());
  }, [modoDemo, autor.login]);

  const resumo = useMemo(
    () => resumirUso({ pessoas: membros.map((pessoa) => ({ login: pessoa.login, nome: pessoa.nome, equipeId: pessoa.equipeId })), docs: docsUsados, hojeIso, janelaDias: janela }),
    [membros, docsUsados, hojeIso, janela],
  );
  // o resumo "de sempre" (7 e 30 dias) não muda com o seletor: o seletor só mexe no gráfico e na tabela
  const resumoMes = useMemo(
    () => (janela === JANELA_PADRAO_DIAS ? resumo : resumirUso({ pessoas: membros.map((pessoa) => ({ login: pessoa.login, nome: pessoa.nome, equipeId: pessoa.equipeId })), docs: docsUsados, hojeIso })),
    [resumo, janela, membros, docsUsados, hojeIso],
  );
  const avaliacao = avaliarAdocao(resumoMes, docsUsados.length > 0);
  const mensagens = useMemo<MensagemAcompanhada[]>(() => {
    const agoraMs = agora.getTime();
    return acompanharMensagens({
      pessoas: recadosPessoaUsados.filter((item) => Date.parse(item.expiraEm) > agoraMs),
      grupos: recadosGrupoUsados.filter((item) => Date.parse(item.expiraEm) > agoraMs),
      membrosDaEquipe: (equipeId) => membros.filter((pessoa) => pessoa.equipeId === equipeId).map((pessoa) => ({ login: pessoa.login, nome: pessoa.nome })),
    });
  }, [recadosPessoaUsados, recadosGrupoUsados, membros, agora]);

  const pessoasFiltradas = resumo.pessoas.filter((pessoa) => (
    filtro === 'todos' ? true
      : filtro === 'hoje' ? pessoa.situacao === 'HOJE'
        : filtro === 'consulta' ? pessoa.perfil === 'SO_CONSULTA'
          : pessoa.perfil === 'SEM_ACESSO' || pessoa.situacao === 'PARADO'
  ));
  const maiorDaSerie = Math.max(resumo.total, ...resumo.serie.map((ponto) => ponto.pessoas), 1);
  const maximoTelas = Math.max(...resumo.porTela.map((item) => item.pessoas), 1);

  if (todasAsPessoas === null && erroPessoas === '') return <section className="uso-app"><p className="uso-vazio">Carregando…</p></section>;

  return (
    <section className="uso-app">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Adoção do app</p>
          <h1>Uso do app</h1>
          <p>Veja quem abre o App, o que consulta e se as mensagens chegam e são vistas.</p>
        </div>
        <div className="uso-acoes">
          <div className="segmented-control" role="group" aria-label="Período">
            {([7, 30] as const).map((dias) => (
              <button key={dias} type="button" className={janela === dias ? 'active' : ''} onClick={() => setJanela(dias)}>{dias} dias</button>
            ))}
          </div>
          <button className="secondary-button" type="button" onClick={atualizarAgora} disabled={carregando}>
            <RefreshCw size={15} className={carregando ? 'spin' : ''} aria-hidden="true" /> Atualizar
          </button>
        </div>
      </header>

      {(erro || erroPessoas) && <div className="alert error" role="alert">{erro || erroPessoas}</div>}

      <article className={`uso-leitura nivel-${avaliacao.nivel.toLowerCase()}`} aria-live="polite">
        <span className="uso-leitura-icone" aria-hidden="true"><Activity size={20} /></span>
        <div>
          <strong>{avaliacao.titulo}</strong>
          <p>{avaliacao.texto}</p>
        </div>
        {(modoDemo ? agora : atualizadoEm) && <small>Atualizado às {(modoDemo ? agora : atualizadoEm)?.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })}</small>}
      </article>

      <div className="uso-kpis">
        <article className="uso-kpi">
          <span className="uso-kpi-icone" aria-hidden="true"><CalendarCheck size={18} /></span>
          <p>Acessaram hoje</p>
          <strong>{resumoMes.hoje}<small> de {resumoMes.total}</small></strong>
          <div className="uso-barra-fina" role="presentation"><i style={{ width: `${resumoMes.taxaHoje}%` }} /></div>
          <span className="uso-kpi-nota">{resumoMes.taxaHoje}% da equipe</span>
        </article>
        <article className="uso-kpi">
          <span className="uso-kpi-icone" aria-hidden="true"><UsersRound size={18} /></span>
          <p>Nos últimos 7 dias</p>
          <strong>{resumoMes.semana}<small> de {resumoMes.total}</small></strong>
          <div className="uso-barra-fina" role="presentation"><i style={{ width: `${resumoMes.taxaSemana}%` }} /></div>
          <span className="uso-kpi-nota">{resumoMes.taxaSemana}% da equipe</span>
        </article>
        <article className="uso-kpi">
          <span className="uso-kpi-icone consulta" aria-hidden="true"><Eye size={18} /></span>
          <p>Só consultam a escala</p>
          <strong>{resumoMes.soConsulta}<small> {resumoMes.soConsulta === 1 ? 'pessoa' : 'pessoas'}</small></strong>
          <div className="uso-barra-fina consulta" role="presentation"><i style={{ width: `${percentualDe(resumoMes.soConsulta, resumoMes.total)}%` }} /></div>
          <span className="uso-kpi-nota">abrem só para ver o dia em que trabalham</span>
        </article>
        <article className={`uso-kpi ${resumoMes.semAcesso > 0 ? 'alerta' : ''}`}>
          <span className="uso-kpi-icone alerta" aria-hidden="true"><UserX size={18} /></span>
          <p>Sem acesso em {JANELA_PADRAO_DIAS} dias</p>
          <strong>{resumoMes.semAcesso}<small> {resumoMes.semAcesso === 1 ? 'pessoa' : 'pessoas'}</small></strong>
          <div className="uso-barra-fina alerta" role="presentation"><i style={{ width: `${percentualDe(resumoMes.semAcesso, resumoMes.total)}%` }} /></div>
          <span className="uso-kpi-nota">não abriram o App no período</span>
        </article>
      </div>

      <div className="uso-grade">
        <article className="panel uso-painel-grafico">
          <div className="panel-title">
            <div><h2>Acessos por dia</h2><p>Pessoas diferentes que abriram o App em cada dia</p></div>
          </div>
          <div
            className="uso-grafico"
            role="img"
            aria-label={`Pessoas que abriram o App por dia nos últimos ${janela} dias. Hoje: ${resumo.hoje} de ${resumo.total}.`}
          >
            <div className="uso-eixo" aria-hidden="true"><span>{maiorDaSerie}</span><span>{Math.round(maiorDaSerie / 2)}</span><span>0</span></div>
            <div className="uso-barras">
              {resumo.serie.map((ponto) => (
                <div
                  key={ponto.dia}
                  className={`uso-barra-coluna ${ponto.dia === hojeIso ? 'hoje' : ''}`}
                  title={`${rotuloDia(ponto.dia)} · ${ponto.pessoas} de ${resumo.total} ${resumo.total === 1 ? 'pessoa' : 'pessoas'} · ${ponto.aberturas} ${ponto.aberturas === 1 ? 'abertura' : 'aberturas'}`}
                >
                  <i style={{ height: `${Math.max(ponto.pessoas > 0 ? 4 : 0, percentualDe(ponto.pessoas, maiorDaSerie))}%` }} />
                </div>
              ))}
            </div>
          </div>
          <div className="uso-datas" aria-hidden="true">
            <span>{rotuloDia(resumo.serie[0]?.dia ?? hojeIso)}</span>
            <span>hoje</span>
          </div>
        </article>

        <article className="panel uso-painel-telas">
          <div className="panel-title">
            <div><h2>O que olham</h2><p>Pessoas que abriram cada tela no período</p></div>
          </div>
          <ul className="uso-telas">
            {resumo.porTela.map((item) => (
              <li key={item.tela}>
                <span className="uso-tela-nome">{ROTULO_TELA[item.tela]}</span>
                <span className="uso-tela-trilho" role="presentation"><i style={{ width: `${percentualDe(item.pessoas, maximoTelas)}%` }} /></span>
                <span className="uso-tela-valor">{item.pessoas}</span>
              </li>
            ))}
          </ul>
        </article>
      </div>

      <article className="panel grid-panel uso-painel-pessoas">
        <div className="toolbar">
          <div className="panel-title"><div><h2>Pessoas</h2><p>{pessoasFiltradas.length} de {resumo.total} · últimos {janela} dias</p></div></div>
          <div className="segmented-control" role="group" aria-label="Filtrar pessoas">
            {([['todos', 'Todos'], ['hoje', 'Acessaram hoje'], ['consulta', 'Só consulta'], ['sem', 'Sem acesso']] as const).map(([id, rotulo]) => (
              <button key={id} type="button" className={filtro === id ? 'active' : ''} onClick={() => setFiltro(id)}>{rotulo}</button>
            ))}
          </div>
        </div>
        {pessoasFiltradas.length === 0 ? (
          <div className="uso-vazio">Ninguém neste filtro.</div>
        ) : (
          <div className="table-scroll">
            <table className="data-table uso-tabela">
              <thead>
                <tr><th>Pessoa</th><th>Situação</th><th>Último acesso</th><th>Dias com uso</th><th>Como usa</th><th>Telas mais vistas</th><th>Aparelho</th></tr>
              </thead>
              <tbody>
                {pessoasFiltradas.map((pessoa: PessoaUso) => (
                  <tr key={pessoa.login}>
                    <td>
                      <div className="uso-pessoa">
                        <span className="uso-avatar" aria-hidden="true">{iniciais(pessoa.nome)}</span>
                        <div><strong>{pessoa.nome}</strong><small>{equipe.get(pessoa.equipeId) ?? pessoa.equipeId}</small></div>
                      </div>
                    </td>
                    <td><span className={`status-badge ${CLASSE_SITUACAO[pessoa.situacao]}`}>{ROTULO_SITUACAO_USO[pessoa.situacao]}</span></td>
                    <td>{rotuloUltimoAcesso(pessoa.ultimaAberturaEm, agora.toISOString())}</td>
                    <td>
                      <div className="uso-dias" title={`${pessoa.diasComUso} de ${resumo.janelaDias} dias`}>
                        <span className="uso-barra-fina" role="presentation"><i style={{ width: `${percentualDe(pessoa.diasComUso, resumo.janelaDias)}%` }} /></span>
                        <b>{pessoa.diasComUso}</b><small>/{resumo.janelaDias}</small>
                      </div>
                    </td>
                    <td><span className={`uso-selo ${CLASSE_PERFIL[pessoa.perfil]}`}>{ROTULO_PERFIL_USO[pessoa.perfil]}</span></td>
                    <td>
                      {pessoa.telasMaisVistas.length === 0
                        ? <span className="uso-nada">—</span>
                        : <div className="uso-chips">{pessoa.telasMaisVistas.map((item) => <span key={item.tela} className="uso-chip">{ROTULO_TELA[item.tela]}</span>)}</div>}
                    </td>
                    <td>
                      {pessoa.plataforma === ''
                        ? <span className="uso-nada">—</span>
                        : <span className="uso-aparelho" title={pessoa.versaoApp ? `App ${pessoa.versaoApp}` : undefined}>
                          {pessoa.plataforma === 'instalado' ? <Smartphone size={14} aria-hidden="true" /> : <Globe size={14} aria-hidden="true" />}
                          {pessoa.plataforma === 'instalado' ? 'Instalado' : 'Navegador'}
                        </span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>

      <article className="panel uso-painel-mensagens">
        <div className="panel-title">
          <div><h2>Mensagens enviadas</h2><p>Quem recebeu, quem viu e quem respondeu. As mensagens somem sozinhas 3 dias depois de enviadas.</p></div>
        </div>
        {mensagens.length === 0 ? (
          <div className="uso-vazio">Nenhuma mensagem ativa. Quando você enviar em <strong>Mensagens</strong>, o acompanhamento aparece aqui.</div>
        ) : (
          <ul className="uso-mensagens">
            {mensagens.map((mensagem) => {
              const total = mensagem.totalEsperado ?? Math.max(mensagem.destinatarios.length, 1);
              const abertaAgora = aberta === mensagem.id;
              return (
                <li key={mensagem.id} className="uso-mensagem">
                  <button type="button" className="uso-mensagem-cabeca" aria-expanded={abertaAgora} onClick={() => setAberta(abertaAgora ? null : mensagem.id)}>
                    <div className="uso-mensagem-texto">
                      <strong>{mensagem.tipo === 'GRUPO' ? mensagem.para : `Para ${mensagem.para}`}</strong>
                      <span>{mensagem.texto}</span>
                      <small>Enviada {rotuloUltimoAcesso(mensagem.criadoEm, agora.toISOString())}</small>
                    </div>
                    <div className="uso-mensagem-passos" aria-label="Andamento da mensagem">
                      {([['Chegou', mensagem.recebidas, 'recebida'], ['Viu', mensagem.visualizadas, 'vista'], ['Respondeu', mensagem.respondidas, 'respondida']] as const).map(([rotulo, valor, classe]) => (
                        <div key={rotulo} className={`uso-passo ${classe}`}>
                          <span>{rotulo}</span>
                          <b>{valor}<small>/{total}</small></b>
                          <i role="presentation"><em style={{ width: `${percentualDe(valor, total)}%` }} /></i>
                        </div>
                      ))}
                    </div>
                    <ChevronDown size={18} className={`uso-seta ${abertaAgora ? 'aberta' : ''}`} aria-hidden="true" />
                  </button>
                  {abertaAgora && (
                    <ul className="uso-destinatarios">
                      {mensagem.destinatarios.map((destinatario) => (
                        <li key={destinatario.login}>
                          <span className="uso-avatar pequeno" aria-hidden="true">{iniciais(destinatario.nome)}</span>
                          <strong>{destinatario.nome}</strong>
                          <span className={`status-badge ${destinatario.estado === 'RESPONDIDA' ? 'success' : destinatario.estado === 'VISUALIZADA' ? 'neutral' : destinatario.estado === 'RECEBIDA' ? 'warning' : 'danger'}`}>
                            {ROTULO_ESTADO_MENSAGEM[destinatario.estado]}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </article>

      <p className="uso-rodape">
        O que é registrado: o dia e a hora em que a pessoa abre o App e quais telas ela vê. Não registra o que a pessoa escreve nem o que decide.
        Os colaboradores são avisados disso no Perfil do App. {resumo.total === 0 ? '' : `Dados de ${resumo.total} ${resumo.total === 1 ? 'pessoa' : 'pessoas'}, atualizados a cada 5 minutos.`}
      </p>
    </section>
  );
}
