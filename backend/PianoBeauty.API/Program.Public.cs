// Exposed so WebApplicationFactory<Program> in
// PianoBeauty.API.IntegrationTests can wire up the test server.
// Required by Microsoft.AspNetCore.Mvc.Testing.
//
// IMPORTANT — keep this in a SEPARATE file from Program.cs.
// Program.cs uses top-level statements (Sdk=Microsoft.NET.Sdk.Web) which
// requires the project to be an executable. When the API project is also
// referenced by a test project (non-executable), declaring the partial class
// in a sibling file avoids the CS8805 "Program using top-level statements
// must be an executable" error.
//
// The body is intentionally empty — partial class declaration only.
namespace PianoBeauty.API;

public partial class Program;
