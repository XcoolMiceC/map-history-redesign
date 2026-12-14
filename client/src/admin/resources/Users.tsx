import {
  DateField,
  Datagrid,
  Edit,
  FunctionField,
  List,
  SelectInput,
  SimpleForm,
  TextField,
  TextInput,
  required,
} from 'react-admin';

const roleNames: Record<string, string> = {
  user: 'Пользователь',
  moderator: 'Модератор',
  admin: 'Администратор',
};

const roleChoices = Object.entries(roleNames).map(([id, name]) => ({ id, name }));

// react-admin filters send strings; dataProvider maps them to query params
const userFilters = [
  <TextInput key="search" source="search" alwaysOn placeholder="Имя или email" />,
  <SelectInput
    key="role"
    source="role"
    label="Роль"
    choices={roleChoices}
    alwaysOn
    emptyText="Все роли"
  />,
];

export const UserList = () => (
  <List
    filters={userFilters}
    sort={{ field: 'created_at', order: 'DESC' }}
    perPage={25}
    exporter={false}
  >
    <Datagrid rowClick="edit">
      <TextField source="id" label="ID" />
      <TextField source="name" label="Имя" />
      <TextField source="email" label="Email" />
      <FunctionField
        label="Роль"
        sortable={false}
        render={(r: { role?: string }) => roleNames[r.role || ''] || r.role}
      />
      <DateField source="created_at" label="Дата регистрации" showTime />
    </Datagrid>
  </List>
);

export const UserEdit = () => (
  <Edit redirect="list">
    <SimpleForm warnWhenUnsavedChanges>
      <TextInput source="name" label="Имя" validate={required()} fullWidth />
      <TextInput source="email" label="Email" type="email" validate={required()} fullWidth />
      <SelectInput source="role" label="Роль" choices={roleChoices} validate={required()} />
    </SimpleForm>
  </Edit>
);
