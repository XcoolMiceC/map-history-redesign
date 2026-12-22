import { useState } from 'react';
import {
  DateField,
  Datagrid,
  Edit,
  FunctionField,
  List,
  SaveButton,
  SelectInput,
  SimpleForm,
  TextField,
  TextInput,
  Toolbar,
  required,
  useNotify,
  useRecordContext,
} from 'react-admin';
import { Button, Chip } from '@mui/material';
import { api } from '../../api';
import { AdminEmpty } from '../components/AdminEmpty';

const roleNames: Record<string, string> = {
  user: 'Пользователь',
  moderator: 'Модератор',
  admin: 'Администратор',
};

const roleColors: Record<string, 'primary' | 'secondary' | 'default'> = {
  admin: 'primary',
  moderator: 'secondary',
  user: 'default',
};

const roleChoices = Object.entries(roleNames).map(([id, name]) => ({ id, name }));

const userFilters = [
  <TextInput key="search" source="search" label="Поиск" alwaysOn placeholder="Имя или email" />,
  <SelectInput
    key="role"
    source="role"
    label="Роль"
    choices={roleChoices}
    alwaysOn
    emptyText="Все роли"
  />,
];

function RevokeSessionsButton() {
  const record = useRecordContext();
  const notify = useNotify();
  const [busy, setBusy] = useState(false);

  if (!record?.id) return null;

  const handleRevoke = async () => {
    setBusy(true);
    try {
      const res = await api.admin.revokeUserSessions(record.id);
      if (!res.ok) {
        notify('Не удалось сбросить сессии', { type: 'error' });
        return;
      }
      notify(`Завершено активных сессий: ${res.data.revoked ?? 0}`, { type: 'success' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outlined"
      color="warning"
      disabled={busy}
      onClick={() => void handleRevoke()}
    >
      {busy ? 'Сброс…' : 'Сбросить все сессии'}
    </Button>
  );
}

const UserEditToolbar = () => (
  <Toolbar sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
    <SaveButton label="Сохранить изменения" />
    <RevokeSessionsButton />
  </Toolbar>
);

export const UserList = () => (
  <List
    title="Пользователи"
    filters={userFilters}
    sort={{ field: 'created_at', order: 'DESC' }}
    perPage={25}
    exporter={false}
    empty={
      <AdminEmpty
        title="Пользователи не найдены"
        description="Попробуйте сбросить фильтры поиска или дождитесь новых регистраций."
      />
    }
  >
    <Datagrid rowClick="edit" bulkActionButtons={false}>
      <TextField source="id" label="ID" />
      <TextField source="name" label="Имя" />
      <TextField source="email" label="Email" />
      <FunctionField
        label="Роль"
        sortable={false}
        render={(r: { role?: string }) => (
          <Chip
            size="small"
            label={roleNames[r.role || ''] || r.role || '—'}
            color={roleColors[r.role || ''] || 'default'}
            variant={r.role === 'admin' ? 'filled' : 'outlined'}
          />
        )}
      />
      <DateField source="created_at" label="Дата регистрации" showTime />
    </Datagrid>
  </List>
);

export const UserEdit = () => (
  <Edit title="Редактирование пользователя" mutationMode="pessimistic" redirect="list">
    <SimpleForm warnWhenUnsavedChanges toolbar={<UserEditToolbar />} sx={{ maxWidth: 640 }}>
      <TextInput source="name" label="Имя" validate={required()} fullWidth />
      <TextInput source="email" label="Email" type="email" validate={required()} fullWidth />
      <SelectInput source="role" label="Роль" choices={roleChoices} validate={required()} fullWidth />
    </SimpleForm>
  </Edit>
);
