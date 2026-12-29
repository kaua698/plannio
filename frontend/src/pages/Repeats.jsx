import { LIMITS } from '@plannio/shared/core/validate';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { useNow, notifyChanged } from '../lib/useNow.js';
import { categoryStyle } from '../lib/categories.js';
import { formatMinutes, formatRange, parseTime } from '../lib/time.js';
import { ruleText, WEEKDAY_SHORT } from '../lib/rules.js';
import { Skeleton, Bone } from '../components/Skeleton.jsx';

// Ainda tem dias pela frente: não foi parada antes de hoje nem desde o próprio começo.
const active = (r, today) => (!r.cancelledFrom || (r.cancelledFrom > today && r.cancelledFrom > r.startDate))
  && (!r.endDate || r.endDate >= today);

function useModal() {
  const ref = useRef(null);
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal(); }, []);
  return ref;
}

function EditDialog({ routine, now, onClose, onSaved }) {
  const ref = useModal();
  const [f, setF] = useState({
    name: routine.name, start: formatMinutes(routine.startMinutes), end: formatMinutes(routine.endMinutes),
    frequency: routine.frequency,
    weekdays: routine.weekdays || [], fromDate: routine.startDate > now.date ? routine.startDate : now.date,
  });
  const [error, setError] = useState('');
  const [overlap, setOverlap] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const excluir = async () => {
    const fromDate = routine.startDate > now.date ? routine.startDate : now.date;
    try { await api(`/routines/${routine.id}/cancel`, { method: 'POST', body: { fromDate, now } }); onSaved(); } catch (e) { setError(e.message); }
  };
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  // A regra só vai no pedido se mudou: assim, mudar o nome não mexe nos dias nem no intervalo.
  const diasDe = (l) => [...(l || [])].sort().join();
  const mudouRegra = f.frequency !== routine.frequency || (f.frequency === 'SPECIFIC_DAYS' && diasDe(f.weekdays) !== diasDe(routine.weekdays));
  const save = async (allowOverlap = false) => {
    try {
      await api(`/routines/${routine.id}`, { method: 'PATCH', body: {
        fromDate: f.fromDate, name: f.name, startMinutes: parseTime(f.start), endMinutes: parseTime(f.end),
        ...(mudouRegra ? { frequency: f.frequency, weekdays: f.frequency === 'SPECIFIC_DAYS' ? f.weekdays : [], intervalValue: null, intervalUnit: null } : {}),
        now, allowOverlap,
      } });
      onSaved();
    } catch (e) {
      if (e.code === 'OVERLAP') { setOverlap(true); setError(e.message); } else setError(Object.values(e.fields || {})[0] || e.message);
    }
  };
  return (
    <dialog ref={ref} className="dlg" aria-labelledby="edit-routine-title" onClose={onClose}>
      <h2 id="edit-routine-title">Editar repetição</h2>
      <p className="dlg-text">Os dias anteriores à data escolhida continuam como estão.</p>
      <label className="f">Nome<input maxLength={LIMITS.name} value={f.name} onChange={set('name')} /></label>
      <div className="g2">
        <label className="f">Início<input type="time" value={f.start} onChange={set('start')} /></label>
        <label className="f">Término<input type="time" value={f.end} onChange={set('end')} /></label>
      </div>
      <fieldset className="f plain">
        <legend>Repetir</legend>
        <div className="chips">
          {[['DAILY', 'Todos os dias'], ['WEEKDAYS', 'Dias úteis'], ['SPECIFIC_DAYS', 'Escolher dias'],
            ...(routine.frequency === 'CUSTOM' ? [['CUSTOM', ruleText(routine)]] : [])].map(([v, l]) => (
            <label key={v} className={`rp${f.frequency === v ? ' on' : ''}`}><input type="radio" name="freq" checked={f.frequency === v} onChange={() => setF((s) => ({ ...s, frequency: v }))} />{l}</label>
          ))}
        </div>
        {f.frequency === 'SPECIFIC_DAYS' && (
          <div className="chips days">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <label key={d} className={`rp${f.weekdays.includes(d) ? ' on' : ''}`}>
                <input type="checkbox" checked={f.weekdays.includes(d)} onChange={() => setF((s) => ({ ...s, weekdays: s.weekdays.includes(d) ? s.weekdays.filter((x) => x !== d) : [...s.weekdays, d] }))} />
                {WEEKDAY_SHORT[d]}
              </label>
            ))}
          </div>
        )}
      </fieldset>
      <label className="f">A partir de<input type="date" min={now.date} value={f.fromDate} onChange={set('fromDate')} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      {excluindo && (
        <div className="notice perigo-aviso" role="alert">
          <p>Excluir {routine.name}? Ela some dos dias a partir de hoje. O que você já marcou fica no histórico.</p>
          <div className="row-gap">
            <button type="button" className="ghost small" onClick={() => setExcluindo(false)}>Não excluir</button>
            <button type="button" className="btn small perigo-btn" onClick={excluir}>Sim, excluir</button>
          </div>
        </div>
      )}
      <div className="foot">
        <button type="button" className="ghost perigo-link" onClick={() => setExcluindo(true)} disabled={excluindo}>Excluir repetição</button>
        <div className="row-gap">
          <button type="button" className="ghost" onClick={onClose}>Cancelar</button>
          {overlap && <button type="button" className="ghost" onClick={() => save(true)}>Manter assim</button>}
          <button type="button" className="btn" onClick={() => save()}>Salvar</button>
        </div>
      </div>
    </dialog>
  );
}

