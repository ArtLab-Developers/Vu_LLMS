using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VULms.Api.Data;
using VULms.Api.Models;
using VULms.Api.Services;

namespace VULms.Api.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "Instructor,Admin")]
public class AdminController(AppDbContext db) : ControllerBase
{
    private static readonly string[] AllowedStatuses = ["Active", "Pending", "Completed"];

    [HttpGet("overview")]
    public async Task<ActionResult<AdminOverviewDto>> Overview()
    {
        var enrollments = await LoadEnrollments();
        var students = await db.Users.Where(u => u.Role == "Student").AsNoTracking().ToListAsync();
        var courses = await db.Courses.Where(c => c.IsPublished).AsNoTracking().ToListAsync();

        var now = DateTime.UtcNow;
        var monthStart = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        var lastMonthStart = monthStart.AddMonths(-1);

        bool InMonth(DateTime d, DateTime start) => d >= start && d < start.AddMonths(1);

        var studentsBeforeThisMonth = students.Count(s => s.CreatedAt < monthStart);
        var active = enrollments.Where(e => e.Status == "Active").ToList();
        var activeLastMonth = enrollments.Count(e => e.Status != "Pending" && e.EnrolledAt < monthStart);

        var revenueThisMonth = enrollments.Where(e => e.Status != "Pending" && InMonth(e.EnrolledAt, monthStart)).Sum(e => e.AmountPaid);
        var revenueLastMonth = enrollments.Where(e => e.Status != "Pending" && InMonth(e.EnrolledAt, lastMonthStart)).Sum(e => e.AmountPaid);

        var counted = enrollments.Where(e => e.Status != "Pending").ToList();
        var completion = counted.Count == 0 ? 0 : Math.Round(counted.Average(e => e.Progress), 1);
        var countedLastMonth = counted.Where(e => e.EnrolledAt < monthStart).ToList();
        var completionLastMonth = countedLastMonth.Count == 0 ? 0 : countedLastMonth.Average(e => e.Progress);

        var months = Enumerable.Range(0, 6)
            .Select(i => monthStart.AddMonths(i - 5))
            .Select(start => new MonthPointDto(
                start.ToString("MMM", System.Globalization.CultureInfo.InvariantCulture),
                enrollments.Count(e => InMonth(e.EnrolledAt, start)),
                enrollments.Count(e => e.CompletedAt is { } done && InMonth(done, start))))
            .ToList();

        var popular = courses
            .Select(c => new PopularCourseDto(c.Id, c.Title, enrollments.Count(e => e.CourseId == c.Id)))
            .OrderByDescending(c => c.Students)
            .ToList();

        return Ok(new AdminOverviewDto(
            students.Count,
            Change(students.Count, studentsBeforeThisMonth),
            active.Count,
            Change(enrollments.Count(e => e.Status != "Pending"), activeLastMonth),
            revenueThisMonth,
            Change((double)revenueThisMonth, (double)revenueLastMonth),
            completion,
            Math.Round(completion - completionLastMonth, 1),
            enrollments.Count(e => e.Status == "Pending"),
            enrollments.Where(e => e.Status == "Active").Select(e => e.Dto.StudentId).Distinct().Count(),
            months,
            popular,
            enrollments.OrderByDescending(e => e.EnrolledAt).Take(5).Select(e => e.Dto).ToList()));
    }

    [HttpGet("enrollments")]
    public async Task<ActionResult<IReadOnlyList<EnrollmentDto>>> Enrollments()
    {
        var enrollments = await LoadEnrollments();
        return Ok(enrollments.OrderByDescending(e => e.EnrolledAt).Select(e => e.Dto).ToList());
    }

    [HttpPut("enrollments/{id:int}/status")]
    public async Task<IActionResult> UpdateStatus(int id, UpdateEnrollmentStatusRequest request)
    {
        if (!AllowedStatuses.Contains(request.Status))
        {
            return BadRequest(new { message = "Status must be Active, Pending or Completed." });
        }

        var enrollment = await db.Enrollments.FindAsync(id);
        if (enrollment is null)
        {
            return NotFound();
        }

        enrollment.Status = request.Status;
        await db.SaveChangesAsync();
        return Ok(new MessageResponse($"Enrollment marked as {request.Status.ToLowerInvariant()}."));
    }

    private static double Change(double current, double previous)
        => previous == 0 ? (current > 0 ? 100 : 0) : Math.Round((current - previous) * 100.0 / previous, 1);

    private sealed record Row(EnrollmentDto Dto, DateTime EnrolledAt, string Status, decimal AmountPaid, int CourseId, double Progress, DateTime? CompletedAt);

    private async Task<List<Row>> LoadEnrollments()
    {
        var enrollments = await db.Enrollments
            .Include(e => e.Course).ThenInclude(c => c.Lessons)
            .Include(e => e.Student)
            .AsNoTracking()
            .ToListAsync();

        var completions = await db.LessonCompletions.AsNoTracking().ToListAsync();

        return enrollments
            .Where(e => e.Course.IsPublished)
            .Select(e =>
            {
                var lessonIds = e.Course.Lessons.Select(l => l.Id).ToHashSet();
                var done = completions.Where(c => c.StudentId == e.StudentId && lessonIds.Contains(c.LessonId)).ToList();
                var progress = lessonIds.Count == 0 ? 0 : Math.Round(done.Count * 100.0 / lessonIds.Count, 1);
                DateTime? completedAt = lessonIds.Count > 0 && done.Count == lessonIds.Count ? done.Max(c => c.CompletedAt) : null;

                var dto = new EnrollmentDto(
                    e.Id,
                    Pricing.Reference(e),
                    e.CourseId,
                    e.Course.Title,
                    e.StudentId,
                    e.Student.FullName,
                    e.Student.Email,
                    e.PlanMonths,
                    e.AmountPaid,
                    e.Status,
                    e.EnrolledAt,
                    progress,
                    completedAt);

                return new Row(dto, e.EnrolledAt, e.Status, e.AmountPaid, e.CourseId, progress, completedAt);
            })
            .ToList();
    }
}
