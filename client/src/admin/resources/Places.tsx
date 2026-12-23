import { useRef, useState, type PropsWithChildren } from 'react';
import {
  Create,
  DateField,
  Datagrid,
  DeleteButton,
  Edit,
  FunctionField,
  List,
  NumberInput,
  SaveButton,
  SelectInput,
  Show,
  SimpleForm,
  SimpleShowLayout,
  TextField,
  TextInput,
  Toolbar,
  maxValue,
  minValue,
  required,
  useInput,
  useNotify,
} from 'react-admin';
import { Box, Chip, Stack } from '@mui/material';
import { Map, Placemark, YMaps } from '@pbe/react-yandex-maps';
import { useFormContext, useWatch } from 'react-hook-form';
import { ImagePlus, Trash2 } from 'lucide-react';
import { api, apiUrl } from '../../api';
import type { LatLon } from '../../lib/routing';
import { AdminEmpty } from '../components/AdminEmpty';
import { PlaceCardBody } from './PlaceCard';
import { PlaceShowActions } from './PlaceActions';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.readAsDataURL(file);
  });
}

function PlaceImageUploadInput({ source, label }: { source: string; label: string }) {
  const { field } = useInput({ source, label });
  const notify = useNotify();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const imageUrl = String(field.value ?? '');

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Выберите изображение (JPG, PNG, WebP или GIF)', { type: 'warning' });
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await api.upload(dataUrl);
      if (!res.ok || !res.data?.url) {
        const msg = (res.data as { error?: string })?.error || 'Не удалось загрузить изображение';
        notify(msg, { type: 'error' });
        return;
      }
      field.onChange(res.data.url);
      notify('Фотография загружена', { type: 'success' });
    } catch (err) {
      notify((err as Error).message || 'Ошибка загрузки', { type: 'error' });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div style={{ width: '100%', marginBottom: 16 }}>
      <label
        style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6 }}
      >
        {label}
      </label>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="text"
          value={imageUrl}
          onChange={(e) => field.onChange(e.target.value)}
          placeholder="/images/... или https://..."
          style={{
            flex: '1 1 200px',
            padding: '10px 12px',
            border: '1px solid #cbd5e1',
            borderRadius: 10,
            fontSize: 14,
            background: '#fff',
          }}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          style={{ display: 'none' }}
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '10px 14px',
            borderRadius: 10,
            border: '1px solid #236e40',
            background: '#eaf3ea',
            color: '#236e40',
            fontWeight: 600,
            fontSize: 13,
            cursor: uploading ? 'wait' : 'pointer',
          }}
        >
          <ImagePlus size={15} />
          <span>{uploading ? 'Загрузка…' : 'Загрузить файл'}</span>
        </button>
        {imageUrl && (
          <button
            type="button"
            onClick={() => field.onChange('')}
            title="Убрать фото"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '10px 12px',
              borderRadius: 10,
              border: '1px solid #fecaca',
              background: '#fef2f2',
              color: '#dc2626',
              fontWeight: 600,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <Trash2 size={14} />
            <span>Убрать</span>
          </button>
        )}
      </div>

      {imageUrl && (
        <div
          style={{
            marginTop: 10,
            width: 260,
            maxWidth: '100%',
            aspectRatio: '16 / 9',
            borderRadius: 12,
            overflow: 'hidden',
            border: '1px solid #e2e8f0',
            background: '#f8fafc',
          }}
        >
          <img
            src={apiUrl(imageUrl)}
            alt="Предпросмотр фото"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        </div>
      )}
    </div>
  );
}

const categoryNames: Record<string, string> = {
  theatre: 'Театр',
  family: 'Семья',
  walk: 'Прогулка',
  museum: 'Музей',
  park: 'Парк',
  restaurant: 'Кафе/Ресторан',
  other: 'Другое',
};
const categoryChoices = Object.entries(categoryNames).map(([id, name]) => ({ id, name }));

const cityCenter: LatLon = [55.1644, 61.4065];
const yandexMapsKey = import.meta.env.VITE_YANDEX_API_KEY?.trim();
const mapQuery = {
  ...(yandexMapsKey ? { apikey: yandexMapsKey } : {}),
  lang: 'ru_RU' as const,
};