function StopDialog({ routine, now, onClose, onSaved }) {
  const ref = useModal();
  const [fromDate, setFromDate] = useState(now.date);
  const [error, setError] = useState('');
  const stop = async () => {
    try { await api(`/routines/${routine.id}/cancel`, { method: 'POST', body: { fromDate, now } }); onSaved(); } catch (e) { setError(e.message); }
  };
  return (
    <dialog ref={ref} className="dlg" aria-labelledby="stop-title" onClose={onClose}>
      <h2 id="stop-title">Parar de repetir</h2>
      <p className="dlg-text">{routine.name} deixa de aparecer a partir da data escolhida. O que você já marcou fica no histórico.</p>
      <label className="f">A partir de<input type="date" min={now.date} value={fromDate} onChange={(e) => setFromDate(e.target.value)} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="foot"><span /><div className="row-gap"><button type="button" className="ghost" onClick={onClose}>Cancelar</button><button type="button" className="btn" onClick={stop}>Parar de repetir</button></div></div>
    </dialog>
  );
}

const PERIODOS = [['Manhã', 0, 720], ['Tarde', 720, 1080], ['Noite', 1080, 1441]];

// Sequências "quando... então...": uma ação nova presa a uma repetição que você já cumpre.
function Sequencias({ rotinas, hoje }) {
  const [lista, setLista] = useState(null);
  const [f, setF] = useState({ anchorSeriesId: '', action: '', minutes: '' });
  const [erro, setErro] = useState('');
  const carregar = useCallback(() => api('/chains', { query: { today: hoje } }).then(setLista).catch((e) => setErro(e.message)), [hoje]);
  useEffect(() => { carregar(); }, [carregar]);
  const criar = async (e) => {
    e.preventDefault();
    try {
      await api('/chains', { method: 'POST', body: { anchorSeriesId: f.anchorSeriesId, action: f.action, minutes: f.minutes ? Number(f.minutes) : null } });
      setF({ anchorSeriesId: '', action: '', minutes: '' });
      setErro('');
      carregar();
    } catch (err) { setErro(Object.values(err.fields || {})[0] || err.message); }
  };
  const apagar = async (c) => {
    setLista((l) => l.filter((x) => x.id !== c.id));
    try { await api(`/chains/${c.id}`, { method: 'DELETE' }); } catch (e) { setErro(e.message); carregar(); }
  };
  return (
    <section className="card sequencias" aria-label="Sequências">
      <div className="card-head"><h2>Sequências: quando… então…</h2><span className="soft small-text">Prenda um hábito novo a um que você já tem.</span></div>
      <ul className="plain-list">
        {(lista || []).map((c) => (
          <li key={c.id} aria-label={`Depois de ${c.anchor}: ${c.action}`}>
            <span className="seq-frase"><span className="seq-ancora">Quando acabar {c.anchor}</span><span aria-hidden="true">→</span><span className="seq-acao">{c.action}{c.minutes ? ` · ${c.minutes} min` : ''}</span></span>
            <span className="seq-dias" role="img" aria-label={`Feita em ${c.last10.filter(Boolean).length} dos últimos 10 dias`}>{c.last10.map((d, i) => <i key={i} className={d ? 'on' : ''} />)}</span>
            <button type="button" className="link-btn" onClick={() => apagar(c)}>Excluir</button>
          </li>
        ))}
      </ul>
      {lista && lista.length === 0 && <p className="soft small-text">Exemplo: quando acabar o Almoço, então 20 min de flashcards.</p>}
      <form className="seq-form" onSubmit={criar}>
        <label className="f">Quando acabar
          <select value={f.anchorSeriesId} onChange={(e) => setF({ ...f, anchorSeriesId: e.target.value })}>
            <option value="">Escolha uma repetição</option>
            {rotinas.map((r) => <option key={r.seriesId} value={r.seriesId}>{r.name}</option>)}
          </select>
        </label>
        <label className="f">Então eu vou<input maxLength={120} value={f.action} onChange={(e) => setF({ ...f, action: e.target.value })} placeholder="20 min de flashcards" /></label>
        <label className="f">Minutos (opcional)<input type="number" min="1" max="240" value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} /></label>
        <button type="submit" className="btn small">Criar sequência</button>
      </form>
      {erro && <p className="error" role="alert">{erro}</p>}
    </section>
  );
}

