-- PostgreSQL schema for the Skill Tech Pro LMS (used by the Vercel API in /api).
-- Mirrors the Entity Framework model in api/VULms.Api. Safe to run more than once.

CREATE TABLE IF NOT EXISTS users (
    id            serial PRIMARY KEY,
    full_name     text        NOT NULL DEFAULT '',
    email         text        NOT NULL UNIQUE,
    password_hash varchar(500) NOT NULL,
    role          varchar(20) NOT NULL DEFAULT 'Student',
    is_active     boolean     NOT NULL DEFAULT true,
    created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS courses (
    id            serial PRIMARY KEY,
    title         text         NOT NULL DEFAULT '',
    description   text         NOT NULL DEFAULT '',
    category      text         NOT NULL DEFAULT '',
    cover_color   text         NOT NULL DEFAULT '#1565C0',
    is_published  boolean      NOT NULL DEFAULT true,
    created_at    timestamptz  NOT NULL DEFAULT now(),
    slug          varchar(120) NOT NULL DEFAULT '',
    headline      varchar(200) NOT NULL DEFAULT '',
    intro         varchar(600) NOT NULL DEFAULT '',
    journey_note  varchar(200) NOT NULL DEFAULT '',
    image_url     varchar(400),
    icon          varchar(20)  NOT NULL DEFAULT 'book',
    tone          varchar(20)  NOT NULL DEFAULT 'blue',
    banner        varchar(120) NOT NULL DEFAULT '',
    banner_label  varchar(60)  NOT NULL DEFAULT '',
    sort_order    integer      NOT NULL DEFAULT 0,
    instructor_id integer      NOT NULL REFERENCES users (id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS ix_courses_slug ON courses (slug);

CREATE TABLE IF NOT EXISTS course_modules (
    id        serial PRIMARY KEY,
    position  integer      NOT NULL,
    title     varchar(200) NOT NULL,
    course_id integer      NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    UNIQUE (course_id, position)
);

CREATE TABLE IF NOT EXISTS course_outcomes (
    id        serial PRIMARY KEY,
    position  integer      NOT NULL,
    text      varchar(300) NOT NULL,
    course_id integer      NOT NULL REFERENCES courses (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_course_outcomes_course_id ON course_outcomes (course_id);

CREATE TABLE IF NOT EXISTS plans (
    id        serial PRIMARY KEY,
    months    integer       NOT NULL UNIQUE,
    label     varchar(40)   NOT NULL,
    note      varchar(100)  NOT NULL,
    price     numeric(10,2) NOT NULL,
    is_active boolean       NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS lessons (
    id               serial PRIMARY KEY,
    title            text    NOT NULL DEFAULT '',
    content          text    NOT NULL DEFAULT '',
    video_url        text,
    sort_order       integer NOT NULL DEFAULT 0,
    duration_minutes integer NOT NULL DEFAULT 0,
    course_id        integer NOT NULL REFERENCES courses (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_lessons_course_id ON lessons (course_id);

CREATE TABLE IF NOT EXISTS enrollments (
    id          serial PRIMARY KEY,
    enrolled_at timestamptz   NOT NULL DEFAULT now(),
    plan_months integer       NOT NULL DEFAULT 6,
    amount_paid numeric(10,2) NOT NULL DEFAULT 0,
    status      varchar(20)   NOT NULL DEFAULT 'Active',
    course_id   integer       NOT NULL REFERENCES courses (id) ON DELETE CASCADE,
    student_id  integer       NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    UNIQUE (student_id, course_id)
);

CREATE TABLE IF NOT EXISTS lesson_completions (
    id           serial PRIMARY KEY,
    completed_at timestamptz NOT NULL DEFAULT now(),
    lesson_id    integer     NOT NULL REFERENCES lessons (id) ON DELETE CASCADE,
    student_id   integer     NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    UNIQUE (student_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS assignments (
    id          serial PRIMARY KEY,
    title       text        NOT NULL DEFAULT '',
    description text        NOT NULL DEFAULT '',
    due_date    timestamptz NOT NULL,
    max_score   integer     NOT NULL DEFAULT 100,
    created_at  timestamptz NOT NULL DEFAULT now(),
    course_id   integer     NOT NULL REFERENCES courses (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS submissions (
    id            serial PRIMARY KEY,
    content       text        NOT NULL DEFAULT '',
    submitted_at  timestamptz NOT NULL DEFAULT now(),
    score         integer,
    feedback      text,
    graded_at     timestamptz,
    assignment_id integer     NOT NULL REFERENCES assignments (id) ON DELETE CASCADE,
    student_id    integer     NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    UNIQUE (assignment_id, student_id)
);

CREATE TABLE IF NOT EXISTS quizzes (
    id          serial PRIMARY KEY,
    title       text        NOT NULL DEFAULT '',
    description text        NOT NULL DEFAULT '',
    created_at  timestamptz NOT NULL DEFAULT now(),
    course_id   integer     NOT NULL REFERENCES courses (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS quiz_questions (
    id             serial PRIMARY KEY,
    prompt         text    NOT NULL DEFAULT '',
    option_a       text    NOT NULL DEFAULT '',
    option_b       text    NOT NULL DEFAULT '',
    option_c       text    NOT NULL DEFAULT '',
    option_d       text    NOT NULL DEFAULT '',
    correct_option text    NOT NULL DEFAULT 'A',
    points         integer NOT NULL DEFAULT 1,
    sort_order     integer NOT NULL DEFAULT 0,
    quiz_id        integer NOT NULL REFERENCES quizzes (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS quiz_attempts (
    id           serial PRIMARY KEY,
    started_at   timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz,
    score        integer     NOT NULL DEFAULT 0,
    max_score    integer     NOT NULL DEFAULT 0,
    quiz_id      integer     NOT NULL REFERENCES quizzes (id) ON DELETE CASCADE,
    student_id   integer     NOT NULL REFERENCES users (id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS announcements (
    id          serial PRIMARY KEY,
    title       text        NOT NULL DEFAULT '',
    body        text        NOT NULL DEFAULT '',
    target_role text        NOT NULL DEFAULT 'All',
    created_at  timestamptz NOT NULL DEFAULT now(),
    author_id   integer     NOT NULL REFERENCES users (id) ON DELETE RESTRICT
);

-- The browser never talks to the database directly (only the API does), so
-- turn on row level security with no policies: Supabase's public REST API
-- then cannot read or change these tables.
ALTER TABLE users              ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses            ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_modules     ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_outcomes    ENABLE ROW LEVEL SECURITY;
ALTER TABLE plans              ENABLE ROW LEVEL SECURITY;
ALTER TABLE lessons            ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollments        ENABLE ROW LEVEL SECURITY;
ALTER TABLE lesson_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignments        ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions        ENABLE ROW LEVEL SECURITY;
ALTER TABLE quizzes            ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_questions     ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_attempts      ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements      ENABLE ROW LEVEL SECURITY;
