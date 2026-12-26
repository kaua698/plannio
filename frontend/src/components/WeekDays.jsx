import { addDays, dayOfMonth, weekdayLong, weekdayShort } from '../lib/dates.js';
import { categoryStyle } from '../lib/categories.js';
import { formatMinutes } from '../lib/time.js';

// A semana em um bloco só: os horários cadastrados à esquerda e, ao lado, uma coluna por dia.
// Cada linha existe apenas porque alguma atividade usa aquele horário.
export default function WeekDays({ weekStart, activities, byDay, today, onOpen }) {
  const timed = activities.filter((a) => a.startMinutes != null);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const slots = [...new Map(timed.map((a) => [`${a.startMinutes}-${a.endMinutes}`, a])).values()]
    .sort((x, y) => x.startMinutes - y.startMinutes || x.endMinutes - y.endMinutes);

  const summary = (date) => {
    const d = byDay?.find((x) => x.date === date);
    if (!d) return '';
    if (date === today) return d.total ? `${d.done} de ${d.total}` : '';
    if (date < today && d.percent != null) return `${d.percent}%`;
    return '';
  };

  return (
    <table className="wk">
      <thead>
        <tr>
          <td className="wk-corner" />
          {days.map((d) => (
            <th key={d} scope="col" className={d === today ? 'on' : undefined} aria-label={weekdayLong(d)} aria-current={d === today ? 'date' : undefined}>
              {weekdayShort(d)}<b>{dayOfMonth(d)}</b><span>{summary(d) || ' '}</span>
            </th>
          ))}
        </tr>
      </thead>
      {slots.length > 0 && (
        <tbody key={weekStart}>
          {slots.map((s, i) => (
            <tr key={`${s.startMinutes}-${s.endMinutes}`} style={{ '--i': i }}>
              <th scope="row" className="wk-time"><span>{formatMinutes(s.startMinutes)}</span><span className="wk-ate"> às </span><span>{formatMinutes(s.endMinutes)}</span></th>
              {days.map((d) => (
                <td key={d} className={d === today ? 'on' : undefined}>
                  {timed.filter((a) => a.date === d && a.startMinutes === s.startMinutes && a.endMinutes === s.endMinutes).map((a) => (
                    <button key={a.id} type="button" className={`wb${a.status === 'DONE' ? ' feito' : ''}`} style={categoryStyle(a.category?.color)} onClick={() => onOpen?.(a)}>
                      {a.name}
                      {a.isFixed && <small>Fixo</small>}
                    </button>
                  ))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      )}
    </table>
  );
}
