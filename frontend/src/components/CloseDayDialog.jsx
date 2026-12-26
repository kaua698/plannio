import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { formatRange } from '../lib/time.js';
import { addDays } from '../lib/dates.js';
import { STATUS_LABEL } from './StatusChip.jsx';
import ReorganizeDialog from './ReorganizeDialog.jsx';

// Fechar o dia: resumo, marcar o que faltou (salvo na hora), passar avulsas para amanhã, energia e reflexão (salvas ao fechar).
export default function CloseDayDialog({ date, now, onClose, onChanged }) {
  const ref = useRef(null);
  const [acts, setActs] = useState(null);
  const [error, setError] = useState('');
  const [reorganizing, setReorganizing] = useState(null);
  const [nota, setNota] = useState(null);
  const [energia, setEnergia] = useState(null);
  const [reflexao, setReflexao] = useState('');
  useEffect(() => {
    api(`/days/${date}/note`).then((n) => { setNota(n); setEnergia(n.energy); setReflexao(n.reflection || ''); }).catch(() => {});
  }, [date]);
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal(); }, []);

  const load = useCallback(async () => {
    try { setActs(await api('/activities', { query: { from: date, to: date, nowDate: now.date } })); } catch (e) { setError(e.message); }
  }, [date, now.date]);
  useEffect(() => { load(); }, [load]);

  // O status muda na tela na hora; se o servidor recusar, a lista é lida de novo e o motivo aparece.
  const mark = async (a, status) => {
    setActs((list) => list.map((x) => (x.id === a.id ? { ...x, status } : x)));
    setError('');
    try { await api(`/activities/${a.id}/status`, { method: 'POST', body: { status } }); onChanged(); load(); } catch (e) { setError(e.message); load(); }
  };

  // Só avulsas vão para amanhã: uma repetição já volta sozinha no próximo dia.
  const amanha = async (a) => {
    setError('');
    try {
      await api(`/activities/${a.id}`, { method: 'PATCH', body: { date: addDays(date, 1), startMinutes: a.startMinutes, endMinutes: a.endMinutes, now } });
      onChanged();
      load();
    } catch (e) { setError(e.code === 'OVERLAP' ? 'Amanhã esse horário já está ocupado. Use Reorganizar para escolher outro.' : e.message); }
  };
  const fechar = async () => {
    try {
      if (energia !== (nota?.energy ?? null) || reflexao !== (nota?.reflection || '')) {
        await api(`/days/${date}/note`, { method: 'PATCH', body: { energy: energia, reflection: reflexao } });
      }
      onClose();
    } catch (e) { setError(Object.values(e.fields || {})[0] || e.message); }
  };

  if (reorganizing) {
    return <ReorganizeDialog activity={reorganizing} now={now} onClose={() => { setReorganizing(null); }} onChanged={() => { onChanged(); load(); }} />;
  }

  const open = (acts || []).filter((a) => a.status !== 'DONE');
  const left = open.length;
  const feitas = (acts || []).filter((a) => a.status === 'DONE');
  const prioridades = nota?.priorities || [];
  const prioridadesFeitas = prioridades.filter((id) => feitas.some((a) => a.id === id)).length;
  return (
    <dialog ref={ref} className="dlg" aria-labelledby="close-title" onClose={onClose}>
      <h2 id="close-title">Fechar o dia</h2>
      <p className="dlg-text">Marque o que aconteceu. Para a ofensiva, tudo o que ficou no dia precisa estar concluído.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {acts && (
        <section className="fechar-resumo" aria-label="Resumo do dia">
          <div><small>Concluídas</small><b>{feitas.length} de {acts.length}</b></div>
          {prioridades.length > 0 && <div><small>Prioridades</small><b>{prioridadesFeitas} de {prioridades.length}</b></div>}
        </section>
      )}
      {acts && (
        <ul className="plain-list">
          {open.map((a) => (
            <li key={a.id} className="item" aria-label={a.name}>
              <span><b>{a.name}</b><small>{formatRange(a.startMinutes, a.endMinutes)}</small></span>
              <span className="row-gap">
                <select aria-label={`Status de ${a.name}`} value={a.status} onChange={(e) => mark(a, e.target.value)}>
                  {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
                {!a.isFixed && ['PENDING', 'POSTPONED'].includes(a.status) && (
                  <button type="button" className="ghost small" onClick={() => setReorganizing(a)}>Reorganizar</button>
                )}
                {!a.routineId && ['PENDING', 'POSTPONED'].includes(a.status) && (
                  <button type="button" className="ghost small" onClick={() => amanha(a)}>Passar para amanhã</button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      <fieldset className="plain fechar-energia">
        <legend className="f-label">Como foi a sua energia hoje?</legend>
        <div className="row-gap" role="group">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" className={energia === n ? 'btn small' : 'ghost small'} aria-pressed={energia === n} onClick={() => setEnergia(energia === n ? null : n)}>{n}</button>
          ))}
        </div>
      </fieldset>
      <label className="f">O que funcionou hoje? (opcional)
        <textarea rows="2" maxLength={1000} value={reflexao} onChange={(e) => setReflexao(e.target.value)} />
      </label>
      <div className="foot">
        <span className="soft">{left ? `Faltam ${left} para o dia contar.` : 'Dia cumprido.'}</span>
        <div className="row-gap">
          <button type="button" className="ghost" onClick={onClose}>Depois</button>
          <button type="button" className="btn" onClick={fechar}>Fechar o dia</button>
        </div>
      </div>
    </dialog>
  );
}
