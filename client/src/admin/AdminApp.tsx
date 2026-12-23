import { useState, type FormEvent } from 'react';
import { Admin, Resource, useLogin, useNotify } from 'react-admin';
import polyglotI18nProvider from 'ra-i18n-polyglot';
import baseRussianMessages from 'ra-language-russian';
import { CalendarDays, Inbox, MapPin, Route as RouteIcon, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import './admin.css';
import { IS_STATIC_DEMO, IS_SUPABASE_MODE } from '../api';
import { STATIC_DEMO_CREDENTIALS } from '../lib/staticBackend';
import { authProvider } from './authProvider';
import { dataProvider } from './dataProvider';
import { UserList, UserCreate, UserEdit } from './resources/Users';
import { PlaceList, PlaceCreate, PlaceEdit, PlaceShow } from './resources/Places';
import { QueueList, QueueShow } from './resources/Queue';
import { AfishaList, AfishaCreate, AfishaEdit } from './resources/Afisha';
import { RouteList, RouteCreate, RouteEdit } from './resources/Routes';
import { adminTheme } from './theme';
import { AdminLayout } from './AdminLayout';
import { Dashboard } from './Dashboard';

const QueueIcon = () => <Inbox size={19} />;
const PlacesIcon = () => <MapPin size={19} />;
const UsersIcon = () => <Users size={19} />;
const AfishaIcon = () => <CalendarDays size={19} />;
const RoutesIcon = () => <RouteIcon size={19} />;

const baseRa = (baseRussianMessages as unknown as { ra?: Record<string, Record<string, unknown>> }).ra ?? {};

// Полная русская локализация поверх ra-language-russian + все ключи react-admin 4.16
// (включая ra.page.empty, ra.page.invite, ra.notification.*, ra.validation.*).
const russianMessages = {
  ...baseRussianMessages,
  resources: {
    queue: { name: 'Очередь на проверку |||| Очередь на проверку' },
    places: { name: 'Метка |||| Метки' },
    users: { name: 'Пользователь |||| Пользователи' },
    afisha: { name: 'Событие |||| Афиша' },
    routes: { name: 'Маршрут |||| Маршруты' },
  },
  ra: {
    ...baseRa,
    action: {
      ...(baseRa.action ?? {}),
      add_filter: 'Добавить фильтр',
      add: 'Создать',
      back: 'Назад',
      bulk_actions: 'Выбрано: %{smart_count}',
      cancel: 'Отмена',
      clear_array_input: 'Очистить список',
      clear_input_value: 'Очистить значение',
      clone: 'Копировать',
      close: 'Закрыть',
      close_menu: 'Свернуть меню',
      confirm: 'Подтвердить',
      create: 'Создать',
      create_item: 'Создать %{item}',
      delete: 'Удалить',
      edit: 'Редактировать',
      expand: 'Развернуть',
      export: 'Экспорт',
      list: 'Список',
      move_down: 'Ниже',
      move_up: 'Выше',
      open: 'Открыть',
      open_menu: 'Открыть меню',
      refresh: 'Обновить',
      remove: 'Убрать',
      remove_all_filters: 'Сбросить все фильтры',
      remove_filter: 'Убрать фильтр',
      save: 'Сохранить',
      search: 'Поиск',
      select_all: 'Выбрать все',
      select_columns: 'Столбцы',
      select_row: 'Выбрать строку',
      show: 'Просмотр',
      sort: 'Сортировать',
      toggle_theme: 'Сменить тему',
      undo: 'Отменить',
      unselect: 'Снять выделение',
      update: 'Обновить',
    },
    boolean: {
      ...(baseRa.boolean ?? {}),
      true: 'Да',
      false: 'Нет',
      null: '—',
    },
    page: {
      ...(baseRa.page ?? {}),
      create: 'Создать: %{name}',
      dashboard: 'Главная',
      edit: '%{name} #%{id}',
      empty: 'В разделе «%{name}» пока нет записей',
      error: 'Что-то пошло не так',
      invite: 'Хотите создать первую запись?',
      list: '%{name}',
      loading: 'Загрузка…',
      not_found: 'Страница не найдена',
      show: '%{name} #%{id}',
    },
    message: {
      ...(baseRa.message ?? {}),
      about: 'О проекте',
      are_you_sure: 'Вы уверены?',
      auth_error: 'Проверка учётных данных не удалась',
      bulk_delete_content:
        'Вы собираетесь удалить %{smart_count} запись |||| Вы собираетесь удалить %{smart_count} записей.',
      bulk_delete_title: 'Удалить %{smart_count} запись |||| Удалить %{smart_count} записей',
      bulk_update_content:
        'Обновить %{smart_count} запись |||| Обновить %{smart_count} записей?',
      bulk_update_title: 'Обновить %{smart_count} запись |||| Обновить %{smart_count} записей',
      clear_array_input: 'Очистить весь список?',
      delete_content: 'Вы уверены, что хотите удалить эту запись?',
      delete_title: 'Удалить %{name} #%{id}',
      details: 'Подробности',
      error: 'Произошла ошибка. Попробуйте обновить страницу.',
      invalid_form: 'Проверьте выделенные поля',
      loading: 'Загрузка…',
      no: 'Нет',
      not_found: 'Запись не найдена',
      unsaved_changes:
        'Есть несохранённые изменения. Если уйти сейчас, они будут потеряны.',
      yes: 'Да',
    },
    navigation: {
      ...(baseRa.navigation ?? {}),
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
    notification: {
      ...(baseRa.notification ?? {}),
      updated: 'Запись обновлена |||| Обновлено записей: %{smart_count}',
      created: 'Запись создана',
      deleted: 'Запись удалена |||| Удалено записей: %{smart_count}',
      bad_item: 'Некорректные данные',
      item_doesnt_exist: 'Запись не найдена',
      http_error: 'Ошибка связи с сервером',
      data_provider_error: 'Ошибка загрузки данных',
      i18n_error: 'Ошибка загрузки локализации',
      canceled: 'Действие отменено',
      logged_out: 'Сессия завершена, выполните вход повторно',
      not_authorized: 'Нет прав для доступа к этому разделу',
    },
    validation: {
      ...(baseRa.validation ?? {}),
      required: 'Обязательное поле',
      minLength: 'Минимум символов: %{min}',
      maxLength: 'Максимум символов: %{max}',
      minValue: 'Минимальное значение: %{min}',
      maxValue: 'Максимальное значение: %{max}',
      number: 'Должно быть числом',
      email: 'Некорректный email',
      oneOf: 'Должно быть одним из: %{options}',
      regex: 'Неверный формат значения',
    },
    input: {
      ...(baseRa.input ?? {}),
      file: {
        upload_several: 'Перетащите файлы сюда или нажмите, чтобы выбрать',
        upload_single: 'Перетащите файл сюда или нажмите, чтобы выбрать',
      },
      password: { toggle_visible: 'Показать пароль', toggle_hidden: 'Скрыть пароль' },
      rich_text: { sanitize_source: 'Убрать HTML', sanitize_content: 'Очистить HTML' },
      search: { clear: 'Очистить поиск' },
      references: { all_missing: 'Связанные записи не найдены' },
    },
    sort: {
      sort_by: 'Сортировать по %{field} %{order}',
      ASC: 'по возрастанию',
      DESC: 'по убыванию',
    },
    auth: {
      ...(baseRa.auth ?? {}),
      auth_check_error: 'Выполните вход для продолжения',
      user_menu: 'Меню пользователя',
      username: 'Логин (Email)',
      password: 'Пароль',
      sign_in: 'Войти',
      sign_in_error: 'Неверный логин или пароль',
      logout: 'Выйти',
    },
  },
};

const i18nProvider = polyglotI18nProvider(() => russianMessages as never, 'ru');

function BrandedAdminLogin() {
  const login = useLogin();
  const notify = useNotify();
  const [username, setUsername] = useState<string>(
    IS_STATIC_DEMO ? STATIC_DEMO_CREDENTIALS.admin.email : '',
  );
  const [password, setPassword] = useState<string>(
    IS_STATIC_DEMO ? STATIC_DEMO_CREDENTIALS.admin.password : '',
  );
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await login({ username, password });
    } catch (err) {
      notify((err as Error)?.message || 'Неверный логин или пароль', { type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        background: '#eff3ef',
        fontFamily: '"Golos Text", system-ui, -apple-system, sans-serif',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 420,
          background: '#fff',
          borderRadius: 20,
          border: '1px solid #d5e2d5',
          boxShadow: '0 16px 40px rgba(24, 52, 34, 0.08)',
          padding: 28,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <img
            src={`${import.meta.env.BASE_URL}images/logo.webp`}
            alt=""
            width={40}
            height={40}
            style={{ width: 40, height: 40, objectFit: 'contain', flexShrink: 0 }}
          />
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#236e40', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Культурный Челябинск · 2027
            </div>
            <h1 style={{ margin: '2px 0 0', fontSize: 22, fontWeight: 700, color: '#142419' }}>
              Панель администратора
            </h1>
          </div>
        </div>
        <p style={{ margin: '0 0 18px', fontSize: 13.5, color: '#55665b', lineHeight: 1.45 }}>
          {IS_STATIC_DEMO
            ? 'Демо-режим в браузере — изменения сохраняются локально.'
            : 'Войдите с учётной записью администратора или модератора.'}
        </p>

        <form onSubmit={(e) => void submit(e)} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label style={{ fontSize: 13, fontWeight: 600, color: '#1f3326' }}>
            Логин (Email)
            <input
              type="email"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin@chelyabinsk2027.local"
              autoComplete="username"
              required
              style={{
                width: '100%',
                boxSizing: 'border-box',
                marginTop: 5,
                padding: '10px 12px',
                borderRadius: 10,
                border: '1px solid #cbd5e1',
                fontSize: 14,
              }}
            />
          </label>

          <label style={{ fontSize: 13, fontWeight: 600, color: '#1f3326' }}>
            Пароль
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              style={{
                width: '100%',
                boxSizing: 'border-box',
                marginTop: 5,
                padding: '10px 12px',
                borderRadius: 10,
                border: '1px solid #cbd5e1',
                fontSize: 14,
              }}
            />
          </label>

          <button
            type="submit"
            disabled={busy}
            style={{
              marginTop: 6,
              padding: '11px 18px',
              borderRadius: 12,
              border: 'none',
              background: '#236e40',
              color: '#fff',
              fontSize: 14.5,
              fontWeight: 700,
              cursor: busy ? 'wait' : 'pointer',
            }}
          >
            {busy ? 'Вход…' : 'Войти в админку'}
          </button>
        </form>

        {IS_STATIC_DEMO && (
          <div
            style={{
              marginTop: 18,
              padding: '12px 14px',
              borderRadius: 12,
              background: '#f3f8f4',
              border: '1px solid #d5e5d8',
              fontSize: 12.5,
              color: '#2b4032',
              lineHeight: 1.5,
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Демо-доступы:</div>
            <div>
              Админ: <code>{STATIC_DEMO_CREDENTIALS.admin.email}</code> /{' '}
              <code>{STATIC_DEMO_CREDENTIALS.admin.password}</code>
            </div>
            <div>
              Модератор: <code>{STATIC_DEMO_CREDENTIALS.moderator.email}</code> /{' '}
              <code>{STATIC_DEMO_CREDENTIALS.moderator.password}</code>
            </div>
          </div>
        )}

        <div style={{ marginTop: 14, textAlign: 'center' }}>
          <Link to="/" style={{ fontSize: 13, fontWeight: 600, color: '#236e40', textDecoration: 'none' }}>
            ← Вернуться на сайт
          </Link>
        </div>
      </div>
    </main>
  );
}

export function AdminApp({ basename = '/admin' }: { basename?: string }) {
  return (
    <Admin
      basename={basename}
      layout={AdminLayout}
      dashboard={Dashboard}
      loginPage={IS_SUPABASE_MODE || IS_STATIC_DEMO ? BrandedAdminLogin : undefined}
      requireAuth
      disableTelemetry
      dataProvider={dataProvider}
      authProvider={authProvider}
      i18nProvider={i18nProvider}
      theme={adminTheme}
      title="Админка — Культурный Челябинск"
    >
      <Resource
        name="queue"
        list={QueueList}
        show={QueueShow}
        icon={QueueIcon}
        options={{ label: 'Очередь на проверку' }}
      />
      <Resource
        name="places"
        list={PlaceList}
        create={PlaceCreate}
        edit={PlaceEdit}
        show={PlaceShow}
        icon={PlacesIcon}
        options={{ label: 'Метки' }}
      />
      <Resource
        name="users"
        list={UserList}
        create={UserCreate}
        edit={UserEdit}
        icon={UsersIcon}
        options={{ label: 'Пользователи' }}
      />
      <Resource
        name="afisha"
        list={AfishaList}
        create={AfishaCreate}
        edit={AfishaEdit}
        icon={AfishaIcon}
        options={{ label: 'Афиша' }}
      />
      <Resource
        name="routes"
        list={RouteList}
        create={RouteCreate}
        edit={RouteEdit}
        icon={RoutesIcon}
        options={{ label: 'Маршруты' }}
      />
    </Admin>
  );
}
