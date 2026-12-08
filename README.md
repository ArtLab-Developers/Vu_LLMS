# VU LMS

Angular 21 + Angular Material frontend with an ASP.NET Core 9 Web API and SQL Server LocalDB.

## Start everything with one command

From this folder:

```powershell
npm run dev
```

This starts both services:

| Service | URL |
|---|---|
| Angular app | http://localhost:5000 |
| ASP.NET Core API | http://localhost:5001 |

Press `Ctrl + C` once to stop both.

The API automatically applies EF Core migrations and seeds demo data on startup.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Student | `student@vu.edu.pk` | `Learn@123` |
| Instructor | `instructor@vu.edu.pk` | `Teach@123` |
| Admin | `admin@vu.edu.pk` | `Admin@123` |

The login page has the student account prefilled.

## What `npm run dev` runs

Defined in `package.json`:

```json
"dev": "concurrently -k -n API,WEB -c cyan,magenta \"npm:dev:api\" \"npm:dev:web\"",
"dev:api": "dotnet run --project api/VULms.Api/VULms.Api.csproj --urls http://localhost:5001",
"dev:web": "ng serve --port 5000"
```

`concurrently -k` kills the other process if one fails.

## Database

Active connection:

```text
Server=(localdb)\MSSQLLocalDB;Database=VU_LMS;Trusted_Connection=True;MultipleActiveResultSets=True;TrustServerCertificate=True;
```

Configured in:

```text
api\VULms.Api\appsettings.json
```

A commented SSMS 2022 / SQL Server login string is also in that file:

```json
// "Default": "Server=localhost;Database=VU_LMS;User ID=sa;Password=CHANGE_ME;MultipleActiveResultSets=True;TrustServerCertificate=True;"
```

Swap the two lines when you want to use SSMS 2022 instead of LocalDB.

To apply migrations manually:

```powershell
cd api\VULms.Api
dotnet tool restore
dotnet ef database update
```

## Useful commands

```powershell
npm run build                              # build Angular
dotnet build api\VULms.Api\VULms.Api.csproj # build API
npm start                                  # Angular only
npm run dev:api                            # API only
```

## Main folders

```text
src\app\core\          auth, API client, guards, models
src\app\layout\shell\  Material app shell
src\app\pages\         dashboard, courses, assignments, quizzes, grades, admin, etc.
api\VULms.Api\         ASP.NET Core API, EF Core models, controllers, seed data
legacy-static-demo\    original static demo preserved as backup
```
