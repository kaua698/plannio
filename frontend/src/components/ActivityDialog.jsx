import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { formatDuration, formatMinutes, formatRange, parseTime } from '../lib/time.js';
import { weekdayLong } from '../lib/dates.js';
import { categoryStyle } from '../lib/categories.js';
import StatusChip, { STATUS_LABEL } from './StatusChip.jsx';
import ReorganizeDialog from './ReorganizeDialog.jsx';

const STATUSES = ['PENDING', 'DONE', 'PARTIAL', 'NOT_DONE', 'POSTPONED'];
const PRIORIDADE = { LOW: 'baixa', MEDIUM: 'média', HIGH: 'alta' };
const reorganizable = (a) => !a.isFixed && ['PENDING', 'POSTPONED'].includes(a.status);

// Janela de uma atividade: status, início e término feitos, etapas e atalhos para editar ou reorganizar.
export default function ActivityDialog({ activity: initial, now, onClose, onChanged }) {
  const ref = useRef(null);
  const navigate = useNavigate();
  const [a, setA] = useState(initial);
  const [status, setStatus] = useState(initial.status);
  const [real, setReal] = useState({
    start: initial.actualStart != null ? formatMinutes(initial.actualStart) : '',
    end: initial.actualEnd != null ? formatMinutes(initial.actualEnd) : '',
  });
  const [error, setError] = useState('');
  const [askReorganize, setAskReorganize] = useState(false);
  const [reorganizing, setReorganizing] = useState(false);
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal(); }, []);

  const save = async () => {
    setError('');
    if (Boolean(real.start) !== Boolean(real.end)) { setError('Informe início e término juntos.'); return; }
    const both = real.start && real.end;
    try {
      const saved = await api(`/activities/${a.id}/status`, { method: 'POST', body: {
        status, actualStart: both ? parseTime(real.start) : null, actualEnd: both ? parseTime(real.end) : null,
      } });
      setA(saved);
      onChanged();
      if (status === 'POSTPONED') setAskReorganize(true);
      else onClose();
    } catch (e) { setError(Object.values(e.fields || {})[0] || e.message); }
  };

  // A etapa muda na tela na hora; se o servidor recusar, só ela volta ao que era.
  const toggleStep = async (s) => {
    const marca = (done) => setA((x) => ({ ...x, steps: x.steps.map((y) => (y.id === s.id ? { ...y, done } : y)) }));
    marca(!s.done);
    setError('');
    try {
      await api(`/activities/${a.id}/steps/${s.id}`, { method: 'PATCH', body: { done: !s.done } });
      onChanged();
    } catch (e) { marca(s.done); setError(e.message); }
  };

  if (reorganizing) return <ReorganizeDialog activity={a} now={now} onClose={onClose} onChanged={onChanged} />;

  const feitas = a.steps.filter((s) => s.done).length;
  const tags = [a.isFixed && 'Fixo', a.routineId && 'Repete', a.priority && `Prioridade ${PRIORIDADE[a.priority]}`].filter(Boolean);

  return (
    <dialog ref={ref} className="dlg ad" aria-labelledby="act-title" onClose={onClose} style={categoryStyle(a.category?.color)}>
      <header className="ad-head">
        <div className="ad-titulo">
          {a.category && <span className="ad-cat">{a.category.name}</span>}
          <h2 id="act-title">{a.name}</h2>
        </div>
        <StatusChip status={a.status} />
      </header>
      <dl className="ad-meta">
        {a.date && <div><dt>Dia</dt><dd>{weekdayLong(a.date)}</dd></div>}
        {a.startMinutes != null && <div><dt>Horário</dt><dd>{`${formatRange(a.startMinutes, a.endMinutes)} · ${formatDuration(a.endMinutes - a.startMinutes)}`}</dd></div>}
      </dl>
      {tags.length > 0 && <p className="ad-tags">{tags.map((t) => <span key={t} className="chip status-pending">{t}</span>)}</p>}
      <section className="ad-sec" aria-label="Descrição">
        <h3>Descrição</h3>
        {a.description?.trim()
          ? <p className="ad-desc">{a.description}</p>
          : <p className="soft small-text">Sem descrição. Use Editar para adicionar.</p>}
      </section>
      {a.steps.length > 0 && (
        <section className="ad-sec" aria-label="Etapas">
          <h3>Etapas <span className="soft">{feitas} de {a.steps.length}</span></h3>
          <div className="ad-barra" aria-hidden="true"><i style={{ width: `${(feitas / a.steps.length) * 100}%` }} /></div>
          <ul className="ad-steps">
            {a.steps.map((s) => (
              <li key={s.id}><label className={`step${s.done ? ' feita' : ''}`}><input type="checkbox" checked={s.done} onChange={() => toggleStep(s)} /><span>{s.text}</span></label></li>
            ))}
          </ul>
        </section>
      )}
      <div className="ad-registro">
      <fieldset className="plain">
        <legend className="f-label">Como foi?</legend>
        <div className="chips">
          {STATUSES.map((s) => (
            <label key={s} className={`rp${status === s ? ' on' : ''}`}>
              <input type="radio" name="status" checked={status === s} onChange={() => setStatus(s)} />{STATUS_LABEL[s]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="g2 real">
        <label className="f">Início<input type="time" value={real.start} onChange={(e) => setReal({ ...real, start: e.target.value })} /></label>
        <label className="f">Término<input type="time" value={real.end} onChange={(e) => setReal({ ...real, end: e.target.value })} /></label>
      </div>
      <p className="soft small-text">Opcional: preencha se fez em outro horário. Sem isso, uma atividade concluída conta o tempo planejado.</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {askReorganize && (
        <div className="notice" role="status">
          <p>Quer escolher um novo horário agora?</p>
          <button type="button" className="btn small" onClick={() => setReorganizing(true)}>Reorganizar</button>
        </div>
      )}
      <div className="foot">
        <div className="row-gap">
          <button type="button" className="ghost" onClick={() => { onClose(); navigate('/planejar', { state: { date: a.date, item: a } }); }}>Editar</button>
          {!askReorganize && reorganizable(a) && <button type="button" className="ghost" onClick={() => setReorganizing(true)}>Reorganizar</button>}
        </div>
        <div className="row-gap">
          <button type="button" className="ghost" onClick={onClose}>Fechar</button>
          <button type="button" className="btn" onClick={save}>Salvar</button>
        </div>
      </div>
    </dialog>
  );
}