export default function Repeats() {
  const now = useNow();
  const [routines, setRoutines] = useState([]);
  const [categories, setCategories] = useState([]);
  const [dialog, setDialog] = useState(null);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      const [r, c] = await Promise.all([api('/routines'), api('/categories')]);
      setRoutines(r);
      setCategories(c);
      setLoaded(true);
    } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const done = () => { setDialog(null); notifyChanged(); load(); };
  // Uma linha por repetição: entre os trechos ainda valendo, o que cobre hoje ou o próximo a começar.
  const vistos = new Set();
  const list = [...routines].filter((r) => active(r, now.date)).sort((a, b) => (a.startDate < b.startDate ? -1 : 1))
    .filter((r) => !vistos.has(r.seriesId) && vistos.add(r.seriesId))
    .sort((a, b) => a.startMinutes - b.startMinutes);
  return (
    <section>
      <div className="head"><div><small>Ações que se repetem sozinhas</small><h1>Repetições</h1></div></div>
      {error && <p className="error" role="alert">{error}</p>}
      {!loaded && !error && (
        <Skeleton label="Carregando as repetições" className="skel-cards">
          {[0, 1, 2].map((i) => <div key={i} className="card repeat"><span className="skel-block" style={{ border: 0, padding: 0 }}><Bone w="55%" h={13} /><Bone w="35%" h={10} /></span><span className="skel-block" style={{ border: 0, padding: 0 }}><Bone w="70%" h={13} /><Bone w="40%" h={10} /></span><Bone w={150} h={30} r={4} /></div>)}
        </Skeleton>
      )}
      {loaded && list.length === 0 && <div className="card"><p className="soft">Nenhuma ação se repete ainda. Em Planejar, escolha “Repetir esta ação” ao salvar.</p></div>}
      {loaded && <Sequencias rotinas={list} hoje={now.date} />}
      {PERIODOS.map(([periodo, de, ate]) => {
        const doPeriodo = list.filter((r) => r.startMinutes >= de && r.startMinutes < ate);
        if (!doPeriodo.length) return null;
        return (
      <section key={periodo} className="periodo" aria-label={periodo}>
      <h2 className="periodo-titulo">{periodo} <span className="soft small-text">{doPeriodo.length} {doPeriodo.length === 1 ? 'ação' : 'ações'}</span></h2>
      <div className="grid repeats">
        {doPeriodo.map((r) => {
          const cat = categories.find((c) => c.id === r.categoryId);
          return (
            <article key={r.id} className="card repeat" aria-label={r.name}>
              <div className="repeat-name" style={categoryStyle(cat?.color)}>
                <b>{r.name}</b>
                <span className="soft">{[cat?.name, r.isFixed ? 'Fixo' : 'Flexível'].filter(Boolean).join(' · ')}</span>
              </div>
              <div><span>↻ {ruleText(r)}</span><span className="soft block">{formatRange(r.startMinutes, r.endMinutes)}</span></div>
              <div className="row-gap">
                <button type="button" className="ghost small" onClick={() => setDialog({ type: 'edit', routine: r })}>Editar</button>
                <button type="button" className="ghost small" onClick={() => setDialog({ type: 'stop', routine: r })}>Parar de repetir</button>
              </div>
            </article>
          );
        })}
      </div>
      </section>
        );
      })}
      {dialog?.type === 'edit' && <EditDialog routine={dialog.routine} now={now} onClose={() => setDialog(null)} onSaved={done} />}
      {dialog?.type === 'stop' && <StopDialog routine={dialog.routine} now={now} onClose={() => setDialog(null)} onSaved={done} />}
    </section>
  );
}
