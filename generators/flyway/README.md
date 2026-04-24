# Flyway sub-generator

Adds [Flyway](https://documentation.red-gate.com/flyway) database migration support to JHipster Spring Boot applications using SQL databases.

## Overview

Flyway is a database migration tool that uses plain SQL scripts. It is an alternative to the default Liquibase option in JHipster.

**When to use Flyway:**

- You prefer writing plain SQL over XML changelogs (Liquibase)
- Your team is already familiar with Flyway
- You want simpler migration files that are easy to read and version-control

**When to stick with Liquibase:**

- You need database-agnostic changelogs (Liquibase abstracts SQL dialects)
- You need automatic rollback support
- You use the full JHipster Liquibase toolchain (incremental changelogs, fake data, etc.)

## Usage

### During initial generation

When running `jhipster` or `jhipster app`, you will be prompted to choose a database migration tool if you selected a SQL database:

```
? Which *database migration* tool would you like to use?
  ❯ Liquibase (default - XML changelogs, full JHipster support)
    Flyway (SQL migrations, simpler syntax)
    No migration tool
```

### Via CLI option

```bash
jhipster --database-migration flyway
```

### Via JDL

```jdl
application {
  config {
    databaseType sql
    prodDatabaseType postgresql
    databaseMigration flyway
  }
}
```

## Generated structure

```
src/
  main/
    resources/
      db/
        migration/
          V00000000000001__initial_schema.sql   ← users, authorities tables
          V{timestamp}__added_entity_{Name}.sql  ← one file per entity
  test/
    resources/
      config/
        application.yml                          ← Flyway test configuration
gradle/
  flyway.gradle                                  ← Gradle dependencies (if Gradle)
```

## SQL migration naming convention

Flyway uses a versioned naming convention: `V{version}__{description}.sql`

JHipster uses timestamps as version numbers to avoid conflicts when multiple developers add entities simultaneously:

- `V00000000000001__initial_schema.sql` — initial user/authority schema
- `V20240115143022__added_entity_Product.sql` — entity added on 2024-01-15 14:30:22

## Supported databases

| Database | Extra Maven dependency |
|----------|----------------------|
| H2 (test/dev) | included in `flyway-core` |
| PostgreSQL | `flyway-database-postgresql` |
| MySQL | `flyway-mysql` |
| MariaDB | `flyway-mysql` |
| SQL Server | `flyway-sqlserver` |
| Oracle | `flyway-database-oracle` |

## Spring Boot configuration

### Main profile (`application.yml`)

```yaml
spring:
  flyway:
    enabled: true
    locations: classpath:db/migration
    baseline-on-migrate: true
```

### Dev profile (`application-dev.yml`)

```yaml
spring:
  flyway:
    enabled: true
    locations: classpath:db/migration
    clean-disabled: false
```

### Test profile (`src/test/resources/config/application.yml`)

```yaml
spring:
  flyway:
    enabled: true
    locations: classpath:db/migration
    clean-disabled: false
```

## Known limitations

1. **No automatic rollback** — Flyway Community Edition does not support `undo` migrations. To revert a migration, write a new forward migration.
2. **No Neo4j support** — Flyway does not support Neo4j. Use the default `no` migration option for Neo4j.
3. **No MongoDB support** — Flyway SQL does not support MongoDB.
4. **Less JHipster integration** — Some JHipster features like fake data generation (CSV) are only available with Liquibase.

## Customizing

### Adding a custom migration

Create a new SQL file in `src/main/resources/db/migration/` following the versioning convention:

```sql
-- V20240201120000__add_product_category_column.sql
ALTER TABLE product ADD COLUMN category VARCHAR(50);
```

### Changing Flyway properties

Edit `src/main/resources/config/application.yml`:

```yaml
spring:
  flyway:
    locations: classpath:db/migration,classpath:db/seed
    out-of-order: false
    validate-on-migrate: true
```

### Adding seed data (dev profile)

Create a separate migration for development data:

```sql
-- V00000000000100__dev_data.sql
INSERT INTO jhi_authority (name) VALUES ('ROLE_USER'), ('ROLE_ADMIN');
```

