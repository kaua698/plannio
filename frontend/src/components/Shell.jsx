import { Suspense, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bone, Skeleton, SkeletonRows } from './Skeleton.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import Icon from './Icon.jsx';

const AREAS = [
  ['/hoje', 'Hoje', 'hoje'],
  ['/planejar', 'Planejar', 'planejar'],
  ['/semana', 'Semana', 'semana'],
  ['/repeticoes', 'Repetições', 'repeticoes'],
  ['/estudos', 'Estudos', 'estudos'],
  ['/foco', 'Foco', 'foco'],
  ['/progresso', 'Progresso', 'progresso'],
  ['/configuracoes', 'Configurações', 'configuracoes'],
];

// Troca de tela com a transição nativa do navegador. Sem suporte, ou com movimento reduzido, troca direto.
function trocarComTransicao(navigate, to) {
  return (e) => {
    const semSuporte = typeof document.startViewTransition !== 'function';
    const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (semSuporte || reduzido || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    document.startViewTransition(() => flushSync(() => navigate(to)));
  };
}

export default function Shell() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const sair = async () => { await logout(); navigate('/login'); };

  useEffect(() => { setOpen(false); }, [location.pathname]);

  return (
    <div className="app">
      <aside className={open ? 'side aberto' : 'side'}>
        <div className="side-top">
          <div className="logo">Plannio</div>
          <button type="button" className="menu-btn" aria-label="Menu" aria-expanded={open} aria-controls="menu-principal" onClick={() => setOpen((v) => !v)}>
            <Icon name="menu" />
          </button>
        </div>
        <nav id="menu-principal" aria-label="Principal" className={open ? 'nav open' : 'nav'}>
          {AREAS.map(([to, label, icon]) => (
            <NavLink key={to} to={to} className="nav-link" onClick={trocarComTransicao(navigate, to)}>
              <Icon name={icon} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        {user && (
          <div className="side-me">
            <span className="avatar small" aria-hidden="true">{user.name.trim().charAt(0).toUpperCase()}</span>
            <span className="side-me-nome">{user.name}</span>
            <button type="button" className="ghost small" onClick={sair}>Sair</button>
          </div>
        )}
      </aside>
      <main className="main"><Suspense fallback={<Skeleton label="Carregando a tela"><Bone w="30%" h={22} /><SkeletonRows rows={4} /></Skeleton>}><Outlet /></Suspense></main>
    </div>
  );
}
