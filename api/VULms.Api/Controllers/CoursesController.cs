using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VULms.Api.Data;
using VULms.Api.Models;
using VULms.Api.Services;

namespace VULms.Api.Controllers;

[ApiController]
[Route("api")]
public class CoursesController(AppDbContext db) : ControllerBase
{
    [HttpGet("courses")]
    [Authorize]
    public async Task<ActionResult<IReadOnlyList<CourseDto>>> GetCourses([FromQuery] string? search, [FromQuery] string? category)
    {
        var dtos = await BuildCourseDtos();
        var query = dtos.AsEnumerable();

        if (User.GetUserRole() == "Student")
        {
            query = query.Where(c => c.IsPublished);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(c =>
                c.Title.ToLower().Contains(term) ||
                c.Description.ToLower().Contains(term) ||
                c.Category.ToLower().Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(category))
        {
            query = query.Where(c => c.Category.Equals(category, StringComparison.OrdinalIgnoreCase));
        }

        return Ok(query.ToList());
    }

    [HttpGet("courses/{id:int}")]
    [Authorize]
    public async Task<ActionResult<CourseDetailDto>> GetCourse(int id)
    {
        var userId = User.GetUserId();
        var role = User.GetUserRole();

        var course = await db.Courses
            .Include(c => c.Instructor)
            .Include(c => c.Lessons)
            .Include(c => c.Assignments)
            .Include(c => c.Quizzes).ThenInclude(q => q.Questions)
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == id);

        if (course is null)
        {
            return NotFound();
        }

        var completedLessonIds = role == "Student"
            ? await db.LessonCompletions
                .Where(lc => lc.StudentId == userId)
                .Select(lc => lc.LessonId)
                .ToListAsync()
            : [];

        var submissions = role == "Student"
            ? await db.Submissions
                .Where(s => s.StudentId == userId && s.AssignmentId > 0)
                .AsNoTracking()
                .ToListAsync()
            : [];

        var attempts = role == "Student"
            ? await db.QuizAttempts
                .Where(a => a.StudentId == userId)
                .AsNoTracking()
                .ToListAsync()
            : [];

        var lessons = course.Lessons
            .OrderBy(l => l.SortOrder)
            .Select(l => new LessonDto(
                l.Id,
                l.Title,
                l.Content,
                l.VideoUrl,
                l.SortOrder,
                l.DurationMinutes,
                completedLessonIds.Contains(l.Id)))
            .ToList();

        var assignments = course.Assignments
            .OrderBy(a => a.DueDate)
            .Select(a =>
            {
                var submission = submissions.FirstOrDefault(s => s.AssignmentId == a.Id);
                return new AssignmentDto(
                    a.Id,
                    a.Title,
                    a.Description,
                    a.DueDate,
                    a.MaxScore,
                    submission?.Score,
                    submission is not null);
            })
            .ToList();

        var quizzes = course.Quizzes
            .Select(q =>
            {
                var quizAttempts = attempts.Where(a => a.QuizId == q.Id).ToList();
                return new QuizSummaryDto(
                    q.Id,
                    q.Title,
                    q.Description,
                    q.Questions.Count,
                    quizAttempts.Count,
                    quizAttempts.Count == 0 ? null : quizAttempts.Max(a => a.Score));
            })
            .ToList();

        var isEnrolled = await db.Enrollments.AnyAsync(e => e.CourseId == id && e.StudentId == userId);
        var lessonCount = lessons.Count;
        var completedCount = lessons.Count(l => l.IsCompleted);
        var progress = lessonCount == 0 ? 0 : Math.Round(completedCount * 100.0 / lessonCount, 1);

        return Ok(new CourseDetailDto(
            course.Id,
            course.Title,
            course.Description,
            course.Category,
            course.CoverColor,
            course.Instructor.FullName,
            isEnrolled,
            progress,
            lessons,
            assignments,
            quizzes));
    }

    [HttpGet("my/courses")]
    [Authorize]
    public async Task<ActionResult<IReadOnlyList<CourseDto>>> MyCourses()
    {
        var userId = User.GetUserId();
        var role = User.GetUserRole();
        var all = await BuildCourseDtos();

        var mine = role == "Student"
            ? all.Where(c => c.IsEnrolled && c.IsPublished)
            : all.Where(c => c.InstructorName == User.GetUserName());

        return Ok(mine.OrderBy(c => c.Id).ToList());
    }

