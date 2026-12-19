import express from 'express';
import fs from 'fs';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import db, { userDb, userPlacesDb, favoritesDb, statusForSubmission } from './database.js';
import { generateToken, authMiddleware, optionalAuth, moderatorMiddleware, adminMiddleware } from './auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// User-uploaded images (the only static content the API serves)
const uploadsDir = path.join(__dirname, 'uploads');
app.use('/uploads', express.static(uploadsDir));

// Mock data for system places (read-only)
const systemPlaces = [
  {
    id: 'theatre',
    type: 'system',
    category: 'theatre',
    title: 'Челябинский государственный Молодёжный театр',
    shortTitle: 'Молодёжный театр',
    address: 'ул. Кирова, 116',
    coords: [55.1644, 61.4026],
    images: {
      today: '/images/theatre-today.png',
      history: '/images/theatre-history.png'
    },
    today: {
      badge: '2027 · Афиша',
      desc: '17 июня в 19:00 — «Собачье сердце» по роману М. Булгакова. Театр для всей семьи, сочетающий классику и современный взгляд на искусство.',
      event: { title: 'Собачье сердце', date: '2027-06-17', time: '19:00' }
    },
    history: {
      badge: '1903–1980 · Архив',
      desc: 'Народный дом открылся в ноябре 1903 года. Здесь размещался самый крупный в городе театрально-концертный зал, библиотека-читальня и первый детский сад.',
      period: '1903–1980'
    }
  },
  {
    id: 'kirovka',
    type: 'system',
    category: 'family',
    title: 'Культурный кластер «Кировка»',
    shortTitle: 'Кластер «Кировка»',
    address: 'ул. Кирова, 94',
    coords: [55.1618, 61.4011],
    today: {
      badge: 'Выходной · Бесплатно',
      desc: '«Песочные истории» — крепость из кинетического песка и история города на ощупь. В День города здесь проходит акция «Челябинск читающий».'
    },
    history: {
      badge: '1930–1990 · Архив',
      desc: 'В прошлом — главная торговая магистраль Уфимская с купеческими домами, типографиями и первыми городскими фотоателье середины XX века.',
      period: '1930–1990'
    }
  },
  {
    id: 'miass',
    type: 'system',
    category: 'walk',
    title: 'Набережная реки Миасс',
    shortTitle: 'Набережная Миасса',
    address: 'ул. Труда, 153',
    coords: [55.1691, 61.4048],
    today: {
      badge: '13.09 · Праздник',
      desc: 'Вернисаж общественных организаций и творческих союзов города. Открытые лекции, уличные выставки и музыкальные вечера у воды.',
      event: { title: 'Вернисаж', date: '2027-09-13' }
    },
    history: {
      badge: '1940–1985 · Архив',
      desc: 'Рядом с Хлебной площадью располагались деревянные пристани, торговые ряды и первые каменные мосты, связывавшие центр с Заречьем.',
      period: '1940–1985'
    }
  },
  {
    id: 'library',
    type: 'system',
    category: 'family',
    title: 'Детская библиотека №17',
    shortTitle: 'Библиотека №17',
    address: 'ул. Свободы, 88',
    coords: [55.1629, 61.4112],
    today: {
      badge: 'Будний вечер · 0+',
      desc: '«Мамины сказки» (0+), мастер-класс по росписи фигурок и настольная «Озорная игротека» — игры серии «Удивительный Челябинск».'
    },
    history: {
      badge: '1950–1990 · Архив',
      desc: 'Открыта в послевоенные годы как районный читальный зал и кружок юных краеведов, где школьники собирали первые фотоальбомы города.',
      period: '1950–1990'
    }
  }
];

// Routes for system places
const routes = [
  {
    id: 'family',
    title: 'Молодая семья с ребёнком',
    audience: 'Семья с детьми',
    duration: '3–4 ч',
    budget: 'Бесплатно / до 500 ₽',
    stops: [
      { num: 1, title: 'Кластер «Кировка» · «Песочные истории»', desc: 'Крепость из кинетического песка, история города на ощупь', placeId: 'kirovka' },
      { num: 2, title: '«Озорная игротека»', desc: 'Настольные игры «Удивительный Челябинск»', placeId: 'kirovka' },
      { num: 3, title: 'Детская библиотека №17 (0+)', desc: 'Мастер-класс по росписи фигурок и «Мамины сказки»', placeId: 'library' }
    ]
  }
];

