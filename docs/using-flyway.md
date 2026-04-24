# Using Flyway for Database Migrations

JHipster supports [Flyway](https://documentation.red-gate.com/flyway) as an alternative database migration tool to the default [Liquibase](https://www.liquibase.com/).

## Quick Start

### New application

When generating a new application with a SQL database, select **Flyway** at the migration tool prompt:

```
? Which *database migration* tool would you like to use?
  ❯ Liquibase (default - XML changelogs, full JHipster support)
    Flyway (SQL migrations, simpler syntax)
    No migration tool
```

### Existing application (JDL)

Add `databaseMigration flyway` to your JDL application config:

```jdl
application {
  config {
    baseName myApp
    databaseType sql
    prodDatabaseType postgresql
    databaseMigration flyway
    buildTool maven
  }
  entities *
}

entity Product {
  name String required
  price BigDecimal required min(0)
  description TextBlob
}
```

Then run:

```bash
jhipster jdl app.jdl
```

## How It Works

JHipster Flyway generates:

1. **Initial schema migration** — creates the `jhi_user`, `jhi_authority` and `jhi_user_authority` tables.
2. **One SQL migration per entity** — each entity gets its own migration file with a timestamp-based version.

### Example output

```
src/main/resources/db/migration/
  V00000000000001__initial_schema.sql
  V20240115143022__added_entity_product.sql
  V20240115143023__added_entity_order.sql
```

## Flyway vs Liquibase

| Feature | Flyway | Liquibase |
|---------|--------|-----------|
| Migration format | Plain SQL | XML changelogs |
| Readability | ✅ Simple SQL | ❌ Verbose XML |
| Database agnostic | ❌ SQL per DB | ✅ Abstracts dialects |
| Automatic rollback | ❌ Community edition | ⚠️ Limited |
| JHipster fake data | ❌ Not supported | ✅ CSV generation |
| Incremental changelogs | ✅ Basic | ✅ Full support |
| Neo4j support | ❌ | ✅ |

## Maven Dependencies

JHipster automatically adds the right Flyway dependencies based on your database:

```xml
<!-- Always added -->
<dependency>
  <groupId>org.flywaydb</groupId>
  <artifactId>flyway-core</artifactId>
</dependency>

<!-- PostgreSQL -->
<dependency>
  <groupId>org.flywaydb</groupId>
  <artifactId>flyway-database-postgresql</artifactId>
</dependency>

<!-- MySQL / MariaDB -->
<dependency>
  <groupId>org.flywaydb</groupId>
  <artifactId>flyway-mysql</artifactId>
</dependency>

<!-- SQL Server -->
<dependency>
  <groupId>org.flywaydb</groupId>
  <artifactId>flyway-sqlserver</artifactId>
</dependency>

<!-- Oracle -->
<dependency>
  <groupId>org.flywaydb</groupId>
  <artifactId>flyway-database-oracle</artifactId>
</dependency>
```

## Gradle Dependencies

For Gradle projects, dependencies are managed in `gradle/flyway.gradle`:

```groovy
dependencies {
    implementation "org.flywaydb:flyway-core"
    // + database-specific dependency
}
```

## Configuration Reference

### `application.yml` (production)

```yaml
spring:
  flyway:
    enabled: true
    locations: classpath:db/migration
    baseline-on-migrate: true   # allows running on a pre-existing database
```

### `application-dev.yml` (development)

```yaml
spring:
  flyway:
    enabled: true
    locations: classpath:db/migration
    clean-disabled: false       # allows flyway:clean in dev
```

### `src/test/resources/config/application.yml` (tests)

```yaml
spring:
  flyway:
    enabled: true
    locations: classpath:db/migration
    clean-disabled: false
```

## Writing Custom Migrations

After the initial generation, add new migrations manually as your schema evolves:

```sql
-- src/main/resources/db/migration/V20240201120000__add_index_product_name.sql
CREATE INDEX idx_product_name ON product (name);
```

> **Important:** Never modify an existing migration file that has already been applied to a database. Always create a new migration instead.

## Limitations

- **Flyway Community Edition does not support rollback** (`undo` migrations). Write new forward migrations to revert changes.
- **Neo4j and MongoDB are not supported** by Flyway. Use `databaseMigration no` for these databases.
- **Fake data generation** (available with Liquibase) is not yet implemented for Flyway.

## See Also

- [Flyway official documentation](https://documentation.red-gate.com/flyway)
- [Spring Boot Flyway integration guide](https://docs.spring.io/spring-boot/how-to/data-initialization.html#howto.data-initialization.migration-tool.flyway)
- [JHipster Liquibase documentation](./using-database-migrations.md)
- [Flyway sub-generator README](../generators/flyway/README.md)