const statusNames: Record<string, string> = {
  pending: 'На проверке',
  approved: 'Одобрена',
  rejected: 'Отклонена',
};
const statusChoices = Object.entries(statusNames).map(([id, name]) => ({ id, name }));

const statusColors: Record<string, 'warning' | 'success' | 'error' | 'default'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'error',
};

const categoryOf = (r: { category?: string }) => categoryNames[r.category || ''] || r.category || '—';
const authorOf = (r: { authorName?: string; authorEmail?: string }) =>
  r.authorName ? `${r.authorName} (${r.authorEmail})` : r.authorEmail || '—';

const placeFilters = [
  <TextInput
    key="title"
    source="title"
    label="Поиск"
    alwaysOn
    placeholder="Название, адрес или автор"
  />,
  <SelectInput
    key="category"
    source="category"
    label="Категория"
    choices={categoryChoices}
    alwaysOn
    emptyText="Все категории"
  />,
  <SelectInput
    key="status"
    source="status"
    label="Статус"
    choices={statusChoices}
    alwaysOn
    emptyText="Все статусы"
  />,
];

const PlaceEditToolbar = () => (
  <Toolbar sx={{ display: 'flex', justifyContent: 'space-between' }}>
    <SaveButton label="Сохранить изменения" />
    <DeleteButton mutationMode="pessimistic" label="Удалить метку" />
  </Toolbar>
);

export const PlaceList = () => (
  <List
    title="Метки"
    filters={placeFilters}
    sort={{ field: 'created_at', order: 'DESC' }}
    perPage={25}
    exporter={false}
    empty={
      <AdminEmpty
        title="Пользовательских меток пока нет"
        description="Когда жители города добавят новые культурные точки на карту, они появятся в этом списке."
        canCreate
        createLabel="Добавить метку"
      />
    }
  >
    <Datagrid rowClick="edit" bulkActionButtons={false}>
      <FunctionField
        label="Фото"
        sortable={false}
        render={(r: { imageToday?: string | null; imageHistory?: string | null; images?: { today?: string | null; history?: string | null } }) => {
          const img = r.imageToday || r.images?.today || r.imageHistory || r.images?.history;
          return img ? (
            <img
              src={apiUrl(img)}
              alt=""
              style={{
                width: 56,
                height: 36,
                objectFit: 'cover',
                borderRadius: 8,
                border: '1px solid #e2e8f0',
                display: 'block',
              }}
            />
          ) : (
            <div
              style={{
                width: 56,
                height: 36,
                borderRadius: 8,
                background: '#f1f5f9',
                border: '1px dashed #cbd5e1',
                display: 'grid',
                placeItems: 'center',
                color: '#94a3b8',
                fontSize: 10.5,
              }}
            >
              нет
            </div>
          );
        }}
      />
      <TextField source="title" label="Название" sortable={false} />
      <TextField source="address" label="Адрес" sortable={false} />
      <FunctionField
        label="Категория"
        sortable={false}
        render={(r: { category?: string }) => (
          <Chip size="small" variant="outlined" label={categoryOf(r)} />
        )}
      />
      <FunctionField label="Автор" sortable={false} render={authorOf} />
      <FunctionField
        label="Статус"
        sortable={false}
        render={(r: { status?: string }) => (
          <Chip
            size="small"
            label={statusNames[r.status || ''] || r.status || '—'}
            color={statusColors[r.status || ''] || 'default'}
            variant={r.status === 'approved' ? 'filled' : 'outlined'}
          />
        )}
      />
      <DateField source="createdAt" label="Создана" locales="ru-RU" showTime sortable={false} emptyText="—" />
      <DateField source="moderatedAt" label="Проверена" locales="ru-RU" showTime sortable={false} emptyText="—" />
    </Datagrid>
  </List>
);

