# syntax=docker/dockerfile:1

FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Copy solution and project files first to leverage Docker layer cache
COPY DocuQuiz_BE/DocuQuiz_BE.sln DocuQuiz_BE/
COPY DocuQuiz_BE/DocuQuiz_BE/DocuQuiz_BE.csproj DocuQuiz_BE/DocuQuiz_BE/
COPY DocuQuiz_BE/DocuQuiz_BE.BLL/DocuQuiz_BE.BLL.csproj DocuQuiz_BE/DocuQuiz_BE.BLL/
COPY DocuQuiz_BE/DocuQuiz_BE.DAL/DocuQuiz_BE.DAL.csproj DocuQuiz_BE/DocuQuiz_BE.DAL/

RUN dotnet restore DocuQuiz_BE/DocuQuiz_BE/DocuQuiz_BE.csproj

# Copy source code and publish Release build
COPY DocuQuiz_BE/ DocuQuiz_BE/
RUN dotnet publish DocuQuiz_BE/DocuQuiz_BE/DocuQuiz_BE.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app

ENV ASPNETCORE_ENVIRONMENT=Production
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080

COPY --from=build /app/publish .

USER app
ENTRYPOINT ["dotnet", "DocuQuiz_BE.dll"]
