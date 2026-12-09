# ===== Dependencias (se cachean mientras no cambie el pom.xml) =====
FROM maven:3.9-eclipse-temurin-17 AS deps
WORKDIR /app
COPY pom.xml .
RUN mvn -q -B dependency:go-offline

# ===== Pruebas: el pipeline construye hasta aquí con --target test =====
# Unitarias + integración con H2 (AuthFluxIntegrationTest, UsuarioApiIntegrationTest).
# Si falla una prueba, falla el build.
FROM deps AS test
COPY src src
RUN mvn -B test

# ===== Compilar =====
FROM deps AS build
COPY src src
RUN mvn -q -B package -DskipTests

# ===== Ejecutar =====
# La variante alpine trae busybox wget, que usa el healthcheck del docker-compose.
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
RUN addgroup -S app && adduser -S -G app app
COPY --from=build /app/target/*.jar app.jar
USER app
# Solo informativo: el puerto NO se publica en el host, el proxy inverso entra por la red de Docker.
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
