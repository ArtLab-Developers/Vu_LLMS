using VULms.Api.Models;

namespace VULms.Api.Data;

/// <summary>
/// Seeds the Skill Tech Pro catalog: five courses, each with four modules of
/// lessons and one assignment. Lesson SortOrder encodes the module:
/// module * 100 + position. Runs only when the catalog is missing.
/// </summary>
public static class SkillTechSeed
{
    private sealed record ModuleSeed(string Title, string[] Lessons);

    private sealed record CourseSeed(
        string Title,
        string Category,
        string Description,
        string Color,
        ModuleSeed[] Modules,
        (string Title, string Description, int DueInDays) Assignment);

    private static readonly CourseSeed[] Catalog =
    [
        new("Frontend Development", "Development", "Build responsive websites people love to use.", "#2864F0",
        [
            new("HTML and the accessible web", ["How the web works", "Semantic HTML structure", "Forms and inputs", "Accessibility essentials"]),
            new("CSS and responsive layouts", ["Introduction to responsive layouts", "Mobile-first media queries", "Flexible images & typography", "Build a responsive landing page"]),
            new("JavaScript and interactive interfaces", ["JavaScript fundamentals", "Working with the DOM", "Events and user input", "Fetching data from APIs"]),
            new("React and your final website", ["Thinking in components", "State and props", "Routing and pages", "Deploy your portfolio website"]),
        ],
        ("Build a responsive landing page", "Design and build a one-page landing site that adapts from mobile to desktop using CSS Grid and media queries.", 14)),

        new("Canva with AI", "Design", "Create standout designs with the power of AI.", "#8654CF",
        [
            new("Design foundations", ["Principles of visual design", "Color and contrast", "Typography that works", "Layout and hierarchy"]),
            new("Canva tools and brand systems", ["Getting around Canva", "Templates and reusable styles", "Building a brand kit", "Social posts and presentations"]),
            new("AI-powered creative workflows", ["Create with Magic Design", "Generating images with AI", "Editing with AI tools", "Refining ideas with prompts"]),
            new("Your final brand campaign", ["Planning a campaign", "Designing campaign assets", "Presenting your work", "Publishing your portfolio piece"]),
        ],
        ("AI brand identity project", "Create a logo, color palette and three social posts for a fictional brand using Canva's AI tools.", 17)),

        new("Backend Development", "Development", "Power modern applications with robust APIs.", "#087D60",
        [
            new("Server-side foundations", ["How servers work", "Node.js essentials", "Express routing", "Middleware and errors"]),
            new("Databases and data modeling", ["Relational data basics", "Designing schemas", "Querying with SQL", "Using an ORM"]),
            new("APIs, authentication and security", ["Designing REST APIs", "Validation and error handling", "Authentication with tokens", "Securing your API"]),
            new("Testing and application deployment", ["Writing automated tests", "Logging and monitoring", "Containers and environments", "Deploy a production-ready API"]),
        ],
        ("Design a REST API", "Model the resources and endpoints for a small bookings service and document each request and response.", 21)),

        new("Shopify", "E-commerce", "Launch and grow your own online store.", "#3F8F3A",
        [
            new("E-commerce and store setup", ["How online stores work", "Creating your Shopify store", "Store settings and policies", "Choosing a theme"]),
            new("Products and storefront design", ["Adding products and variants", "Collections and inventory", "Customizing your storefront", "Product photography tips"]),
            new("Payments, shipping and operations", ["Setting up payments", "Shipping rates and zones", "Taxes and checkout", "Managing orders"]),
            new("Launch strategy and store analytics", ["Pre-launch checklist", "Marketing your store", "Reading store analytics", "Growing repeat customers"]),
        ],
        ("Store launch plan", "Prepare a launch checklist and marketing plan for your Shopify store, including your first three campaigns.", 24)),

        new("WordPress", "Web design", "Create beautiful websites without the complexity.", "#316CAE",
        [
            new("WordPress foundations", ["What WordPress can do", "Installing WordPress", "The dashboard tour", "Settings that matter"]),
            new("Themes, blocks and page building", ["Choosing a theme", "Building with blocks", "Reusable patterns", "Navigation and menus"]),
            new("Plugins, content and site management", ["Essential plugins", "Posts, pages and media", "Users and roles", "Backups and updates"]),
            new("Performance, SEO and launch", ["Speeding up your site", "SEO fundamentals", "Security hardening", "Launching your website"]),
        ],
        ("Publish your portfolio site", "Build and publish a three-page WordPress site that showcases your work.", 28)),
    ];

    public static void Apply(AppDbContext db)
    {
        if (db.Courses.Any(c => c.Title == "Frontend Development"))
        {
            return;
        }

        var instructor = db.Users.OrderBy(u => u.Role == "Admin" ? 0 : 1).First(u => u.Role == "Instructor" || u.Role == "Admin");
        var now = DateTime.UtcNow;

        var courses = new List<Course>();
        for (var i = 0; i < Catalog.Length; i++)
        {
            var seed = Catalog[i];
            var course = new Course
            {
                Title = seed.Title,
                Category = seed.Category,
                Description = seed.Description,
                CoverColor = seed.Color,
                InstructorId = instructor.Id,
                IsPublished = true,
                CreatedAt = now.AddMinutes(i),
            };

            for (var m = 0; m < seed.Modules.Length; m++)
            {
                var module = seed.Modules[m];
                for (var l = 0; l < module.Lessons.Length; l++)
                {
                    course.Lessons.Add(new Lesson
                    {
                        Title = module.Lessons[l],
                        Content = LessonContent(seed.Title, module.Title, module.Lessons[l]),
                        SortOrder = (m + 1) * 100 + l + 1,
                        DurationMinutes = 12 + (m * 7 + l * 5) % 14,
                    });
                }
            }

            course.Assignments.Add(new Assignment
            {
                Title = seed.Assignment.Title,
                Description = seed.Assignment.Description,
                DueDate = now.Date.AddDays(seed.Assignment.DueInDays).AddHours(23).AddMinutes(59),
                MaxScore = 100,
            });

            courses.Add(course);
        }

        db.Courses.AddRange(courses);
        db.SaveChanges();
    }

    private static string LessonContent(string course, string module, string lesson)
        => $"{lesson} is part of the \"{module}\" module in {course}. Work through the guided walkthrough, " +
           "then put the idea into practice with a short exercise you can add to your project.\n" +
           $"- Understand the key ideas behind {lesson.ToLowerInvariant()}\n" +
           "- Follow a guided, step-by-step example\n" +
           "- Apply what you learned in a practical exercise";
}
