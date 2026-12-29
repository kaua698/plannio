import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { notifyChanged } from '../lib/useNow.js';
import { formatRange, nowLocal } from '../lib/time.js';
import Ring from '../components/Ring.jsx';
import { currentActivity, nextActivity } from '../components/NowCard.jsx';

const MODOS = [['25', '25 min'], ['50', '50 min'], ['fim', 'Até o fim']];
const doisDigitos = (n) => String(n).padStart(2, '0');
const relogio = (s) => `${doisDigitos(Math.floor(s / 60))}:${doisDigitos(s % 60)}`;
const chaveSessoes = (date) => `plannio:foco:${date}`;
const lerSessoes = (date) => { try { return Number(localStorage.getItem(chaveSessoes(date))) || 0; } catch { return 0; } };
const somarSessao = (date) => { try { localStorage.setItem(chaveSessoes(date), String(lerSessoes(date) + 1)); } catch { /* sem armazenamento: só não conta */ } };

// Foco: uma área própria com o cronômetro de uma atividade de hoje. Ao terminar, grava sozinho o início e o término reais.
export default function Focus() {
  const { id: idDaRota } = useParams();
  const navigate = useNavigate();
  const [hoje, setHoje] = useState(null);
  const [a, setA] = useState(null);
  const [erro, setErro] = useState('');
  const [modo, setModo] = useState('25');
  const [total, setTotal] = useState(25 * 60);
  const [restante, setRestante] = useState(25 * 60);
  const [fimEm, setFimEm] = useState(null);
  const [inicio, setInicio] = useState(null);
  const [perguntando, setPerguntando] = useState(false);
  const relogioRef = useRef(null);

  // Sem atividade na rota, escolhe a de agora (ou a próxima) entre as de hoje.
  useEffect(() => {
    const { date, minutes } = nowLocal();
    api('/activities', { query: { from: date, to: date, nowDate: date } }).then((lista) => {
      const abertas = lista.filter((x) => x.startMinutes != null && x.status !== 'DONE');
      setHoje(abertas);
      if (!idDaRota) setA(currentActivity(abertas, minutes) || nextActivity(abertas, minutes) || abertas[0] || null);
    }).catch((e) => setErro(e.message));
  }, [idDaRota]);
  useEffect(() => {
    if (idDaRota) api(`/activities/${idDaRota}`).then(setA).catch((e) => setErro(e.message));
  }, [idDaRota]);
  const id = a?.id;
  // Outra atividade, outra sessão: o tempo de uma não pode ir para a outra.
  const trocar = (novo) => {
    setInicio(null); setPerguntando(false); setModo('25'); setTotal(25 * 60); setRestante(25 * 60);
    navigate(`/foco/${novo}`);
  };

  // Enquanto roda, o tempo que falta vem do relógio do sistema, então não atrasa se a aba ficar em segundo plano.
  useEffect(() => {
    if (!fimEm) return undefined;
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((fimEm - Date.now()) / 1000));
      setRestante(s);
      if (s === 0) { setFimEm(null); setPerguntando(true); }
    }, 250);
    return () => clearInterval(t);
  }, [fimEm]);

  const rodando = Boolean(fimEm);
  const escolher = (m) => {
    if (fimEm) return;
    const agora = nowLocal().minutes;
    const s = m === 'fim' ? Math.max(5, (a ? a.endMinutes - agora : 25)) * 60 : Number(m) * 60;
    setModo(m); setTotal(s); setRestante(s);
  };
  const comecar = () => {
    if (inicio == null) setInicio(nowLocal());
    setFimEm(Date.now() + restante * 1000);
  };
  const pausar = () => { setFimEm(null); };
  const terminar = () => { setFimEm(null); setPerguntando(true); };
  const registrar = async (status) => {
    const agora = nowLocal();
    const { date, minutes: comeco } = inicio ?? agora;
    // Passou da meia-noite: a atividade é do dia em que começou, então termina no fim dele.
    const fim = agora.date === date ? agora.minutes : 1440;
    try {
      await api(`/activities/${id}/status`, { method: 'POST', body: { status, actualStart: comeco, actualEnd: Math.max(comeco + 1, fim) } });
      somarSessao(date);
      notifyChanged();
      navigate('/hoje');
    } catch (e) { setErro(Object.values(e.fields || {})[0] || e.message); }
  };
  const etapa = async (s) => {
    setA((x) => ({ ...x, steps: x.steps.map((y) => (y.id === s.id ? { ...y, done: !s.done } : y)) }));
    try { await api(`/activities/${id}/steps/${s.id}`, { method: 'PATCH', body: { done: !s.done } }); } catch (e) {
      setA((x) => ({ ...x, steps: x.steps.map((y) => (y.id === s.id ? { ...y, done: s.done } : y)) }));
      setErro(e.message);
    }
  };

  const sessoes = lerSessoes(nowLocal().date);
  const feitas = a ? a.steps.filter((s) => s.done).length : 0;
  return (
    <main className="foco">
      <header className="foco-topo">
        <div><small className="soft">Foco</small>
          {hoje && hoje.length > 0 && (
            <label className="foco-escolha">Atividade
              <select value={a?.id || ''} disabled={rodando} onChange={(e) => trocar(e.target.value)}>
                {a && !hoje.some((x) => x.id === a.id) && <option value={a.id}>{a.name}</option>}
                {hoje.map((x) => <option key={x.id} value={x.id}>{formatRange(x.startMinutes, x.endMinutes)} · {x.name}</option>)}
              </select>
            </label>
          )}
        </div>
        <div className="foco-modos" role="group" aria-label="Tempo da sessão">
          {MODOS.map(([m, rotulo]) => (
            <button key={m} type="button" className={modo === m ? 'on' : ''} aria-pressed={modo === m} disabled={rodando} onClick={() => escolher(m)}>{rotulo}</button>
          ))}
        </div>
      </header>
      {erro && <p className="error" role="alert">{erro}</p>}
      {!a && !erro && hoje === null && <p className="soft" role="status">Carregando…</p>}
      {!a && !erro && hoje && hoje.length === 0 && <div className="vazio"><b>Nada para focar hoje</b><p>Tudo de hoje já foi feito, ou nada foi planejado.</p></div>}
      {a && (
        <>
          <div className="foco-titulo">
            <span className="soft">{a.category?.name ? `${a.category.name} · ` : ''}{formatRange(a.startMinutes, a.endMinutes)}</span>
            <h1>{a.name}</h1>
          </div>
          <Ring fracao={total ? restante / total : 0} size={300} espessura={14}>
            <b ref={relogioRef} className="foco-relogio" role="timer" aria-live="off">{relogio(restante)}</b>
            <span className="soft">{perguntando ? 'sessão encerrada' : rodando ? 'focando' : 'pausado'}</span>
          </Ring>
          {!perguntando ? (
            <div className="foco-acoes">
              <button type="button" className="btn grande" onClick={rodando ? pausar : comecar}>{rodando ? 'Pausar' : 'Começar'}</button>
              <button type="button" className="ghost grande" onClick={terminar}>Terminar agora</button>
            </div>
          ) : (
            <section className="foco-fim" aria-label="Como foi?">
              <h2>Como foi?</h2>
              <div className="foco-acoes">
                <button type="button" className="btn grande" onClick={() => registrar('DONE')}>Concluída</button>
                <button type="button" className="ghost grande" onClick={() => registrar('PARTIAL')}>Parcial</button>
                <button type="button" className="ghost grande" onClick={() => registrar('POSTPONED')}>Adiar</button>
              </div>
              <p className="soft small-text">O Plannio grava o início e o término reais desta sessão.</p>
            </section>
          )}
          <div className="foco-cards">
            {a.steps.length > 0 && (
              <section className="card" aria-label="Etapas">
                <h2>Etapas · {feitas} de {a.steps.length}</h2>
                {a.steps.map((s) => (
                  <label key={s.id} className={`step${s.done ? ' feita' : ''}`}>
                    <input type="checkbox" checked={s.done} onChange={() => etapa(s)} /><span>{s.text}</span>
                  </label>
                ))}
              </section>
            )}
            <section className="card" aria-label="Sessões de hoje">
              <h2>Sessões de foco hoje</h2>
              <div className="foco-sessoes" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={i < sessoes ? 'on' : ''} />)}</div>
              <p className="soft small-text">{sessoes ? `${sessoes} ${sessoes === 1 ? 'sessão' : 'sessões'} hoje.` : 'Nenhuma sessão ainda hoje.'} Depois de 4, faça uma pausa maior.</p>
            </section>
          </div>
        </>
      )}
    </main>
  );
}
