using Microsoft.EntityFrameworkCore;
using VULms.Api.Data;
using VULms.Api.Models;

namespace VULms.Api.Services;

/// <summary>Plan prices come from the Plans table.</summary>
public static class Pricing
{
    public static Plan? FindPlan(AppDbContext db, int months)
        => db.Plans.AsNoTracking().FirstOrDefault(p => p.Months == months && p.IsActive);

    public static string Reference(Enrollment enrollment)
        => $"STP-{enrollment.EnrolledAt:yyyy}-{enrollment.Id:D4}";
}
