import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Create,
  Datagrid,
  DateInput,
  DeleteButton,
  Edit,
  FunctionField,
  List,
  required,
  SaveButton,
  SelectInput,
  SimpleForm,
  TextField,
  TextInput,
  Toolbar,
  useInput,
  useNotify,
} from 'react-admin';
import { useFormContext, useWatch } from 'react-hook-form';
import { Chip, Stack, Typography } from '@mui/material';
import { ImagePlus, Link2, MapPin, Trash2, X } from 'lucide-react';
import { api, type AfishaEventDto } from '../../api';

export const AFISHA_CATEGORIES = [
  { id: 'theatre', name: 'Театр' },
  { id: 'music', name: 'Музыка' },
  { id: 'exhibitions', name: 'Выставки' },
  { id: 'festivals', name: 'Фестивали' },
  { id: 'workshops', name: 'Мастер-классы' },
  { id: 'tours', name: 'Экскурсии' },
  { id: 'other', name: 'Другое' },
];

const STATUS_CHOICES = [
  { id: 'published', name: 'Опубликовано' },
  { id: 'draft', name: 'Черновик' },
];

const STATUS_LABELS: Record<string, string> = {
  draft: 'Черновик',
  published: 'Опубликовано',
};

const validateTime = (value?: string) => {
  if (!value || !String(value).trim()) return undefined;
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value).trim())
    ? undefined
    : 'Формат ЧЧ:ММ (например, 19:00)';
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.readAsDataURL(file);
  });
}

