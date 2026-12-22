import { Admin, Resource } from 'react-admin';
import polyglotI18nProvider from 'ra-i18n-polyglot';
import './admin.css';
import { authProvider } from './authProvider';
import { dataProvider } from './dataProvider';
import { UserList, UserEdit } from './resources/Users';
import { PlaceList, PlaceEdit, PlaceShow } from './resources/Places';
import { QueueList, QueueShow } from './resources/Queue';
import { AfishaList, AfishaCreate, AfishaEdit } from './resources/Afisha';
import { RouteList, RouteCreate, RouteEdit } from './resources/Routes';
import { adminTheme } from './theme';

// Russian interface for everything react-admin renders by default
const russianMessages = {
  // Названия ресурсов: иначе в заголовках страниц показывалось «Moderator/places»
  resources: {
    'moderator/queue': { name: 'Очередь на проверку |||| Очередь на проверку' },
    'moderator/places': { name: 'Метка |||| Метки' },
    'admin/users': { name: 'Пользователь |||| Пользователи' },
    'admin/afisha': { name: 'Событие |||| Афиша' },
    'admin/routes': { name: 'Маршрут |||| Маршруты' },
  },
  ra: {
    action: {
      add_filter: 'Добавить фильтр',
      add: 'Создать',
      back: 'Назад',
      bulk_actions: 'Действия',
      cancel: 'Отмена',
      clear_input_value: 'Очистить значение',
      clone: 'Копировать',
      close: 'Закрыть',
      confirm: 'Подтвердить',
      create: 'Создать',
      delete: 'Удалить',
      edit: 'Редактировать',
      export: 'Экспорт',
      list: 'Список',
      open_menu: 'Открыть меню',
      refresh: 'Обновить',
      remove: 'Убрать',
      remove_filter: 'Убрать фильтр',
      save: 'Сохранить',
      search: 'Поиск',
      select_all: 'Выбрать все',
      select_row: 'Выбрать строку',
      show: 'Просмотр',
      sort: 'Сортировать',
      undo: 'Отменить',
      unselect: 'Снять выделение',
      update: 'Обновить',
    },
    boolean: { true: 'Да', false: 'Нет', null: '—' },
    page: {
      list: '%{name} — список',
      edit: '%{name} #%{id}',
      show: '%{name} #%{id}',
      create: 'Создать %{name}',
      dashboard: 'Главная',
    },
    message: {
      about: 'О проекте',
      are_you_sure: 'Вы уверены?',
      bulk_delete_content:
        'Вы собираетесь удалить %{smart_count} запись |||| Вы собираетесь удалить %{smart_count} записей.',
      bulk_delete_title: 'Удалить %{smart_count} записи |||| Удалить %{smart_count} записей',
      delete_content: 'Вы уверены, что хотите удалить эту запись?',
      delete_title: 'Удалить %{name} #%{id}',
      error: 'Ошибка',
      invalid_form: 'Проверьте выделенные поля',
      loading: 'Загрузка…',
      no: 'Нет',
      not_found: 'Не найдено',
      notify_data_router_error:
        'Вы отключены от API-сервера, переход к другой странице отменён.',
      unsaved_changes:
        'У вас есть несохранённые изменения. Если вы уйдёте сейчас, изменения будут потеряны.',
      yes: 'Да',
      auth_error: 'Проверка учётных данных не удалась',
      http_error: 'Ошибка связи с сервером',
      data_provider_error: 'Ошибка данных. Проверьте консоль.',
      i18n_error: 'Не удалось загрузить язык',
      cancelled: 'Отменено',
      empty: 'Нет данных для отображения',
      loading_page: 'Загрузка…',
      more_info: 'Подробнее',
      more_info_title: 'Ошибки при загрузке',
      notification_updated: 'Уведомление обновлено',
      page_error: 'Страница не найдена',
      unauthorized: 'Нет прав для этого действия',
    },
    navigation: {
      no_results: 'Ничего не найдено',
      no_more_results: 'Страница %{page} вне диапазона. Вернитесь на предыдущую.',
      page_out_of_boundaries: 'Страница %{page} вне диапазона',
      page_out_from_end: 'Это последняя страница',
      page_out_from_begin: 'Это первая страница',
      page_range_info: '%{offsetBegin}–%{offsetEnd} из %{total}',
      partial_page_range_info: '%{offsetBegin}–%{offsetEnd} из более чем %{offsetEnd}',
      current_page: 'Страница %{page}',
      page: 'Перейти на страницу %{page}',
      first: 'На первую страницу',
      last: 'На последнюю страницу',
      next: 'На следующую страницу',
      previous: 'На предыдущую страницу',
      page_rows_per_page: 'Строк на странице:',
      skip_nav: 'Перейти к содержимому',
    },
    input: {
      file: { upload_several: 'Перетащите файлы сюда или нажмите, чтобы выбрать',
             upload_single: 'Перетащите файл сюда или нажмите, чтобы выбрать' },
      password: { toggle_visible: 'Показать пароль', toggle_hidden: 'Скрыть пароль' },
      rich_text: { sanitize_source: 'Убрать HTML', sanitize_content: 'Очистить HTML' },
      search: { clear: 'Очистить поиск' },
      references: { all_missing: 'Все связанные записи не найдены' },
    },
    sort: { sort_by: 'Сортировать по %{field} %{order}', ASC: 'по возрастанию', DESC: 'по убыванию' },
    auth: {
      auth_check_error: 'Ошибка проверки входа, повторите вход.',
      user_menu: 'Меню пользователя',
      username: 'Логин',
      password: 'Пароль',
      sign_in: 'Войти',
      sign_in_error: 'Ошибка входа, попробуйте ещё раз',
      logout: 'Выйти',
    },
  },
};

const i18nProvider = polyglotI18nProvider(() => russianMessages as never, 'ru');

export function AdminApp({ basename = '/admin' }: { basename?: string }) {
  return (
    <Admin
      basename={basename}
      requireAuth
      disableTelemetry
      dataProvider={dataProvider}
      authProvider={authProvider}
      i18nProvider={i18nProvider}
      theme={adminTheme}
      title="Админка — Культурный Челябинск"
    >
      <Resource name="moderator/queue" list={QueueList} show={QueueShow} options={{ label: 'Очередь на проверку' }} />
      <Resource name="moderator/places" list={PlaceList} edit={PlaceEdit} show={PlaceShow} options={{ label: 'Метки' }} />
      <Resource name="admin/users" list={UserList} edit={UserEdit} options={{ label: 'Пользователи' }} />
      <Resource
        name="admin/afisha"
        list={AfishaList}
        create={AfishaCreate}
        edit={AfishaEdit}
        options={{ label: 'Афиша' }}
      />
      <Resource
        name="admin/routes"
        list={RouteList}
        create={RouteCreate}
        edit={RouteEdit}
        options={{ label: 'Маршруты' }}
      />
    </Admin>
  );
}
