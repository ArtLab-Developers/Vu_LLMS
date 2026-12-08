using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VULms.Api.Data;
using VULms.Api.Models;

namespace VULms.Api.Controllers;

/// <summary>
/// Public course catalog and plans, read straight from the database. Used by
/// the public site (no sign-in needed) and by the portals for course artwork.
/// </summary>
[ApiController]
[Route("api")]
public class CatalogController(AppDbContext db) : ControllerBase
{
    [HttpGet("catalog")]
    [AllowAnonymous]
    public async Task<ActionResult<CatalogDto>> GetCatalog()
    {
        var courses = await db.Courses
            .Where(c => c.IsPublished)
            .Include(c => c.Lessons)
            .Include(c => c.Modules)
            .Include(c => c.Outcomes)
            .AsNoTracking()
            .OrderBy(c => c.SortOrder).ThenBy(c => c.Id)
            .ToListAsync();

        var plans = await db.Plans
            .Where(p => p.IsActive)
            .OrderBy(p => p.Months)
            .AsNoTracking()
            .ToListAsync();

        return Ok(new CatalogDto(courses.Select(ToCatalogDto).ToList(), plans.Select(ToPlanDto).ToList()));
    }

    [HttpGet("admin/plans")]
    [Authorize(Roles = "Admin,Instructor")]
    public async Task<ActionResult<IReadOnlyList<PlanDto>>> GetPlans()
        => Ok(await db.Plans.OrderBy(p => p.Months).AsNoTracking().Select(p => ToPlanDto(p)).ToListAsync());

    [HttpPut("admin/plans/{months:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<PlanDto>> UpdatePlan(int months, UpdatePlanRequest request)
    {
        var plan = await db.Plans.FirstOrDefaultAsync(p => p.Months == months);
        if (plan is null)
        {
            return NotFound();
        }

        if (request.Price < 0 || request.Price > 10_000_000)
        {
            return BadRequest(new { message = "Enter a price in PKR between 0 and 10,000,000." });
        }

        if (string.IsNullOrWhiteSpace(request.Label))
        {
            return BadRequest(new { message = "The plan needs a label." });
        }

        plan.Label = request.Label.Trim();
        plan.Note = request.Note?.Trim() ?? string.Empty;
        plan.Price = decimal.Round(request.Price, 2);
        plan.IsActive = request.IsActive;
        await db.SaveChangesAsync();
        return Ok(ToPlanDto(plan));
    }

    internal static PlanDto ToPlanDto(Plan p) => new(p.Months, p.Label, p.Note, p.Price, p.IsActive);

    internal static CatalogCourseDto ToCatalogDto(Course c)
    {
        var titles = c.Modules.OrderBy(m => m.Position).ToDictionary(m => m.Position, m => m.Title);
        var modules = c.Lessons
            .OrderBy(l => l.SortOrder)
            .GroupBy(l => Math.Max(1, l.SortOrder / 100))
            .Select(g => new CatalogModuleDto(
                titles.GetValueOrDefault(g.Key, $"Module {g.Key}"),
                g.Select(l => l.Title).ToList()))
            .ToList();

        // Modules defined before any lessons are added still show on the course page.
        foreach (var m in c.Modules.OrderBy(m => m.Position))
        {
            if (!c.Lessons.Any(l => Math.Max(1, l.SortOrder / 100) == m.Position))
            {
                modules.Add(new CatalogModuleDto(m.Title, []));
            }
        }

        return new CatalogCourseDto(
            c.Id,
            c.Slug,
            c.Title,
            c.Category,
            c.Description,
            string.IsNullOrWhiteSpace(c.Headline) ? c.Title : c.Headline,
            string.IsNullOrWhiteSpace(c.Intro) ? c.Description : c.Intro,
            c.Outcomes.OrderBy(o => o.Position).Select(o => o.Text).ToList(),
            modules,
            c.JourneyNote,
            c.ImageUrl,
            c.Icon,
            c.Tone,
            string.IsNullOrWhiteSpace(c.Banner) ? c.Title : c.Banner,
            string.IsNullOrWhiteSpace(c.BannerLabel) ? c.Category : c.BannerLabel,
            c.Lessons.Count);
    }
}
