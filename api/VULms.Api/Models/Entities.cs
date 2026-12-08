namespace VULms.Api.Models;

public class AppUser
{
    public int Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string Role { get; set; } = "Student";
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Course
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string CoverColor { get; set; } = "#1565C0";
    public bool IsPublished { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Public course page content (all editable in the database).
    /// <summary>URL-friendly identifier, e.g. "frontend-development".</summary>
    public string Slug { get; set; } = string.Empty;
    public string Headline { get; set; } = string.Empty;
    public string Intro { get; set; } = string.Empty;
    public string JourneyNote { get; set; } = string.Empty;
    /// <summary>Path or URL of the course artwork, e.g. "images/course-frontend.jpg".</summary>
    public string? ImageUrl { get; set; }
    /// <summary>Icon name shown on tiles: "code" or "book".</summary>
    public string Icon { get; set; } = "book";
    /// <summary>Colour theme: blue, purple, teal, green or navy.</summary>
    public string Tone { get; set; } = "blue";
    /// <summary>Banner text on the student "My learning" card.</summary>
    public string Banner { get; set; } = string.Empty;
    public string BannerLabel { get; set; } = string.Empty;
    public int SortOrder { get; set; }

    public List<CourseModule> Modules { get; set; } = [];
    public List<CourseOutcome> Outcomes { get; set; } = [];

    public int InstructorId { get; set; }
    public AppUser Instructor { get; set; } = null!;

    public List<Lesson> Lessons { get; set; } = [];
    public List<Enrollment> Enrollments { get; set; } = [];
    public List<Assignment> Assignments { get; set; } = [];
    public List<Quiz> Quizzes { get; set; } = [];
}

/// <summary>A named module of a course. Lessons belong to module N when SortOrder / 100 == N.</summary>
public class CourseModule
{
    public int Id { get; set; }
    public int Position { get; set; }
    public string Title { get; set; } = string.Empty;

    public int CourseId { get; set; }
    public Course Course { get; set; } = null!;
}

/// <summary>A "What you'll learn" bullet on the course page.</summary>
public class CourseOutcome
{
    public int Id { get; set; }
    public int Position { get; set; }
    public string Text { get; set; } = string.Empty;

    public int CourseId { get; set; }
    public Course Course { get; set; } = null!;
}

/// <summary>A purchasable learning plan (3, 6 or 12 months).</summary>
public class Plan
{
    public int Id { get; set; }
    public int Months { get; set; }
    public string Label { get; set; } = string.Empty;
    public string Note { get; set; } = string.Empty;
    /// <summary>Price in Pakistani Rupees (PKR).</summary>
    public decimal Price { get; set; }
    public bool IsActive { get; set; } = true;
}

public class Lesson
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public string? VideoUrl { get; set; }
    public int SortOrder { get; set; }
    public int DurationMinutes { get; set; }

    public int CourseId { get; set; }
    public Course Course { get; set; } = null!;
}

public class Enrollment
{
    public int Id { get; set; }
    public DateTime EnrolledAt { get; set; } = DateTime.UtcNow;

    /// <summary>Learning plan length in months: 3, 6 or 12.</summary>
    public int PlanMonths { get; set; } = 6;
    public decimal AmountPaid { get; set; }

    /// <summary>Active, Pending or Completed.</summary>
    public string Status { get; set; } = "Active";

    public int CourseId { get; set; }
    public Course Course { get; set; } = null!;

    public int StudentId { get; set; }
    public AppUser Student { get; set; } = null!;
}

public class LessonCompletion
{
    public int Id { get; set; }
    public DateTime CompletedAt { get; set; } = DateTime.UtcNow;

    public int LessonId { get; set; }
    public Lesson Lesson { get; set; } = null!;

    public int StudentId { get; set; }
    public AppUser Student { get; set; } = null!;
}

public class Assignment
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public DateTime DueDate { get; set; }
    public int MaxScore { get; set; } = 100;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public int CourseId { get; set; }
    public Course Course { get; set; } = null!;

    public List<Submission> Submissions { get; set; } = [];
}

public class Submission
{
    public int Id { get; set; }
    public string Content { get; set; } = string.Empty;
    public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;
    public int? Score { get; set; }
    public string? Feedback { get; set; }
    public DateTime? GradedAt { get; set; }

    public int AssignmentId { get; set; }
    public Assignment Assignment { get; set; } = null!;

    public int StudentId { get; set; }
    public AppUser Student { get; set; } = null!;
}

public class Quiz
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public int CourseId { get; set; }
    public Course Course { get; set; } = null!;

    public List<QuizQuestion> Questions { get; set; } = [];
    public List<QuizAttempt> Attempts { get; set; } = [];
}

public class QuizQuestion
{
    public int Id { get; set; }
    public string Prompt { get; set; } = string.Empty;
    public string OptionA { get; set; } = string.Empty;
    public string OptionB { get; set; } = string.Empty;
    public string OptionC { get; set; } = string.Empty;
    public string OptionD { get; set; } = string.Empty;
    public string CorrectOption { get; set; } = "A";
    public int Points { get; set; } = 1;
    public int SortOrder { get; set; }

    public int QuizId { get; set; }
    public Quiz Quiz { get; set; } = null!;
}

public class QuizAttempt
{
    public int Id { get; set; }
    public DateTime StartedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAt { get; set; }
    public int Score { get; set; }
    public int MaxScore { get; set; }

    public int QuizId { get; set; }
    public Quiz Quiz { get; set; } = null!;

    public int StudentId { get; set; }
    public AppUser Student { get; set; } = null!;
}

public class Announcement
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public string TargetRole { get; set; } = "All";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public int AuthorId { get; set; }
    public AppUser Author { get; set; } = null!;
}
