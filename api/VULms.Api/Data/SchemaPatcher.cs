using Microsoft.EntityFrameworkCore;

namespace VULms.Api.Data;

/// <summary>
/// Brings a database created by an older version of the app up to the current
/// model. A brand-new database is created complete by EnsureCreated, so here
/// every statement is idempotent and safe to run on each startup.
/// The same statements are in database/vu-lms.sql.
/// </summary>
public static class SchemaPatcher
{
    public static void Apply(AppDbContext db)
    {
        db.Database.ExecuteSqlRaw("""
            IF COL_LENGTH('Enrollments', 'PlanMonths') IS NULL
                ALTER TABLE Enrollments ADD PlanMonths int NOT NULL
                    CONSTRAINT DF_Enrollments_PlanMonths DEFAULT 6;
            IF COL_LENGTH('Enrollments', 'AmountPaid') IS NULL
                ALTER TABLE Enrollments ADD AmountPaid decimal(10,2) NOT NULL
                    CONSTRAINT DF_Enrollments_AmountPaid DEFAULT 249;
            IF COL_LENGTH('Enrollments', 'Status') IS NULL
                ALTER TABLE Enrollments ADD Status nvarchar(20) NOT NULL
                    CONSTRAINT DF_Enrollments_Status DEFAULT 'Active';

            IF COL_LENGTH('Courses', 'Slug') IS NULL
                ALTER TABLE Courses ADD Slug nvarchar(120) NOT NULL CONSTRAINT DF_Courses_Slug DEFAULT '';
            IF COL_LENGTH('Courses', 'Headline') IS NULL
                ALTER TABLE Courses ADD Headline nvarchar(200) NOT NULL CONSTRAINT DF_Courses_Headline DEFAULT '';
            IF COL_LENGTH('Courses', 'Intro') IS NULL
                ALTER TABLE Courses ADD Intro nvarchar(600) NOT NULL CONSTRAINT DF_Courses_Intro DEFAULT '';
            IF COL_LENGTH('Courses', 'JourneyNote') IS NULL
                ALTER TABLE Courses ADD JourneyNote nvarchar(200) NOT NULL CONSTRAINT DF_Courses_JourneyNote DEFAULT '';
            IF COL_LENGTH('Courses', 'ImageUrl') IS NULL
                ALTER TABLE Courses ADD ImageUrl nvarchar(400) NULL;
            IF COL_LENGTH('Courses', 'Icon') IS NULL
                ALTER TABLE Courses ADD Icon nvarchar(20) NOT NULL CONSTRAINT DF_Courses_Icon DEFAULT 'book';
            IF COL_LENGTH('Courses', 'Tone') IS NULL
                ALTER TABLE Courses ADD Tone nvarchar(20) NOT NULL CONSTRAINT DF_Courses_Tone DEFAULT 'blue';
            IF COL_LENGTH('Courses', 'Banner') IS NULL
                ALTER TABLE Courses ADD Banner nvarchar(120) NOT NULL CONSTRAINT DF_Courses_Banner DEFAULT '';
            IF COL_LENGTH('Courses', 'BannerLabel') IS NULL
                ALTER TABLE Courses ADD BannerLabel nvarchar(60) NOT NULL CONSTRAINT DF_Courses_BannerLabel DEFAULT '';
            IF COL_LENGTH('Courses', 'SortOrder') IS NULL
                ALTER TABLE Courses ADD SortOrder int NOT NULL CONSTRAINT DF_Courses_SortOrder DEFAULT 0;
            IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Courses_Slug')
                CREATE INDEX IX_Courses_Slug ON Courses (Slug);

            IF OBJECT_ID('CourseModules') IS NULL
            BEGIN
                CREATE TABLE CourseModules (
                    Id int IDENTITY(1,1) NOT NULL CONSTRAINT PK_CourseModules PRIMARY KEY,
                    Position int NOT NULL,
                    Title nvarchar(200) NOT NULL,
                    CourseId int NOT NULL CONSTRAINT FK_CourseModules_Courses_CourseId
                        REFERENCES Courses (Id) ON DELETE CASCADE);
                CREATE UNIQUE INDEX IX_CourseModules_CourseId_Position ON CourseModules (CourseId, Position);
            END;

            IF OBJECT_ID('CourseOutcomes') IS NULL
            BEGIN
                CREATE TABLE CourseOutcomes (
                    Id int IDENTITY(1,1) NOT NULL CONSTRAINT PK_CourseOutcomes PRIMARY KEY,
                    Position int NOT NULL,
                    Text nvarchar(300) NOT NULL,
                    CourseId int NOT NULL CONSTRAINT FK_CourseOutcomes_Courses_CourseId
                        REFERENCES Courses (Id) ON DELETE CASCADE);
                CREATE INDEX IX_CourseOutcomes_CourseId ON CourseOutcomes (CourseId);
            END;

            IF OBJECT_ID('Plans') IS NULL
            BEGIN
                CREATE TABLE Plans (
                    Id int IDENTITY(1,1) NOT NULL CONSTRAINT PK_Plans PRIMARY KEY,
                    Months int NOT NULL,
                    Label nvarchar(40) NOT NULL,
                    Note nvarchar(100) NOT NULL,
                    Price decimal(10,2) NOT NULL,
                    IsActive bit NOT NULL);
                CREATE UNIQUE INDEX IX_Plans_Months ON Plans (Months);
            END;
            """);
    }
}
