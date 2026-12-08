using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VULms.Api.Data;
using VULms.Api.Models;
using VULms.Api.Services;

namespace VULms.Api.Controllers;

[ApiController]
[Route("api")]
public class QuizzesController(AppDbContext db) : ControllerBase
{
    [HttpGet("courses/{courseId:int}/quizzes")]
    [Authorize]
    public async Task<ActionResult<IReadOnlyList<QuizSummaryDto>>> GetQuizzes(int courseId)
    {
        var userId = User.GetUserId();
        var role = User.GetUserRole();

        var quizzes = await db.Quizzes
            .Include(q => q.Questions)
            .Where(q => q.CourseId == courseId)
            .AsNoTracking()
            .ToListAsync();

        var attempts = role == "Student"
            ? await db.QuizAttempts.Where(a => a.StudentId == userId).AsNoTracking().ToListAsync()
            : [];

        return Ok(quizzes.Select(q =>
        {
            var quizAttempts = attempts.Where(a => a.QuizId == q.Id).ToList();
            return new QuizSummaryDto(
                q.Id,
                q.Title,
                q.Description,
                q.Questions.Count,
                quizAttempts.Count,
                quizAttempts.Count == 0 ? null : quizAttempts.Max(a => a.Score));
        }).ToList());
    }

    [HttpPost("courses/{courseId:int}/quizzes")]
    [Authorize(Roles = "Instructor,Admin")]
    public async Task<IActionResult> CreateQuiz(int courseId, CreateQuizRequest request)
    {
        if (!await db.Courses.AnyAsync(c => c.Id == courseId))
        {
            return NotFound();
        }

        if (string.IsNullOrWhiteSpace(request.Title))
        {
            return BadRequest(new { message = "Title is required." });
        }

        if (request.Questions.Count == 0)
        {
            return BadRequest(new { message = "Add at least one question." });
        }

        var quiz = new Quiz
        {
            CourseId = courseId,
            Title = request.Title.Trim(),
            Description = request.Description.Trim(),
        };

        foreach (var question in request.Questions)
        {
            var correct = question.CorrectOption.Trim().ToUpperInvariant();
            if (correct is not ("A" or "B" or "C" or "D"))
            {
                return BadRequest(new { message = "CorrectOption must be A, B, C, or D." });
            }

            quiz.Questions.Add(new QuizQuestion
            {
                Prompt = question.Prompt.Trim(),
                OptionA = question.OptionA.Trim(),
                OptionB = question.OptionB.Trim(),
                OptionC = question.OptionC.Trim(),
                OptionD = question.OptionD.Trim(),
                CorrectOption = correct,
                Points = question.Points <= 0 ? 1 : question.Points,
                SortOrder = question.SortOrder,
            });
        }

        db.Quizzes.Add(quiz);
        await db.SaveChangesAsync();
        return Ok(new MessageResponse("Quiz created."));
    }

    [HttpGet("quizzes/{id:int}")]
    [Authorize]
    public async Task<ActionResult<QuizDetailDto>> GetQuiz(int id)
    {
        var quiz = await db.Quizzes
            .Include(q => q.Questions)
            .AsNoTracking()
            .FirstOrDefaultAsync(q => q.Id == id);

        if (quiz is null)
        {
            return NotFound();
        }

        var questions = quiz.Questions
            .OrderBy(q => q.SortOrder)
            .Select(q => new QuizQuestionDto(
                q.Id,
                q.Prompt,
                q.OptionA,
                q.OptionB,
                q.OptionC,
                q.OptionD,
                q.Points))
            .ToList();

        return Ok(new QuizDetailDto(quiz.Id, quiz.Title, quiz.Description, questions));
    }

    [HttpPost("quizzes/{id:int}/attempt")]
    [Authorize(Roles = "Student")]
    public async Task<ActionResult<QuizResultDto>> Attempt(int id, SubmitQuizRequest request)
    {
        var userId = User.GetUserId();
        var quiz = await db.Quizzes
            .Include(q => q.Questions)
            .AsNoTracking()
            .FirstOrDefaultAsync(q => q.Id == id);

        if (quiz is null)
        {
            return NotFound();
        }

        var score = 0;
        foreach (var answer in request.Answers)
        {
            var question = quiz.Questions.FirstOrDefault(q => q.Id == answer.QuestionId);
            if (question is not null &&
                answer.Option.Trim().ToUpperInvariant() == question.CorrectOption.ToUpperInvariant())
            {
                score += question.Points;
            }
        }

        var attempt = new QuizAttempt
        {
            QuizId = id,
            StudentId = userId,
            Score = score,
            MaxScore = quiz.Questions.Sum(q => q.Points),
            StartedAt = DateTime.UtcNow.AddMinutes(-1),
            CompletedAt = DateTime.UtcNow,
        };

        db.QuizAttempts.Add(attempt);
        await db.SaveChangesAsync();

        var student = await db.Users.FindAsync(userId);
        return Ok(new QuizResultDto(
            attempt.Id,
            quiz.Title,
            student?.FullName ?? "Student",
            attempt.Score,
            attempt.MaxScore,
            attempt.CompletedAt!.Value));
    }

    [HttpGet("quizzes/{id:int}/results")]
    [Authorize(Roles = "Instructor,Admin")]
    public async Task<ActionResult<IReadOnlyList<QuizResultDto>>> Results(int id)
    {
        if (!await db.Quizzes.AnyAsync(q => q.Id == id))
        {
            return NotFound();
        }

        var attempts = await db.QuizAttempts
            .Include(a => a.Quiz)
            .Include(a => a.Student)
            .Where(a => a.QuizId == id)
            .AsNoTracking()
            .OrderByDescending(a => a.CompletedAt)
            .ToListAsync();

        return Ok(attempts.Select(a => new QuizResultDto(
            a.Id,
            a.Quiz.Title,
            a.Student.FullName,
            a.Score,
            a.MaxScore,
            a.CompletedAt ?? a.StartedAt)).ToList());
    }

    [HttpGet("me/quiz-results")]
    [Authorize(Roles = "Student")]
    public async Task<ActionResult<IReadOnlyList<QuizResultDto>>> MyResults()
    {
        var userId = User.GetUserId();
        var attempts = await db.QuizAttempts
            .Include(a => a.Quiz)
            .Include(a => a.Student)
            .Where(a => a.StudentId == userId)
            .AsNoTracking()
            .OrderByDescending(a => a.CompletedAt)
            .ToListAsync();

        return Ok(attempts.Select(a => new QuizResultDto(
            a.Id,
            a.Quiz.Title,
            a.Student.FullName,
            a.Score,
            a.MaxScore,
            a.CompletedAt ?? a.StartedAt)).ToList());
    }
}
