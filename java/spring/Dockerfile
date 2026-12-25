FROM maven:3.10-eclipse-temurin-25 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B package

FROM eclipse-temurin:25-jre-alpine
WORKDIR /app
COPY --from=build /src/target/api.jar .
RUN chown nobody .
USER nobody
EXPOSE 3000
# SQLite is a native library, which Java warns about unless it is allowed.
CMD ["java", "--enable-native-access=ALL-UNNAMED", "-jar", "api.jar"]