function defaultDateToday(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface PlaceChoice {
  id: string;
  title: string;
  shortTitle: string;
  address: string;
}

// ---------------------------------------------------------------------------
// Venue Picker — searches map places and optionally links placeId
// ---------------------------------------------------------------------------

function VenueInput({ source, label }: { source: string; label?: string }) {
  const { field, fieldState } = useInput({ source, label });
  const { setValue } = useFormContext();
  const placeIdValue = useWatch({ name: 'placeId' }) as string | null | undefined;

  const [allPlaces, setAllPlaces] = useState<PlaceChoice[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    void api.places.getAll(null, null).then((res) => {
      if (res.ok) {
        setAllPlaces(
          res.data.map((p) => ({
            id: p.id,
            title: p.title,
            shortTitle: p.shortTitle,
            address: p.address,
          })),
        );
      }
    });
  }, []);

  const currentQuery = String(field.value ?? '').trim().toLowerCase();

  const suggestions = useMemo(() => {
    if (!currentQuery) return allPlaces.slice(0, 8);
    return allPlaces
      .filter(
        (p) =>
          p.title.toLowerCase().includes(currentQuery) ||
          p.shortTitle.toLowerCase().includes(currentQuery) ||
          p.address.toLowerCase().includes(currentQuery),
      )
      .slice(0, 8);
  }, [allPlaces, currentQuery]);

  const linkedPlace = useMemo(
    () => (placeIdValue ? allPlaces.find((p) => p.id === placeIdValue) ?? null : null),
    [allPlaces, placeIdValue],
  );

  return (
    <div style={{ position: 'relative', width: '100%', marginBottom: 16 }}>
      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
        {label}
      </label>
      <div style={{ position: 'relative' }}>
        <input
          {...field}
          value={field.value ?? ''}
          type="text"
          placeholder="Начните вводить площадку или выберите метку с карты…"
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: '10px 12px',
            border: `1px solid ${fieldState.invalid ? '#dc2626' : '#cbd5e1'}`,
            borderRadius: 10,
            fontSize: 14,
            background: '#fff',
          }}
          onChange={(e) => {
            field.onChange(e.target.value);
            setOpen(true);
            if (placeIdValue) {
              setValue('placeId', null, { shouldDirty: true });
            }
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
        />
      </div>

      {open && suggestions.length > 0 && (
        <ul
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 1200,
            background: '#fff',
            border: '1px solid #cbd5e1',
            borderRadius: 10,
            boxShadow: '0 10px 28px rgba(15,23,42,0.12)',
            margin: 0,
            padding: 4,
            listStyle: 'none',
            maxHeight: 240,
            overflowY: 'auto',
          }}
        >
          {suggestions.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  width: '100%',
                  textAlign: 'left',
                  padding: '8px 10px',
                  border: 'none',
                  borderRadius: 8,
                  background: placeIdValue === p.id ? '#eef2ff' : 'transparent',
                  cursor: 'pointer',
                }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  field.onChange(p.shortTitle || p.title);
                  setValue('placeId', p.id, { shouldDirty: true });
                  setOpen(false);
                }}
              >
                <span style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a' }}>
                  {p.shortTitle || p.title}
                </span>
                <span style={{ fontSize: 12, color: '#64748b' }}>{p.address}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {placeIdValue ? (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            marginTop: 8,
            padding: '4px 10px',
            borderRadius: 999,
            background: '#ecfdf5',
            border: '1px solid #bbf7d0',
            color: '#15803d',
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          <MapPin size={13} />
          <span>
            Привязано к метке: {linkedPlace ? linkedPlace.shortTitle || linkedPlace.title : placeIdValue}
          </span>
          <button
            type="button"
            title="Отвязать от метки карты"
            onClick={() => setValue('placeId', null, { shouldDirty: true })}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              border: 'none',
              background: 'transparent',
              color: '#15803d',
              cursor: 'pointer',
              padding: 2,
            }}
          >
            <X size={13} />
          </button>
        </div>
      ) : (
        <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
          Если выбрать площадку из списка, в карточке афиши появится кнопка «Показать на карте».
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Image Upload + URL Input with live preview
// ---------------------------------------------------------------------------

function ImageUploadInput({ source, label }: { source: string; label?: string }) {
  const { field } = useInput({ source, label });
  const notify = useNotify();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const imageUrl = String(field.value ?? '');

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Выберите файл изображения (JPG, PNG, WebP или GIF)', { type: 'warning' });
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
      notify('Обложка загружена', { type: 'success' });
    } catch (err) {
      notify((err as Error).message || 'Ошибка загрузки', { type: 'error' });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div style={{ width: '100%', marginBottom: 16 }}>
      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
        {label}
      </label>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="text"
          value={imageUrl}
          onChange={(e) => field.onChange(e.target.value)}
          placeholder="/images/... или https://..."
          style={{
            flex: '1 1 260px',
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
            border: '1px solid #4f46e5',
            background: '#eef2ff',
            color: '#4f46e5',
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
            title="Убрать обложку"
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
            width: 280,
            maxWidth: '100%',
            aspectRatio: '16 / 9',
            borderRadius: 12,
            overflow: 'hidden',
            border: '1px solid #e2e8f0',
            background: '#f8fafc',
          }}
        >
          <img
            src={imageUrl}
            alt="Предпросмотр обложки"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Form & Toolbar
// ---------------------------------------------------------------------------

const AfishaToolbar = ({ isEdit }: { isEdit: boolean }) => (
  <Toolbar sx={{ display: 'flex', justifyContent: 'space-between' }}>
    <SaveButton label={isEdit ? 'Сохранить изменения' : 'Опубликовать объявление'} />
    {isEdit && <DeleteButton mutationMode="pessimistic" label="Удалить" />}
  </Toolbar>
);

const AfishaForm = ({ isEdit = false }: { isEdit?: boolean }) => (
  <SimpleForm
    warnWhenUnsavedChanges
    toolbar={<AfishaToolbar isEdit={isEdit} />}
    defaultValues={
      isEdit
        ? undefined
        : {
            category: 'other',
            status: 'published',
            startsDate: defaultDateToday(),
            startsTime: '19:00',
            price: 'Бесплатно',
          }
    }
    sx={{ maxWidth: 760 }}
  >
    <TextInput source="title" label="Название события" validate={required()} fullWidth />
    <TextInput
      source="description"
      label="Описание события"
      multiline
      fullWidth
      minRows={3}
      helperText="Краткий анонс, программа, возрастное ограничение"
    />
    <VenueInput source="venue" label="Площадка / место проведения" />
    <TextInput source="placeId" label="placeId" sx={{ display: 'none' }} />

    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ width: '100%' }}>
      <SelectInput
        source="category"
        label="Категория"
        choices={AFISHA_CATEGORIES}
        validate={required()}
        sx={{ flex: 1 }}
      />
      <TextInput
        source="price"
        label="Стоимость билета"
        placeholder="Бесплатно / от 500 ₽"
        sx={{ flex: 1 }}
      />
    </Stack>

    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ width: '100%' }}>
      <DateInput source="startsDate" label="Дата проведения" validate={required()} sx={{ flex: 1 }} />
      <TextInput
        source="startsTime"
        label="Время начала (ЧЧ:ММ)"
        placeholder="19:00"
        validate={validateTime}
        sx={{ flex: 1 }}
      />
      <SelectInput
        source="status"
        label="Статус публикации"
        choices={STATUS_CHOICES}
        validate={required()}
        sx={{ flex: 1 }}
      />
    </Stack>

    <ImageUploadInput source="image" label="Обложка объявления (загрузка файла или URL)" />
  </SimpleForm>
);

