using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using VULms.Api.Models;

namespace VULms.Api.Data;

/// <summary>
/// Seeds the learning plans and the public course page content (headline,
/// outcomes, modules, artwork, colours). Only fills what is missing, so edits
/// made directly in the database are never overwritten.
/// </summary>
public static partial class CatalogSeed
{
    private sealed record Content(
        string Title,
        string Slug,
        int SortOrder,
        string Headline,
        string Intro,
        string[] Outcomes,
        string[] Modules,
        string JourneyNote,
        string Image,
        string Icon,
        string Tone,
        string Banner,
        string BannerLabel);

    private static readonly Content[] Courses =
    [
        new("Canva with AI", "canva-with-ai", 1,
            "Bring your ideas to life with Canva and AI.",
            "Create polished visual content, develop a consistent brand and work smarter with AI-powered tools.",
            [
                "Design principles and visual storytelling",
                "Create social posts, presentations and brand kits",
                "Use AI to generate and refine creative ideas",
                "Build a complete campaign for your portfolio",
            ],
            ["Design foundations", "Canva tools and brand systems", "AI-powered creative workflows", "Your final brand campaign"],
            "Four practical modules, one clear path forward.",
            "images/course-canva.jpg", "book", "purple", "Create. Automate. Inspire.", "Design & AI"),

        new("Frontend Development", "frontend-development", 2,
            "Build the web. Shape what’s next.",
            "Turn your ideas into responsive, accessible websites with HTML, CSS, JavaScript and React.",
            [
                "Build responsive layouts with HTML and CSS",
                "Add interactivity with modern JavaScript",
                "Create reusable components with React",
                "Deploy a complete portfolio-ready website",
            ],
            ["HTML and the accessible web", "CSS and responsive layouts", "JavaScript and interactive interfaces", "React and your final website"],
            "A practical learning path, one clear goal.",
            "images/course-frontend.jpg", "code", "blue", "< build your future />", "Web development"),

        new("Backend Development", "backend-development", 3,
            "Build the engine behind great applications.",
            "Learn server-side development, databases and secure APIs by building a complete backend application.",
            [
                "Build REST APIs with Node.js and Express",
                "Model and query relational databases",
                "Implement authentication and validation",
                "Test and deploy a production-ready API",
            ],
            ["Server-side foundations", "Databases and data modeling", "APIs, authentication and security", "Testing and application deployment"],
            "Four practical modules, one clear path forward.",
            "images/course-backend.jpg", "code", "teal", "APIs that just work.", "Development"),

        new("Shopify", "shopify", 4,
            "Turn your next idea into an online store.",
            "Set up, customize and manage a Shopify store with a clear understanding of products, payments and growth.",
            [
                "Set up a professional Shopify storefront",
                "Organize products, collections and inventory",
                "Configure checkout, shipping and payments",
                "Plan a store launch and measure performance",
            ],
            ["E-commerce and store setup", "Products and storefront design", "Payments, shipping and operations", "Launch strategy and store analytics"],
            "Four practical modules, one clear path forward.",
            "images/course-shopify.jpg", "book", "green", "Your store, ready to sell.", "E-commerce"),

        new("WordPress", "wordpress", 5,
            "Create websites that work for you.",
            "Build and manage professional WordPress websites, from your first page to a polished launch.",
            [
                "Install and configure WordPress confidently",
                "Build pages with blocks and reusable patterns",
                "Extend your website with useful plugins",
                "Improve site performance, security and SEO",
            ],
            ["WordPress foundations", "Themes, blocks and page building", "Plugins, content and site management", "Performance, SEO and launch"],
            "Four practical modules, one clear path forward.",
            "images/course-wordpress.jpg", "book", "navy", "Your next website starts here.", "Web design"),
    ];

    /// <summary>Default plans. Prices are in Pakistani Rupees (PKR).</summary>
    public static void ApplyPlans(AppDbContext db)
    {
        if (db.Plans.Any())
        {
            return;
        }

        db.Plans.AddRange(
            new Plan { Months = 3, Label = "3 Months", Note = "Focused learning", Price = 42000m },
            new Plan { Months = 6, Label = "6 Months", Note = "Balanced pace", Price = 70000m },
            new Plan { Months = 12, Label = "1 Year", Note = "More time to explore", Price = 112000m });
        db.SaveChanges();
    }

    public static void ApplyCourseContent(AppDbContext db)
    {
        var courses = db.Courses
            .Include(c => c.Modules)
            .Include(c => c.Outcomes)
            .ToList();

        foreach (var course in courses)
        {
            var content = Courses.FirstOrDefault(c => c.Title.Equals(course.Title, StringComparison.OrdinalIgnoreCase));

            if (string.IsNullOrWhiteSpace(course.Slug))
            {
                course.Slug = UniqueSlug(courses, content?.Slug ?? Slugify(course.Title), course.Id);
            }

            if (content is null)
            {
                continue;
            }

            if (string.IsNullOrWhiteSpace(course.Headline))
            {
                course.Headline = content.Headline;
                course.Intro = content.Intro;
                course.JourneyNote = content.JourneyNote;
                course.ImageUrl = content.Image;
                course.Icon = content.Icon;
                course.Tone = content.Tone;
                course.Banner = content.Banner;
                course.BannerLabel = content.BannerLabel;
                course.SortOrder = content.SortOrder;
            }

            if (course.Modules.Count == 0)
            {
                for (var i = 0; i < content.Modules.Length; i++)
                {
                    course.Modules.Add(new CourseModule { Position = i + 1, Title = content.Modules[i] });
                }
            }

            if (course.Outcomes.Count == 0)
            {
                for (var i = 0; i < content.Outcomes.Length; i++)
                {
                    course.Outcomes.Add(new CourseOutcome { Position = i + 1, Text = content.Outcomes[i] });
                }
            }
        }

        db.SaveChanges();
    }

    public static string Slugify(string title)
    {
        var slug = SlugChars().Replace(title.ToLowerInvariant(), "-").Trim('-');
        return slug.Length == 0 ? "course" : slug.Length > 100 ? slug[..100].TrimEnd('-') : slug;
    }

    /// <summary>Appends -2, -3, … when another course already uses the slug.</summary>
    public static string UniqueSlug(IEnumerable<Course> courses, string slug, int courseId)
    {
        var taken = courses.Where(c => c.Id != courseId).Select(c => c.Slug).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var candidate = slug;
        for (var n = 2; taken.Contains(candidate); n++)
        {
            candidate = $"{slug}-{n}";
        }

        return candidate;
    }

    [GeneratedRegex("[^a-z0-9]+")]
    private static partial Regex SlugChars();
}
