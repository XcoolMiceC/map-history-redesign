import {
  List,
  Datagrid,
  TextField,
  EmailField,
  DateField,
  Edit,
  SimpleForm,
  SelectInput,
  TextInput,
  required,
} from 'react-admin';

const userFilters = [
  <TextInput key="search" source="q" alwaysOn placeholder="Поиск по email или имени" />,
];

export const UserList = () => (
  <List filters={userFilters} sort={{ field: 'created_at', order: 'DESC' }}>
    <Datagrid rowClick="edit">
      <TextField source="id" />
      <TextField source="name" />
      <EmailField source="email" />
      <TextField source="role" />
      <DateField source="created_at" />
    </Datagrid>
  </List>
);

const roleChoices = [
  { id: 'user', name: 'Пользователь' },
  { id: 'moderator', name: 'Модератор' },
  { id: 'admin', name: 'Администратор' },
];

export const UserEdit = () => (
  <Edit>
    <SimpleForm>
      <TextInput source="name" validate={required()} />
      <TextInput source="email" validate={required()} />
      <SelectInput source="role" choices={roleChoices} validate={required()} />
    </SimpleForm>
  </Edit>
);
