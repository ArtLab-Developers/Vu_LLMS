using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VULms.Api.Data;
using VULms.Api.Models;
using VULms.Api.Services;

namespace VULms.Api.Controllers;

[ApiController]
[Route("api/student")]
[Authorize(Roles = "Student")]
public class StudentController(AppDbContext db) : ControllerBase
{
    [HttpGet("overview")]
    public async Task<ActionResult<StudentOverviewDto>> Overview()
    {
        var userId = User.GetUserId();
        var user = await db.Users.FindAsync(userId);
        if (user is null)
        {
            return NotFound();
        }

        var enrollments = await db.Enrollments
            .Include(e => e.Course).ThenInclude(c => c.Lessons)
            .Include(e => e.Course).ThenInclude(c => c.Assignments)
            .Where(e => e.StudentId == userId && e.Course.IsPublished)
            .AsNoTracking()
            .ToListAsync();

        var completions = await db.LessonCompletions
            .Include(lc => lc.Lesson)
            .Where(lc => lc.StudentId == userId)
            .AsNoTracking()
            .ToListAsync();

        var submissions = await db.Submissions
            .Where(s => s.StudentId == userId)
            .AsNoTracking()
            .ToListAsync();

        // The last seven days (UTC), oldest first, ending today.
        var today = DateTime.UtcNow.Date;
        var weekStart = today.AddDays(-6);
        var weekly = Enumerable.Range(0, 7)
            .Select(d => completions
                .Where(c => c.CompletedAt.Date == weekStart.AddDays(d))
                .Sum(c => c.Lesson.DurationMinutes))
            .ToList();

        var certificates = enrollments.Count(e =>
            e.Course.Lessons.Count > 0 &&
            e.Course.Lessons.All(l => completions.Any(c => c.LessonId == l.Id)));

        var upcoming = enrollments
            .SelectMany(e => e.Course.Assignments.Select(a => (Assignment: a, Course: e.Course)))
            .OrderBy(x => x.Assignment.DueDate)
            .Select(x =>
            {
                var submission = submissions.FirstOrDefault(s => s.AssignmentId == x.Assignment.Id);
                return new UpcomingAssignmentDto(
                    x.Assignment.Id,
                    x.Assignment.Title,
                    x.Assignment.Description,
                    x.Course.Id,
                    x.Course.Title,
                    x.Assignment.DueDate,
                    submission is not null,
                    submission?.Score);
            })
            .ToList();

        return Ok(new StudentOverviewDto(
            Math.Round(completions.Sum(c => c.Lesson.DurationMinutes) / 60.0, 1),
            Math.Round(weekly.Sum() / 60.0, 1),
            weekly,
            certificates,
            user.CreatedAt,
            upcoming));
    }

    [HttpGet("enrollments")]
    public async Task<ActionResult<IReadOnlyList<EnrollmentDto>>> Enrollments()
    {
        var userId = User.GetUserId();
        var enrollments = await db.Enrollments
            .Include(e => e.Course).ThenInclude(c => c.Lessons)
            .Include(e => e.Student)
            .Where(e => e.StudentId == userId && e.Course.IsPublished)
            .AsNoTracking()
            .OrderByDescending(e => e.EnrolledAt)
            .ToListAsync();

        var completions = await db.LessonCompletions
            .Where(lc => lc.StudentId == userId)
            .AsNoTracking()
            .ToListAsync();
        var completedIds = completions.Select(c => c.LessonId).ToHashSet();

        return Ok(enrollments.Select(e =>
        {
            var total = e.Course.Lessons.Count;
            var done = e.Course.Lessons.Count(l => completedIds.Contains(l.Id));
            var lessonIds = e.Course.Lessons.Select(l => l.Id).ToHashSet();
            DateTime? completedAt = total > 0 && done == total
                ? completions.Where(c => lessonIds.Contains(c.LessonId)).Max(c => c.CompletedAt)
                : null;
            return new EnrollmentDto(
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
                total == 0 ? 0 : Math.Round(done * 100.0 / total, 1),
                completedAt);
        }).ToList());
    }
}
