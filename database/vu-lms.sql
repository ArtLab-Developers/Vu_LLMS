/* =============================================================================
   Skill Tech Pro (VU LMS) — SQL Server database script
   Server   : ArtLab-Admin\SQLEXPRESS   (Windows authentication)
   Database : VU_LMS

   The API (api/VULms.Api) creates this schema and seeds demo data on first
   start, so you only need this file to:
     1. create the database by hand (Part 1 + Part 2), or
     2. look at / manage the data (Part 3 + Part 4).

   Every statement in Part 1 and Part 2 is safe to run more than once.
   Open in SSMS, connect to ArtLab-Admin\SQLEXPRESS, and run a section with F5.
   ========================================================================== */


/* =============================================================================
   PART 1 — Database
   ========================================================================== */
IF DB_ID(N'VU_LMS') IS NULL
    CREATE DATABASE VU_LMS;
GO

USE VU_LMS;
GO


/* =============================================================================
   PART 2 — Tables (same structure Entity Framework creates)
   ========================================================================== */

-- Accounts: Admin, Instructor or Student. Passwords are stored hashed by the API.
IF OBJECT_ID(N'dbo.Users') IS NULL
CREATE TABLE dbo.Users (
    Id            int IDENTITY(1,1) NOT NULL CONSTRAINT PK_Users PRIMARY KEY,
    FullName      nvarchar(max)     NOT NULL,
    Email         nvarchar(450)     NOT NULL,
    PasswordHash  nvarchar(500)     NOT NULL,
    Role          nvarchar(20)      NOT NULL,
    IsActive      bit               NOT NULL,
    CreatedAt     datetime2         NOT NULL
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Users_Email')
    CREATE UNIQUE INDEX IX_Users_Email ON dbo.Users (Email);
GO

-- Courses, including everything shown on the public course page.
IF OBJECT_ID(N'dbo.Courses') IS NULL
CREATE TABLE dbo.Courses (
    Id            int IDENTITY(1,1) NOT NULL CONSTRAINT PK_Courses PRIMARY KEY,
    Title         nvarchar(max)     NOT NULL,
    Description   nvarchar(max)     NOT NULL,   -- one-line text on course cards
    Category      nvarchar(max)     NOT NULL,
    CoverColor    nvarchar(max)     NOT NULL,
    IsPublished   bit               NOT NULL,   -- 0 = draft, hidden from students
    CreatedAt     datetime2         NOT NULL,
    Slug          nvarchar(120)     NOT NULL,   -- /courses/{Slug}
    Headline      nvarchar(200)     NOT NULL,
    Intro         nvarchar(600)     NOT NULL,
    JourneyNote   nvarchar(200)     NOT NULL,
    ImageUrl      nvarchar(400)     NULL,       -- e.g. images/course-frontend.jpg
    Icon          nvarchar(20)      NOT NULL,   -- book | code
    Tone          nvarchar(20)      NOT NULL,   -- blue | purple | teal | green | navy
    Banner        nvarchar(120)     NOT NULL,
    BannerLabel   nvarchar(60)      NOT NULL,
    SortOrder     int               NOT NULL,   -- order on the public site
    InstructorId  int               NOT NULL
        CONSTRAINT FK_Courses_Users_InstructorId REFERENCES dbo.Users (Id)
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Courses_InstructorId')
    CREATE INDEX IX_Courses_InstructorId ON dbo.Courses (InstructorId);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Courses_Slug')
    CREATE INDEX IX_Courses_Slug ON dbo.Courses (Slug);
GO

-- Module titles. A lesson belongs to module N when Lessons.SortOrder / 100 = N.
IF OBJECT_ID(N'dbo.CourseModules') IS NULL
CREATE TABLE dbo.CourseModules (
    Id        int IDENTITY(1,1) NOT NULL CONSTRAINT PK_CourseModules PRIMARY KEY,
    Position  int               NOT NULL,
    Title     nvarchar(200)     NOT NULL,
    CourseId  int               NOT NULL
        CONSTRAINT FK_CourseModules_Courses_CourseId REFERENCES dbo.Courses (Id) ON DELETE CASCADE
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_CourseModules_CourseId_Position')
    CREATE UNIQUE INDEX IX_CourseModules_CourseId_Position ON dbo.CourseModules (CourseId, Position);
GO

-- "What you'll learn" bullets on the course page.
IF OBJECT_ID(N'dbo.CourseOutcomes') IS NULL
CREATE TABLE dbo.CourseOutcomes (
    Id        int IDENTITY(1,1) NOT NULL CONSTRAINT PK_CourseOutcomes PRIMARY KEY,
    Position  int               NOT NULL,
    Text      nvarchar(300)     NOT NULL,
    CourseId  int               NOT NULL
        CONSTRAINT FK_CourseOutcomes_Courses_CourseId REFERENCES dbo.Courses (Id) ON DELETE CASCADE
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_CourseOutcomes_CourseId')
    CREATE INDEX IX_CourseOutcomes_CourseId ON dbo.CourseOutcomes (CourseId);
GO

-- Learning plans and their prices.
IF OBJECT_ID(N'dbo.Plans') IS NULL
CREATE TABLE dbo.Plans (
    Id        int IDENTITY(1,1) NOT NULL CONSTRAINT PK_Plans PRIMARY KEY,
    Months    int               NOT NULL,
    Label     nvarchar(40)      NOT NULL,
    Note      nvarchar(100)     NOT NULL,
    Price     decimal(10,2)     NOT NULL,   -- PKR
    IsActive  bit               NOT NULL    -- 0 = not offered for new enrollments
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Plans_Months')
    CREATE UNIQUE INDEX IX_Plans_Months ON dbo.Plans (Months);
GO

IF OBJECT_ID(N'dbo.Lessons') IS NULL
CREATE TABLE dbo.Lessons (
    Id               int IDENTITY(1,1) NOT NULL CONSTRAINT PK_Lessons PRIMARY KEY,
    Title            nvarchar(max)     NOT NULL,
    Content          nvarchar(max)     NOT NULL,
    VideoUrl         nvarchar(max)     NULL,
    SortOrder        int               NOT NULL,   -- module * 100 + position, e.g. 203
    DurationMinutes  int               NOT NULL,
    CourseId         int               NOT NULL
        CONSTRAINT FK_Lessons_Courses_CourseId REFERENCES dbo.Courses (Id) ON DELETE CASCADE
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Lessons_CourseId')
    CREATE INDEX IX_Lessons_CourseId ON dbo.Lessons (CourseId);
GO

IF OBJECT_ID(N'dbo.Enrollments') IS NULL
CREATE TABLE dbo.Enrollments (
    Id          int IDENTITY(1,1) NOT NULL CONSTRAINT PK_Enrollments PRIMARY KEY,
    EnrolledAt  datetime2         NOT NULL,
    PlanMonths  int               NOT NULL,
    AmountPaid  decimal(10,2)     NOT NULL,   -- PKR
    Status      nvarchar(20)      NOT NULL,   -- Active | Pending | Completed
    CourseId    int               NOT NULL
        CONSTRAINT FK_Enrollments_Courses_CourseId REFERENCES dbo.Courses (Id) ON DELETE CASCADE,
    StudentId   int               NOT NULL
        CONSTRAINT FK_Enrollments_Users_StudentId REFERENCES dbo.Users (Id)
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Enrollments_CourseId')
    CREATE INDEX IX_Enrollments_CourseId ON dbo.Enrollments (CourseId);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Enrollments_StudentId_CourseId')
    CREATE UNIQUE INDEX IX_Enrollments_StudentId_CourseId ON dbo.Enrollments (StudentId, CourseId);
GO

IF OBJECT_ID(N'dbo.LessonCompletions') IS NULL
CREATE TABLE dbo.LessonCompletions (
    Id           int IDENTITY(1,1) NOT NULL CONSTRAINT PK_LessonCompletions PRIMARY KEY,
    CompletedAt  datetime2         NOT NULL,
    LessonId     int               NOT NULL
        CONSTRAINT FK_LessonCompletions_Lessons_LessonId REFERENCES dbo.Lessons (Id) ON DELETE CASCADE,
    StudentId    int               NOT NULL
        CONSTRAINT FK_LessonCompletions_Users_StudentId REFERENCES dbo.Users (Id)
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_LessonCompletions_LessonId')
    CREATE INDEX IX_LessonCompletions_LessonId ON dbo.LessonCompletions (LessonId);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_LessonCompletions_StudentId_LessonId')
    CREATE UNIQUE INDEX IX_LessonCompletions_StudentId_LessonId ON dbo.LessonCompletions (StudentId, LessonId);
GO

IF OBJECT_ID(N'dbo.Assignments') IS NULL
CREATE TABLE dbo.Assignments (
    Id           int IDENTITY(1,1) NOT NULL CONSTRAINT PK_Assignments PRIMARY KEY,
    Title        nvarchar(max)     NOT NULL,
    Description  nvarchar(max)     NOT NULL,
    DueDate      datetime2         NOT NULL,
    MaxScore     int               NOT NULL,
    CreatedAt    datetime2         NOT NULL,
    CourseId     int               NOT NULL
        CONSTRAINT FK_Assignments_Courses_CourseId REFERENCES dbo.Courses (Id) ON DELETE CASCADE
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Assignments_CourseId')
    CREATE INDEX IX_Assignments_CourseId ON dbo.Assignments (CourseId);
GO

IF OBJECT_ID(N'dbo.Submissions') IS NULL
CREATE TABLE dbo.Submissions (
    Id            int IDENTITY(1,1) NOT NULL CONSTRAINT PK_Submissions PRIMARY KEY,
    Content       nvarchar(max)     NOT NULL,
    SubmittedAt   datetime2         NOT NULL,
    Score         int               NULL,
    Feedback      nvarchar(max)     NULL,
    GradedAt      datetime2         NULL,
    AssignmentId  int               NOT NULL
        CONSTRAINT FK_Submissions_Assignments_AssignmentId REFERENCES dbo.Assignments (Id) ON DELETE CASCADE,
    StudentId     int               NOT NULL
        CONSTRAINT FK_Submissions_Users_StudentId REFERENCES dbo.Users (Id)
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Submissions_AssignmentId_StudentId')
    CREATE UNIQUE INDEX IX_Submissions_AssignmentId_StudentId ON dbo.Submissions (AssignmentId, StudentId);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Submissions_StudentId')
    CREATE INDEX IX_Submissions_StudentId ON dbo.Submissions (StudentId);
GO

IF OBJECT_ID(N'dbo.Quizzes') IS NULL
CREATE TABLE dbo.Quizzes (
    Id           int IDENTITY(1,1) NOT NULL CONSTRAINT PK_Quizzes PRIMARY KEY,
    Title        nvarchar(max)     NOT NULL,
    Description  nvarchar(max)     NOT NULL,
    CreatedAt    datetime2         NOT NULL,
    CourseId     int               NOT NULL
        CONSTRAINT FK_Quizzes_Courses_CourseId REFERENCES dbo.Courses (Id) ON DELETE CASCADE
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Quizzes_CourseId')
    CREATE INDEX IX_Quizzes_CourseId ON dbo.Quizzes (CourseId);
GO

IF OBJECT_ID(N'dbo.QuizQuestions') IS NULL
CREATE TABLE dbo.QuizQuestions (
    Id             int IDENTITY(1,1) NOT NULL CONSTRAINT PK_QuizQuestions PRIMARY KEY,
    Prompt         nvarchar(max)     NOT NULL,
    OptionA        nvarchar(max)     NOT NULL,
    OptionB        nvarchar(max)     NOT NULL,
    OptionC        nvarchar(max)     NOT NULL,
    OptionD        nvarchar(max)     NOT NULL,
    CorrectOption  nvarchar(max)     NOT NULL,
    Points         int               NOT NULL,
    SortOrder      int               NOT NULL,
    QuizId         int               NOT NULL
        CONSTRAINT FK_QuizQuestions_Quizzes_QuizId REFERENCES dbo.Quizzes (Id) ON DELETE CASCADE
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_QuizQuestions_QuizId')
    CREATE INDEX IX_QuizQuestions_QuizId ON dbo.QuizQuestions (QuizId);
GO

IF OBJECT_ID(N'dbo.QuizAttempts') IS NULL
CREATE TABLE dbo.QuizAttempts (
    Id           int IDENTITY(1,1) NOT NULL CONSTRAINT PK_QuizAttempts PRIMARY KEY,
    StartedAt    datetime2         NOT NULL,
    CompletedAt  datetime2         NULL,
    Score        int               NOT NULL,
    MaxScore     int               NOT NULL,
    QuizId       int               NOT NULL
        CONSTRAINT FK_QuizAttempts_Quizzes_QuizId REFERENCES dbo.Quizzes (Id) ON DELETE CASCADE,
    StudentId    int               NOT NULL
        CONSTRAINT FK_QuizAttempts_Users_StudentId REFERENCES dbo.Users (Id)
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_QuizAttempts_QuizId')
    CREATE INDEX IX_QuizAttempts_QuizId ON dbo.QuizAttempts (QuizId);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_QuizAttempts_StudentId')
    CREATE INDEX IX_QuizAttempts_StudentId ON dbo.QuizAttempts (StudentId);
GO

IF OBJECT_ID(N'dbo.Announcements') IS NULL
CREATE TABLE dbo.Announcements (
    Id          int IDENTITY(1,1) NOT NULL CONSTRAINT PK_Announcements PRIMARY KEY,
    Title       nvarchar(max)     NOT NULL,
    Body        nvarchar(max)     NOT NULL,
    TargetRole  nvarchar(max)     NOT NULL,
    CreatedAt   datetime2         NOT NULL,
    AuthorId    int               NOT NULL
        CONSTRAINT FK_Announcements_Users_AuthorId REFERENCES dbo.Users (Id)
);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Announcements_AuthorId')
    CREATE INDEX IX_Announcements_AuthorId ON dbo.Announcements (AuthorId);
GO

-- Default plans (the API adds these too when the table is empty).
IF NOT EXISTS (SELECT 1 FROM dbo.Plans)
    INSERT INTO dbo.Plans (Months, Label, Note, Price, IsActive) VALUES
        (3,  N'3 Months', N'Focused learning',     42000.00, 1),
        (6,  N'6 Months', N'Balanced pace',        70000.00, 1),
        (12, N'1 Year',   N'More time to explore', 112000.00, 1);
GO


/* =============================================================================
   PART 3 — Read queries (what the app shows)
   ========================================================================== */

-- 3.1 Public catalog: published courses in site order, with lesson counts.
SELECT c.Id, c.SortOrder, c.Slug, c.Title, c.Category, c.Description, c.Tone, c.Icon, c.ImageUrl,
       (SELECT COUNT(*) FROM dbo.Lessons l WHERE l.CourseId = c.Id) AS Lessons
FROM dbo.Courses c
WHERE c.IsPublished = 1
ORDER BY c.SortOrder, c.Id;

-- 3.2 One course page: modules with their lessons.
DECLARE @slug nvarchar(120) = N'frontend-development';
SELECT m.Position AS Module, m.Title AS ModuleTitle, l.SortOrder, l.Title AS Lesson, l.DurationMinutes
FROM dbo.Courses c
JOIN dbo.CourseModules m ON m.CourseId = c.Id
LEFT JOIN dbo.Lessons l ON l.CourseId = c.Id AND l.SortOrder / 100 = m.Position
WHERE c.Slug = @slug
ORDER BY m.Position, l.SortOrder;

-- 3.3 "What you'll learn" for that course.
SELECT o.Position, o.Text
FROM dbo.CourseOutcomes o
JOIN dbo.Courses c ON c.Id = o.CourseId
WHERE c.Slug = N'frontend-development'
ORDER BY o.Position;

-- 3.4 Plans and prices.
SELECT Months, Label, Note, Price, IsActive FROM dbo.Plans ORDER BY Months;

-- 3.5 All enrollments with reference number (as on the admin Enrollments page).
SELECT CONCAT('STP-', YEAR(e.EnrolledAt), '-', RIGHT('0000' + CAST(e.Id AS varchar(10)), 4)) AS Reference,
       u.FullName AS Student, u.Email, c.Title AS Course, e.PlanMonths, e.AmountPaid, e.Status, e.EnrolledAt
FROM dbo.Enrollments e
JOIN dbo.Users u   ON u.Id = e.StudentId
JOIN dbo.Courses c ON c.Id = e.CourseId
ORDER BY e.EnrolledAt DESC;

-- 3.6 Enrollments waiting for approval.
SELECT e.Id, u.FullName, u.Email, c.Title, e.PlanMonths, e.AmountPaid, e.EnrolledAt
FROM dbo.Enrollments e
JOIN dbo.Users u   ON u.Id = e.StudentId
JOIN dbo.Courses c ON c.Id = e.CourseId
WHERE e.Status = N'Pending'
ORDER BY e.EnrolledAt;

-- 3.7 Student progress per course (% of lessons completed).
SELECT u.FullName, c.Title,
       COUNT(lc.Id) AS LessonsDone,
       (SELECT COUNT(*) FROM dbo.Lessons l2 WHERE l2.CourseId = c.Id) AS LessonsTotal,
       CAST(100.0 * COUNT(lc.Id) / NULLIF((SELECT COUNT(*) FROM dbo.Lessons l2 WHERE l2.CourseId = c.Id), 0) AS decimal(5,1)) AS ProgressPct
FROM dbo.Enrollments e
JOIN dbo.Users u   ON u.Id = e.StudentId
JOIN dbo.Courses c ON c.Id = e.CourseId
LEFT JOIN dbo.Lessons l ON l.CourseId = c.Id
LEFT JOIN dbo.LessonCompletions lc ON lc.LessonId = l.Id AND lc.StudentId = e.StudentId
GROUP BY u.FullName, c.Id, c.Title
ORDER BY u.FullName, c.Title;

-- 3.8 Revenue by course (pending enrollments are not counted as paid).
SELECT c.Title, COUNT(*) AS Enrollments, SUM(e.AmountPaid) AS Revenue
FROM dbo.Enrollments e
JOIN dbo.Courses c ON c.Id = e.CourseId
WHERE e.Status <> N'Pending'
GROUP BY c.Title
ORDER BY Revenue DESC;

-- 3.9 Revenue and new enrollments per month, last 6 months.
SELECT FORMAT(DATEFROMPARTS(YEAR(EnrolledAt), MONTH(EnrolledAt), 1), 'yyyy-MM') AS Month,
       COUNT(*) AS NewEnrollments,
       SUM(CASE WHEN Status <> N'Pending' THEN AmountPaid ELSE 0 END) AS Revenue
FROM dbo.Enrollments
WHERE EnrolledAt >= DATEADD(MONTH, -5, DATEFROMPARTS(YEAR(SYSUTCDATETIME()), MONTH(SYSUTCDATETIME()), 1))
GROUP BY DATEFROMPARTS(YEAR(EnrolledAt), MONTH(EnrolledAt), 1)
ORDER BY Month;

-- 3.10 Plan mix.
SELECT p.Label, COUNT(e.Id) AS Students
FROM dbo.Plans p
LEFT JOIN dbo.Enrollments e ON e.PlanMonths = p.Months AND e.Status <> N'Pending'
GROUP BY p.Months, p.Label
ORDER BY p.Months;

-- 3.11 Users by role.
SELECT Role, COUNT(*) AS Users FROM dbo.Users GROUP BY Role;


/* =============================================================================
   PART 4 — Manage data (the site reflects these changes on next page load)
   Each block is commented out; select the lines and run them when needed.
   ========================================================================== */

-- 4.1 Change a plan price (applies to new enrollments only).
-- UPDATE dbo.Plans SET Price = 45000.00 WHERE Months = 3;   -- PKR

-- 4.2 Stop offering a plan.
-- UPDATE dbo.Plans SET IsActive = 0 WHERE Months = 12;

-- 4.3 Publish or unpublish a course.
-- UPDATE dbo.Courses SET IsPublished = 1 WHERE Slug = N'shopify';

-- 4.4 Edit course page text.
-- UPDATE dbo.Courses
-- SET Headline = N'Build the web. Shape what’s next.',
--     Intro    = N'Turn your ideas into responsive, accessible websites.'
-- WHERE Slug = N'frontend-development';

-- 4.5 Add a "What you'll learn" bullet.
-- INSERT INTO dbo.CourseOutcomes (CourseId, Position, Text)
-- SELECT Id, 5, N'Write clean, maintainable code' FROM dbo.Courses WHERE Slug = N'frontend-development';

-- 4.6 Rename a module.
-- UPDATE m SET Title = N'HTML foundations'
-- FROM dbo.CourseModules m JOIN dbo.Courses c ON c.Id = m.CourseId
-- WHERE c.Slug = N'frontend-development' AND m.Position = 1;

-- 4.7 Add a lesson to module 2 as its 5th lesson (SortOrder = 2 * 100 + 5).
-- INSERT INTO dbo.Lessons (CourseId, Title, Content, VideoUrl, SortOrder, DurationMinutes)
-- SELECT Id, N'Grid layouts in practice', N'Lesson notes…', NULL, 205, 15
-- FROM dbo.Courses WHERE Slug = N'frontend-development';

-- 4.8 Approve a pending enrollment.
-- UPDATE dbo.Enrollments SET Status = N'Active' WHERE Id = 0 /* enrollment id */;

-- 4.9 Disable a user account (they can no longer sign in).
-- UPDATE dbo.Users SET IsActive = 0 WHERE Email = N'someone@email.com';

-- 4.10 Clean start: remove all students, enrollments, progress, submissions,
--      quiz attempts and announcements. Keeps the courses (with lessons, modules,
--      outcomes and assignments), the plans and the admin account(s).
/*
BEGIN TRANSACTION;
    DECLARE @admin int = (SELECT MIN(Id) FROM dbo.Users WHERE Role = N'Admin');
    DELETE FROM dbo.QuizAttempts;
    DELETE FROM dbo.Submissions;
    DELETE FROM dbo.LessonCompletions;
    DELETE FROM dbo.Enrollments;
    DELETE FROM dbo.Announcements;
    UPDATE dbo.Courses SET InstructorId = @admin;          -- courses now belong to the admin
    DELETE FROM dbo.Users WHERE Role <> N'Admin';
COMMIT TRANSACTION;
*/

-- 4.11 Start over: drop the database. The API recreates it and the demo data on next start.
-- USE master; ALTER DATABASE VU_LMS SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE VU_LMS;
