using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VULms.Api.Data;
using VULms.Api.Models;
using VULms.Api.Services;

namespace VULms.Api.Controllers;

[ApiController]
[Route("api")]
public class DashboardController(AppDbContext db) : ControllerBase
{
    [HttpGet("dashboard")]
    [Authorize]
    public async Task<ActionResult<DashboardDto>> GetDashboard()
    {
        var userId = User.GetUserId();
        var role = User.GetUserRole();
        var userName = User.GetUserName();

        var courses = await db.Courses
            .Include(c => c.Instructor)
            .Include(c => c.Lessons)
            .Include(c => c.Enrollments)
            .Include(c => c.Assignments)
            .AsNoTracking()
            .ToListAsync();

        var scopedCourses = role switch
        {
            "Student" => courses.Where(c => c.Enrollments.Any(e => e.StudentId == userId)).ToList(),
            "Instructor" => courses.Where(c => c.Instructor.FullName == userName).ToList(),
            _ => courses,
        };

        var completedLessonIds = await db.LessonCompletions
            .Where(lc => lc.StudentId == userId)
            .Select(lc => lc.LessonId)
            .ToListAsync();

        var courseDtos = scopedCourses.Select(c =>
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

        var courseIds = scopedCourses.Select(c => c.Id).ToList();
        var assignmentCount = await db.Assignments.CountAsync(a => courseIds.Contains(a.CourseId));

        var pendingSubmissionCount = role == "Student"
            ? await db.Assignments.CountAsync(a =>
                courseIds.Contains(a.CourseId) &&
                !db.Submissions.Any(s => s.AssignmentId == a.Id && s.StudentId == userId))
            : await db.Submissions.CountAsync(s =>
                courseIds.Contains(s.AssignmentId) && s.Score == null);

        var enrollmentCount = role == "Student"
            ? await db.Enrollments.CountAsync(e => e.StudentId == userId)
            : await db.Enrollments.CountAsync(e => courseIds.Contains(e.CourseId));

        var announcements = await db.Announcements
            .Include(a => a.Author)
            .Where(a => a.TargetRole == "All" || a.TargetRole == role)
            .AsNoTracking()
            .OrderByDescending(a => a.CreatedAt)
            .Take(5)
            .ToListAsync();

        var announcementDtos = announcements.Select(a => new AnnouncementDto(
            a.Id,
            a.Title,
            a.Body,
            a.TargetRole,
            a.Author.FullName,
            a.CreatedAt)).ToList();

        return Ok(new DashboardDto(
            role,
            userName,
            courseDtos.Count,
            enrollmentCount,
            assignmentCount,
            pendingSubmissionCount,
            await db.Announcements.CountAsync(),
            courseDtos.Count == 0 ? 0 : Math.Round(courseDtos.Average(c => c.Progress), 1),
            courseDtos.Take(4).ToList(),
            announcementDtos));
    }
}
