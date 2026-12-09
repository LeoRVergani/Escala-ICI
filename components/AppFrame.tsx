'use client';

import {
  ArrowLeftRight,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  ClipboardList,
  LayoutDashboard,
  MessageSquareText,
  Table2,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  ShieldCheck,
  UploadCloud,
  UserRound,
  UsersRound,
  X,
  ChartNoAxesColumn,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import type { Usuario } from '@/lib/modelos';
import { rotuloCargoExibicao } from '@/lib/sessao';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from './ThemeProvider';

export interface ItemNavegacao {
  id: string;
  rotulo: string;
  icone: 'home' | 'upload' | 'calendar' | 'grid' | 'users' | 'user' | 'trocas' | 'admin' | 'plantao' | 'notas' | 'recados' | 'uso';
  /** RECADOS-1 — bolinha com a quantidade (ex.: recados esperando resposta); some quando 0 ou ausente. */
  contador?: number;
  /**
   * FASE-APP-UX-OPERACOES-MOBILE-1 — item some da barra inferior mobile
   * (`.bottom-nav`) mas continua na sidebar (desktop). Usado por "Perfil":
   * a barra inferior mobile só tem espaço confortável para os destinos
   * operacionais (Hoje/Agenda/Trocas/Plantão/Equipe); Perfil ganhou um
   * acesso próprio no topo (ver prop `perfil`), então não compete mais por
   * espaço lá embaixo.
   */
  apenasDesktop?: boolean;
}

const ICONES: Record<ItemNavegacao['icone'], LucideIcon> = {
  home: LayoutDashboard,
  upload: UploadCloud,
  calendar: CalendarRange,
  grid: Table2,
  users: UsersRound,
  user: UserRound,
  trocas: ArrowLeftRight,
  admin: ShieldCheck,
  plantao: Radio,
  notas: ClipboardList,
  recados: MessageSquareText,
  uso: ChartNoAxesColumn,
};

interface AppFrameProps {
  produto: 'dashboard' | 'app';
  usuario: Usuario;
  competencia: string;
  itens: ItemNavegacao[];
  ativo: string;
  onNavegar: (id: string) => void;
  onSair: () => void;
  produtoHref?: string;
  /** VERSAO-DASHBOARD-1 — "Dashboard 1.5.0" no rodapé do menu (opcional; o title mostra data e commit). */
  versaoTexto?: string;
  versaoDetalhe?: string;
  acoesTopo?: ReactNode;
  /**
   * Fase ESCALAS-UX-2A.1 — slot opcional para o cluster "Escala atual /
   * Competência / Status" (`docs/spec/REDESIGN_WORKSPACE_ESCALAS.md`
   * § 10/§ 31). AppFrame continua genérico — nunca importa
   * `ContextoEscalaAtivo`/`GrupoPlantao`/`Equipe`; quem monta o conteúdo é
   * sempre o chamador. Quando ausente, cai no `.competence-control`
   * estático de sempre (usado hoje por `apps/app`, inalterado).
   */
  contextoEscala?: ReactNode;
  /**
   * FASE-APP-UX-OPERACOES-MOBILE-1 — botão de Perfil no canto direito do
   * topo (avatar circular com iniciais), junto dos demais botões de
   * `acoesTopo`/tema. Substitui, no mobile, o acesso a Perfil que saiu da
   * `.bottom-nav` (ver `ItemNavegacao.apenasDesktop`). Opcional: quando
   * ausente, nenhum botão extra aparece (comportamento de sempre).
   */
  perfil?: {
    iniciais: string;
    ativo: boolean;
    onAbrir: () => void;
  };
  children: ReactNode;
}

export function AppFrame({
  produto,
  usuario,
  competencia,
  itens,
  ativo,
  onNavegar,
  onSair,
  produtoHref,
  versaoTexto,
  versaoDetalhe,
  acoesTopo,
  contextoEscala,
  perfil,
  children,
}: AppFrameProps) {
  const [recolhida, setRecolhida] = useState(false);
  const [mobileAberta, setMobileAberta] = useState(false);
  const [contaAberta, setContaAberta] = useState(false);
  const menuContaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!contaAberta) {
      return undefined;
    }

    function fecharAoClicarFora(evento: PointerEvent) {
      if (!menuContaRef.current?.contains(evento.target as Node)) {
        setContaAberta(false);
      }
    }

    function fecharComEscape(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        setContaAberta(false);
      }
    }

    document.addEventListener('pointerdown', fecharAoClicarFora);
    document.addEventListener('keydown', fecharComEscape);
    return () => {
      document.removeEventListener('pointerdown', fecharAoClicarFora);
      document.removeEventListener('keydown', fecharComEscape);
    };
  }, [contaAberta]);

  return (
    <div className={`app-shell product-${produto} ${recolhida ? 'sidebar-collapsed' : ''}`}>
      <aside className={`sidebar ${mobileAberta ? 'mobile-open' : ''}`}>
        <div className="brand-row">
          <BrandMark className="brand-mark" />
          {!recolhida && (
            <div>
              <strong>Escala ICI</strong>
              <span>{produto === 'dashboard' ? 'Gestão de escalas' : 'Minha jornada'}</span>
            </div>
          )}
          <button
            className="icon-button sidebar-mobile-close"
            type="button"
            onClick={() => setMobileAberta(false)}
            aria-label="Fechar menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Navegação principal">
          {itens.map((item) => {
            const Icone = ICONES[item.icone];
            return (
              <button
                key={item.id}
                className={ativo === item.id ? 'active' : ''}
                type="button"
                onClick={() => {
                  onNavegar(item.id);
                  setMobileAberta(false);
                }}
                title={recolhida ? item.rotulo : undefined}
                aria-current={ativo === item.id ? 'page' : undefined}
              >
                <Icone size={19} />
                {!recolhida && <span>{item.rotulo}</span>}
                {item.contador ? <i className="nav-contador" aria-label={`${item.contador} novos`}>{item.contador > 9 ? '9+' : item.contador}</i> : null}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          {!recolhida && (
            <div className="system-status">
              <span className="status-dot" />
              <div>
                <strong>Sistema operacional</strong>
                <small>Dados protegidos pelas regras</small>
              </div>
            </div>
          )}
          {!recolhida && versaoTexto && (
            <small className="sidebar-versao" title={versaoDetalhe || undefined}>{versaoTexto}</small>
          )}
          <button
            className="collapse-button"
            type="button"
            onClick={() => setRecolhida((valor) => !valor)}
            aria-label={recolhida ? 'Expandir menu' : 'Recolher menu'}
          >
            {recolhida ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            {!recolhida && <span>Recolher menu</span>}
          </button>
        </div>
      </aside>

      <div className="page-column">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            type="button"
            onClick={() => setMobileAberta(true)}
            aria-label="Abrir menu"
          >
            <Menu size={20} />
          </button>
          {produto === 'app' && (
            <div className="mobile-app-brand">
              <BrandMark className="brand-mark" />
              <strong>Escala ICI</strong>
            </div>
          )}
          {contextoEscala ?? (
            <div className="competence-control">
              <span>Competência</span>
              <strong><CalendarDays size={16} /> {competencia}</strong>
            </div>
          )}
          <div className="topbar-actions">
            {acoesTopo}
            <ThemeToggle />
            {perfil && (
              <button
                className={`icon-button profile-header-button ${perfil.ativo ? 'active' : ''}`}
                type="button"
                onClick={perfil.onAbrir}
                aria-label="Abrir perfil"
                aria-current={perfil.ativo ? 'page' : undefined}
              >
                <span className="profile-header-avatar">{perfil.iniciais}</span>
              </button>
            )}
            {produto === 'dashboard' && (
              <a
                className="product-link"
                href={produtoHref ?? '/app'}
              >
                Abrir app
              </a>
            )}
            <div className="user-menu" ref={menuContaRef}>
              <span className="avatar">{usuario.nome.split(' ').map((parte) => parte[0]).slice(0, 2).join('')}</span>
              <div className="user-identity">
                <strong>{usuario.nome}</strong>
                <small>{rotuloCargoExibicao(usuario)}</small>
              </div>
              <button
                className={`account-menu-trigger ${contaAberta ? 'open' : ''}`}
                type="button"
                onClick={() => setContaAberta((aberta) => !aberta)}
                aria-label="Abrir menu da conta"
                aria-haspopup="menu"
                aria-expanded={contaAberta}
              >
                <ChevronDown size={17} />
              </button>
              {contaAberta && (
                <div className="account-popover" role="menu" aria-label="Menu da conta">
                  <div className="account-popover-identity">
                    <span className="avatar">{usuario.nome.split(' ').map((parte) => parte[0]).slice(0, 2).join('')}</span>
                    <div>
                      <strong>{usuario.nome}</strong>
                      <small>{rotuloCargoExibicao(usuario)}</small>
                    </div>
                  </div>
                  <button
                    className="account-logout"
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setContaAberta(false);
                      onSair();
                    }}
                  >
                    <LogOut size={17} />
                    <span>Sair</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="workspace">{children}</main>
      </div>
      {produto === 'app' && (
        <nav className="bottom-nav" aria-label="Navegação principal do aplicativo">
          {itens.filter((item) => !item.apenasDesktop).map((item) => {
            const Icone = ICONES[item.icone];
            return (
              <button
                key={item.id}
                type="button"
                className={ativo === item.id ? 'active' : ''}
                onClick={() => onNavegar(item.id)}
                aria-current={ativo === item.id ? 'page' : undefined}
              >
                <Icone size={20} />
                <span>{item.rotulo}</span>
                {item.contador ? <i className="nav-contador" aria-label={`${item.contador} novos`}>{item.contador > 9 ? '9+' : item.contador}</i> : null}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
