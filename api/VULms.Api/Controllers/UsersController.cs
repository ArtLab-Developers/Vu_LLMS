using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VULms.Api.Data;
using VULms.Api.Models;
using VULms.Api.Services;

namespace VULms.Api.Controllers;

[ApiController]
[Route("api/users")]
[Authorize(Roles = "Admin")]
public class UsersController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<UserDto>>> GetUsers()
    {
        var users = await db.Users
            .AsNoTracking()
            .OrderBy(u => u.Id)
            .ToListAsync();

        return Ok(users.Select(u => new UserDto(u.Id, u.FullName, u.Email, u.Role, u.IsActive)).ToList());
    }

    [HttpPost]
    public async Task<ActionResult<UserDto>> CreateUser(CreateUserRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email.ToLower() == email))
        {
            return BadRequest(new { message = "An account with this email already exists." });
        }

        if (request.Role is not ("Student" or "Instructor" or "Admin"))
        {
            return BadRequest(new { message = "Role must be Student, Instructor, or Admin." });
        }

        if (string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest(new { message = "Password is required." });
        }

        var user = new AppUser
        {
            FullName = request.FullName.Trim(),
            Email = email,
            PasswordHash = PasswordHasher.Hash(request.Password),
            Role = request.Role,
            IsActive = true,
        };

        db.Users.Add(user);
        await db.SaveChangesAsync();

        return Ok(new UserDto(user.Id, user.FullName, user.Email, user.Role, user.IsActive));
    }

    [HttpPut("{id:int}/role")]
    public async Task<IActionResult> UpdateRole(int id, UpdateRoleRequest request)
    {
        if (request.Role is not ("Student" or "Instructor" or "Admin"))
        {
            return BadRequest(new { message = "Role must be Student, Instructor, or Admin." });
        }

        var user = await db.Users.FindAsync(id);
        if (user is null)
        {
            return NotFound();
        }

        user.Role = request.Role;
        await db.SaveChangesAsync();
        return NoContent();
    }
}
