using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VULms.Api.Data;
using VULms.Api.Models;
using VULms.Api.Services;

namespace VULms.Api.Controllers;

[ApiController]
[Route("api")]
public class AssignmentsController(AppDbContext db) : ControllerBase
{
    [HttpGet("courses/{courseId:int}/assignments")]
    [Authorize]
    public async Task<ActionResult<IReadOnlyList<AssignmentDto>>> GetAssignments(int courseId)
    {
        var userId = User.GetUserId();
        if (!await db.Courses.AnyAsync(c => c.Id == courseId))
        {
            return NotFound();
        }

        var assignments = await db.Assignments
            .Where(a => a.CourseId == courseId)
            .AsNoTracking()
            .OrderBy(a => a.DueDate)
            .ToListAsync();

        var submissions = await db.Submissions
            .Where(s => s.StudentId == userId)
            .AsNoTracking()
            .ToListAsync();

        return Ok(assignments.Select(a =>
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
        }).ToList());
    }

    [HttpPost("courses/{courseId:int}/assignments")]
    [Authorize(Roles = "Instructor,Admin")]
    public async Task<IActionResult> CreateAssignment(int courseId, CreateAssignmentRequest request)
    {
        if (!await db.Courses.AnyAsync(c => c.Id == courseId))
        {
            return NotFound();
        }

        if (string.IsNullOrWhiteSpace(request.Title))
        {
            return BadRequest(new { message = "Title is required." });
        }

        db.Assignments.Add(new Assignment
        {
            CourseId = courseId,
            Title = request.Title.Trim(),
            Description = request.Description.Trim(),
            DueDate = request.DueDate,
            MaxScore = request.MaxScore <= 0 ? 100 : request.MaxScore,
        });

        await db.SaveChangesAsync();
        return Ok(new MessageResponse("Assignment created."));
    }

    [HttpPost("assignments/{id:int}/submit")]
    [Authorize(Roles = "Student")]
    public async Task<IActionResult> Submit(int id, SubmitAssignmentRequest request)
    {
        var userId = User.GetUserId();
        var assignment = await db.Assignments.FindAsync(id);
        if (assignment is null)
        {
            return NotFound();
        }

        if (string.IsNullOrWhiteSpace(request.Content))
        {
            return BadRequest(new { message = "Submission content is required." });
        }

        var submission = await db.Submissions
            .SingleOrDefaultAsync(s => s.AssignmentId == id && s.StudentId == userId);

        if (submission is null)
        {
            db.Submissions.Add(new Submission
            {
                AssignmentId = id,
                StudentId = userId,
                Content = request.Content.Trim(),
                SubmittedAt = DateTime.UtcNow,
            });
        }
        else
        {
            submission.Content = request.Content.Trim();
            submission.SubmittedAt = DateTime.UtcNow;
            submission.Score = null;
            submission.Feedback = null;
            submission.GradedAt = null;
        }

        await db.SaveChangesAsync();
        return Ok(new MessageResponse("Assignment submitted."));
    }

    [HttpGet("assignments/{id:int}/submissions")]
    [Authorize(Roles = "Instructor,Admin")]
    public async Task<ActionResult<IReadOnlyList<SubmissionDto>>> GetSubmissions(int id)
    {
        if (!await db.Assignments.AnyAsync(a => a.Id == id))
        {
            return NotFound();
        }

        var submissions = await db.Submissions
            .Include(s => s.Student)
            .Include(s => s.Assignment)
            .Where(s => s.AssignmentId == id)
            .AsNoTracking()
            .OrderBy(s => s.SubmittedAt)
            .ToListAsync();

        return Ok(submissions.Select(s => new SubmissionDto(
            s.Id,
            s.AssignmentId,
            s.Assignment.Title,
            s.Student.FullName,
            s.Content,
            s.SubmittedAt,
            s.Score,
            s.Feedback)).ToList());
    }

    [HttpGet("me/submissions")]
    [Authorize(Roles = "Student")]
    public async Task<ActionResult<IReadOnlyList<SubmissionDto>>> MySubmissions()
    {
        var userId = User.GetUserId();
        var submissions = await db.Submissions
            .Include(s => s.Student)
            .Include(s => s.Assignment)
            .Where(s => s.StudentId == userId)
            .AsNoTracking()
            .OrderByDescending(s => s.SubmittedAt)
            .ToListAsync();

        return Ok(submissions.Select(s => new SubmissionDto(
            s.Id,
            s.AssignmentId,
            s.Assignment.Title,
            s.Student.FullName,
            s.Content,
            s.SubmittedAt,
            s.Score,
            s.Feedback)).ToList());
    }

    [HttpPut("submissions/{id:int}/grade")]
    [Authorize(Roles = "Instructor,Admin")]
    public async Task<IActionResult> Grade(int id, GradeSubmissionRequest request)
    {
        var submission = await db.Submissions.FindAsync(id);
        if (submission is null)
        {
            return NotFound();
        }

        var assignment = await db.Assignments.FindAsync(submission.AssignmentId);
        if (assignment is null)
        {
            return NotFound();
        }

        if (request.Score < 0 || request.Score > assignment.MaxScore)
        {
            return BadRequest(new { message = $"Score must be between 0 and {assignment.MaxScore}." });
        }

        submission.Score = request.Score;
        submission.Feedback = string.IsNullOrWhiteSpace(request.Feedback) ? null : request.Feedback.Trim();
        submission.GradedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();
        return NoContent();
    }
}