// Helper to format user place for API
function formatUserPlace(place) {
  return {
    id: `user-${place.id}`,
    type: 'user',
    category: place.category,
    title: place.title,
    shortTitle: place.short_title,
    address: place.address,
    coords: [place.lat, place.lon],
    today: {
      badge: '2027',
      desc: place.description_today || ''
    },
    history: {
      badge: 'История',
      desc: place.description_history || ''
    },
    isPublic: place.is_public === 1,
    status: place.status || 'approved',
    rejectReason: place.reject_reason || null,
    moderatedAt: place.moderated_at || null,
    authorId: place.user_id,
    authorName: place.author_name || null,
    authorEmail: place.author_email || null,
    images: {
      today: place.image_today || null,
      history: place.image_history || null
    },
    userId: place.user_id,
    createdAt: place.created_at
  };
}

// Auth Routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Все поля обязательны' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Пароль должен быть не менее 6 символов' });
    }

    const existingUser = userDb.findByEmail(email);
    if (existingUser) {
      return res.status(400).json({ error: 'Пользователь с таким email уже существует' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const result = userDb.create(email, hashedPassword, name);

    const token = generateToken(result.lastInsertRowid);
    res.cookie('auth_token', token, {
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: 'strict'
    });

    res.json({
      success: true,
      user: { id: result.lastInsertRowid, email, name }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Ошибка регистрации' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email и пароль обязательны' });
    }

    const user = userDb.findByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Неверный email или пароль' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Неверный email или пароль' });
    }

    const token = generateToken(user.id);
    res.cookie('auth_token', token, {
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: 'strict'
    });

    res.json({
      success: true,
      user: { id: user.id, email: user.email, name: user.name }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Ошибка входа' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('auth_token');
  res.json({ success: true });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  const user = userDb.findById(req.userId);
  if (!user) {
    return res.status(404).json({ error: 'Пользователь не найден' });
  }
  res.json({ user });
});

// Places API (system + user places)
app.get('/api/places', optionalAuth, (req, res) => {
  const { category, search } = req.query;

  let places = [...systemPlaces];

  // Add user places
  const userPlaces = userPlacesDb.findAll(req.userId);
  places = places.concat(userPlaces.map(formatUserPlace));

  // Filter by category
  if (category && category !== 'all') {
    places = places.filter(p => p.category === category);
  }

  // Search
  if (search) {
    const q = search.toLowerCase();
    places = places.filter(p =>
      p.title.toLowerCase().includes(q) ||
      p.address.toLowerCase().includes(q)
    );
  }

  res.json(places);
});

// Query params shared by the moderator/admin place list:
// ?search=&category=&status=&isPublic=&page=&perPage=&sort=field:order
const PLACE_SORT_FIELDS = {
  title: 'title',
  address: 'address',
  category: 'category',
  created_at: 'created_at',
  updated_at: 'updated_at',
  lat: 'lat',
  lon: 'lon',
  is_public: 'is_public',
  status: 'status'
};
const PLACE_SORT_COLUMNS = Object.fromEntries(Object.entries(PLACE_SORT_FIELDS).map(([js, sql]) => [js, sql]));

function readPlaceFilters(req) {
  const { search = '', category, status, isPublic, sort = 'created_at:DESC', page = '1', perPage = '25' } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const perPageNum = Math.min(100, Math.max(1, parseInt(perPage, 10) || 25));

  const [sortField = 'created_at', sortOrder = 'DESC'] = String(sort).split(':');
  const direction = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
  const orderBy = PLACE_SORT_COLUMNS[sortField] || 'created_at';

  return { search: String(search).trim(), category, status, isPublic, pageNum, perPageNum, orderBy, direction };
}

