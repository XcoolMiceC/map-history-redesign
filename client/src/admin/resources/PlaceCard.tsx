import { FunctionField, useRecordContext } from 'react-admin';
import { categoryNames, statusNames } from '../dataProvider';

const ImagePreview = ({ src }: { src?: string | null }) =>
  src ? <img src={String(src)} alt="" style={{ width: '100%', maxWidth: 720, maxHeight: 480, borderRadius: 12, objectFit: 'cover', boxShadow: '0 2px 8px rgba(0,0,0,.12)' }} /> : <>—</>;

// Full readable card for one place — used by the moderation queue and the
// place show page so the layout lives in one place.
export const PlaceCardBody = () => {
  const record = useRecordContext();
  if (!record) return null;
  const p = record as {
    title?: string;
    shortTitle?: string;
    address?: string;
    lat?: number;
    lon?: number;
    category?: string;
    status?: string;
    rejectReason?: string | null;
    authorName?: string;
    authorEmail?: string;
    descriptionToday?: string;
    descriptionHistory?: string;
    images?: { today?: string | null; history?: string | null };
    today?: { desc?: string };
    history?: { desc?: string };
  };

  const todayDesc = p.today?.desc || p.descriptionToday;
  const historyDesc = p.history?.desc || p.descriptionHistory;

  // Длинный текст переносится, абзацы из описаний сохраняются
  const text = (value?: string | null) => (
    <span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', display: 'block', maxWidth: 960, fontSize: '1.1rem', lineHeight: 1.65 }}>
      {value || '—'}
    </span>
  );

  return (
    <>
      <FunctionField label="Название" render={() => text(p.title)} />
      <FunctionField label="Короткое название" render={() => text(p.shortTitle)} />
      <FunctionField label="Адрес" render={() => text(p.address)} />
      <FunctionField
        label="Координаты"
        render={() => (p.lat !== undefined ? `${p.lat}, ${p.lon}` : '—')}
      />
      <FunctionField label="Категория" render={() => categoryNames[p.category || ''] || p.category || '—'} />
      <FunctionField
        label="Автор"
        render={() => (p.authorName ? `${p.authorName} (${p.authorEmail})` : p.authorEmail || '—')}
      />
      <FunctionField label="Статус" render={() => statusNames[p.status || ''] || p.status || '—'} />
      <FunctionField label="Причина отклонения" render={() => text(p.rejectReason)} />
      <FunctionField label="Описание — «Сегодня»" render={() => text(todayDesc)} />
      <FunctionField label="Описание — «Что было раньше»" render={() => text(historyDesc)} />
      <FunctionField label="Фото — «Сегодня»" render={() => <ImagePreview src={p.images?.today} />} />
      <FunctionField label="Фото — «Что было раньше»" render={() => <ImagePreview src={p.images?.history} />} />
    </>
  );
};