// ---------------------------------------------------------------------------
// List / Create / Edit
// ---------------------------------------------------------------------------

const afishaFilters = [
  <TextInput
    key="search"
    source="search"
    label="Поиск"
    alwaysOn
    placeholder="Название или площадка"
  />,
  <SelectInput
    key="category"
    source="category"
    label="Категория"
    choices={AFISHA_CATEGORIES}
    alwaysOn
    emptyText="Все категории"
  />,
  <SelectInput
    key="status"
    source="status"
    label="Статус"
    choices={STATUS_CHOICES}
    alwaysOn
    emptyText="Все статусы"
  />,
];

export const AfishaList = () => (
  <List
    filters={afishaFilters}
    sort={{ field: 'date', order: 'ASC' }}
    perPage={25}
    exporter={false}
  >
    <Datagrid rowClick="edit" bulkActionButtons={false}>
      <FunctionField
        label="Обложка"
        sortable={false}
        render={(r: AfishaEventDto) =>
          r.image ? (
            <img
              src={r.image}
              alt=""
              style={{
                width: 64,
                height: 40,
                objectFit: 'cover',
                borderRadius: 8,
                border: '1px solid #e2e8f0',
                display: 'block',
              }}
            />
          ) : (
            <div
              style={{
                width: 64,
                height: 40,
                borderRadius: 8,
                background: '#f1f5f9',
                border: '1px dashed #cbd5e1',
                display: 'grid',
                placeItems: 'center',
                color: '#94a3b8',
                fontSize: 11,
              }}
            >
              нет
            </div>
          )
        }
      />
      <TextField source="title" label="Название" />
      <FunctionField
        label="Дата и время"
        sortBy="date"
        render={(r: AfishaEventDto) =>
          r.date
            ? new Date(r.date).toLocaleString('ru-RU', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
            : '—'
        }
      />
      <FunctionField
        label="Место"
        sortBy="venue"
        render={(r: AfishaEventDto) => (
          <Stack spacing={0.5}>
            <Typography variant="body2" fontWeight={600}>
              {r.venue || '—'}
            </Typography>
            {r.placeId && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11,
                  color: '#15803d',
                }}
              >
                <Link2 size={12} />
                На карте ({r.placeId})
              </span>
            )}
          </Stack>
        )}
      />
      <FunctionField
        label="Категория"
        sortBy="category"
        render={(r: AfishaEventDto) =>
          AFISHA_CATEGORIES.find((c) => c.id === r.category)?.name || r.category || '—'
        }
      />
      <TextField source="price" label="Цена" emptyText="—" />
      <FunctionField
        label="Статус"
        sortBy="status"
        render={(r: { status?: string }) => (
          <Chip
            size="small"
            label={STATUS_LABELS[r.status || ''] || r.status || '—'}
            color={r.status === 'published' ? 'success' : 'default'}
            variant={r.status === 'published' ? 'filled' : 'outlined'}
          />
        )}
      />
    </Datagrid>
  </List>
);

export const AfishaCreate = () => (
  <Create title="Новое объявление в афишу" redirect="list">
    <AfishaForm isEdit={false} />
  </Create>
);

export const AfishaEdit = () => (
  <Edit title="Редактирование объявления" mutationMode="pessimistic" redirect="list">
    <AfishaForm isEdit />
  </Edit>
);