function placeFilterSql(f) {
  const where = [];
  const params = [];
  if (f.search) {
    // Each word must match some field (title, address or author)
    for (const word of f.search.toLowerCase().split(/\s+/)) {
      where.push("(LOWER(up.title) LIKE ? OR LOWER(up.address) LIKE ? OR LOWER(u.name) LIKE ? OR LOWER(u.email) LIKE ?)");
      const like = `%${word}%`;
      params.push(like, like, like, like);
    }
  }
  if (f.category) { where.push('up.category = ?'); params.push(f.category); }
  if (['pending', 'approved', 'rejected'].includes(f.status)) { where.push('up.status = ?'); params.push(f.status); }
  if (f.isPublic === 'true' || f.isPublic === 'false') { where.push('up.is_public = ?'); params.push(f.isPublic === 'true' ? 1 : 0); }
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

const PLACE_SELECT = `
  SELECT up.*, u.name AS author_name, u.email AS author_email
  FROM user_places up
  JOIN users u ON u.id = up.user_id`;

function paginatePlaces(f, extraWhere = '', extraParams = []) {
  const { sql, params } = placeFilterSql(f);
  const where = [sql, extraWhere].filter(Boolean).join(' AND ');
  const whereSql = where ? `WHERE ${where.replace(/^WHERE\s+/, '')}` : '';

  const total = db.prepare(`SELECT COUNT(*) AS n FROM user_places up JOIN users u ON u.id = up.user_id ${whereSql}`).get(...params, ...extraParams).n;
  const rows = db.prepare(`${PLACE_SELECT} ${whereSql} ORDER BY up.${f.orderBy} ${f.direction}, up.id DESC LIMIT ? OFFSET ?`)
    .all(...params, ...extraParams, f.perPageNum, (f.pageNum - 1) * f.perPageNum);
  return { rows, total };
}

// Moderator/Admin list of every place (private and not yet moderated included)
app.get('/api/moderator/places', moderatorMiddleware, (req, res) => {
  const f = readPlaceFilters(req);
  const { rows, total } = paginatePlaces(f);
  res.json({ data: rows.map(formatUserPlace), total });
});

app.get('/api/places/:id', optionalAuth, (req, res) => {
  const { id } = req.params;

  // Check system places
  const systemPlace = systemPlaces.find(p => p.id === id);
  if (systemPlace) {
    return res.json(systemPlace);
  }

  // Check user places
  if (id.startsWith('user-')) {
    const dbId = parseInt(id.replace('user-', ''));
    const userPlace = userPlacesDb.findById(dbId, req.userId);

    if (userPlace) {
      return res.json(formatUserPlace(userPlace));
    }
  }

  res.status(404).json({ error: 'Место не найдено' });
});

// User Places API (protected)
app.post('/api/user-places', authMiddleware, (req, res) => {
  try {
    const { title, shortTitle, address, lat, lon, category, descriptionToday, descriptionHistory, isPublic } = req.body;

    if (!title || !shortTitle || !address || !lat || !lon || !category) {
      return res.status(400).json({ error: 'Обязательные поля: title, shortTitle, address, lat, lon, category' });
    }

    const result = userPlacesDb.create(req.userId, {
      title,
      shortTitle,
      address,
      lat,
      lon,
      category,
      descriptionToday: descriptionToday || '',
      descriptionHistory: descriptionHistory || '',
      isPublic: isPublic || false,
      imageToday: req.body.imageToday || null,
      imageHistory: req.body.imageHistory || null,
      // Public places go to the moderation queue first
      status: statusForSubmission()
    });

    const place = userPlacesDb.findById(result.lastInsertRowid, req.userId);
    res.json({
      success: true,
      place: formatUserPlace(place),
      message: place.status === 'pending' ? 'Метка отправлена на проверку' : undefined
    });
  } catch (error) {
    console.error('Create place error:', error);
    res.status(500).json({ error: 'Ошибка создания метки' });
  }
});

app.put('/api/user-places/:id', authMiddleware, (req, res) => {
  try {
    const dbId = parseInt(req.params.id.replace('user-', ''));
    const { title, shortTitle, address, lat, lon, category, descriptionToday, descriptionHistory, isPublic } = req.body;

    if (!title || !shortTitle || !address || !lat || !lon || !category) {
      return res.status(400).json({ error: 'Обязательные поля: title, shortTitle, address, lat, lon, category' });
    }

    const result = userPlacesDb.update(dbId, req.userId, {
      title,
      shortTitle,
      address,
      lat,
      lon,
      category,
      descriptionToday: descriptionToday || '',
      descriptionHistory: descriptionHistory || '',
      isPublic: isPublic || false,
      imageToday: req.body.imageToday || null,
      imageHistory: req.body.imageHistory || null,
      // Any edit by the owner sends a public place back to moderation
      status: statusForSubmission()
    });

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Метка не найдена или нет прав на редактирование' });
    }

    const place = userPlacesDb.findById(dbId, req.userId);
    res.json({ success: true, place: formatUserPlace(place) });
  } catch (error) {
    console.error('Update place error:', error);
    res.status(500).json({ error: 'Ошибка обновления метки' });
  }
});

app.delete('/api/user-places/:id', authMiddleware, (req, res) => {
  try {
    const dbId = parseInt(req.params.id.replace('user-', ''));
    const result = userPlacesDb.delete(dbId, req.userId);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Метка не найдена или нет прав на удаление' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Delete place error:', error);
    res.status(500).json({ error: 'Ошибка удаления метки' });
  }
});

