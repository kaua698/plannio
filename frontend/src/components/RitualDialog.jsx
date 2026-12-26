import { useEffect, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { formatRange } from '../lib/time.js';

const LIMITE = 3;

// Ritual da manhã: ver o dia, escolher até 3 prioridades e escrever a intenção. Leva cerca de um minuto.
export default function RitualDialog({ date, now, onClose, onChanged }) {
  const ref = useRef(null);
  const [passo, setPasso] = useState(1);
  const [dia, setDia] = useState(null);
  const [escolhidas, setEscolhidas] = useState([]);
  const [intencao, setIntencao] = useState('');
  const [erro, setErro] = useState('');
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal(); }, []);
  useEffect(() => {
    let vivo = true;
    Promise.all([api('/activities', { query: { from: date, to: date, nowDate: now.date } }), api(`/days/${date}/note`)])
      .then(([acts, nota]) => {
        if (!vivo) return;
        const doDia = acts.filter((a) => a.startMinutes != null);
        setDia(doDia);
        // Uma prioridade pode ter sido excluída ou mudado de dia depois de escolhida.
        setEscolhidas(nota.priorities.filter((id) => doDia.some((a) => a.id === id)));
        setIntencao(nota.intention || '');
      })
      .catch((e) => setErro(e.message));
    return () => { vivo = false; };
  }, [date, now.date]);

  const alterna = (id) => setEscolhidas((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length < LIMITE ? [...l, id] : l));
  const salvar = async () => {
    try {
      await api(`/days/${date}/note`, { method: 'PATCH', body: { priorities: escolhidas, intention: intencao } });
      onChanged();
      setPasso(4);
    } catch (e) { setErro(Object.values(e.fields || {})[0] || e.message); }
  };

  return (
    <dialog ref={ref} className="dlg ritual" aria-labelledby="ritual-titulo" onClose={onClose}>
      <div className="ritual-topo">
        <span className="soft small-text">Ritual da manhã · cerca de 1 minuto</span>
        <span className="ritual-passos" role="img" aria-label={`Passo ${Math.min(passo, 3)} de 3`}>
          {[1, 2, 3].map((n) => <i key={n} className={n <= passo ? 'on' : ''} />)}
        </span>
      </div>
      {erro && <p className="error" role="alert">{erro}</p>}
      {passo === 1 && (
        <>
          <h2 id="ritual-titulo">Este é o seu dia</h2>
          {!dia && <p className="soft">Carregando…</p>}
          {dia && dia.length === 0 && <p className="soft">Nada planejado ainda. Use Planejar para montar o dia.</p>}
          {dia && dia.length > 0 && (
            <>
              <p className="soft">{dia.length} {dia.length === 1 ? 'atividade' : 'atividades'} planejadas.</p>
              <ul className="ritual-lista">
                {dia.slice(0, 6).map((a) => <li key={a.id}><span>{a.name}</span><span className="mono soft">{formatRange(a.startMinutes, a.endMinutes)}</span></li>)}
              </ul>
              {dia.length > 6 && <p className="soft small-text">e mais {dia.length - 6}</p>}
            </>
          )}
        </>
      )}
      {passo === 2 && (
        <>
          <h2 id="ritual-titulo">Escolha até 3 prioridades</h2>
          <p className="soft">Se o dia apertar, estas são as que você garante. {escolhidas.length} de {LIMITE} escolhidas.</p>
          <div className="ritual-opcoes" role="group" aria-label="Atividades de hoje">
            {(dia || []).map((a) => {
              const on = escolhidas.includes(a.id);
              return (
                <button key={a.id} type="button" className={`ritual-opcao${on ? ' on' : ''}`} aria-pressed={on} onClick={() => alterna(a.id)}
                  disabled={!on && escolhidas.length >= LIMITE}>{a.name}</button>
              );
            })}
          </div>
        </>
      )}
      {passo === 3 && (
        <>
          <h2 id="ritual-titulo">Qual é a intenção de hoje?</h2>
          <label className="f">Uma frase, para lembrar à tarde
            <input maxLength={200} value={intencao} onChange={(e) => setIntencao(e.target.value)} placeholder="Terminar a lista antes do jantar." />
          </label>
          <p className="notice">Planos no formato “quando… então…” ajudam a cumprir. Exemplo: “quando acabar o almoço, então abro a lista”.</p>
        </>
      )}
      {passo === 4 && (
        <>
          <h2 id="ritual-titulo">Dia planejado</h2>
          <p className="soft">Suas prioridades aparecem no topo de Hoje.</p>
        </>
      )}
      <div className="foot">
        {passo < 4 ? (
          <>
            <button type="button" className="ghost" onClick={() => (passo === 1 ? onClose() : setPasso(passo - 1))}>{passo === 1 ? 'Agora não' : 'Voltar'}</button>
            <button type="button" className="btn" onClick={() => (passo === 3 ? salvar() : setPasso(passo + 1))}>{passo === 3 ? 'Começar o dia' : 'Continuar'}</button>
          </>
        ) : (
          <><span /><button type="button" className="btn" onClick={onClose}>Fechar</button></>
        )}
      </div>
    </dialog>
  );
}
