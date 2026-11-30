# ---------- Build stage ----------
FROM eclipse-temurin:21-jdk AS build
WORKDIR /workspace

COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline

COPY src src
RUN ./mvnw -B -q -DskipTests package && cp target/*.jar app.jar

# ---------- Runtime stage ----------
FROM eclipse-temurin:21-jre
WORKDIR /app

RUN groupadd --system lumiora && useradd --system --gid lumiora --home /app lumiora \
    && mkdir -p /app/uploads/documents && chown -R lumiora:lumiora /app

COPY --from=build --chown=lumiora:lumiora /workspace/app.jar app.jar

USER lumiora
ENV STORAGE_LOCATION=/app/uploads/documents \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"
VOLUME ["/app/uploads"]
EXPOSE 8080

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
