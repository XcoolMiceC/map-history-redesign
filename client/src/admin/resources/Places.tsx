import {
  List,
  Datagrid,
  TextField,
  DateField,
  Edit,
  Show,
  SimpleForm,
  TextInput,
  SelectInput,
  BooleanInput,
  required,
} from 'react-admin';

const placeFilters = [
  <TextInput key="search" source="q" alwaysOn placeholder="Поиск по названию или адресу" />,
  <SelectInput
    key="category"
    source="category"
    choices={[
      { id: 'theatre', name: 'Театр' },
      { id: 'family', name: 'Семья' },
      { id: 'walk', name: 'Прогулка' },
      { id: 'museum', name: 'Музей' },
      { id: 'park', name: 'Парк' },
      { id: 'restaurant', name: 'Кафе/Ресторан' },
      { id: 'other', name: 'Другое' },
    ]}
    alwaysOn
  />,
  <SelectInput
    key="isPublic"
    source="isPublic"
    choices={[
      { id: 'true', name: 'Публичная' },
      { id: 'false', name: 'Приватная' },
    ]}
    alwaysOn
  />,
];

export const PlaceList = () => (
  <List filters={placeFilters} sort={{ field: 'created_at', order: 'DESC' }}>
    <Datagrid rowClick="edit">
      <TextField source="id" />
      <TextField source="title" />
      <TextField source="shortTitle" />
      <TextField source="address" />
      <TextField source="category" />
      <TextField source="isPublic" />
      <DateField source="created_at" />
    </Datagrid>
  </List>
);

export const PlaceEdit = () => (
  <Edit>
    <SimpleForm>
      <TextInput source="title" validate={required()} />
      <TextInput source="shortTitle" validate={required()} />
      <TextInput source="address" validate={required()} />
      <TextInput source="lat" validate={required()} />
      <TextInput source="lon" validate={required()} />
      <SelectInput
        source="category"
        choices={[
          { id: 'theatre', name: 'Театр' },
          { id: 'family', name: 'Семья' },
          { id: 'walk', name: 'Прогулка' },
          { id: 'museum', name: 'Музей' },
          { id: 'park', name: 'Парк' },
          { id: 'restaurant', name: 'Кафе/Ресторан' },
          { id: 'other', name: 'Другое' },
        ]}
        validate={required()}
      />
      <TextInput source="descriptionToday" multiline />
      <TextInput source="descriptionHistory" multiline />
      <BooleanInput source="isPublic" />
    </SimpleForm>
  </Edit>
);

export const PlaceShow = () => (
  <Show>
    <SimpleForm>
      <TextField source="title" />
      <TextField source="shortTitle" />
      <TextField source="address" />
      <TextField source="lat" />
      <TextField source="lon" />
      <TextField source="category" />
      <TextField source="descriptionToday" />
      <TextField source="descriptionHistory" />
      <TextField source="isPublic" />
      <DateField source="created_at" />
    </SimpleForm>
  </Show>
);
