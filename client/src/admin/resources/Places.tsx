import {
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
  required,
} from 'react-admin';
import { Chip, Stack } from '@mui/material';
import { AdminEmpty } from '../components/AdminEmpty';
import { PlaceCardBody } from './PlaceCard';
import { PlaceShowActions } from './PlaceActions';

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
      />
    }
  >
    <Datagrid rowClick="edit" bulkActionButtons={false}>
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
      <DateField source="createdAt" label="Создана" showTime sortable={false} emptyText="—" />
      <DateField source="moderatedAt" label="Проверена" showTime sortable={false} emptyText="—" />
    </Datagrid>
  </List>
);

export const PlaceEdit = () => (
  <Edit title="Редактирование метки" mutationMode="pessimistic" redirect="list">
    <SimpleForm warnWhenUnsavedChanges toolbar={<PlaceEditToolbar />} sx={{ maxWidth: 820 }}>
      <TextInput source="title" label="Название" validate={required()} fullWidth />
      <TextInput
        source="shortTitle"
        label="Короткое название (для карточки)"
        validate={required()}
        fullWidth
      />
      <TextInput source="address" label="Адрес" validate={required()} fullWidth />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ width: '100%' }}>
        <NumberInput source="lat" label="Широта" validate={required()} step={0.000001} sx={{ flex: 1 }} />
        <NumberInput source="lon" label="Долгота" validate={required()} step={0.000001} sx={{ flex: 1 }} />
        <SelectInput
          source="category"
          label="Категория"
          choices={categoryChoices}
          validate={required()}
          sx={{ flex: 1 }}
        />
      </Stack>
      <TextInput source="descriptionToday" label="Описание — «Сегодня»" multiline fullWidth minRows={3} />
      <TextInput
        source="descriptionHistory"
        label="Описание — «Что было раньше»"
        multiline
        fullWidth
        minRows={3}
      />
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
