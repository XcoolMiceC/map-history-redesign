import { FunctionField } from 'react-admin';
import {
  DateField,
  Datagrid,
  List,
  Show,
  SimpleShowLayout,
  TextField,
} from 'react-admin';
import { categoryNames } from '../dataProvider';
import { ModerationButtons } from './PlaceActions';
import { PlaceCardBody } from './PlaceCard';

export const QueueList = () => (
  <List
    sort={{ field: 'created_at', order: 'ASC' }}
    perPage={50}
    pagination={false}
    exporter={false}
    empty={false}
    title="Очередь на проверку"
  >
    <Datagrid rowClick="show" bulkActionButtons={false}>
      <TextField source="title" label="Название" />
      <TextField source="address" label="Адрес" />
      <FunctionField label="Категория" sortable={false} render={(r: { category: string }) => categoryNames[r.category] || r.category} />
      <FunctionField label="Автор" sortable={false} render={(r: { authorName?: string; authorEmail?: string }) => r.authorName ? `${r.authorName} (${r.authorEmail})` : r.authorEmail || '—'} />
      <DateField source="createdAt" label="Отправлена" showTime sortable={false} />
      <FunctionField label="Действия" sortable={false} render={() => <ModerationButtons />} />
    </Datagrid>
  </List>
);

export const QueueShow = () => (
  <Show sx={{ '& .RaShow-card': { maxWidth: 1200, p: 3 } }}>
    <SimpleShowLayout>
      <PlaceCardBody />
    </SimpleShowLayout>
  </Show>
);
