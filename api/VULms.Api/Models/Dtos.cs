namespace VULms.Api.Models;

public record LoginRequest(string Email, string Password);

public record RegisterRequest(
    string FullName,
    string Email,
    string Password,
    string Role = "Student");

public record AuthResponse(string Token, UserDto User);

public record UserDto(int Id, string FullName, string Email, string Role, bool IsActive);

public record CourseDto(
    int Id,
    string Title,
    string Description,
    string Category,
    string CoverColor,
    string InstructorName,
    int LessonCount,
    int EnrollmentCount,
    bool IsEnrolled,
    double Progress,
    bool IsPublished,
    DateTime CreatedAt,
    string Slug,
    string Tone,
    string Icon,
    string? ImageUrl);

public record CourseDetailDto(
    int Id,
    string Title,
    string Description,
    string Category,
    string CoverColor,
    string InstructorName,
    bool IsEnrolled,
    double Progress,
    IReadOnlyList<LessonDto> Lessons,
    IReadOnlyList<AssignmentDto> Assignments,
    IReadOnlyList<QuizSummaryDto> Quizzes);

public record LessonDto(
    int Id,
    string Title,
    string Content,
    string? VideoUrl,
    int SortOrder,
    int DurationMinutes,
    bool IsCompleted);

public record AssignmentDto(
    int Id,
    string Title,
    string Description,
    DateTime DueDate,
    int MaxScore,
    int? MyScore,
    bool HasSubmitted);

public record QuizSummaryDto(
    int Id,
    string Title,
    string Description,
    int QuestionCount,
    int AttemptCount,
    int? BestScore);

public record QuizQuestionDto(
    int Id,
    string Prompt,
    string OptionA,
    string OptionB,
    string OptionC,
    string OptionD,
    int Points);

public record QuizDetailDto(
    int Id,
    string Title,
    string Description,
    IReadOnlyList<QuizQuestionDto> Questions);

public record QuizAnswerDto(int QuestionId, string Option);

public record SubmitQuizRequest(IReadOnlyList<QuizAnswerDto> Answers);

public record QuizResultDto(
    int Id,
    string QuizTitle,
    string StudentName,
    int Score,
    int MaxScore,
    DateTime CompletedAt);

public record CreateCourseRequest(
    string Title,
    string Description,
    string Category,
    string CoverColor = "#1565C0",
    bool IsPublished = true,
    string? Slug = null,
    string? Headline = null,
    string? Intro = null,
    string? JourneyNote = null,
    string? ImageUrl = null,
    string? Icon = null,
    string? Tone = null,
    string? Banner = null,
    string? BannerLabel = null,
    IReadOnlyList<string>? Outcomes = null,
    IReadOnlyList<string>? Modules = null);

/// <summary>Everything the admin course editor needs to edit one course.</summary>
public record CourseContentDto(
    int Id,
    string Title,
    string Description,
    string Category,
    bool IsPublished,
    string Slug,
    string Headline,
    string Intro,
    string JourneyNote,
    string? ImageUrl,
    string Icon,
    string Tone,
    string Banner,
    string BannerLabel,
    IReadOnlyList<string> Outcomes,
    IReadOnlyList<string> Modules);

public record CatalogModuleDto(string Title, IReadOnlyList<string> Lessons);

public record CatalogCourseDto(
    int Id,
    string Slug,
    string Title,
    string Category,
    string Description,
    string Headline,
    string Intro,
    IReadOnlyList<string> Outcomes,
    IReadOnlyList<CatalogModuleDto> Modules,
    string JourneyNote,
    string? ImageUrl,
    string Icon,
    string Tone,
    string Banner,
    string BannerLabel,
    int LessonCount);

public record PlanDto(int Months, string Label, string Note, decimal Price, bool IsActive);

public record UpdatePlanRequest(string Label, string Note, decimal Price, bool IsActive = true);

public record CatalogDto(IReadOnlyList<CatalogCourseDto> Courses, IReadOnlyList<PlanDto> Plans);

public record CreateLessonRequest(
    string Title,
    string Content,
    string? VideoUrl,
    int SortOrder,
    int DurationMinutes);

public record CreateAssignmentRequest(
    string Title,
    string Description,
    DateTime DueDate,
    int MaxScore = 100);

public record SubmitAssignmentRequest(string Content);

public record GradeSubmissionRequest(int Score, string? Feedback);

public record SubmissionDto(
    int Id,
    int AssignmentId,
    string AssignmentTitle,
    string StudentName,
    string Content,
    DateTime SubmittedAt,
    int? Score,
    string? Feedback);

public record CreateQuizRequest(
    string Title,
    string Description,
    IReadOnlyList<CreateQuizQuestionRequest> Questions);

public record CreateQuizQuestionRequest(
    string Prompt,
    string OptionA,
    string OptionB,
    string OptionC,
    string OptionD,
    string CorrectOption,
    int Points = 1,
    int SortOrder = 1);

public record AnnouncementDto(
    int Id,
    string Title,
    string Body,
    string TargetRole,
    string AuthorName,
    DateTime CreatedAt);

public record CreateAnnouncementRequest(string Title, string Body, string TargetRole = "All");

public record CreateUserRequest(string FullName, string Email, string Password, string Role);

public record UpdateRoleRequest(string Role);

public record DashboardDto(
    string Role,
    string FullName,
    int CourseCount,
    int EnrollmentCount,
    int AssignmentCount,
    int PendingSubmissionCount,
    int AnnouncementCount,
    double AverageProgress,
    IReadOnlyList<CourseDto> RecentCourses,
    IReadOnlyList<AnnouncementDto> Announcements);

public record MessageResponse(string Message);

public record EnrollRequest(int PlanMonths = 6);

public record EnrollmentDto(
    int Id,
    string Reference,
    int CourseId,
    string CourseTitle,
    int StudentId,
    string StudentName,
    string StudentEmail,
    int PlanMonths,
    decimal AmountPaid,
    string Status,
    DateTime EnrolledAt,
    double Progress,
    DateTime? CompletedAt = null);

public record UpdateEnrollmentStatusRequest(string Status);

public record MonthPointDto(string Label, int Enrollments, int Completions);

public record PopularCourseDto(int CourseId, string Title, int Students);

public record AdminOverviewDto(
    int TotalStudents,
    double StudentsChange,
    int ActiveEnrollments,
    double EnrollmentsChange,
    decimal RevenueThisMonth,
    double RevenueChange,
    double CourseCompletion,
    double CompletionChange,
    int PendingEnrollments,
    int LearningThisMonth,
    IReadOnlyList<MonthPointDto> Months,
    IReadOnlyList<PopularCourseDto> PopularCourses,
    IReadOnlyList<EnrollmentDto> RecentEnrollments);

public record UpcomingAssignmentDto(
    int Id,
    string Title,
    string Description,
    int CourseId,
    string CourseTitle,
    DateTime DueDate,
    bool HasSubmitted,
    int? Score);

public record StudentOverviewDto(
    double LearningHours,
    double HoursThisWeek,
    IReadOnlyList<int> WeeklyMinutes,
    int Certificates,
    DateTime MemberSince,
    IReadOnlyList<UpcomingAssignmentDto> Upcoming);

public record UpdateProfileRequest(string FullName, string Email);

public record ChangePasswordRequest(string CurrentPassword, string NewPassword);
