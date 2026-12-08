using Microsoft.EntityFrameworkCore;
using VULms.Api.Models;
using VULms.Api.Services;

namespace VULms.Api.Data;

public static class DbInitializer
{
    public static void Seed(AppDbContext db)
    {
        // Only the administrator account is created; students sign up themselves.
        if (!db.Users.Any(u => u.Role == "Admin"))
        {
            db.Users.Add(new AppUser
            {
                FullName = "VU Administrator",
                Email = "admin@vu.edu.pk",
                PasswordHash = PasswordHasher.Hash("Admin@123"),
                Role = "Admin",
            });
            db.SaveChanges();
        }

        // Plans and the course catalog (all idempotent; no demo students or enrollments).
        CatalogSeed.ApplyPlans(db);
        SkillTechSeed.Apply(db);
        CatalogSeed.ApplyCourseContent(db);
    }
}
