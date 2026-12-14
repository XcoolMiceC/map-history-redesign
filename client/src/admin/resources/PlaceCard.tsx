import { FunctionField, useRecordContext } from 'react-admin';
import { categoryNames, statusNames } from '../dataProvider';

const ImagePreview = ({ src }: { src?: string | null }) =>
  src ? <img src={String(src)} alt="" style={{ maxWidth: 360, maxHeight: 240, borderRadius: 8 }} /> : <>—</>;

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

  return (
    <>
      <FunctionField label="Название" render={() => p.title || '—'} />
      <FunctionField label="Короткое название" render={() => p.shortTitle || '—'} />
      <FunctionField label="Адрес" render={() => p.address || '—'} />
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
      <FunctionField label="Причина отклонения" render={() => p.rejectReason || '—'} />
      <FunctionField label="Описание — «Сегодня»" render={() => todayDesc || '—'} />
      <FunctionField label="Описание — «Что было раньше»" render={() => historyDesc || '—'} />
      <FunctionField label="Фото — «Сегодня»" render={() => <ImagePreview src={p.images?.today} />} />
      <FunctionField label="Фото — «Что было раньше»" render={() => <ImagePreview src={p.images?.history} />} />
    </>
  );
};
