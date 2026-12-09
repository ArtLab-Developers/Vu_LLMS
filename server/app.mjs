// Skill Tech Pro LMS API for Vercel: a port of the ASP.NET Core API in
// api/VULms.Api to a single Node.js serverless function, backed by PostgreSQL
// (Supabase). Routes, rules and JSON shapes match the .NET controllers.

import crypto from 'node:crypto';
import postgres from 'postgres';

// ---------------------------------------------------------------- database

let client;

export function db() {
  if (!client) {
    const raw =
      process.env.SB_POSTGRES_URL ||
      process.env.POSTGRES_URL ||
      process.env.DATABASE_URL;
    if (!raw) {
      throw new Error('No database connection string (SB_POSTGRES_URL) is set.');
    }

    // Drop query options such as ?sslmode=require&supa=base-pooler.x: the
    // driver would send unknown ones to the server as settings.
    const url = new URL(raw);
    url.search = '';

    client = postgres(url.toString(), {
      ssl: url.hostname === 'localhost' ? false : 'require',
      prepare: false, // required by Supabase's transaction pooler
      max: 1,
      idle_timeout: 20,
      transform: postgres.camel,
      types: {
        numeric: {
          to: 1700,
          from: [1700],
          serialize: (value) => String(value),
          parse: (value) => Number(value),
        },
      },
    });
  }

  return client;
}

// ---------------------------------------------------------------- security

const ITERATIONS = 100_000;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.pbkdf2Sync(password, salt, ITERATIONS, 32, 'sha256');
  return `${salt.toString('base64')}.${hash.toString('base64')}`;
}

function verifyPassword(password, stored) {
  const parts = String(stored ?? '').split('.');
  if (parts.length !== 2) return false;
  try {
    const salt = Buffer.from(parts[0], 'base64');
    const expected = Buffer.from(parts[1], 'base64');
    if (expected.length === 0) return false;
    const actual = crypto.pbkdf2Sync(password, salt, ITERATIONS, expected.length, 'sha256');
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

const ISSUER = 'VULms.Api';
const AUDIENCE = 'VULms.Client';
const TOKEN_MINUTES = 480;

function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set.');
  return secret;
}

function sign(data) {
  return crypto.createHmac('sha256', jwtSecret()).update(data).digest();
}

function createToken(user) {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      sub: String(user.id),
      name: user.fullName,
      email: user.email,
      role: user.role,
      iss: ISSUER,
      aud: AUDIENCE,
      iat: now,
      exp: now + TOKEN_MINUTES * 60,
    }),
  ).toString('base64url');
  return `${header}.${payload}.${sign(`${header}.${payload}`).toString('base64url')}`;
}