    [HttpGet("courses/{id:int}/content")]
    [Authorize(Roles = "Instructor,Admin")]
    public async Task<ActionResult<CourseContentDto>> GetCourseContent(int id)
    {
        var c = await db.Courses
            .Include(x => x.Modules)
            .Include(x => x.Outcomes)
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == id);
        if (c is null)
        {
            return NotFound();
        }

        return Ok(new CourseContentDto(
            c.Id, c.Title, c.Description, c.Category, c.IsPublished, c.Slug, c.Headline, c.Intro,
            c.JourneyNote, c.ImageUrl, c.Icon, c.Tone, c.Banner, c.BannerLabel,
            c.Outcomes.OrderBy(o => o.Position).Select(o => o.Text).ToList(),
            c.Modules.OrderBy(m => m.Position).Select(m => m.Title).ToList()));
    }

    [HttpPost("courses")]
    [Authorize(Roles = "Instructor,Admin")]
    public async Task<ActionResult<CourseDto>> CreateCourse(CreateCourseRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
        {
            return BadRequest(new { message = "Title is required." });
        }

        var course = new Course
        {
            InstructorId = User.GetUserId(),
            CoverColor = string.IsNullOrWhiteSpace(request.CoverColor) ? "#1565C0" : request.CoverColor.Trim(),
            SortOrder = (await db.Courses.MaxAsync(c => (int?)c.SortOrder) ?? 0) + 1,
        };
        var error = await ApplyContent(course, request);
        if (error is not null)
        {
            return BadRequest(new { message = error });
        }

        db.Courses.Add(course);
        await db.SaveChangesAsync();

        var dtos = await BuildCourseDtos();
        return Ok(dtos.First(c => c.Id == course.Id));
    }

    [HttpPut("courses/{id:int}")]
    [Authorize(Roles = "Instructor,Admin")]
    public async Task<IActionResult> UpdateCourse(int id, CreateCourseRequest request)
    {
        var course = await db.Courses
            .Include(c => c.Modules)
            .Include(c => c.Outcomes)
            .FirstOrDefaultAsync(c => c.Id == id);
        if (course is null)
        {
            return NotFound();
        }

        if (string.IsNullOrWhiteSpace(request.Title))
        {
            return BadRequest(new { message = "Title is required." });
        }

        course.CoverColor = string.IsNullOrWhiteSpace(request.CoverColor) ? course.CoverColor : request.CoverColor.Trim();
        var error = await ApplyContent(course, request);
        if (error is not null)
        {
            return BadRequest(new { message = error });
        }

        await db.SaveChangesAsync();
        return NoContent();
    }

    private static readonly string[] Tones = ["blue", "purple", "teal", "green", "navy"];
    private static readonly string[] Icons = ["book", "code"];

    /// <summary>Copies the editable fields onto the course. Null optional fields keep their current value.</summary>
    private async Task<string?> ApplyContent(Course course, CreateCourseRequest r)
    {
        static string Clean(string? value, int max)
        {
            var v = (value ?? string.Empty).Trim();
            return v.Length > max ? v[..max] : v;
        }

        course.Title = Clean(r.Title, 200);
        course.Description = Clean(r.Description, 500);
        course.Category = string.IsNullOrWhiteSpace(r.Category) ? (course.Category is { Length: > 0 } ? course.Category : "General") : Clean(r.Category, 100);
        course.IsPublished = r.IsPublished;

        var others = await db.Courses.Where(c => c.Id != course.Id).Select(c => new Course { Id = c.Id, Slug = c.Slug }).ToListAsync();
        var wanted = string.IsNullOrWhiteSpace(r.Slug)
            ? (string.IsNullOrWhiteSpace(course.Slug) ? CatalogSeed.Slugify(course.Title) : course.Slug)
            : CatalogSeed.Slugify(r.Slug);
        if (!string.IsNullOrWhiteSpace(r.Slug) && others.Any(c => c.Slug.Equals(wanted, StringComparison.OrdinalIgnoreCase)))
        {
            return $"The web address \"{wanted}\" is already used by another course.";
        }

        course.Slug = CatalogSeed.UniqueSlug(others, wanted, course.Id);

        if (r.Headline is not null) course.Headline = Clean(r.Headline, 200);
        if (r.Intro is not null) course.Intro = Clean(r.Intro, 600);
        if (r.JourneyNote is not null) course.JourneyNote = Clean(r.JourneyNote, 200);
        if (r.ImageUrl is not null) course.ImageUrl = string.IsNullOrWhiteSpace(r.ImageUrl) ? null : Clean(r.ImageUrl, 400);
        if (r.Banner is not null) course.Banner = Clean(r.Banner, 120);
        if (r.BannerLabel is not null) course.BannerLabel = Clean(r.BannerLabel, 60);
        if (r.Tone is not null) course.Tone = Tones.Contains(r.Tone) ? r.Tone : "blue";
        if (r.Icon is not null) course.Icon = Icons.Contains(r.Icon) ? r.Icon : "book";

        if (r.Outcomes is not null)
        {
            course.Outcomes.Clear();
            var position = 1;
            foreach (var text in r.Outcomes.Where(t => !string.IsNullOrWhiteSpace(t)).Take(12))
            {
                course.Outcomes.Add(new CourseOutcome { Position = position++, Text = Clean(text, 300) });
            }
        }

        if (r.Modules is not null)
        {
            course.Modules.Clear();
            var position = 1;
            foreach (var title in r.Modules.Where(t => !string.IsNullOrWhiteSpace(t)).Take(20))
            {
                course.Modules.Add(new CourseModule { Position = position++, Title = Clean(title, 200) });
            }
        }

        return null;
    }

    [HttpPost("courses/{id:int}/enroll")]
    [Authorize(Roles = "Student")]
    public async Task<ActionResult<EnrollmentDto>> Enroll(
        int id,
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)] EnrollRequest? request)
    {
        var userId = User.GetUserId();
        var course = await db.Courses.FirstOrDefaultAsync(c => c.Id == id && c.IsPublished);
        if (course is null)
        {
            return NotFound();
        }

        if (await db.Enrollments.AnyAsync(e => e.CourseId == id && e.StudentId == userId))
        {
            return BadRequest(new { message = "You are already enrolled in this course." });
        }

        var plan = Pricing.FindPlan(db, request?.PlanMonths ?? 6);
        if (plan is null)
        {
            return BadRequest(new { message = "That plan is not available. Please choose another plan." });
        }

        var enrollment = new Enrollment
        {
            CourseId = id,
            StudentId = userId,
            PlanMonths = plan.Months,
            AmountPaid = plan.Price,
            Status = "Active",
        };

        db.Enrollments.Add(enrollment);
        await db.SaveChangesAsync();

        var student = await db.Users.FindAsync(userId);
        return Ok(new EnrollmentDto(
            enrollment.Id,
            Pricing.Reference(enrollment),
            course.Id,
            course.Title,
            userId,
            student?.FullName ?? string.Empty,
            student?.Email ?? string.Empty,
            enrollment.PlanMonths,
            enrollment.AmountPaid,
            enrollment.Status,
            enrollment.EnrolledAt,
            0));
    }

    private async Task<List<CourseDto>> BuildCourseDtos()
    {
        var userId = User.GetUserId();

        var courses = await db.Courses
            .Include(c => c.Instructor)
            .Include(c => c.Lessons)
            .Include(c => c.Enrollments)
            .AsNoTracking()
            .OrderBy(c => c.SortOrder).ThenBy(c => c.Id)
            .ToListAsync();

        var completedLessonIds = await db.LessonCompletions
            .Where(lc => lc.StudentId == userId)
            .Select(lc => lc.LessonId)
            .ToListAsync();

        return courses.Select(c =>
        {
            var lessonCount = c.Lessons.Count;
            var completedCount = c.Lessons.Count(l => completedLessonIds.Contains(l.Id));
            var progress = lessonCount == 0 ? 0 : Math.Round(completedCount * 100.0 / lessonCount, 1);

            return new CourseDto(
                c.Id,
                c.Title,
                c.Description,
                c.Category,
                c.CoverColor,
                c.Instructor.FullName,
                lessonCount,
                c.Enrollments.Count,
                c.Enrollments.Any(e => e.StudentId == userId),
                progress,
                c.IsPublished,
                c.CreatedAt,
                c.Slug,
                c.Tone,
                c.Icon,
                c.ImageUrl);
        }).ToList();
    }
}
