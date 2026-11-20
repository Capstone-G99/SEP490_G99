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

RUN dotnet publish PianoBeauty.API/PianoBeauty.API.csproj \
    --configuration Release \
    --no-restore \
    --output /app/publish \
    /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:8.0-alpine AS runtime
WORKDIR /app

ENV ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_EnableDiagnostics=0 \
    PORT=8080

COPY --from=publish --chown=app:app /app/publish ./

USER app
EXPOSE 8080

# Railway provides PORT dynamically. The fallback keeps local Docker runs simple.
ENTRYPOINT ["/bin/sh", "-c", "exec dotnet PianoBeauty.API.dll --urls http://0.0.0.0:${PORT:-8080}"]
