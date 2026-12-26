import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import Shell from './components/Shell.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import { Privacidade, Termos } from './pages/Legal.jsx';

// A landing fica em um arquivo separado: as animações não pesam no aplicativo.
const Landing = lazy(() => import('./landing/Landing.jsx'));

// As telas do aplicativo vêm todas juntas, num segundo arquivo. Ele começa a baixar sozinho, com o navegador
// parado, assim que a pessoa está no login, no cadastro ou já entrou; ao navegar, já está pronto.
export const carregarTelas = () => import('./pages/telas.js');
// Quem abre direto uma tela do aplicativo (ex.: /hoje) já começa a baixá-las junto com a conferência da sessão.
const PUBLICAS = ['/', '/login', '/cadastro', '/privacidade', '/termos'];
if (typeof window !== 'undefined' && !PUBLICAS.includes(window.location.pathname)) carregarTelas().catch(() => {});
const tela = (nome) => lazy(() => carregarTelas().then((m) => ({ default: m[nome] })));
function adiantarTelas() {
  const quando = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
  quando(() => { carregarTelas().catch(() => {}); });
}

function RequireAuth({ children }) {
  const { user, status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <p className="loading">Carregando…</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function PublicOnly({ children }) {
  const { user, status } = useAuth();
  useEffect(adiantarTelas, []);
  if (status === 'loading') return <p className="loading">Carregando…</p>;
  return user ? <Navigate to="/hoje" replace /> : children;
}

function Home() {
  const { user } = useAuth();
  if (user) return <Navigate to="/hoje" replace />;
  return <Suspense fallback={<div className="lp-wait" />}><Landing /></Suspense>;
}

export const PAGES = {
  today: tela('Today'),
  plan: tela('Plan'),
  week: tela('Week'),
  repeats: tela('Repeats'),
  progress: tela('Progress'),
  settings: tela('Settings'),
  focus: tela('Focus'),
  studies: tela('Studies'),
  weekReview: tela('WeekReview'),
};

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
          <Route path="/cadastro" element={<PublicOnly><Register /></PublicOnly>} />
          <Route path="/privacidade" element={<Privacidade />} />
          <Route path="/termos" element={<Termos />} />
          <Route element={<RequireAuth><Shell /></RequireAuth>}>
            <Route path="hoje" element={<PAGES.today />} />
            <Route path="planejar" element={<PAGES.plan />} />
            <Route path="semana" element={<PAGES.week />} />
            <Route path="repeticoes" element={<PAGES.repeats />} />
            <Route path="estudos" element={<PAGES.studies />} />
            <Route path="foco" element={<PAGES.focus />} />
            <Route path="foco/:id" element={<PAGES.focus />} />
            <Route path="revisao-semana" element={<PAGES.weekReview />} />
            <Route path="progresso" element={<PAGES.progress />} />
            <Route path="configuracoes" element={<PAGES.settings />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ThemeProvider>
    </AuthProvider>
  );
}