function PlaceLocationMap() {
  const { setValue } = useFormContext();
  const [lat, lon] = useWatch({ name: ['lat', 'lon'] });
  const validLat = typeof lat === 'number' && Math.abs(lat) <= 90;
  const validLon = typeof lon === 'number' && Math.abs(lon) <= 180;
  const coords: LatLon | null = validLat && validLon ? [lat, lon] : null;

  return (
    <YMaps query={mapQuery}>
      <Map
        defaultState={{ center: coords ?? cityCenter, zoom: coords ? 16 : 12 }}
        width="100%"
        height="100%"
        onClick={(event: ymaps.IEvent) => {
          const point = event.get('coords') as LatLon | undefined;
          if (!point) return;
          setValue('lat', point[0], { shouldDirty: true, shouldValidate: true });
          setValue('lon', point[1], { shouldDirty: true, shouldValidate: true });
        }}
      >
        {coords && <Placemark geometry={coords} />}
      </Map>
    </YMaps>
  );
}

const PlaceFields = () => (
  <>
    <TextInput source="title" label="Название" validate={required()} fullWidth />
    <TextInput
      source="shortTitle"
      label="Короткое название (для карточки)"
      validate={required()}
      fullWidth
    />
    <TextInput source="address" label="Адрес" validate={required()} fullWidth />
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ width: '100%' }}>
      <NumberInput
        source="lat"
        label="Широта"
        validate={[required(), minValue(-90), maxValue(90)]}
        step="any"
        sx={{ flex: 1 }}
      />
      <NumberInput
        source="lon"
        label="Долгота"
        validate={[required(), minValue(-180), maxValue(180)]}
        step="any"
        sx={{ flex: 1 }}
      />
      <SelectInput
        source="category"
        label="Категория"
        choices={categoryChoices}
        validate={required()}
        sx={{ flex: 1 }}
      />
    </Stack>
    <TextInput source="descriptionToday" label="Описание — «Сегодня · 2027»" multiline fullWidth minRows={3} />
    <PlaceImageUploadInput source="imageToday" label="Фотография — «Сегодня · 2027» (загрузка файла или URL)" />
    <TextInput
      source="descriptionHistory"
      label="Описание — «Что было раньше (Архив)»"
      multiline
      fullWidth
      minRows={3}
    />
    <PlaceImageUploadInput source="imageHistory" label="Фотография — «Что было раньше (Архив)» (загрузка файла или URL)" />
  </>
);

function PlaceFormLayout({ children }: PropsWithChildren) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(380px, 500px) minmax(0, 1fr)' },
        gap: 3,
        width: '100%',
        alignItems: 'start',
      }}
    >
      <Stack sx={{ minWidth: 0 }}>{children}</Stack>
      <Box
        component="section"
        aria-label="Карта места"
        sx={{
          height: { xs: 320, lg: 480 },
          borderRadius: 2,
          overflow: 'hidden',
        }}
      >
        <PlaceLocationMap />
      </Box>
    </Box>
  );
}

export const PlaceCreate = () => (
  <Create title="Добавить метку на карту" redirect="list">
    <SimpleForm
      warnWhenUnsavedChanges
      toolbar={
        <Toolbar>
          <SaveButton label="Опубликовать метку" />
        </Toolbar>
      }
    >
      <PlaceFormLayout>
        <PlaceFields />
      </PlaceFormLayout>
    </SimpleForm>
  </Create>
);

export const PlaceEdit = () => (
  <Edit title="Редактирование метки" mutationMode="pessimistic" redirect="list">
    <SimpleForm warnWhenUnsavedChanges toolbar={<PlaceEditToolbar />}>
      <PlaceFormLayout>
        <PlaceFields />
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ width: '100%' }}>
          <SelectInput
            source="status"
            label="Статус модерации"
            choices={statusChoices}
            sx={{ flex: 1 }}
          />
          <TextInput
            source="authorEmail"
            label="Автор"
            disabled
            helperText="Владелец метки на сайте"
            sx={{ flex: 1 }}
          />
        </Stack>
        <TextInput
          source="rejectReason"
          label="Причина отклонения"
          fullWidth
          helperText="Видна автору метки, если статус — «Отклонена»"
        />
      </PlaceFormLayout>
    </SimpleForm>
  </Edit>
);

export const PlaceShow = () => (
  <Show
    title="Карточка метки"
    actions={<PlaceShowActions />}
    sx={{ '& .RaShow-card': { maxWidth: 1120, p: 3 } }}
  >
    <SimpleShowLayout>
      <PlaceCardBody />
    </SimpleShowLayout>
  </Show>
);