app.get('/api/user-places/my', authMiddleware, (req, res) => {
  const places = userPlacesDb.findByUser(req.userId);
  res.json(places.map(formatUserPlace));
});

// Unique places waiting for review (oldest first)
app.get('/api/moderator/queue', moderatorMiddleware, (req, res) => {
  const places = userPlacesDb.findPending().map(formatUserPlace);
  res.json(places);
});

app.get('/api/moderator/queue/count', moderatorMiddleware, (req, res) => {
  res.json({ count: userPlacesDb.countPending() });
});

app.get('/api/moderator/queue/:id', moderatorMiddleware, (req, res) => {
  const dbId = parseInt(req.params.id.replace('user-', ''));
  const place = userPlacesDb.findByIdAny(dbId);
  if (!place) {
    return res.status(404).json({ error: 'Метка не найдена' });
  }
  res.json(formatUserPlace(place));
});

app.post('/api/moderator/queue/:id/approve', moderatorMiddleware, (req, res) => {
  const dbId = parseInt(req.params.id.replace('user-', ''));
  const place = userPlacesDb.findByIdAny(dbId);
  if (!place) {
    return res.status(404).json({ error: 'Метка не найдена' });
  }
  userPlacesDb.setStatus(dbId, 'approved');
  res.json({ success: true, place: formatUserPlace(userPlacesDb.findByIdAny(dbId)) });
});

app.post('/api/moderator/queue/:id/reject', moderatorMiddleware, (req, res) => {
  const dbId = parseInt(req.params.id.replace('user-', ''));
  const reason = String(req.body?.reason || '').trim();
  if (!reason) {
    return res.status(400).json({ error: 'Укажите причину отклонения' });
  }
  const place = userPlacesDb.findByIdAny(dbId);
  if (!place) {
    return res.status(404).json({ error: 'Метка не найдена' });
  }
  userPlacesDb.setStatus(dbId, 'rejected', reason);
  res.json({ success: true, place: formatUserPlace(userPlacesDb.findByIdAny(dbId)) });
});

app.get('/api/moderator/places/:id', moderatorMiddleware, (req, res) => {
  const dbId = parseInt(req.params.id.replace('user-', ''));
  const place = userPlacesDb.findByIdAny(dbId);
  if (!place) {
    return res.status(404).json({ error: 'Метка не найдена' });
  }
  res.json(formatUserPlace(place));
});

app.put('/api/moderator/places/:id', moderatorMiddleware, (req, res) => {
  try {
    const dbId = parseInt(req.params.id.replace('user-', ''));
    const { title, shortTitle, address, lat, lon, category, descriptionToday, descriptionHistory, isPublic } = req.body;

    if (!title || !shortTitle || !address || !lat || !lon || !category) {
      return res.status(400).json({ error: 'Обязательные поля: title, shortTitle, address, lat, lon, category' });
    }

    // Moderator can edit any place - get the actual user_id from the place
    const place = userPlacesDb.findByIdAny(dbId);
    if (!place) {
      return res.status(404).json({ error: 'Метка не найдена' });
    }

    const result = userPlacesDb.update(dbId, place.user_id, {
      title,
      shortTitle,
      address,
      lat,
      lon,
      category,
      descriptionToday: descriptionToday || '',
      descriptionHistory: descriptionHistory || '',
      isPublic: isPublic || false,
      imageToday: req.body.imageToday || null,
      imageHistory: req.body.imageHistory || null
    });

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Метка не найдена' });
    }

    const updatedPlace = userPlacesDb.findByIdAny(dbId);
    res.json({ success: true, place: formatUserPlace(updatedPlace) });
  } catch (error) {
    console.error('Moderator update place error:', error);
    res.status(500).json({ error: 'Ошибка обновления метки' });
  }
});

app.delete('/api/moderator/places/:id', moderatorMiddleware, (req, res) => {
  try {
    const dbId = parseInt(req.params.id.replace('user-', ''));

    const place = userPlacesDb.findByIdAny(dbId);
    if (!place) {
      return res.status(404).json({ error: 'Метка не найдена' });
    }

    const result = userPlacesDb.delete(dbId, place.user_id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Метка не найдена' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Moderator delete place error:', error);
    res.status(500).json({ error: 'Ошибка удаления метки' });
  }
});

