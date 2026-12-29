import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useNow, notifyChanged } from '../lib/useNow.js';
import { longDate, mondayOf, weekday, weekdayName } from '../lib/dates.js';
import { formatDuration, formatMinutes } from '../lib/time.js';
import NowCard from '../components/NowCard.jsx';
import DayList from '../components/DayList.jsx';
import StreakCard from '../components/StreakCard.jsx';
import DayStrip from '../components/DayStrip.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { DIALOGS } from '../components/dialogs.js';
import { Skeleton, SkeletonRows, Bone } from '../components/Skeleton.jsx';
import { ChainsCard, PrioritiesCard, ReviewsCard, WeekReviewCard } from '../components/TodayCards.jsx';

export default function Today() {
  const now = useNow();
  const { user } = useAuth();
  const [day, setDay] = useState([]);
  const [streak, setStreak] = useState(null);
  const [goals, setGoals] = useState([]);
  const [week, setWeek] = useState([]);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [note, setNote] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [chains, setChains] = useState([]);

  const pedido = useRef(0);
  const load = useCallback(async () => {
    const vez = ++pedido.current;
    try {
      const [acts, st, prog, nota, estudos, seqs] = await Promise.all([
        api('/activities', { query: { from: now.date, to: now.date, nowDate: now.date } }),
        api('/streak', { query: { today: now.date } }),
        api('/progress', { query: { weekStart: mondayOf(now.date), today: now.date, minutes: now.minutes } }),
        api(`/days/${now.date}/note`),
        api('/studies', { query: { today: now.date } }),
        api('/chains', { query: { today: now.date } }),
      ]);
      if (vez !== pedido.current) return;
      setNote(nota);
      setReviews(estudos.due);
      setChains(seqs);
      setDay(acts);
      setStreak(st);
      setGoals(prog.byCategory.filter((c) => c.goalMinutes));
      setWeek(prog.byDay);
      setLoaded(true);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [now.date]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    window.addEventListener('plannio:changed', load);
    return () => window.removeEventListener('plannio:changed', load);
  }, [load]);

  // Marca na tela na hora; se o servidor recusar, a lista volta ao que estava salvo.
  const toggle = async (a) => {
    const status = a.status === 'DONE' ? 'PENDING' : 'DONE';
    setDay((list) => list.map((x) => (x.id === a.id ? { ...x, status } : x)));
    try {
      await api(`/activities/${a.id}/status`, { method: 'POST', body: { status } });
      notifyChanged();
    } catch (e) {
      await load();
      setError(e.message);
    }
  };
  // Etapas e "Concluir" também aparecem na hora; se falhar, a tela volta ao que está salvo.
  const otimista = async (muda, chamada) => {
    setDay(muda);
    try { await chamada(); notifyChanged(); } catch (e) { await load(); setError(e.message); }
  };
  const toggleStep = (a, s) => otimista(
    (list) => list.map((x) => (x.id === a.id ? { ...x, steps: x.steps.map((y) => (y.id === s.id ? { ...y, done: !s.done } : y)) } : x)),
    () => api(`/activities/${a.id}/steps/${s.id}`, { method: 'PATCH', body: { done: !s.done } }),
  );
  const done = (a) => otimista(
    (list) => list.map((x) => (x.id === a.id ? { ...x, status: 'DONE' } : x)),
    () => api(`/activities/${a.id}/status`, { method: 'POST', body: { status: 'DONE' } }),
  );

  // Revisão respondida sai da lista na hora; a sequência marca na hora. Se falhar, recarrega e mostra o motivo.
  const responder = async (r, result) => {
    setReviews((l) => l.filter((x) => x.id !== r.id));
    try { await api(`/reviews/${r.id}`, { method: 'POST', body: { result, today: now.date } }); notifyChanged(); } catch (e) { await load(); setError(e.message); }
  };
  const marcarSequencia = async (c) => {
    setChains((l) => l.map((x) => (x.id === c.id ? { ...x, doneToday: !c.doneToday } : x)));
    try { await api(`/chains/${c.id}/log`, { method: 'POST', body: { date: now.date, done: !c.doneToday } }); } catch (e) { await load(); setError(e.message); }
  };
  const faltam = day.filter((a) => a.startMinutes != null && a.status !== 'DONE').length;
  const fimDeSemana = [0, 6].includes(weekday(now.date));

  const Dialog = dialog && DIALOGS[dialog.type];

  return (
    <section>
      <div className="head">
        <div>
          <small>{weekdayName(now.date)} · {formatMinutes(now.minutes)}</small>
          <h1>{longDate(now.date)}</h1>
          {loaded && day.length > 0 && <p className="soft resumo-dia">{faltam ? `Faltam ${faltam} de ${day.length} hoje.` : 'Tudo feito hoje.'}</p>}
        </div>
        <Link className="btn" to="/planejar" state={{ date: now.date }}>+ Nova atividade</Link>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!loaded && !error && (
        <Skeleton label="Carregando sua rotina">
          <div className="card skel-hero"><Bone w="22%" h={10} /><Bone w="52%" h={24} /><Bone w="30%" h={12} /></div>
          <Bone h={44} r={4} />
          <div className="today-grid">
            <div className="card"><Bone w="40%" h={16} /><div style={{ height: 12 }} /><SkeletonRows rows={5} /></div>
            <div className="card"><Bone w="50%" h={16} /><div style={{ height: 12 }} /><Bone h={60} r={4} /></div>
          </div>
        </Skeleton>
      )}
      {loaded && (
        <>
          <NowCard activities={day} minutes={now.minutes} onToggleStep={toggleStep} onDone={done} onReorganize={(a) => setDialog({ type: 'reorganize', activity: a })} />
          <DayStrip activities={day} minutes={now.minutes} start={user?.planningStart ?? 360} end={user?.planningEnd ?? 1380} />
          <div className="today-grid">
            <div className="grid">
              <section className="card" aria-label="Sua rotina de hoje">
                <div className="card-head"><h2>Sua rotina de hoje</h2><span className="soft small-text">Marque o que você fez</span></div>
                <DayList activities={day} minutes={now.minutes} onToggle={toggle} onOpen={(a) => setDialog({ type: 'activity', activity: a })} />
              </section>
              {(reviews.length > 0 || chains.length > 0) && (
                <div className="hoje-extras">
                  <ReviewsCard reviews={reviews} onAnswer={responder} />
                  <ChainsCard chains={chains} onToggle={marcarSequencia} />
                </div>
              )}
            </div>
            <div className="grid side-col">
              <PrioritiesCard note={note} activities={day} onPlan={() => setDialog({ type: 'ritual' })} onToggle={toggle} />
              <StreakCard streak={streak} week={week} today={now.date} />
              {goals.length > 0 && (
                <section className="card" aria-label="Esta semana">
                  <h2>Esta semana</h2>
                  {goals.map((g) => (
                    <div className="goal" key={g.id}>
                      <div className="goal-head"><b>{g.label}</b><span className="soft">{formatDuration(g.actualMinutes)} de {formatDuration(g.goalMinutes)}</span></div>
                      <div className="bar"><i style={{ width: `${Math.min(100, Math.round((g.actualMinutes / g.goalMinutes) * 100))}%` }} /></div>
                    </div>
                  ))}
                </section>
              )}
              {fimDeSemana && <WeekReviewCard />}
              <section className="card close-day">
                <span><b>Terminou por hoje?</b><br /><span className="soft">Marque o que faltou.</span></span>
                <button type="button" className="ghost small" onClick={() => setDialog({ type: 'closeDay', date: now.date })}>Fechar o dia</button>
              </section>
            </div>
          </div>
        </>
      )}
      {Dialog && <Dialog date={now.date} {...dialog} now={now} onClose={() => setDialog(null)} onChanged={notifyChanged} />}
    </section>
  );
}
