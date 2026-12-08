using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VULms.Api.Data;
using VULms.Api.Models;
using VULms.Api.Services;

namespace VULms.Api.Controllers;

[ApiController]
[Route("api")]
public class LessonsController(AppDbContext db) : ControllerBase
{
    [HttpGet("lessons/{id:int}")]
    [Authorize]
    public async Task<ActionResult<LessonDto>> GetLesson(int id)
    {
        var userId = User.GetUserId();
        var lesson = await db.Lessons
            .AsNoTracking()
            .FirstOrDefaultAsync(l => l.Id == id);

        if (lesson is null)
        {
            return NotFound();
        }

        var completed = await db.LessonCompletions
            .AnyAsync(lc => lc.LessonId == id && lc.StudentId == userId);

        return Ok(new LessonDto(
            lesson.Id,
            lesson.Title,
            lesson.Content,
            lesson.VideoUrl,
            lesson.SortOrder,
            lesson.DurationMinutes,
            completed));
    }

    [HttpPost("courses/{courseId:int}/lessons")]
    [Authorize(Roles = "Instructor,Admin")]
    public async Task<IActionResult> CreateLesson(int courseId, CreateLessonRequest request)
    {
        if (!await db.Courses.AnyAsync(c => c.Id == courseId))
        {
            return NotFound();
        }

        if (string.IsNullOrWhiteSpace(request.Title))
        {
            return BadRequest(new { message = "Title is required." });
        }

        db.Lessons.Add(new Lesson
        {
            CourseId = courseId,
            Title = request.Title.Trim(),
            Content = request.Content.Trim(),
            VideoUrl = string.IsNullOrWhiteSpace(request.VideoUrl) ? null : request.VideoUrl.Trim(),
            SortOrder = request.SortOrder,
            DurationMinutes = request.DurationMinutes,
        });

        await db.SaveChangesAsync();
        return Ok(new MessageResponse("Lesson created."));
    }

    [HttpPost("lessons/{id:int}/complete")]
    [Authorize(Roles = "Student")]
    public async Task<IActionResult> CompleteLesson(int id)
    {
        var userId = User.GetUserId();
        if (!await db.Lessons.AnyAsync(l => l.Id == id))
        {
            return NotFound();
        }

        if (!await db.LessonCompletions.AnyAsync(lc => lc.LessonId == id && lc.StudentId == userId))
        {
            db.LessonCompletions.Add(new LessonCompletion { LessonId = id, StudentId = userId });
            await db.SaveChangesAsync();
        }

        return Ok(new MessageResponse("Lesson marked as complete."));
    }
}
