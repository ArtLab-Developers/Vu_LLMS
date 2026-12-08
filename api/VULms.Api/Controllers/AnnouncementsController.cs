using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VULms.Api.Data;
using VULms.Api.Models;
using VULms.Api.Services;

namespace VULms.Api.Controllers;

[ApiController]
[Route("api")]
public class AnnouncementsController(AppDbContext db) : ControllerBase
{
    [HttpGet("announcements")]
    [Authorize]
    public async Task<ActionResult<IReadOnlyList<AnnouncementDto>>> GetAnnouncements()
    {
        var role = User.GetUserRole();
        var announcements = await db.Announcements
            .Include(a => a.Author)
            .Where(a => a.TargetRole == "All" || a.TargetRole == role)
            .AsNoTracking()
            .OrderByDescending(a => a.CreatedAt)
            .ToListAsync();

        return Ok(announcements.Select(a => new AnnouncementDto(
            a.Id,
            a.Title,
            a.Body,
            a.TargetRole,
            a.Author.FullName,
            a.CreatedAt)).ToList());
    }

    [HttpPost("announcements")]
    [Authorize(Roles = "Instructor,Admin")]
    public async Task<IActionResult> CreateAnnouncement(CreateAnnouncementRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Title) || string.IsNullOrWhiteSpace(request.Body))
        {
            return BadRequest(new { message = "Title and body are required." });
        }

        var target = string.IsNullOrWhiteSpace(request.TargetRole) ? "All" : request.TargetRole.Trim();
        if (target is not ("All" or "Student" or "Instructor" or "Admin"))
        {
            return BadRequest(new { message = "TargetRole must be All, Student, Instructor, or Admin." });
        }

        db.Announcements.Add(new Announcement
        {
            Title = request.Title.Trim(),
            Body = request.Body.Trim(),
            TargetRole = target,
            AuthorId = User.GetUserId(),
            CreatedAt = DateTime.UtcNow,
        });

        await db.SaveChangesAsync();
        return Ok(new MessageResponse("Announcement published."));
    }

    [HttpDelete("announcements/{id:int}")]
    [Authorize(Roles = "Instructor,Admin")]
    public async Task<IActionResult> DeleteAnnouncement(int id)
    {
        var announcement = await db.Announcements.FindAsync(id);
        if (announcement is null)
        {
            return NotFound();
        }

        db.Announcements.Remove(announcement);
        await db.SaveChangesAsync();
        return NoContent();
    }
}