// Admin API for user management
app.get('/api/admin/users', adminMiddleware, (req, res) => {
  const f = readUserFilters(req);
  const where = [];
  const params = [];
  if (f.search) {
    for (const word of f.search.toLowerCase().split(/\s+/)) {
      where.push('(LOWER(name) LIKE ? OR LOWER(email) LIKE ?)');
      params.push(`%${word}%`, `%${word}%`);
    }
  }
  if (['user', 'moderator', 'admin'].includes(f.role)) { where.push('role = ?'); params.push(f.role); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = db.prepare(`SELECT COUNT(*) AS n FROM users ${whereSql}`).get(...params).n;
  const rows = db.prepare(`SELECT id, email, name, role, created_at FROM users ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
    .all(...params, f.perPageNum, (f.pageNum - 1) * f.perPageNum);
  res.json({ data: rows, total });
});

function readUserFilters(req) {
  const { search = '', role, page = '1', perPage = '25' } = req.query;
  return {
    search: String(search).trim(),
    role,
    pageNum: Math.max(1, parseInt(page, 10) || 1),
    perPageNum: Math.min(100, Math.max(1, parseInt(perPage, 10) || 25))
  };
}

app.put('/api/admin/users/:id/role', adminMiddleware, (req, res) => {
  const { role } = req.body;
  if (!['user', 'moderator', 'admin'].includes(role)) {
    return res.status(400).json({ error: 'Недопустимая роль' });
  }

  const stmt = db.prepare('UPDATE users SET role = ? WHERE id = ?');
  const result = stmt.run(role, req.params.id);

  if (result.changes === 0) {
    return res.status(404).json({ error: 'Пользователь не найден' });
  }

  res.json({ success: true });
});

// Update user (for react-admin Edit)
app.put('/api/admin/users/:id', adminMiddleware, (req, res) => {
  try {
    const { name, email, role } = req.body;
    if (!name || !email || !role) {
      return res.status(400).json({ error: 'Обязательные поля: name, email, role' });
    }
    if (!['user', 'moderator', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Недопустимая роль' });
    }

    // Check if email is already taken by another user
    const existing = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(email, req.params.id);
    if (existing) {
      return res.status(400).json({ error: 'Email уже используется' });
    }

    const stmt = db.prepare('UPDATE users SET name = ?, email = ?, role = ? WHERE id = ?');
    const result = stmt.run(name, email, role, req.params.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }

    const user = db.prepare('SELECT id, email, name, role, created_at FROM users WHERE id = ?').get(req.params.id);
    res.json(user);
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ error: 'Ошибка обновления пользователя' });
  }
});

// Favorites API
app.post('/api/favorites', authMiddleware, (req, res) => {
  try {
    const { placeId, placeType } = req.body;
    favoritesDb.add(req.userId, placeId, placeType || 'system');
    res.json({ success: true });
  } catch (error) {
    console.error('Add favorite error:', error);
    res.status(500).json({ error: 'Ошибка добавления в избранное' });
  }
});

app.delete('/api/favorites/:placeId', authMiddleware, (req, res) => {
  try {
    const { placeId } = req.params;
    const { placeType } = req.query;
    favoritesDb.remove(req.userId, placeId, placeType || 'system');
    res.json({ success: true });
  } catch (error) {
    console.error('Remove favorite error:', error);
    res.status(500).json({ error: 'Ошибка удаления из избранного' });
  }
});

app.get('/api/favorites', authMiddleware, (req, res) => {
  const favorites = favoritesDb.findByUser(req.userId);
  res.json(favorites);
});

// Routes API
app.get('/api/routes', (req, res) => {
  res.json(routes);
});

app.get('/api/routes/:id', (req, res) => {
  const route = routes.find(r => r.id === req.params.id);
  if (!route) {
    return res.status(404).json({ error: 'Route not found' });
  }
  res.json(route);
});

// Submit API
app.post('/api/submit', (req, res) => {
  const { title, address, description } = req.body;
  console.log('New submission:', { title, address, description });
  res.json({ success: true, message: 'Заявка отправлена в редакцию' });
});

// Image upload: base64 data URL -> uploads/<random>.<ext>
app.post('/api/upload', authMiddleware, (req, res) => {
  const match = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(req.body?.data || '');
  if (!match) {
    return res.status(400).json({ error: 'Нужен файл изображения (png, jpg, webp или gif)' });
  }

  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const name = `${crypto.randomUUID()}.${ext}`;
  fs.mkdirSync(uploadsDir, { recursive: true });
  fs.writeFileSync(path.join(uploadsDir, name), Buffer.from(match[2], 'base64'));

  res.json({ success: true, url: `/uploads/${name}` });
});

// Unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.listen(PORT, () => {
  console.log(`🏛️  Cultural Chelyabinsk API running at http://localhost:${PORT}`);
  console.log(`🔐 Authentication enabled with SQLite database`);
});
