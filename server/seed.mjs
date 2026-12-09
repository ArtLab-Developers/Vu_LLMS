// Creates the schema and seeds the administrator, plans and the course catalog.
// Port of DbInitializer, CatalogSeed and SkillTechSeed from api/VULms.Api.
// Idempotent: run it as often as you like.
//
//   SB_POSTGRES_URL=postgres://... node server/seed.mjs

import { readFile } from 'node:fs/promises';
import { db, hashPassword } from './app.mjs';

const CATALOG = [
  {
    title: 'Frontend Development',
    category: 'Development',
    description: 'Build responsive websites people love to use.',
    color: '#2864F0',
    modules: [
      ['HTML and the accessible web', ['How the web works', 'Semantic HTML structure', 'Forms and inputs', 'Accessibility essentials']],
      ['CSS and responsive layouts', ['Introduction to responsive layouts', 'Mobile-first media queries', 'Flexible images & typography', 'Build a responsive landing page']],
      ['JavaScript and interactive interfaces', ['JavaScript fundamentals', 'Working with the DOM', 'Events and user input', 'Fetching data from APIs']],
      ['React and your final website', ['Thinking in components', 'State and props', 'Routing and pages', 'Deploy your portfolio website']],
    ],
    assignment: ['Build a responsive landing page', 'Design and build a one-page landing site that adapts from mobile to desktop using CSS Grid and media queries.', 14],
    page: {
      slug: 'frontend-development',
      sortOrder: 2,
      headline: 'Build the web. Shape what’s next.',
      intro: 'Turn your ideas into responsive, accessible websites with HTML, CSS, JavaScript and React.',
      outcomes: ['Build responsive layouts with HTML and CSS', 'Add interactivity with modern JavaScript', 'Create reusable components with React', 'Deploy a complete portfolio-ready website'],
      journeyNote: 'A practical learning path, one clear goal.',
      image: 'images/course-frontend.jpg',
      icon: 'code',
      tone: 'blue',
      banner: '< build your future />',
      bannerLabel: 'Web development',
    },
  },
  {
    title: 'Canva with AI',
    category: 'Design',
    description: 'Create standout designs with the power of AI.',
    color: '#8654CF',
    modules: [
      ['Design foundations', ['Principles of visual design', 'Color and contrast', 'Typography that works', 'Layout and hierarchy']],
      ['Canva tools and brand systems', ['Getting around Canva', 'Templates and reusable styles', 'Building a brand kit', 'Social posts and presentations']],
      ['AI-powered creative workflows', ['Create with Magic Design', 'Generating images with AI', 'Editing with AI tools', 'Refining ideas with prompts']],
      ['Your final brand campaign', ['Planning a campaign', 'Designing campaign assets', 'Presenting your work', 'Publishing your portfolio piece']],
    ],
    assignment: ['AI brand identity project', "Create a logo, color palette and three social posts for a fictional brand using Canva's AI tools.", 17],
    page: {
      slug: 'canva-with-ai',
      sortOrder: 1,
      headline: 'Bring your ideas to life with Canva and AI.',
      intro: 'Create polished visual content, develop a consistent brand and work smarter with AI-powered tools.',
      outcomes: ['Design principles and visual storytelling', 'Create social posts, presentations and brand kits', 'Use AI to generate and refine creative ideas', 'Build a complete campaign for your portfolio'],
      journeyNote: 'Four practical modules, one clear path forward.',
      image: 'images/course-canva.jpg',
      icon: 'book',
      tone: 'purple',
      banner: 'Create. Automate. Inspire.',
      bannerLabel: 'Design & AI',
    },
  },
  {
    title: 'Backend Development',
    category: 'Development',
    description: 'Power modern applications with robust APIs.',
    color: '#087D60',
    modules: [
      ['Server-side foundations', ['How servers work', 'Node.js essentials', 'Express routing', 'Middleware and errors']],
      ['Databases and data modeling', ['Relational data basics', 'Designing schemas', 'Querying with SQL', 'Using an ORM']],
      ['APIs, authentication and security', ['Designing REST APIs', 'Validation and error handling', 'Authentication with tokens', 'Securing your API']],
      ['Testing and application deployment', ['Writing automated tests', 'Logging and monitoring', 'Containers and environments', 'Deploy a production-ready API']],
    ],
    assignment: ['Design a REST API', 'Model the resources and endpoints for a small bookings service and document each request and response.', 21],
    page: {
      slug: 'backend-development',
      sortOrder: 3,
      headline: 'Build the engine behind great applications.',
      intro: 'Learn server-side development, databases and secure APIs by building a complete backend application.',
      outcomes: ['Build REST APIs with Node.js and Express', 'Model and query relational databases', 'Implement authentication and validation', 'Test and deploy a production-ready API'],
      journeyNote: 'Four practical modules, one clear path forward.',
      image: 'images/course-backend.jpg',
      icon: 'code',
      tone: 'teal',
      banner: 'APIs that just work.',
      bannerLabel: 'Development',
    },
  },
  {
    title: 'Shopify',
    category: 'E-commerce',
    description: 'Launch and grow your own online store.',
    color: '#3F8F3A',
    modules: [
      ['E-commerce and store setup', ['How online stores work', 'Creating your Shopify store', 'Store settings and policies', 'Choosing a theme']],
      ['Products and storefront design', ['Adding products and variants', 'Collections and inventory', 'Customizing your storefront', 'Product photography tips']],
      ['Payments, shipping and operations', ['Setting up payments', 'Shipping rates and zones', 'Taxes and checkout', 'Managing orders']],
      ['Launch strategy and store analytics', ['Pre-launch checklist', 'Marketing your store', 'Reading store analytics', 'Growing repeat customers']],
    ],
    assignment: ['Store launch plan', 'Prepare a launch checklist and marketing plan for your Shopify store, including your first three campaigns.', 24],
    page: {
      slug: 'shopify',
      sortOrder: 4,
      headline: 'Turn your next idea into an online store.',
      intro: 'Set up, customize and manage a Shopify store with a clear understanding of products, payments and growth.',
      outcomes: ['Set up a professional Shopify storefront', 'Organize products, collections and inventory', 'Configure checkout, shipping and payments', 'Plan a store launch and measure performance'],
      journeyNote: 'Four practical modules, one clear path forward.',
      image: 'images/course-shopify.jpg',
      icon: 'book',
      tone: 'green',
      banner: 'Your store, ready to sell.',
      bannerLabel: 'E-commerce',
    },
  },
  {
    title: 'WordPress',
    category: 'Web design',
    description: 'Create beautiful websites without the complexity.',
    color: '#316CAE',
    modules: [
      ['WordPress foundations', ['What WordPress can do', 'Installing WordPress', 'The dashboard tour', 'Settings that matter']],
      ['Themes, blocks and page building', ['Choosing a theme', 'Building with blocks', 'Reusable patterns', 'Navigation and menus']],
      ['Plugins, content and site management', ['Essential plugins', 'Posts, pages and media', 'Users and roles', 'Backups and updates']],
      ['Performance, SEO and launch', ['Speeding up your site', 'SEO fundamentals', 'Security hardening', 'Launching your website']],
    ],
    assignment: ['Publish your portfolio site', 'Build and publish a three-page WordPress site that showcases your work.', 28],
    page: {
      slug: 'wordpress',
      sortOrder: 5,
      headline: 'Create websites that work for you.',
      intro: 'Build and manage professional WordPress websites, from your first page to a polished launch.',
      outcomes: ['Install and configure WordPress confidently', 'Build pages with blocks and reusable patterns', 'Extend your website with useful plugins', 'Improve site performance, security and SEO'],
      journeyNote: 'Four practical modules, one clear path forward.',
      image: 'images/course-wordpress.jpg',
      icon: 'book',
      tone: 'navy',
      banner: 'Your next website starts here.',
      bannerLabel: 'Web design',
    },
  },
];

