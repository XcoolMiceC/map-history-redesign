import { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Create,
  Datagrid,
  DateField,
  DateInput,
  Edit,
  FunctionField,
  List,
  required,
  SelectInput,
  SimpleForm,
  TextField,
  TextInput,
  useNotify,
} from 'react-admin';
import { fetchUtils } from 'react-admin';
import { api } from '../../api';
import type { AfishaEventDto } from '../../api';

const httpClient = fetchUtils.fetchJson;

export const AFISHA_CATEGORIES = [
  { id: 'theatre', name: 'Театр' },
  { id: 'music', name: 'Музыка' },
  { id: 'exhibitions', name: 'Выставки' },
  { id: 'festivals', name: 'Фестивали' },
  { id: 'workshops', name: 'Мастер-классы' },
  { id: 'tours', name: 'Экскурсии' },
  { id: 'other', name: 'Другое' },
];

const statusNames: Record<string, string> = {
  draft: 'Черновик',
  published: 'Опубликовано',
};

// Data provider for the afisha resource — maps react-admin CRUD to /api/admin/afisha
const afishaDataProvider = {
  getList: async (_resource: string, params: { pagination?: { page: number; perPage: number } }) => {
    const { json } = await httpClient('/api/admin/afisha');
    const all = (Array.isArray(json) ? json : []) as AfishaEventDto[];
    const page = params.pagination?.page ?? 1;
    const perPage = params.pagination?.perPage ?? 25;
    return { data: all.slice((page - 1) * perPage, page * perPage), total: all.length };
  },
  getOne: async (_resource: string, params: { id: string }) => {
    const { json } = await httpClient('/api/admin/afisha');
    const rows = (Array.isArray(json) ? json : []) as AfishaEventDto[];
    const found = rows.find((r) => String(r.dbId) === String(params.id));
    if (!found) throw new Error('Событие не найдено');
    return { data: found as never };
  },
  create: async (_resource: string, params: { data: Record<string, unknown> }) => {
    const { json } = await httpClient('/api/admin/afisha', {
      method: 'POST',
      body: JSON.stringify(params.data),
    });
    return { data: json.event as never };
  },
  update: async (_resource: string, params: { id: string; data: Record<string, unknown> }) => {
    const { json } = await httpClient(`/api/admin/afisha/${params.id}`, {
      method: 'PUT',
      body: JSON.stringify(params.data),
    });
    return { data: json.event as never };
  },
  delete: async (_resource: string, params: { id: string }) => {
    await httpClient(`/api/admin/afisha/${params.id}`, { method: 'DELETE' });
    return { data: { id: params.id } as never };
  },
};

// Venue picker — searches places and stores the selected placeId in a hidden field.
// We use react-admin's useWatch/useFormContext? Simpler: store placeId on the
// record via a custom input that writes to the form's data provider through
// react-admin's form context.
import { useFormContext, useWatch } from 'react-hook-form';
import { useInput } from 'react-admin';

interface VenueInputProps {
  source: string;
  label?: string;
}

function VenueInput({ source, label }: VenueInputProps) {
  const { field, fieldState } = useInput({ source, label });
  const { setValue } = useFormContext();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ id: string; title: string; shortTitle: string; address: string; coords: [number, number] }[]>([]);
  const [open, setOpen] = useState(false);
  const placeIdValue = useWatch({ name: 'placeId' });

  useEffect(() => {
    const t = setTimeout(async () => {
      if (!query || query.length < 2) {
        setResults([]);
        return;
      }
      const res = await api.places.getAll(null, query);
      if (res.ok) {
        setResults(
          res.data.slice(0, 8).map((p) => ({
            id: p.id,
            title: p.title,
            shortTitle: p.shortTitle,
            address: p.address,
            coords: p.coords,
          })),
        );
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  return (
    <div style={{ position: 'relative' }}>
      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
        {label}
        <input
          {...field}
          type="text"
          style={{
            width: '100%',
            padding: '8px 10px',
            border: '1px solid #ccc',
            borderRadius: 4,
            fontSize: 14,
            marginTop: 4,
          }}
          onChange={(e) => {
            field.onChange(e);
            setQuery(e.target.value);
            setOpen(true);
            setValue('placeId', null);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 200)}
        />
      </label>
      {open && results.length > 0 && (
        <ul
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            zIndex: 1000,
            background: '#fff',
            border: '1px solid #ccc',
            borderRadius: 4,
            margin: 0,
            padding: 0,
            listStyle: 'none',
            maxHeight: 220,
            overflowY: 'auto',
          }}
        >
          {results.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                style={{
                  display: 'block',
                  width: '100%',
                  textAlign: 'left',
                  padding: '8px 12px',
                  border: 'none',
                  background: 'none',
                  cursor: 'pointer',
                }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  field.onChange(p.shortTitle || p.title);
                  setValue('placeId', p.id);
                  setOpen(false);
                }}
              >
                <strong>{p.shortTitle || p.title}</strong>
                <br />
                <small style={{ color: '#666' }}>{p.address}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {placeIdValue && (
        <div style={{ fontSize: 11, color: '#16a34a', marginTop: 4 }}>
          Привязано к метке: {String(placeIdValue)}
        </div>
      )}
    </div>
  );
}

const AfishaForm = () => (
  <SimpleForm>
    <TextInput source="title" label="Название" validate={required()} fullWidth />
    <TextInput source="description" label="Описание" multiline fullWidth rows={3} />
    <VenueInput source="venue" label="Место проведения (можно выбрать из меток)" />
    <TextInput source="placeId" label="placeId" style={{ display: 'none' }} />
    <SelectInput source="category" label="Категория" choices={AFISHA_CATEGORIES} validate={required()} />
    <TextInput source="price" label="Цена" placeholder="Бесплатно / от 500 ₽" />
    <TextInput source="image" label="URL изображения" placeholder="/images/... или https://..." />
    <DateInput source="startsAt" label="Дата" validate={required()} />
    <TextInput source="time" label="Время" placeholder="19:00" />
    <SelectInput
      source="status"
      label="Статус"
      choices={[
        { id: 'draft', name: 'Черновик' },
        { id: 'published', name: 'Опубликовано' },
      ]}
    />
  </SimpleForm>
);

export const AfishaList = () => (
  <List
    resource="admin/afisha"
    dataProvider={afishaDataProvider as never}
    sort={{ field: 'date', order: 'ASC' }}
    perPage={50}
    exporter={false}
  >
    <Datagrid rowClick="edit" bulkActionButtons={false}>
      <TextField source="title" label="Название" />
      <FunctionField
        label="Дата"
        render={(r: AfishaEventDto) => (r.date ? new Date(r.date).toLocaleString('ru-RU') : '—')}
      />
      <TextField source="venue" label="Место" />
      <FunctionField
        label="Категория"
        render={(r: AfishaEventDto) =>
          AFISHA_CATEGORIES.find((c) => c.id === r.category)?.name || r.category || '—'
        }
      />
      <TextField source="price" label="Цена" />
      <FunctionField
        label="Статус"
        render={(r: { status?: string }) => statusNames[r.status || ''] || r.status || '—'}
      />
    </Datagrid>
  </List>
);

export const AfishaCreate = () => (
  <Create resource="admin/afisha" dataProvider={afishaDataProvider as never} redirect="list">
    <AfishaForm />
  </Create>
);

export const AfishaEdit = () => (
  <Edit resource="admin/afisha" dataProvider={afishaDataProvider as never} redirect="list">
    <AfishaForm />
  </Edit>
);
