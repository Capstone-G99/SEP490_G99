# syntax=docker/dockerfile:1

FROM mcr.microsoft.com/dotnet/sdk:8.0-alpine AS restore
WORKDIR /src

COPY Directory.Build.props Directory.Packages.props ./
COPY PianoBeauty.Domain/PianoBeauty.Domain.csproj PianoBeauty.Domain/
COPY PianoBeauty.Application/PianoBeauty.Application.csproj PianoBeauty.Application/
COPY PianoBeauty.Infrastructure/PianoBeauty.Infrastructure.csproj PianoBeauty.Infrastructure/
COPY PianoBeauty.API/PianoBeauty.API.csproj PianoBeauty.API/

RUN dotnet restore PianoBeauty.API/PianoBeauty.API.csproj

FROM restore AS publish
COPY PianoBeauty.Domain/ PianoBeauty.Domain/
COPY PianoBeauty.Application/ PianoBeauty.Application/
COPY PianoBeauty.Infrastructure/ PianoBeauty.Infrastructure/
COPY PianoBeauty.API/ PianoBeauty.API/

RUN dotnet tool install --global dotnet-ef --version 8.0.10

RUN dotnet publish PianoBeauty.API/PianoBeauty.API.csproj \
    --configuration Release \
    --no-restore \
    --output /app/publish \
    /p:UseAppHost=false

# Build a production migration executable. The final ASP.NET runtime image does
# not contain the .NET SDK, so it cannot run `dotnet ef database update`
# directly. Running this bundle at startup performs the same database update.
RUN /root/.dotnet/tools/dotnet-ef migrations bundle \
    --project PianoBeauty.Infrastructure/PianoBeauty.Infrastructure.csproj \
    --startup-project PianoBeauty.API/PianoBeauty.API.csproj \
    --configuration Release \
    --output /app/publish/efbundle \
    --force

FROM mcr.microsoft.com/dotnet/aspnet:8.0-alpine AS runtime
WORKDIR /app

ENV ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_EnableDiagnostics=0 \
    PORT=8080

COPY --from=publish --chown=app:app /app/publish ./

# The runtime user cannot create App_Data under the root-owned /app directory.
RUN mkdir -p /app/App_Data/commercial-invoice-files /app/App_Data/sales-contract-pdfs \
    && chown app:app /app/App_Data /app/App_Data/commercial-invoice-files /app/App_Data/sales-contract-pdfs

USER app
EXPOSE 8080

# Apply every pending EF migration before accepting traffic. The bundle reads
# ConnectionStrings__DefaultConnection from Railway's environment variables.
# The API starts only after the schema update succeeds.
ENTRYPOINT ["/bin/sh", "-c", "./efbundle && exec dotnet PianoBeauty.API.dll --urls http://0.0.0.0:${PORT:-8080}"]
