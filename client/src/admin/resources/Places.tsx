import {
  BooleanInput,
  BooleanField,
  DateField,
  Datagrid,
  Edit,
  FunctionField,
  List,
  NumberInput,
  SelectInput,
  Show,
  SimpleForm,
  SimpleShowLayout,
  TextField,
  TextInput,
  required,
} from 'react-admin';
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

const publicChoices = [
  { id: 'true', name: 'Публичная' },
  { id: 'false', name: 'Приватная' },
];

const categoryOf = (r: { category?: string }) => categoryNames[r.category || ''] || r.category || '—';
const statusOf = (r: { status?: string }) => statusNames[r.status || ''] || r.status || '—';
const authorOf = (r: { authorName?: string; authorEmail?: string }) =>
  r.authorName ? `${r.authorName} (${r.authorEmail})` : r.authorEmail || '—';

// react-admin filters send strings; the dataProvider maps them to query params
const placeFilters = [
  <TextInput key="title" source="title" label="Поиск" alwaysOn placeholder="Название, адрес или автор" />,
  <SelectInput key="category" source="category" label="Категория" choices={categoryChoices} alwaysOn emptyText="Все категории" />,
  <SelectInput key="status" source="status" label="Статус" choices={statusChoices} alwaysOn emptyText="Все статусы" />,
  <SelectInput key="isPublic" source="isPublic" label="Видимость" choices={publicChoices} alwaysOn emptyText="Публичные и приватные" />,
];

export const PlaceList = () => (
  <List
    filters={placeFilters}
    sort={{ field: 'created_at', order: 'DESC' }}
    perPage={25}
    exporter={false}
  >
    <Datagrid rowClick="edit" bulkActionButtons={false}>
      <TextField source="title" label="Название" sortable={false} />
      <TextField source="address" label="Адрес" sortable={false} />
      <FunctionField label="Категория" sortable={false} render={categoryOf} />
      <FunctionField label="Автор" sortable={false} render={authorOf} />
      <FunctionField
        label="Видимость"
        sortable={false}
        render={(r: { isPublic?: boolean }) => (r.isPublic ? 'Публичная' : 'Приватная')}
      />
      <FunctionField label="Статус" sortable={false} render={statusOf} />
      <DateField source="createdAt" label="Создана" showTime sortable={false} />
      <DateField source="moderatedAt" label="Проверена" showTime sortable={false} />
    </Datagrid>
  </List>
);

export const PlaceEdit = () => (
  <Edit redirect="list">
    <SimpleForm warnWhenUnsavedChanges>
      <TextInput source="title" label="Название" validate={required()} fullWidth />
      <TextInput source="shortTitle" label="Короткое название (для карточки)" validate={required()} fullWidth />
      <TextInput source="address" label="Адрес" validate={required()} fullWidth />
      <NumberInput source="lat" label="Широта" validate={required()} step={0.000001} />
      <NumberInput source="lon" label="Долгота" validate={required()} step={0.000001} />
      <SelectInput source="category" label="Категория" choices={categoryChoices} validate={required()} />
      <TextInput source="descriptionToday" label="Описание — «Сегодня»" multiline fullWidth rows={3} />
      <TextInput source="descriptionHistory" label="Описание — «Что было раньше»" multiline fullWidth rows={3} />
      <BooleanInput source="isPublic" label="Публичная метка" />
      <SelectInput
        source="status"
        label="Статус модерации"
        choices={statusChoices}
        helperText="Смена статуса не отправляет метку на повторную проверку"
      />
      <TextInput source="rejectReason" label="Причина отклонения" fullWidth helperText="Видна автору метки" />
      <TextInput source="authorEmail" label="Автор" disabled helperText="Автор — владелец метки на сайте" />
    </SimpleForm>
  </Edit>
);

export const PlaceShow = () => (
  <Show actions={<PlaceShowActions />} sx={{ '& .RaShow-card': { maxWidth: 1200, p: 3 } }}>
    <SimpleShowLayout>
      <PlaceCardBody />
    </SimpleShowLayout>
  </Show>
);
