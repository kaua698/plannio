import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useNow, notifyChanged } from '../lib/useNow.js';
import { addDays, mondayOf, rangeLabel } from '../lib/dates.js';
import WeekDays from '../components/WeekDays.jsx';
import { Skeleton, Bone } from '../components/Skeleton.jsx';
import { DIALOGS } from '../components/dialogs.js';

export default function Week() {
  const now = useNow();
  const [weekStart, setWeekStart] = useState(mondayOf(now.date));
  const [acts, setActs] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [byDay, setByDay] = useState([]);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null);
  const end = addDays(weekStart, 6);

  const pedido = useRef(0);
  const load = useCallback(async () => {
    const vez = ++pedido.current;
    try {
      const [a, p] = await Promise.all([
        api('/activities', { query: { from: weekStart, to: end, nowDate: now.date } }),
        api('/progress', { query: { weekStart, today: now.date, minutes: now.minutes } }),
      ]);
      if (vez !== pedido.current) return;
      setActs(a);
      setByDay(p.byDay);
      setError('');
      setLoaded(true);
    } catch (e) { setError(e.message); }
  }, [weekStart, now.date]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    window.addEventListener('plannio:changed', load);
    return () => window.removeEventListener('plannio:changed', load);
  }, [load]);

  const Dialog = dialog && DIALOGS[dialog.type];
  return (
    <section>
      <div className="head">
        <div><small>Semana</small><h1>{rangeLabel(weekStart, end)}</h1></div>
        <div className="row-gap">
          <button type="button" className="ghost" onClick={() => setWeekStart(addDays(weekStart, -7))}>Anterior</button>
          <button type="button" className="ghost" onClick={() => setWeekStart(addDays(weekStart, 7))}>Próxima</button>
          <Link className="ghost" to="/revisao-semana">Revisar a semana</Link>
          <Link className="btn" to="/planejar">Planejar um dia</Link>
        </div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <section className="card week-card" aria-label="Semana">
        <WeekDays weekStart={weekStart} activities={acts} byDay={byDay} today={now.date}
          onOpen={(a) => DIALOGS.activity && setDialog({ type: 'activity', activity: a })} />
        {!loaded && (
          <Skeleton label="Carregando a semana" className="skel-semana">
            {[0, 1, 2].flatMap((l) => [<span key={`h${l}`} className="skel skel-hora" />, ...[0, 1, 2, 3, 4, 5, 6].map((d) => <Bone key={`${l}-${d}`} h={52} r={4} />)])}
          </Skeleton>
        )}
        {loaded && !acts.some((a) => a.startMinutes != null) && (
          <div className="vazio week-vazio">
            <b>Nenhuma atividade nesta semana</b>
            <p>O que você planejar aparece aqui, no dia escolhido.</p>
          </div>
        )}
      </section>
      {Dialog && <Dialog {...dialog} date={now.date} now={now} onClose={() => setDialog(null)} onChanged={notifyChanged} />}
    </section>
  );
}