const lessonContent = (course, module, lesson) =>
  `${lesson} is part of the "${module}" module in ${course}. Work through the guided walkthrough, ` +
  'then put the idea into practice with a short exercise you can add to your project.\n' +
  `- Understand the key ideas behind ${lesson.toLowerCase()}\n` +
  '- Follow a guided, step-by-step example\n' +
  '- Apply what you learned in a practical exercise';

async function main() {
  const sql = db();

  const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  await sql.unsafe(schema);
  console.log('Schema ready.');

  // Only the administrator account is created; students sign up themselves.
  const [admin] = await sql`SELECT id FROM users WHERE role = 'Admin' LIMIT 1`;
  if (!admin) {
    await sql`
      INSERT INTO users (full_name, email, password_hash, role)
      VALUES ('VU Administrator', 'admin@vu.edu.pk', ${hashPassword('Admin@123')}, 'Admin')`;
    console.log('Administrator created.');
  }

  const [{ plans }] = await sql`SELECT count(*)::int AS plans FROM plans`;
  if (plans === 0) {
    await sql`
      INSERT INTO plans (months, label, note, price) VALUES
        (3, '3 Months', 'Focused learning', 42000),
        (6, '6 Months', 'Balanced pace', 70000),
        (12, '1 Year', 'More time to explore', 112000)`;
    console.log('Plans created.');
  }

  const [catalog] = await sql`SELECT id FROM courses WHERE title = 'Frontend Development' LIMIT 1`;
  if (!catalog) {
    const [instructor] = await sql`
      SELECT id FROM users WHERE role IN ('Instructor', 'Admin')
      ORDER BY CASE WHEN role = 'Admin' THEN 0 ELSE 1 END, id LIMIT 1`;
    const now = new Date();
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

    await sql.begin(async (tx) => {
      for (const [i, seed] of CATALOG.entries()) {
        const p = seed.page;
        const [course] = await tx`
          INSERT INTO courses (title, category, description, cover_color, instructor_id, is_published, created_at,
            slug, headline, intro, journey_note, image_url, icon, tone, banner, banner_label, sort_order)
          VALUES (${seed.title}, ${seed.category}, ${seed.description}, ${seed.color}, ${instructor.id}, true,
            ${new Date(now.getTime() + i * 60_000)}, ${p.slug}, ${p.headline}, ${p.intro}, ${p.journeyNote},
            ${p.image}, ${p.icon}, ${p.tone}, ${p.banner}, ${p.bannerLabel}, ${p.sortOrder})
          RETURNING id`;

        for (const [m, [moduleTitle, lessons]] of seed.modules.entries()) {
          await tx`INSERT INTO course_modules (position, title, course_id) VALUES (${m + 1}, ${moduleTitle}, ${course.id})`;
          for (const [l, lesson] of lessons.entries()) {
            await tx`
              INSERT INTO lessons (title, content, sort_order, duration_minutes, course_id)
              VALUES (${lesson}, ${lessonContent(seed.title, moduleTitle, lesson)}, ${(m + 1) * 100 + l + 1},
                ${12 + ((m * 7 + l * 5) % 14)}, ${course.id})`;
          }
        }

        for (const [o, text] of p.outcomes.entries()) {
          await tx`INSERT INTO course_outcomes (position, text, course_id) VALUES (${o + 1}, ${text}, ${course.id})`;
        }

        const [title, description, dueInDays] = seed.assignment;
        const due = new Date(today + dueInDays * 86_400_000 + (23 * 60 + 59) * 60_000);
        await tx`
          INSERT INTO assignments (title, description, due_date, max_score, course_id)
          VALUES (${title}, ${description}, ${due}, 100, ${course.id})`;
      }
    });
    console.log('Course catalog created.');
  }

  const [{ courses }] = await sql`SELECT count(*)::int AS courses FROM courses`;
  const [{ lessons }] = await sql`SELECT count(*)::int AS lessons FROM lessons`;
  console.log(`Done: ${courses} courses, ${lessons} lessons.`);
  await sql.end();
}

main().catch(async (error) => {
  console.error(error);
  process.exit(1);
});
