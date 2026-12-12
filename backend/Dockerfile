# Multi-stage Dockerfile for any Spring Boot module under backend/
# Build from backend/:
#   docker build --build-arg MODULE_PATH=cloud/job-portal-api-gateway -t vikasprajapatii/job-portal-api-gateway:latest .

FROM eclipse-temurin:17-jdk-alpine AS builder
WORKDIR /workspace

COPY mvnw pom.xml ./
COPY .mvn .mvn
COPY cloud cloud
COPY common-lib common-lib
COPY services services

RUN chmod +x mvnw

ARG MODULE_PATH
RUN test -n "$MODULE_PATH" || (echo "MODULE_PATH build-arg is required" && exit 1)

RUN ./mvnw -pl "${MODULE_PATH}" -am package -DskipTests -B && \
    cp "${MODULE_PATH}"/target/*.jar /workspace/app.jar

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

COPY --from=builder /workspace/app.jar /app/app.jar

ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