function readToken(req) {
  const header = req.headers.authorization ?? '';
  if (!header.startsWith('Bearer ')) return null;
  const [head, payload, signature] = header.slice(7).trim().split('.');
  if (!head || !payload || !signature) return null;

  const expected = sign(`${head}.${payload}`);
  const given = Buffer.from(signature, 'base64url');
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;

  let claims;
  try {
    claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (claims.iss !== ISSUER || claims.aud !== AUDIENCE) return null;
  if (typeof claims.exp !== 'number' || claims.exp <= Date.now() / 1000) return null;

  return { id: Number(claims.sub) || 0, role: claims.role || 'Student', name: claims.name || '' };
}

// ---------------------------------------------------------------- http plumbing

class HttpError extends Error {
  constructor(status, body) {
    super(body?.message ?? `HTTP ${status}`);
    this.status = status;
    this.body = body;
  }
}

const NO_CONTENT = Symbol('no-content');
const badRequest = (message) => new HttpError(400, { message });
const notFound = () => new HttpError(404, undefined);

const str = (value) => (typeof value === 'string' ? value : value == null ? '' : String(value));
const blank = (value) => str(value).trim().length === 0;
const num = (value, fallback) => {
  const n = Number(value);
  return value === undefined || value === null || value === '' || Number.isNaN(n) ? fallback : n;
};
const int = (value, fallback) => Math.trunc(num(value, fallback));
const round1 = (value) => Math.round(value * 10) / 10;
const percent = (done, total) => (total === 0 ? 0 : round1((done * 100) / total));

const routes = [];

/** roles: null = anonymous, [] = any signed-in user, otherwise the allowed roles. */
function route(method, pattern, roles, handler) {
  const keys = [];
  const source = pattern.replace(/:(\w+)/g, (_, key) => {
    keys.push(key);
    return '(\\d+)';
  });
  routes.push({ method, regex: new RegExp(`^${source}$`), keys, roles, handler });
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Cache-Control', 'no-store');
  if (body === undefined) {
    res.end();
    return;
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  let parsed;
  try {
    parsed = req.body;
  } catch {
    throw badRequest('The request body is not valid JSON.');
  }

  if (parsed && typeof parsed === 'object' && !Buffer.isBuffer(parsed)) return parsed;

  let raw = typeof parsed === 'string' ? parsed : Buffer.isBuffer(parsed) ? parsed.toString('utf8') : null;
  if (raw === null) {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    raw = Buffer.concat(chunks).toString('utf8');
  }

  if (!raw.trim()) return {};
  try {
    const value = JSON.parse(raw);
    return value && typeof value === 'object' ? value : {};
  } catch {
    throw badRequest('The request body is not valid JSON.');
  }
}

export async function handle(req, res) {
  try {
    const url = new URL(req.url, 'http://localhost');
    let path = url.searchParams.get('__path') ?? url.pathname.replace(/^\/api(\/|$)/, '');
    url.searchParams.delete('__path');
    path = path.replace(/^\/+|\/+$/g, '');

    const method = (req.method ?? 'GET').toUpperCase();
    const candidates = routes.filter((r) => r.regex.test(path));
    if (candidates.length === 0) return send(res, 404, { message: 'Not found.' });

    const match = candidates.find((r) => r.method === method);
    if (!match) return send(res, 405, { message: 'Method not allowed.' });

    const values = match.regex.exec(path);
    const params = Object.fromEntries(match.keys.map((key, i) => [key, Number(values[i + 1])]));

    let user = null;
    if (match.roles) {
      user = readToken(req);
      if (!user) return send(res, 401);
      if (match.roles.length > 0 && !match.roles.includes(user.role)) return send(res, 403);
    }

    const body = ['POST', 'PUT', 'PATCH'].includes(method) ? await readBody(req) : {};
    const result = await match.handler({ user, params, body, query: url.searchParams });

    if (result === NO_CONTENT) return send(res, 204);
    return send(res, 200, result);
  } catch (error) {
    if (error instanceof HttpError) return send(res, error.status, error.body);
    console.error(error);
    return send(res, 500, { message: 'Something went wrong. Please try again.' });
  }
}

// ---------------------------------------------------------------- shared helpers

const STAFF = ['Instructor', 'Admin'];
const SIGNED_IN = [];

const userDto = (u) => ({
  id: u.id,
  fullName: u.fullName,
  email: u.email,
  role: u.role,
  isActive: u.isActive,
});

const reference = (e) => `STP-${new Date(e.enrolledAt).getUTCFullYear()}-${String(e.id).padStart(4, '0')}`;

const planDto = (p) => ({
  months: p.months,
  label: p.label,
  note: p.note,
  price: p.price,
  isActive: p.isActive,
});

const announcementDto = (a) => ({
  id: a.id,
  title: a.title,
  body: a.body,
  targetRole: a.targetRole,
  authorName: a.authorName,
  createdAt: a.createdAt,
});

const submissionDto = (s) => ({
  id: s.id,
  assignmentId: s.assignmentId,
  assignmentTitle: s.assignmentTitle,
  studentName: s.studentName,
  content: s.content,
  submittedAt: s.submittedAt,
  score: s.score,
  feedback: s.feedback,
});

const quizResultDto = (a) => ({
  id: a.id,
  quizTitle: a.quizTitle,
  studentName: a.studentName,
  score: a.score,
  maxScore: a.maxScore,
  completedAt: a.completedAt ?? a.startedAt,
});

export function slugify(title) {
  const slug = str(title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (slug.length === 0) return 'course';
  return slug.length > 100 ? slug.slice(0, 100).replace(/-+$/, '') : slug;
}

function uniqueSlug(courses, slug, courseId) {
  const taken = new Set(courses.filter((c) => c.id !== courseId).map((c) => str(c.slug).toLowerCase()));
  let candidate = slug;
  for (let n = 2; taken.has(candidate.toLowerCase()); n++) candidate = `${slug}-${n}`;
  return candidate;
}

/** CourseDto for every course, from the point of view of the given user. */
async function buildCourseDtos(userId) {
  const sql = db();
  const [courses, lessons, enrollments, completions] = await Promise.all([
    sql`SELECT c.*, u.full_name AS instructor_name
        FROM courses c JOIN users u ON u.id = c.instructor_id
        ORDER BY c.sort_order, c.id`,
    sql`SELECT id, course_id FROM lessons`,
    sql`SELECT course_id, student_id FROM enrollments`,
    sql`SELECT lesson_id FROM lesson_completions WHERE student_id = ${userId}`,
  ]);

  const done = new Set(completions.map((c) => c.lessonId));
  return courses.map((c) => courseDto(c, lessons, enrollments, done, userId));
}

function courseDto(c, lessons, enrollments, completedLessonIds, userId) {
  const courseLessons = lessons.filter((l) => l.courseId === c.id);
  const courseEnrollments = enrollments.filter((e) => e.courseId === c.id);
  const completed = courseLessons.filter((l) => completedLessonIds.has(l.id)).length;

  return {
    id: c.id,
    title: c.title,
    description: c.description,
    category: c.category,
    coverColor: c.coverColor,
    instructorName: c.instructorName,
    lessonCount: courseLessons.length,
    enrollmentCount: courseEnrollments.length,
    isEnrolled: courseEnrollments.some((e) => e.studentId === userId),
    progress: percent(completed, courseLessons.length),
    isPublished: c.isPublished,
    createdAt: c.createdAt,
    slug: c.slug,
    tone: c.tone,
    icon: c.icon,
    imageUrl: c.imageUrl,
  };
}

// ---------------------------------------------------------------- health

route('GET', 'health', null, async () => ({ status: 'ok' }));

// ---------------------------------------------------------------- auth

route('POST', 'auth/login', null, async ({ body }) => {
  const email = str(body.email).trim().toLowerCase();
  const [user] = await db()`SELECT * FROM users WHERE lower(email) = ${email} LIMIT 1`;

  if (!user || !user.isActive || !verifyPassword(str(body.password), user.passwordHash)) {
    throw new HttpError(401, { message: 'Invalid email or password.' });
  }

  return { token: createToken(user), user: userDto(user) };
});

route('POST', 'auth/register', null, async ({ body }) => {
  const sql = db();
  const email = str(body.email).trim().toLowerCase();
  const [existing] = await sql`SELECT id FROM users WHERE lower(email) = ${email} LIMIT 1`;
  if (existing) throw badRequest('An account with this email already exists.');

  const [user] = await sql`
    INSERT INTO users (full_name, email, password_hash, role, is_active)
    VALUES (${str(body.fullName).trim()}, ${email}, ${hashPassword(str(body.password))}, 'Student', true)
    RETURNING *`;

  return { token: createToken(user), user: userDto(user) };
});

route('GET', 'auth/me', SIGNED_IN, async ({ user }) => {
  const [me] = await db()`SELECT * FROM users WHERE id = ${user.id}`;
  if (!me) throw notFound();
  return userDto(me);
});

route('PUT', 'auth/me', SIGNED_IN, async ({ user, body }) => {
  const sql = db();
  const [me] = await sql`SELECT * FROM users WHERE id = ${user.id}`;
  if (!me) throw notFound();

  if (blank(body.fullName) || blank(body.email)) throw badRequest('Name and email are required.');

  const email = str(body.email).trim().toLowerCase();
  const [taken] = await sql`SELECT id FROM users WHERE id <> ${me.id} AND lower(email) = ${email} LIMIT 1`;
  if (taken) throw badRequest('Another account already uses this email.');

  const [updated] = await sql`
    UPDATE users SET full_name = ${str(body.fullName).trim()}, email = ${email}
    WHERE id = ${me.id} RETURNING *`;
  return userDto(updated);
});

route('POST', 'auth/change-password', SIGNED_IN, async ({ user, body }) => {
  const sql = db();
  const [me] = await sql`SELECT * FROM users WHERE id = ${user.id}`;
  if (!me) throw notFound();

  if (!verifyPassword(str(body.currentPassword), me.passwordHash)) {
    throw badRequest('Your current password is incorrect.');
  }

  const next = str(body.newPassword);
  if (next.length < 8 || !/\d/.test(next)) {
    throw badRequest('Use at least 8 characters, including a number.');
  }

  await sql`UPDATE users SET password_hash = ${hashPassword(next)} WHERE id = ${me.id}`;
  return { message: 'Password updated.' };
});

// ---------------------------------------------------------------- catalog and plans

function catalogCourseDto(c, lessons, modules, outcomes) {
  const courseLessons = lessons.filter((l) => l.courseId === c.id).sort((a, b) => a.sortOrder - b.sortOrder);
  const courseModules = modules.filter((m) => m.courseId === c.id).sort((a, b) => a.position - b.position);
  const titles = new Map(courseModules.map((m) => [m.position, m.title]));
  const moduleOf = (lesson) => Math.max(1, Math.trunc(lesson.sortOrder / 100));

  const groups = new Map();
  for (const lesson of courseLessons) {
    const key = moduleOf(lesson);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(lesson.title);
  }

  const moduleDtos = [...groups].map(([key, titlesInModule]) => ({
    title: titles.get(key) ?? `Module ${key}`,
    lessons: titlesInModule,
  }));

  // Modules defined before any lessons are added still show on the course page.
  for (const m of courseModules) {
    if (!courseLessons.some((l) => moduleOf(l) === m.position)) {
      moduleDtos.push({ title: m.title, lessons: [] });
    }
  }

  return {
    id: c.id,
    slug: c.slug,
    title: c.title,
    category: c.category,
    description: c.description,
    headline: blank(c.headline) ? c.title : c.headline,
    intro: blank(c.intro) ? c.description : c.intro,
    outcomes: outcomes
      .filter((o) => o.courseId === c.id)
      .sort((a, b) => a.position - b.position)
      .map((o) => o.text),
    modules: moduleDtos,
    journeyNote: c.journeyNote,
    imageUrl: c.imageUrl,
    icon: c.icon,
    tone: c.tone,
    banner: blank(c.banner) ? c.title : c.banner,
    bannerLabel: blank(c.bannerLabel) ? c.category : c.bannerLabel,
    lessonCount: courseLessons.length,
  };
}

route('GET', 'catalog', null, async () => {
  const sql = db();
  const [courses, lessons, modules, outcomes, plans] = await Promise.all([
    sql`SELECT * FROM courses WHERE is_published ORDER BY sort_order, id`,
    sql`SELECT id, course_id, title, sort_order FROM lessons`,
    sql`SELECT * FROM course_modules`,
    sql`SELECT * FROM course_outcomes`,
    sql`SELECT * FROM plans WHERE is_active ORDER BY months`,
  ]);

  return {
    courses: courses.map((c) => catalogCourseDto(c, lessons, modules, outcomes)),
    plans: plans.map(planDto),
  };
});

route('GET', 'admin/plans', STAFF, async () => {
  const plans = await db()`SELECT * FROM plans ORDER BY months`;
  return plans.map(planDto);
});

route('PUT', 'admin/plans/:months', ['Admin'], async ({ params, body }) => {
  const sql = db();
  const [plan] = await sql`SELECT * FROM plans WHERE months = ${params.months}`;
  if (!plan) throw notFound();

  const price = num(body.price, NaN);
  if (Number.isNaN(price) || price < 0 || price > 10_000_000) {
    throw badRequest('Enter a price in PKR between 0 and 10,000,000.');
  }
  if (blank(body.label)) throw badRequest('The plan needs a label.');

  const [updated] = await sql`
    UPDATE plans SET
      label = ${str(body.label).trim()},
      note = ${str(body.note).trim()},
      price = ${Math.round(price * 100) / 100},
      is_active = ${body.isActive === undefined ? true : Boolean(body.isActive)}
    WHERE id = ${plan.id}
    RETURNING *`;
  return planDto(updated);
});

// ---------------------------------------------------------------- courses

route('GET', 'courses', SIGNED_IN, async ({ user, query }) => {
  let courses = await buildCourseDtos(user.id);

  if (user.role === 'Student') courses = courses.filter((c) => c.isPublished);

  const search = query.get('search');
  if (!blank(search)) {
    const term = search.trim().toLowerCase();
    courses = courses.filter(
      (c) =>
        str(c.title).toLowerCase().includes(term) ||
        str(c.description).toLowerCase().includes(term) ||
        str(c.category).toLowerCase().includes(term),
    );
  }

  const category = query.get('category');
  if (!blank(category)) {
    courses = courses.filter((c) => str(c.category).toLowerCase() === category.toLowerCase());
  }

  return courses;
});

route('GET', 'courses/:id', SIGNED_IN, async ({ user, params }) => {
  const sql = db();
  const [course] = await sql`
    SELECT c.*, u.full_name AS instructor_name
    FROM courses c JOIN users u ON u.id = c.instructor_id
    WHERE c.id = ${params.id}`;
  if (!course) throw notFound();

  const isStudent = user.role === 'Student';
  const [lessons, assignments, quizzes, completions, submissions, attempts, enrolled] = await Promise.all([
    sql`SELECT * FROM lessons WHERE course_id = ${course.id} ORDER BY sort_order, id`,
    sql`SELECT * FROM assignments WHERE course_id = ${course.id} ORDER BY due_date, id`,
    sql`SELECT q.*, (SELECT count(*)::int FROM quiz_questions qq WHERE qq.quiz_id = q.id) AS question_count
        FROM quizzes q WHERE q.course_id = ${course.id} ORDER BY q.id`,
    isStudent ? sql`SELECT lesson_id FROM lesson_completions WHERE student_id = ${user.id}` : [],
    isStudent ? sql`SELECT * FROM submissions WHERE student_id = ${user.id}` : [],
    isStudent ? sql`SELECT * FROM quiz_attempts WHERE student_id = ${user.id}` : [],
    sql`SELECT 1 FROM enrollments WHERE course_id = ${course.id} AND student_id = ${user.id} LIMIT 1`,
  ]);

  const done = new Set(completions.map((c) => c.lessonId));
  const lessonDtos = lessons.map((l) => ({
    id: l.id,
    title: l.title,
    content: l.content,
    videoUrl: l.videoUrl,
    sortOrder: l.sortOrder,
    durationMinutes: l.durationMinutes,
    isCompleted: done.has(l.id),
  }));

  const assignmentDtos = assignments.map((a) => {
    const submission = submissions.find((s) => s.assignmentId === a.id);
    return {
      id: a.id,
      title: a.title,
      description: a.description,
      dueDate: a.dueDate,
      maxScore: a.maxScore,
      myScore: submission?.score ?? null,
      hasSubmitted: Boolean(submission),
    };
  });

  const quizDtos = quizzes.map((q) => {
    const mine = attempts.filter((a) => a.quizId === q.id);
    return {
      id: q.id,
      title: q.title,
      description: q.description,
      questionCount: q.questionCount,
      attemptCount: mine.length,
      bestScore: mine.length === 0 ? null : Math.max(...mine.map((a) => a.score)),
    };
  });

  return {
    id: course.id,
    title: course.title,
    description: course.description,
    category: course.category,
    coverColor: course.coverColor,
    instructorName: course.instructorName,
    isEnrolled: enrolled.length > 0,
    progress: percent(lessonDtos.filter((l) => l.isCompleted).length, lessonDtos.length),
    lessons: lessonDtos,
    assignments: assignmentDtos,
    quizzes: quizDtos,
  };
});

route('GET', 'my/courses', SIGNED_IN, async ({ user }) => {
  const all = await buildCourseDtos(user.id);
  const mine =
    user.role === 'Student'
      ? all.filter((c) => c.isEnrolled && c.isPublished)
      : all.filter((c) => c.instructorName === user.name);
  return mine.sort((a, b) => a.id - b.id);
});

route('GET', 'courses/:id/content', STAFF, async ({ params }) => {
  const sql = db();
  const [c] = await sql`SELECT * FROM courses WHERE id = ${params.id}`;
  if (!c) throw notFound();

  const [modules, outcomes] = await Promise.all([
    sql`SELECT title FROM course_modules WHERE course_id = ${c.id} ORDER BY position`,
    sql`SELECT text FROM course_outcomes WHERE course_id = ${c.id} ORDER BY position`,
  ]);

  return {
    id: c.id,
    title: c.title,
    description: c.description,
    category: c.category,
    isPublished: c.isPublished,
    slug: c.slug,
    headline: c.headline,
    intro: c.intro,
    journeyNote: c.journeyNote,
    imageUrl: c.imageUrl,
    icon: c.icon,
    tone: c.tone,
    banner: c.banner,
    bannerLabel: c.bannerLabel,
    outcomes: outcomes.map((o) => o.text),
    modules: modules.map((m) => m.title),
  };
});

const TONES = ['blue', 'purple', 'teal', 'green', 'navy'];
const ICONS = ['book', 'code'];

/**
 * Copies the editable fields of a create/update request onto the course.
 * Optional fields that are null or missing keep their current value.
 * Returns the new outcome and module lists (null = leave unchanged).
 */
function applyContent(course, r, others) {
  const clean = (value, max) => {
    const v = str(value).trim();
    return v.length > max ? v.slice(0, max) : v;
  };

  course.title = clean(r.title, 200);
  course.description = clean(r.description, 500);
  course.category = blank(r.category)
    ? course.category.length > 0
      ? course.category
      : 'General'
    : clean(r.category, 100);
  course.isPublished = r.isPublished === undefined || r.isPublished === null ? true : Boolean(r.isPublished);

  const wanted = blank(r.slug) ? (blank(course.slug) ? slugify(course.title) : course.slug) : slugify(r.slug);
  if (!blank(r.slug) && others.some((c) => str(c.slug).toLowerCase() === wanted.toLowerCase())) {
    throw badRequest(`The web address "${wanted}" is already used by another course.`);
  }
  course.slug = uniqueSlug(others, wanted, course.id);

  if (r.headline != null) course.headline = clean(r.headline, 200);
  if (r.intro != null) course.intro = clean(r.intro, 600);
  if (r.journeyNote != null) course.journeyNote = clean(r.journeyNote, 200);
  if (r.imageUrl != null) course.imageUrl = blank(r.imageUrl) ? null : clean(r.imageUrl, 400);
  if (r.banner != null) course.banner = clean(r.banner, 120);
  if (r.bannerLabel != null) course.bannerLabel = clean(r.bannerLabel, 60);
  if (r.tone != null) course.tone = TONES.includes(r.tone) ? r.tone : 'blue';
  if (r.icon != null) course.icon = ICONS.includes(r.icon) ? r.icon : 'book';

  const list = (items, take, max) =>
    Array.isArray(items)
      ? items
          .filter((t) => !blank(t))
          .slice(0, take)
          .map((t) => clean(t, max))
      : null;

  return { outcomes: list(r.outcomes, 12, 300), modules: list(r.modules, 20, 200) };
}

async function saveLists(tx, courseId, lists) {
  if (lists.outcomes) {
    await tx`DELETE FROM course_outcomes WHERE course_id = ${courseId}`;
    for (const [i, text] of lists.outcomes.entries()) {
      await tx`INSERT INTO course_outcomes (position, text, course_id) VALUES (${i + 1}, ${text}, ${courseId})`;
    }
  }
  if (lists.modules) {
    await tx`DELETE FROM course_modules WHERE course_id = ${courseId}`;
    for (const [i, title] of lists.modules.entries()) {
      await tx`INSERT INTO course_modules (position, title, course_id) VALUES (${i + 1}, ${title}, ${courseId})`;
    }
  }
}

route('POST', 'courses', STAFF, async ({ user, body }) => {
  if (blank(body.title)) throw badRequest('Title is required.');

  const sql = db();
  const [{ maxSort }] = await sql`SELECT max(sort_order) AS max_sort FROM courses`;
  const others = await sql`SELECT id, slug FROM courses`;

  const course = {
    id: 0,
    category: '',
    slug: '',
    headline: '',
    intro: '',
    journeyNote: '',
    imageUrl: null,
    icon: 'book',
    tone: 'blue',
    banner: '',
    bannerLabel: '',
    coverColor: blank(body.coverColor) ? '#1565C0' : str(body.coverColor).trim(),
  };
  const lists = applyContent(course, body, others);

  const id = await sql.begin(async (tx) => {
    const [row] = await tx`
      INSERT INTO courses (title, description, category, cover_color, is_published, slug, headline, intro,
        journey_note, image_url, icon, tone, banner, banner_label, sort_order, instructor_id)
      VALUES (${course.title}, ${course.description}, ${course.category}, ${course.coverColor},
        ${course.isPublished}, ${course.slug}, ${course.headline}, ${course.intro}, ${course.journeyNote},
        ${course.imageUrl}, ${course.icon}, ${course.tone}, ${course.banner}, ${course.bannerLabel},
        ${(maxSort ?? 0) + 1}, ${user.id})
      RETURNING id`;
    await saveLists(tx, row.id, lists);
    return row.id;
  });

  const dtos = await buildCourseDtos(user.id);
  return dtos.find((c) => c.id === id);
});

route('PUT', 'courses/:id', STAFF, async ({ params, body }) => {
  const sql = db();
  const [course] = await sql`SELECT * FROM courses WHERE id = ${params.id}`;
  if (!course) throw notFound();
  if (blank(body.title)) throw badRequest('Title is required.');

  // A request without coverColor uses the request default, as the .NET API did.
  const requested = body.coverColor === undefined ? '#1565C0' : body.coverColor;
  course.coverColor = blank(requested) ? course.coverColor : str(requested).trim();

  const others = await sql`SELECT id, slug FROM courses WHERE id <> ${course.id}`;
  const lists = applyContent(course, body, others);

  await sql.begin(async (tx) => {
    await tx`
      UPDATE courses SET
        title = ${course.title}, description = ${course.description}, category = ${course.category},
        cover_color = ${course.coverColor}, is_published = ${course.isPublished}, slug = ${course.slug},
        headline = ${course.headline}, intro = ${course.intro}, journey_note = ${course.journeyNote},
        image_url = ${course.imageUrl}, icon = ${course.icon}, tone = ${course.tone},
        banner = ${course.banner}, banner_label = ${course.bannerLabel}
      WHERE id = ${course.id}`;
    await saveLists(tx, course.id, lists);
  });

  return NO_CONTENT;
});

route('POST', 'courses/:id/enroll', ['Student'], async ({ user, params, body }) => {
  const sql = db();
  const [course] = await sql`SELECT * FROM courses WHERE id = ${params.id} AND is_published`;
  if (!course) throw notFound();

  const [existing] = await sql`
    SELECT id FROM enrollments WHERE course_id = ${course.id} AND student_id = ${user.id} LIMIT 1`;
  if (existing) throw badRequest('You are already enrolled in this course.');

  const months = int(body?.planMonths, 6);
  const [plan] = await sql`SELECT * FROM plans WHERE months = ${months} AND is_active LIMIT 1`;
  if (!plan) throw badRequest('That plan is not available. Please choose another plan.');

  const [enrollment] = await sql`
    INSERT INTO enrollments (course_id, student_id, plan_months, amount_paid, status)
    VALUES (${course.id}, ${user.id}, ${plan.months}, ${plan.price}, 'Active')
    RETURNING *`;
  const [student] = await sql`SELECT * FROM users WHERE id = ${user.id}`;

  return {
    id: enrollment.id,
    reference: reference(enrollment),
    courseId: course.id,
    courseTitle: course.title,
    studentId: user.id,
    studentName: student?.fullName ?? '',
    studentEmail: student?.email ?? '',
    planMonths: enrollment.planMonths,
    amountPaid: enrollment.amountPaid,
    status: enrollment.status,
    enrolledAt: enrollment.enrolledAt,
    progress: 0,
    completedAt: null,
  };
});

// ---------------------------------------------------------------- admin

const ALLOWED_STATUSES = ['Active', 'Pending', 'Completed'];

/** Enrollments in published courses, with progress and completion date. */
async function loadEnrollments(studentId = null) {
  const sql = db();
  const [enrollments, lessons, completions] = await Promise.all([
    sql`SELECT e.*, c.title AS course_title, u.full_name AS student_name, u.email AS student_email
        FROM enrollments e
        JOIN courses c ON c.id = e.course_id
        JOIN users u ON u.id = e.student_id
        WHERE c.is_published AND (${studentId}::int IS NULL OR e.student_id = ${studentId}::int)`,
    sql`SELECT id, course_id FROM lessons`,
    studentId === null
      ? sql`SELECT * FROM lesson_completions`
      : sql`SELECT * FROM lesson_completions WHERE student_id = ${studentId}`,
  ]);

  return enrollments.map((e) => {
    const lessonIds = new Set(lessons.filter((l) => l.courseId === e.courseId).map((l) => l.id));
    const done = completions.filter((c) => c.studentId === e.studentId && lessonIds.has(c.lessonId));
    const progress = percent(done.length, lessonIds.size);
    const completedAt =
      lessonIds.size > 0 && done.length === lessonIds.size
        ? new Date(Math.max(...done.map((c) => new Date(c.completedAt).getTime())))
        : null;

    const dto = {
      id: e.id,
      reference: reference(e),
      courseId: e.courseId,
      courseTitle: e.courseTitle,
      studentId: e.studentId,
      studentName: e.studentName,
      studentEmail: e.studentEmail,
      planMonths: e.planMonths,
      amountPaid: e.amountPaid,
      status: e.status,
      enrolledAt: e.enrolledAt,
      progress,
      completedAt,
    };

    return {
      dto,
      enrolledAt: new Date(e.enrolledAt),
      status: e.status,
      amountPaid: e.amountPaid,
      courseId: e.courseId,
      progress,
      completedAt,
    };
  });
}

const change = (current, previous) =>
  previous === 0 ? (current > 0 ? 100 : 0) : round1(((current - previous) * 100) / previous);

const addMonths = (date, months) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
const inMonth = (date, start) => date >= start && date < addMonths(start, 1);
const average = (values) => (values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length);
const sum = (values) => values.reduce((a, b) => a + b, 0);

route('GET', 'admin/overview', STAFF, async () => {
  const sql = db();
  const [enrollments, students, courses] = await Promise.all([
    loadEnrollments(),
    sql`SELECT * FROM users WHERE role = 'Student'`,
    sql`SELECT id, title FROM courses WHERE is_published ORDER BY id`,
  ]);

  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const lastMonthStart = addMonths(monthStart, -1);

  const studentsBeforeThisMonth = students.filter((s) => new Date(s.createdAt) < monthStart).length;
  const active = enrollments.filter((e) => e.status === 'Active');
  const paid = enrollments.filter((e) => e.status !== 'Pending');
  const activeLastMonth = paid.filter((e) => e.enrolledAt < monthStart).length;

  const revenueThisMonth = sum(paid.filter((e) => inMonth(e.enrolledAt, monthStart)).map((e) => e.amountPaid));
  const revenueLastMonth = sum(paid.filter((e) => inMonth(e.enrolledAt, lastMonthStart)).map((e) => e.amountPaid));

  const completion = paid.length === 0 ? 0 : round1(average(paid.map((e) => e.progress)));
  const completionLastMonth = average(paid.filter((e) => e.enrolledAt < monthStart).map((e) => e.progress));

  const months = [0, 1, 2, 3, 4, 5].map((i) => {
    const start = addMonths(monthStart, i - 5);
    return {
      label: start.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }),
      enrollments: enrollments.filter((e) => inMonth(e.enrolledAt, start)).length,
      completions: enrollments.filter((e) => e.completedAt && inMonth(e.completedAt, start)).length,
    };
  });

  const popularCourses = courses
    .map((c) => ({
      courseId: c.id,
      title: c.title,
      students: enrollments.filter((e) => e.courseId === c.id).length,
    }))
    .sort((a, b) => b.students - a.students);

  return {
    totalStudents: students.length,
    studentsChange: change(students.length, studentsBeforeThisMonth),
    activeEnrollments: active.length,
    enrollmentsChange: change(paid.length, activeLastMonth),
    revenueThisMonth,
    revenueChange: change(revenueThisMonth, revenueLastMonth),
    courseCompletion: completion,
    completionChange: round1(completion - completionLastMonth),
    pendingEnrollments: enrollments.filter((e) => e.status === 'Pending').length,
    learningThisMonth: new Set(active.map((e) => e.dto.studentId)).size,
    months,
    popularCourses,
    recentEnrollments: [...enrollments]
      .sort((a, b) => b.enrolledAt - a.enrolledAt)
      .slice(0, 5)
      .map((e) => e.dto),
  };
});

route('GET', 'admin/enrollments', STAFF, async () => {
  const enrollments = await loadEnrollments();
  return enrollments.sort((a, b) => b.enrolledAt - a.enrolledAt).map((e) => e.dto);
});

route('PUT', 'admin/enrollments/:id/status', STAFF, async ({ params, body }) => {
  const status = str(body.status);
  if (!ALLOWED_STATUSES.includes(status)) throw badRequest('Status must be Active, Pending or Completed.');

  const updated = await db()`UPDATE enrollments SET status = ${status} WHERE id = ${params.id} RETURNING id`;
  if (updated.length === 0) throw notFound();
  return { message: `Enrollment marked as ${status.toLowerCase()}.` };
});

// ---------------------------------------------------------------- announcements

route('GET', 'announcements', SIGNED_IN, async ({ user }) => {
  const rows = await db()`
    SELECT a.*, u.full_name AS author_name
    FROM announcements a JOIN users u ON u.id = a.author_id
    WHERE a.target_role = 'All' OR a.target_role = ${user.role}
    ORDER BY a.created_at DESC`;
  return rows.map(announcementDto);
});

route('POST', 'announcements', STAFF, async ({ user, body }) => {
  if (blank(body.title) || blank(body.body)) throw badRequest('Title and body are required.');

  const target = blank(body.targetRole) ? 'All' : str(body.targetRole).trim();
  if (!['All', 'Student', 'Instructor', 'Admin'].includes(target)) {
    throw badRequest('TargetRole must be All, Student, Instructor, or Admin.');
  }

  await db()`
    INSERT INTO announcements (title, body, target_role, author_id)
    VALUES (${str(body.title).trim()}, ${str(body.body).trim()}, ${target}, ${user.id})`;
  return { message: 'Announcement published.' };
});

route('DELETE', 'announcements/:id', STAFF, async ({ params }) => {
  const deleted = await db()`DELETE FROM announcements WHERE id = ${params.id} RETURNING id`;
  if (deleted.length === 0) throw notFound();
  return NO_CONTENT;
});

// ---------------------------------------------------------------- assignments

async function courseExists(id) {
  const rows = await db()`SELECT 1 FROM courses WHERE id = ${id}`;
  return rows.length > 0;
}

route('GET', 'courses/:courseId/assignments', SIGNED_IN, async ({ user, params }) => {
  if (!(await courseExists(params.courseId))) throw notFound();

  const sql = db();
  const [assignments, submissions] = await Promise.all([
    sql`SELECT * FROM assignments WHERE course_id = ${params.courseId} ORDER BY due_date, id`,
    sql`SELECT * FROM submissions WHERE student_id = ${user.id}`,
  ]);

  return assignments.map((a) => {
    const submission = submissions.find((s) => s.assignmentId === a.id);
    return {
      id: a.id,
      title: a.title,
      description: a.description,
      dueDate: a.dueDate,
      maxScore: a.maxScore,
      myScore: submission?.score ?? null,
      hasSubmitted: Boolean(submission),
    };
  });
});

route('POST', 'courses/:courseId/assignments', STAFF, async ({ params, body }) => {
  if (!(await courseExists(params.courseId))) throw notFound();
  if (blank(body.title)) throw badRequest('Title is required.');

  const due = new Date(body.dueDate);
  if (body.dueDate == null || Number.isNaN(due.getTime())) throw badRequest('A valid due date is required.');

  const maxScore = int(body.maxScore, 100);
  await db()`
    INSERT INTO assignments (course_id, title, description, due_date, max_score)
    VALUES (${params.courseId}, ${str(body.title).trim()}, ${str(body.description).trim()}, ${due},
      ${maxScore <= 0 ? 100 : maxScore})`;
  return { message: 'Assignment created.' };
});

route('POST', 'assignments/:id/submit', ['Student'], async ({ user, params, body }) => {
  const sql = db();
  const [assignment] = await sql`SELECT id FROM assignments WHERE id = ${params.id}`;
  if (!assignment) throw notFound();
  if (blank(body.content)) throw badRequest('Submission content is required.');

  await sql`
    INSERT INTO submissions (assignment_id, student_id, content, submitted_at)
    VALUES (${assignment.id}, ${user.id}, ${str(body.content).trim()}, now())
    ON CONFLICT (assignment_id, student_id) DO UPDATE SET
      content = EXCLUDED.content, submitted_at = now(), score = NULL, feedback = NULL, graded_at = NULL`;
  return { message: 'Assignment submitted.' };
});

const SUBMISSION_SELECT = (sql) => sql`
  SELECT s.*, a.title AS assignment_title, u.full_name AS student_name
  FROM submissions s
  JOIN assignments a ON a.id = s.assignment_id
  JOIN users u ON u.id = s.student_id`;

route('GET', 'assignments/:id/submissions', STAFF, async ({ params }) => {
  const sql = db();
  const [assignment] = await sql`SELECT id FROM assignments WHERE id = ${params.id}`;
  if (!assignment) throw notFound();

  const rows = await sql`${SUBMISSION_SELECT(sql)} WHERE s.assignment_id = ${assignment.id} ORDER BY s.submitted_at`;
  return rows.map(submissionDto);
});

route('GET', 'me/submissions', ['Student'], async ({ user }) => {
  const sql = db();
  const rows = await sql`${SUBMISSION_SELECT(sql)} WHERE s.student_id = ${user.id} ORDER BY s.submitted_at DESC`;
  return rows.map(submissionDto);
});

route('PUT', 'submissions/:id/grade', STAFF, async ({ params, body }) => {
  const sql = db();
  const [submission] = await sql`SELECT * FROM submissions WHERE id = ${params.id}`;
  if (!submission) throw notFound();

  const [assignment] = await sql`SELECT * FROM assignments WHERE id = ${submission.assignmentId}`;
  if (!assignment) throw notFound();

  const score = int(body.score, NaN);
  if (Number.isNaN(score) || score < 0 || score > assignment.maxScore) {
    throw badRequest(`Score must be between 0 and ${assignment.maxScore}.`);
  }

  await sql`
    UPDATE submissions SET
      score = ${score},
      feedback = ${blank(body.feedback) ? null : str(body.feedback).trim()},
      graded_at = now()
    WHERE id = ${submission.id}`;
  return NO_CONTENT;
});

// ---------------------------------------------------------------- dashboard

route('GET', 'dashboard', SIGNED_IN, async ({ user }) => {
  const sql = db();
  const [courses, lessons, enrollments, completions, assignments, submissions, announcements, [{ total }]] =
    await Promise.all([
      sql`SELECT c.*, u.full_name AS instructor_name
          FROM courses c JOIN users u ON u.id = c.instructor_id ORDER BY c.id`,
      sql`SELECT id, course_id FROM lessons`,
      sql`SELECT course_id, student_id FROM enrollments`,
      sql`SELECT lesson_id FROM lesson_completions WHERE student_id = ${user.id}`,
      sql`SELECT id, course_id FROM assignments`,
      sql`SELECT assignment_id, student_id, score FROM submissions`,
      sql`SELECT a.*, u.full_name AS author_name
          FROM announcements a JOIN users u ON u.id = a.author_id
          WHERE a.target_role = 'All' OR a.target_role = ${user.role}
          ORDER BY a.created_at DESC LIMIT 5`,
      sql`SELECT count(*)::int AS total FROM announcements`,
    ]);

  const scoped =
    user.role === 'Student'
      ? courses.filter((c) => enrollments.some((e) => e.courseId === c.id && e.studentId === user.id))
      : user.role === 'Instructor'
        ? courses.filter((c) => c.instructorName === user.name)
        : courses;

  const done = new Set(completions.map((c) => c.lessonId));
  const courseDtos = scoped.map((c) => courseDto(c, lessons, enrollments, done, user.id));
  const courseIds = new Set(scoped.map((c) => c.id));
  const scopedAssignments = assignments.filter((a) => courseIds.has(a.courseId));

  const pendingSubmissionCount =
    user.role === 'Student'
      ? scopedAssignments.filter(
          (a) => !submissions.some((s) => s.assignmentId === a.id && s.studentId === user.id),
        ).length
      : // Same rule as the .NET API (it compares assignment ids with course ids).
        submissions.filter((s) => courseIds.has(s.assignmentId) && s.score === null).length;

  const enrollmentCount =
    user.role === 'Student'
      ? enrollments.filter((e) => e.studentId === user.id).length
      : enrollments.filter((e) => courseIds.has(e.courseId)).length;

  return {
    role: user.role,
    fullName: user.name,
    courseCount: courseDtos.length,
    enrollmentCount,
    assignmentCount: scopedAssignments.length,
    pendingSubmissionCount,
    announcementCount: total,
    averageProgress: courseDtos.length === 0 ? 0 : round1(average(courseDtos.map((c) => c.progress))),
    recentCourses: courseDtos.slice(0, 4),
    announcements: announcements.map(announcementDto),
  };
});

// ---------------------------------------------------------------- lessons

route('GET', 'lessons/:id', SIGNED_IN, async ({ user, params }) => {
  const sql = db();
  const [lesson] = await sql`SELECT * FROM lessons WHERE id = ${params.id}`;
  if (!lesson) throw notFound();

  const completed = await sql`
    SELECT 1 FROM lesson_completions WHERE lesson_id = ${lesson.id} AND student_id = ${user.id} LIMIT 1`;

  return {
    id: lesson.id,
    title: lesson.title,
    content: lesson.content,
    videoUrl: lesson.videoUrl,
    sortOrder: lesson.sortOrder,
    durationMinutes: lesson.durationMinutes,
    isCompleted: completed.length > 0,
  };
});

route('POST', 'courses/:courseId/lessons', STAFF, async ({ params, body }) => {
  if (!(await courseExists(params.courseId))) throw notFound();
  if (blank(body.title)) throw badRequest('Title is required.');

  await db()`
    INSERT INTO lessons (course_id, title, content, video_url, sort_order, duration_minutes)
    VALUES (${params.courseId}, ${str(body.title).trim()}, ${str(body.content).trim()},
      ${blank(body.videoUrl) ? null : str(body.videoUrl).trim()}, ${int(body.sortOrder, 0)},
      ${int(body.durationMinutes, 0)})`;
  return { message: 'Lesson created.' };
});

route('POST', 'lessons/:id/complete', ['Student'], async ({ user, params }) => {
  const sql = db();
  const [lesson] = await sql`SELECT id FROM lessons WHERE id = ${params.id}`;
  if (!lesson) throw notFound();

  await sql`
    INSERT INTO lesson_completions (lesson_id, student_id) VALUES (${lesson.id}, ${user.id})
    ON CONFLICT (student_id, lesson_id) DO NOTHING`;
  return { message: 'Lesson marked as complete.' };
});

// ---------------------------------------------------------------- quizzes

route('GET', 'courses/:courseId/quizzes', SIGNED_IN, async ({ user, params }) => {
  const sql = db();
  const [quizzes, attempts] = await Promise.all([
    sql`SELECT q.*, (SELECT count(*)::int FROM quiz_questions qq WHERE qq.quiz_id = q.id) AS question_count
        FROM quizzes q WHERE q.course_id = ${params.courseId} ORDER BY q.id`,
    user.role === 'Student' ? sql`SELECT * FROM quiz_attempts WHERE student_id = ${user.id}` : [],
  ]);

  return quizzes.map((q) => {
    const mine = attempts.filter((a) => a.quizId === q.id);
    return {
      id: q.id,
      title: q.title,
      description: q.description,
      questionCount: q.questionCount,
      attemptCount: mine.length,
      bestScore: mine.length === 0 ? null : Math.max(...mine.map((a) => a.score)),
    };
  });
});

route('POST', 'courses/:courseId/quizzes', STAFF, async ({ params, body }) => {
  if (!(await courseExists(params.courseId))) throw notFound();
  if (blank(body.title)) throw badRequest('Title is required.');

  const questions = Array.isArray(body.questions) ? body.questions : [];
  if (questions.length === 0) throw badRequest('Add at least one question.');

  const prepared = questions.map((q) => {
    const correct = str(q.correctOption).trim().toUpperCase();
    if (!['A', 'B', 'C', 'D'].includes(correct)) throw badRequest('CorrectOption must be A, B, C, or D.');
    const points = int(q.points, 1);
    return {
      prompt: str(q.prompt).trim(),
      optionA: str(q.optionA).trim(),
      optionB: str(q.optionB).trim(),
      optionC: str(q.optionC).trim(),
      optionD: str(q.optionD).trim(),
      correct,
      points: points <= 0 ? 1 : points,
      sortOrder: int(q.sortOrder, 1),
    };
  });

  await db().begin(async (tx) => {
    const [quiz] = await tx`
      INSERT INTO quizzes (course_id, title, description)
      VALUES (${params.courseId}, ${str(body.title).trim()}, ${str(body.description).trim()})
      RETURNING id`;
    for (const q of prepared) {
      await tx`
        INSERT INTO quiz_questions (quiz_id, prompt, option_a, option_b, option_c, option_d, correct_option,
          points, sort_order)
        VALUES (${quiz.id}, ${q.prompt}, ${q.optionA}, ${q.optionB}, ${q.optionC}, ${q.optionD}, ${q.correct},
          ${q.points}, ${q.sortOrder})`;
    }
  });

  return { message: 'Quiz created.' };
});

route('GET', 'quizzes/:id', SIGNED_IN, async ({ params }) => {
  const sql = db();
  const [quiz] = await sql`SELECT * FROM quizzes WHERE id = ${params.id}`;
  if (!quiz) throw notFound();

  const questions = await sql`SELECT * FROM quiz_questions WHERE quiz_id = ${quiz.id} ORDER BY sort_order, id`;
  return {
    id: quiz.id,
    title: quiz.title,
    description: quiz.description,
    questions: questions.map((q) => ({
      id: q.id,
      prompt: q.prompt,
      optionA: q.optionA,
      optionB: q.optionB,
      optionC: q.optionC,
      optionD: q.optionD,
      points: q.points,
    })),
  };
});

route('POST', 'quizzes/:id/attempt', ['Student'], async ({ user, params, body }) => {
  const sql = db();
  const [quiz] = await sql`SELECT * FROM quizzes WHERE id = ${params.id}`;
  if (!quiz) throw notFound();

  const questions = await sql`SELECT * FROM quiz_questions WHERE quiz_id = ${quiz.id}`;
  let score = 0;
  for (const answer of Array.isArray(body.answers) ? body.answers : []) {
    const question = questions.find((q) => q.id === Number(answer?.questionId));
    if (question && str(answer.option).trim().toUpperCase() === str(question.correctOption).toUpperCase()) {
      score += question.points;
    }
  }

  const maxScore = sum(questions.map((q) => q.points));
  const [attempt] = await sql`
    INSERT INTO quiz_attempts (quiz_id, student_id, score, max_score, started_at, completed_at)
    VALUES (${quiz.id}, ${user.id}, ${score}, ${maxScore}, now() - interval '1 minute', now())
    RETURNING *`;
  const [student] = await sql`SELECT full_name FROM users WHERE id = ${user.id}`;

  return {
    id: attempt.id,
    quizTitle: quiz.title,
    studentName: student?.fullName ?? 'Student',
    score: attempt.score,
    maxScore: attempt.maxScore,
    completedAt: attempt.completedAt,
  };
});

const ATTEMPT_SELECT = (sql) => sql`
  SELECT a.*, q.title AS quiz_title, u.full_name AS student_name
  FROM quiz_attempts a
  JOIN quizzes q ON q.id = a.quiz_id
  JOIN users u ON u.id = a.student_id`;

route('GET', 'quizzes/:id/results', STAFF, async ({ params }) => {
  const sql = db();
  const [quiz] = await sql`SELECT id FROM quizzes WHERE id = ${params.id}`;
  if (!quiz) throw notFound();

  const rows = await sql`${ATTEMPT_SELECT(sql)} WHERE a.quiz_id = ${quiz.id} ORDER BY a.completed_at DESC NULLS LAST`;
  return rows.map(quizResultDto);
});

route('GET', 'me/quiz-results', ['Student'], async ({ user }) => {
  const sql = db();
  const rows = await sql`${ATTEMPT_SELECT(sql)} WHERE a.student_id = ${user.id} ORDER BY a.completed_at DESC NULLS LAST`;
  return rows.map(quizResultDto);
});

// ---------------------------------------------------------------- student portal

route('GET', 'student/overview', ['Student'], async ({ user }) => {
  const sql = db();
  const [me] = await sql`SELECT * FROM users WHERE id = ${user.id}`;
  if (!me) throw notFound();

  const [enrollments, lessons, assignments, completions, submissions] = await Promise.all([
    sql`SELECT e.course_id, c.title AS course_title
        FROM enrollments e JOIN courses c ON c.id = e.course_id
        WHERE e.student_id = ${user.id} AND c.is_published`,
    sql`SELECT id, course_id FROM lessons`,
    sql`SELECT * FROM assignments`,
    sql`SELECT lc.lesson_id, lc.completed_at, l.duration_minutes
        FROM lesson_completions lc JOIN lessons l ON l.id = lc.lesson_id
        WHERE lc.student_id = ${user.id}`,
    sql`SELECT * FROM submissions WHERE student_id = ${user.id}`,
  ]);

  // The last seven days (UTC), oldest first, ending today.
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const DAY = 86_400_000;
  const weekStart = today - 6 * DAY;
  const dayOf = (value) => {
    const d = new Date(value);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  };
  const weekly = [0, 1, 2, 3, 4, 5, 6].map((d) =>
    sum(completions.filter((c) => dayOf(c.completedAt) === weekStart + d * DAY).map((c) => c.durationMinutes)),
  );

  const completedIds = new Set(completions.map((c) => c.lessonId));
  const certificates = enrollments.filter((e) => {
    const courseLessons = lessons.filter((l) => l.courseId === e.courseId);
    return courseLessons.length > 0 && courseLessons.every((l) => completedIds.has(l.id));
  }).length;

  const upcoming = enrollments
    .flatMap((e) =>
      assignments.filter((a) => a.courseId === e.courseId).map((a) => ({ a, courseTitle: e.courseTitle })),
    )
    .sort((x, y) => new Date(x.a.dueDate) - new Date(y.a.dueDate))
    .map(({ a, courseTitle }) => {
      const submission = submissions.find((s) => s.assignmentId === a.id);
      return {
        id: a.id,
        title: a.title,
        description: a.description,
        courseId: a.courseId,
        courseTitle,
        dueDate: a.dueDate,
        hasSubmitted: Boolean(submission),
        score: submission?.score ?? null,
      };
    });

  return {
    learningHours: round1(sum(completions.map((c) => c.durationMinutes)) / 60),
    hoursThisWeek: round1(sum(weekly) / 60),
    weeklyMinutes: weekly,
    certificates,
    memberSince: me.createdAt,
    upcoming,
  };
});

route('GET', 'student/enrollments', ['Student'], async ({ user }) => {
  const enrollments = await loadEnrollments(user.id);
  return enrollments.sort((a, b) => b.enrolledAt - a.enrolledAt).map((e) => e.dto);
});

// ---------------------------------------------------------------- users (admin)

const ROLES = ['Student', 'Instructor', 'Admin'];

route('GET', 'users', ['Admin'], async () => {
  const users = await db()`SELECT * FROM users ORDER BY id`;
  return users.map(userDto);
});

route('POST', 'users', ['Admin'], async ({ body }) => {
  const sql = db();
  const email = str(body.email).trim().toLowerCase();
  const [existing] = await sql`SELECT id FROM users WHERE lower(email) = ${email} LIMIT 1`;
  if (existing) throw badRequest('An account with this email already exists.');
  if (!ROLES.includes(body.role)) throw badRequest('Role must be Student, Instructor, or Admin.');
  if (blank(body.password)) throw badRequest('Password is required.');

  const [user] = await sql`
    INSERT INTO users (full_name, email, password_hash, role, is_active)
    VALUES (${str(body.fullName).trim()}, ${email}, ${hashPassword(str(body.password))}, ${body.role}, true)
    RETURNING *`;
  return userDto(user);
});

route('PUT', 'users/:id/role', ['Admin'], async ({ params, body }) => {
  if (!ROLES.includes(body.role)) throw badRequest('Role must be Student, Instructor, or Admin.');

  const updated = await db()`UPDATE users SET role = ${body.role} WHERE id = ${params.id} RETURNING id`;
  if (updated.length === 0) throw notFound();
  return NO_CONTENT;
});
