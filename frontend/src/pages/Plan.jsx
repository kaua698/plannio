import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../services/api.js';
import { useNow, notifyChanged } from '../lib/useNow.js';
import { addDays, dayOfMonth, mondayOf, weekdayLong, weekdayShort } from '../lib/dates.js';
import { formatDuration, formatRange } from '../lib/time.js';
import { categoryStyle } from '../lib/categories.js';
import { shortRuleText } from '../lib/rules.js';
import ActivityForm from '../components/ActivityForm.jsx';
import { Skeleton, SkeletonRows } from '../components/Skeleton.jsx';
import DaySummary from '../components/DaySummary.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export default function Plan() {
  const now = useNow();
  const { user } = useAuth();
  const location = useLocation();
  const [date, setDate] = useState(location.state?.date || addDays(now.date, 1));
  // A lista guarda o dia a que pertence: ao trocar de dia, a do dia anterior some na hora, sem dar para clicar nela.
  const [dados, setDados] = useState({ date: null, acts: [] });
  const diaAtual = useRef(date);
  diaAtual.current = date;
  const loaded = dados.date === date;
  const acts = loaded ? dados.acts : [];
  const [semData, setSemData] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [categories, setCategories] = useState([]);
  const [editing, setEditing] = useState(() => (location.state?.item
    ? { trazida: true, initial: location.state.item.startMinutes != null ? location.state.item
      : { ...location.state.item, startMinutes: 480, endMinutes: 480 + (location.state.item.estimatedMinutes || 30) } }
    : null));
  const [message, setMessage] = useState('');
  const [copyOpen, setCopyOpen] = useState(false);
  const week = mondayOf(date);
  const [carga, setCarga] = useState({});
  const [atrasada, setAtrasada] = useState(null);

  const load = useCallback(async () => {
    const [a, r, c, s] = await Promise.all([
      api('/activities', { query: { from: date, to: date, nowDate: now.date } }), api('/routines'), api('/categories'), api('/activities/undated'),
    ]);
    if (diaAtual.current !== date) return;
    setDados({ date, acts: a });
    setRoutines(r);
    setCategories(c);
    setSemData(s);
  }, [date, now.date]);
  useEffect(() => { load().catch((e) => setMessage(e.message)); }, [load]);
  // Carga de cada dia da semana (minutos planejados) e a categoria mais atrasada na meta da semana.
  useEffect(() => {
    let vivo = true;
    Promise.all([
      api('/activities', { query: { from: week, to: addDays(week, 6), nowDate: now.date } }),
      api('/progress', { query: { weekStart: week, today: now.date, minutes: now.minutes } }),
    ]).then(([semana, prog]) => {
      if (!vivo) return;
      const porDia = {};
      for (const a of semana) if (a.startMinutes != null) porDia[a.date] = (porDia[a.date] || 0) + (a.endMinutes - a.startMinutes);
      setCarga(porDia);
      const metas = prog.byCategory.filter((c) => c.goalMinutes && c.plannedMinutes < c.goalMinutes)
        .map((c) => ({ id: c.id, label: c.label, faltam: c.goalMinutes - c.plannedMinutes })).sort((x, y) => y.faltam - x.faltam);
      setAtrasada(metas[0] || null);
    }).catch(() => {});
    return () => { vivo = false; };
  }, [week, now.date, dados]); // eslint-disable-line react-hooks/exhaustive-deps

  const saved = () => { setEditing(null); notifyChanged(); load(); };
  const routineOf = (a) => routines.find((r) => r.id === a.routineId);

  // Atividade trazida de outra tela continua aberta: trocar o dia é justamente mudar a data dela.
  const irPara = (d) => { setDate(d); setEditing((e) => (e?.trazida ? e : null)); };
  // O formulário precisa conhecer a repetição ao abrir, para perguntar se a mudança vale só para um dia.
  const pronto = editing && (!editing.initial?.routineId || dados.date);

  const novo = () => setEditing({ initial: {} });

  return (
    <section>
      <div className="head">
        <div><small>Escolha o dia e preencha os horários</small><h1>Planejar</h1></div>
        <button type="button" className="ghost" disabled={date < now.date} title={date < now.date ? 'Só dá para copiar para hoje ou dias futuros.' : undefined} onClick={() => setCopyOpen(true)}>Copiar de outro dia</button>
      </div>
      <div className="days-bar">
        <button type="button" className="ghost small" aria-label="Semana anterior" onClick={() => irPara(addDays(date, -7))}>‹</button>
        <div className="dias">
          {Array.from({ length: 7 }, (_, i) => addDays(week, i)).map((d) => (
            <button key={d} type="button" className={`dia${d === date ? ' on' : ''}`} aria-pressed={d === date} onClick={() => irPara(d)}>
              {weekdayShort(d)} <b>{dayOfMonth(d)}</b>
              <span className="dia-carga" aria-hidden="true"><i style={{ width: `${Math.min(100, Math.round(((carga[d] || 0) / 960) * 100))}%` }} /></span>
            </button>
          ))}
        </div>
        <button type="button" className="ghost small" aria-label="Próxima semana" onClick={() => irPara(addDays(date, 7))}>›</button>
      </div>
      {message && <p className="notice" role="status">{message}</p>}
      {semData.length > 0 && (
        <section className="card sem-data" aria-label="Atividades sem data">
          <h2>Sem data</h2>
          <p className="soft">Escolha o dia acima e clique em Definir horário.</p>
          <ul className="plain-list">
            {semData.map((a) => (
              <li key={a.id} className="item">
                <span><b>{a.name}</b><small>{[a.category?.name, formatDuration(a.estimatedMinutes || 30)].filter(Boolean).join(' · ')}</small></span>
                <button type="button" className="ghost small" aria-label={`Definir horário de ${a.name}`} onClick={() => setEditing({ initial: a })}>Definir horário</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="plan-grid">
        <section className="card" aria-label="Dia escolhido">
          <div className="plan-day-head">
            <h2>{weekdayLong(date)}</h2>
            {acts.length > 0 && !editing && <button type="button" className="ghost small" onClick={novo}>Adicionar horário</button>}
          </div>
          {!loaded && <Skeleton label="Carregando o dia"><SkeletonRows rows={4} /></Skeleton>}
          {loaded && acts.length === 0 && (
            <div className="vazio">
              <b>Nenhum horário neste dia</b>
              <p>Escolha o início, o término e o que vai fazer.</p>
              {!editing && <button type="button" className="btn" onClick={novo}>Adicionar horário</button>}
            </div>
          )}
          {acts.length > 0 && (
            <ul key={date} className="day-list plan-list">
              {acts.map((a, i) => (
                <li key={a.id} className="ag" style={{ '--i': i }}>
                  <span className="t">{formatRange(a.startMinutes, a.endMinutes)}</span>
                  <button type="button" className={`ln ln-open-row${editing?.initial?.id === a.id ? ' agora' : ''}`} style={categoryStyle(a.category?.color)}
                    onClick={() => setEditing({ initial: a, routine: routineOf(a) })}>
                    <b>{a.name}</b>
                    <small>{[a.routineId && a.exceptionKind !== 'DETACHED' && routineOf(a) ? `↻ ${shortRuleText(routineOf(a))}` : '', a.isFixed ? 'Fixo' : ''].filter(Boolean).join(' · ')}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        {pronto ? (
          <ActivityForm key={`${editing.trazida ? 'trazida' : date}-${editing.initial?.id || `novo-${editing.initial?.startMinutes ?? ''}`}`} date={date} initial={editing.initial} routine={editing.routine || routineOf(editing.initial || {})}
            categories={categories} now={now} onSaved={saved} onCancel={() => setEditing(null)} />
        ) : !editing && loaded && (
          <DaySummary acts={acts} categories={categories} inicio={user?.planningStart ?? 360} fim={user?.planningEnd ?? 1380}
            atrasada={atrasada} podeUsar={date >= now.date} onUsar={(initial) => setEditing({ initial })} />
        )}
      </div>
      {copyOpen && (
        <CopyDialog date={date} now={now} onClose={() => setCopyOpen(false)} onDone={(r) => {
          setCopyOpen(false);
          setMessage(`${plural(r.copied, 'copiada', 'copiadas')}.${r.skipped ? ` ${r.skipped} ${r.skipped === 1 ? 'ficou' : 'ficaram'} de fora porque o horário já estava ocupado.` : ''}`);
          notifyChanged();
          load();
        }} />
      )}
    </section>
  );
}

function CopyDialog({ date, now, onClose, onDone }) {
  const ref = useRef(null);
  const [from, setFrom] = useState(addDays(date, -1));
  const [error, setError] = useState('');
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal(); }, []);
  const copy = async () => {
    try { onDone(await api(`/days/${date}/copy`, { method: 'POST', body: { fromDate: from, now } })); } catch (e) { setError(e.message); }
  };
  return (
    <dialog ref={ref} className="dlg" aria-labelledby="copy-title" onClose={onClose}>
      <h2 id="copy-title">Copiar de outro dia</h2>
      <p className="dlg-text">As atividades entram em {weekdayLong(date)} como avulsas.</p>
      <label className="f">Copiar as atividades de<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="foot"><span /><div className="row-gap"><button type="button" className="ghost" onClick={onClose}>Cancelar</button><button type="button" className="btn" onClick={copy}>Copiar</button></div></div>
    </dialog>
  );
}
