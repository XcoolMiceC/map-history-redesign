import { Admin, Resource } from 'react-admin';
import polyglotI18nProvider from 'ra-i18n-polyglot';
import RussianTranslation from 'ra-language-russian';
import { authProvider } from './authProvider';
import { dataProvider } from './dataProvider';
import { UserList, UserEdit } from './resources/Users';
import { PlaceList, PlaceEdit, PlaceShow } from './resources/Places';

const i18nProvider = polyglotI18nProvider(() => RussianTranslation, 'ru');

export function AdminApp() {
  return (
    <Admin
      dataProvider={dataProvider}
      authProvider={authProvider}
      i18nProvider={i18nProvider}
      title="Админка — Культурный Челябинск"
    >
      <Resource name="admin/users" list={UserList} edit={UserEdit} />
      <Resource name="moderator/places" list={PlaceList} edit={PlaceEdit} show={PlaceShow} />
    </Admin>
  );
}
