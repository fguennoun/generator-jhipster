# Plan d'implémentation : Flyway comme option de migration de base de données

## Contexte

JHipster utilise actuellement **Liquibase** comme seul outil de migration de base de données pour les applications Spring Boot avec SQL. L'objectif est d'ajouter **Flyway** comme deuxième option, tout en conservant Liquibase comme option par défaut.

### Pourquoi Flyway ?

- Flyway est très populaire dans l'écosystème Spring Boot
- Migrations en **SQL pur** (plus simple que le XML Liquibase)
- Support natif Spring Boot via `spring-boot-autoconfigure`
- Nombreux développeurs le préfèrent pour sa lisibilité et sa simplicité

---

## État des lieux du code actuel

### Infrastructure déjà existante

La propriété `databaseMigration` existe déjà dans le code :

| Fichier | Ligne | Contenu |
|---------|-------|---------|
| `generators/spring-boot/command.ts` | 193-205 | Définit `databaseMigration` avec choices: `['liquibase', 'no']` |
| `generators/spring-boot/types.d.ts` | 188-189 | Déclare `databaseMigration: string` et `databaseMigrationLiquibase: boolean` |
| `lib/jhipster/default-application-options.ts` | 206 | Défaut : `'liquibase'` si SQL, sinon `'no'` |
| `generators/spring-boot/generators/bootstrap/generator.ts` | 160 | Compose avec `jhipster:liquibase` si `databaseMigrationLiquibase` |

Il suffit donc d'**ajouter `'flyway'`** comme troisième choix et d'implémenter le générateur.

---

## Architecture cible

```
generators/
  liquibase/          ← existant (ne pas modifier)
  flyway/             ← NOUVEAU
    index.ts
    command.ts
    generator.ts
    generator.spec.ts
    types.d.ts
    support/
      maven-plugin.ts
      prepare-entity.ts
      index.ts
    templates/
      gradle/
        flyway.gradle.ejs
      src/main/resources/db/migration/
        V00000000000001__initial_schema.sql.ejs
      src/test/resources/config/
        application.yml.ejs
```

---

## Phase 1 — Déclaration de l'option Flyway (≈ 1-2h)

### 1.1 `generators/spring-boot/command.ts`

```typescript
// Avant
choices: ['liquibase', 'no'],

// Après
choices: ['liquibase', 'flyway', 'no'],
```

### 1.2 `generators/spring-boot/types.d.ts`

```typescript
// Avant
databaseMigration: string;
databaseMigrationLiquibase: boolean;

// Après
databaseMigration: 'liquibase' | 'flyway' | 'no';
databaseMigrationLiquibase: boolean;
databaseMigrationFlyway: boolean;  // ← ajouter
```

### 1.3 `lib/jhipster/default-application-options.ts`

La valeur par défaut reste `'liquibase'` — **aucun changement nécessaire** :
```typescript
options.databaseMigration ??= options.databaseType === SQL ? 'liquibase' : 'no';
```

### 1.4 `generators/spring-boot/generators/bootstrap/generator.ts`

```typescript
// Après le bloc Liquibase existant
if (application.databaseMigrationFlyway) {
  await this.composeWithJHipster('flyway');
}
```

---

## Phase 2 — Générateur Flyway (≈ 2-3 jours)

### 2.1 `generators/flyway/index.ts`

Point d'entrée du générateur (pattern standard JHipster).

### 2.2 `generators/flyway/command.ts`

Options spécifiques à Flyway (ex: `flywayLocations`, `flywayRepairOnMigrate`).

### 2.3 `generators/flyway/generator.ts`

Logique principale :

```typescript
export default class FlywayGenerator extends BaseApplicationGenerator {
  async composing() {
    await this.composeWithJHipster('spring-boot');
  }

  get writing() {
    return this.asWritingTaskGroup({
      async writingTask({ application }) {
        await this.writeFiles({
          sections: flywayFiles,
          context: application,
        });
      },
    });
  }

  get postWriting() {
    return this.asPostWritingTaskGroup({
      addMavenDependencies({ application, source }) {
        if (application.buildToolMaven) {
          source.addMavenDependency?.([
            { groupId: 'org.flywaydb', artifactId: 'flyway-core' },
            // flyway-mysql, flyway-postgresql selon le prodDatabaseType
          ]);
        }
      },
      addGradleDependencies({ application, source }) {
        if (application.buildToolGradle) {
          source.addGradleDependency?.({ 
            groupId: 'org.flywaydb', 
            artifactId: 'flyway-core',
            scope: 'implementation' 
          });
        }
      },
    });
  }
}
```

---

## Phase 3 — Templates de migration SQL (≈ 1-2 jours)

Contrairement à Liquibase (XML), Flyway utilise du **SQL pur**. Convention de nommage : `V{timestamp}__{description}.sql`.

### 3.1 Schéma initial — `V00000000000001__initial_schema.sql.ejs`

```sql
<%_ if (authenticationType !== 'oauth2') { _%>
CREATE TABLE <%- jhiTablePrefix %>_user (
    id                  <%= user.primaryKey.type === 'Long' ? 'BIGINT' : 'VARCHAR(100)' %> NOT NULL,
    login               VARCHAR(50)  NOT NULL,
    password_hash       VARCHAR(60)  NOT NULL,
    ...
    PRIMARY KEY (id)
);

CREATE TABLE <%- jhiTablePrefix %>_authority (
    name VARCHAR(50) NOT NULL,
    PRIMARY KEY (name)
);

CREATE TABLE <%- jhiTablePrefix %>_user_authority (
    user_id   <%= user.primaryKey.type === 'Long' ? 'BIGINT' : 'VARCHAR(100)' %> NOT NULL,
    authority_name VARCHAR(50) NOT NULL,
    PRIMARY KEY (user_id, authority_name)
);
<%_ } _%>
```

### 3.2 Configuration application.yml test — `src/test/resources/config/application.yml.ejs`

```yaml
spring:
  flyway:
    enabled: true
    locations: classpath:db/migration
    clean-disabled: false  # autoriser clean en test
```

### 3.3 Gradle plugin — `gradle/flyway.gradle.ejs`

```groovy
dependencies {
    implementation "org.flywaydb:flyway-core"
    <%_ if (prodDatabaseType === 'mysql') { _%>
    implementation "org.flywaydb:flyway-mysql"
    <%_ } else if (prodDatabaseType === 'postgresql') { _%>
    implementation "org.flywaydb:flyway-database-postgresql"
    <%_ } else if (prodDatabaseType === 'mssql') { _%>
    implementation "org.flywaydb:flyway-sqlserver"
    <%_ } _%>
}
```

---

## Phase 4 — Dépendances Maven/Gradle (≈ 1h)

### Maven (`pom.xml`)

```xml
<!-- Dépendance principale -->
<dependency>
  <groupId>org.flywaydb</groupId>
  <artifactId>flyway-core</artifactId>
</dependency>

<!-- Dépendance spécifique à la base de données -->
<!-- MySQL -->
<dependency>
  <groupId>org.flywaydb</groupId>
  <artifactId>flyway-mysql</artifactId>
</dependency>

<!-- PostgreSQL (Flyway 10+) -->
<dependency>
  <groupId>org.flywaydb</groupId>
  <artifactId>flyway-database-postgresql</artifactId>
</dependency>

<!-- SQL Server -->
<dependency>
  <groupId>org.flywaydb</groupId>
  <artifactId>flyway-sqlserver</artifactId>
</dependency>
```

---

## Phase 5 — Configuration Spring Boot (≈ 1h)

### `application.yml.ejs` (profil principal)

```yaml
<%_ if (databaseMigrationFlyway) { _%>
spring:
  flyway:
    enabled: true
    locations: classpath:db/migration
    baseline-on-migrate: true
<%_ } _%>
```

### Suppression de la config Liquibase

Quand Flyway est choisi, ne pas générer les beans Liquibase dans `ApplicationProperties.java`.

---

## Phase 6 — Gestion des entités (≈ 3 jours) ⚠️ La plus complexe

C'est la différence majeure avec Liquibase. Pour chaque entité, il faut générer un fichier SQL :

```
db/migration/
  V00000000000001__initial_schema.sql
  V00000000000002__entity_product.sql
  V00000000000003__entity_order.sql
  V00000000000004__entity_order_item.sql
```

### Template d'entité — `V{timestamp}__entity_{name}.sql.ejs`

```sql
CREATE TABLE <%- entityTableName %> (
<%_ fields.forEach(field => { _%>
    <%- field.columnName %> <%- field.columnType %><%_ if (!field.nullable) { _%> NOT NULL<%_ } _%>,
<%_ }); _%>
<%_ relationships.forEach(rel => { _%>
    <%_ if (rel.relationshipManyToOne || (rel.relationshipOneToOne && rel.ownerSide)) { _%>
    <%- rel.columnName %>_id BIGINT,
    <%_ } _%>
<%_ }); _%>
    PRIMARY KEY (id)
);
<%_ relationships.forEach(rel => { _%>
    <%_ if (rel.relationshipManyToOne || (rel.relationshipOneToOne && rel.ownerSide)) { _%>
ALTER TABLE <%- entityTableName %>
    ADD CONSTRAINT fk_<%- entityTableName %>_<%- rel.columnName %>
    FOREIGN KEY (<%- rel.columnName %>_id)
    REFERENCES <%- rel.otherEntityTableName %> (id);
    <%_ } _%>
<%_ }); _%>
```

### Modification de `generators/entity/`

Ajouter la génération des migrations Flyway dans le pipeline d'entité :

```typescript
// Dans generator.ts du générateur entity
if (application.databaseMigrationFlyway) {
  await this.composeWithJHipster('flyway:entity', { context: entity });
}
```

---

## Phase 7 — Tests unitaires (≈ 2 jours)

### `generators/flyway/generator.spec.ts`

```typescript
describe('generator - flyway', () => {
  describe('with default options', () => {
    before(async () => {
      await helpers
        .runJHipster('flyway')
        .withJHipsterConfig({ databaseType: 'sql', databaseMigration: 'flyway' })
        .withMockedGenerators(['jhipster:common', 'jhipster:spring-boot']);
    });

    it('should generate Flyway migration folder', () => {
      expect(runResult.getStateSnapshot()).toMatchSnapshot();
    });

    it('should add flyway-core dependency', () => {
      runResult.assertFileContent('pom.xml', /flyway-core/);
    });

    it('should generate initial schema migration', () => {
      runResult.assertFile('src/main/resources/db/migration/V00000000000001__initial_schema.sql');
    });
  });

  describe('with MySQL', () => {
    it('should add flyway-mysql dependency', () => {
      runResult.assertFileContent('pom.xml', /flyway-mysql/);
    });
  });

  describe('with PostgreSQL', () => {
    it('should add flyway-database-postgresql dependency', () => {
      runResult.assertFileContent('pom.xml', /flyway-database-postgresql/);
    });
  });
});
```

---

## Phase 8 — Prompts interactifs (≈ 1h)

Ajouter Flyway dans les prompts du générateur `server` pour que l'utilisateur puisse choisir :

```typescript
// Dans generators/server/command.ts ou prompts.ts
{
  type: 'list',
  name: 'databaseMigration',
  message: 'Which database migration tool would you like to use?',
  choices: [
    { value: 'liquibase', name: 'Liquibase (default - XML changelogs)' },
    { value: 'flyway',    name: 'Flyway (SQL migrations)' },
    { value: 'no',        name: 'No migration tool' },
  ],
  default: 'liquibase',
  when: answers => answers.databaseType === 'sql',
}
```

---

## Ordre d'implémentation recommandé

| Étape | Durée estimée | Priorité | Statut |
|-------|--------------|---------|--------|
| 1. Ajouter option `flyway` dans `command.ts` et `types.d.ts` | 1h | 🔴 Critique | ✅ Fait |
| 2. Créer `generators/flyway/` minimal (index, command, generator) | 1 jour | 🔴 Critique | ✅ Fait |
| 3. Templates SQL schéma initial (user + authority) | 1 jour | 🔴 Critique | ✅ Fait |
| 4. Dépendances Maven/Gradle selon la DB cible | 2h | 🔴 Critique | ✅ Fait |
| 5. Configuration `application.yml` | 1h | 🔴 Critique | ✅ Fait |
| 6. Intégration bootstrap spring-boot | 2h | 🔴 Critique | ✅ Fait |
| 7. Gestion entités (migrations SQL par entité) | 3 jours | 🟡 Important | ✅ Fait |
| 8. Tests unitaires et snapshots | 2 jours | 🟡 Important | ✅ Fait |
| 9. Prompts interactifs (choix Liquibase/Flyway) | 1h | 🟢 Nice-to-have | ✅ Fait |
| 10. Documentation utilisateur | 1h | 🟢 Nice-to-have | ✅ Fait |

**Total estimé : ≈ 10-12 jours de travail**

---

## Bases de données supportées par Flyway

| Base de données | Artefact Maven supplémentaire |
|----------------|-------------------------------|
| MySQL / MariaDB | `flyway-mysql` |
| PostgreSQL | `flyway-database-postgresql` (Flyway 10+) |
| SQL Server | `flyway-sqlserver` |
| Oracle | `flyway-database-oracle` |
| H2 (test) | Inclus dans `flyway-core` |

---

## Points d'attention

1. **Pas de rollback automatique** : Flyway Community ne supporte pas le rollback (`undo`). C'est une limitation connue.
2. **Numérotation des versions** : utiliser un timestamp (`V20240101120000__...`) plutôt qu'un numéro séquentiel pour éviter les conflits en développement parallèle.
3. **Fake data** : Liquibase génère des CSV de données de test. Avec Flyway, il faudra générer un fichier SQL de données initiales séparé (profil `dev` uniquement).
4. **Neo4j** : Non applicable — Flyway ne supporte pas Neo4j. `databaseMigrationFlyway` sera toujours `false` pour Neo4j.
5. **MongoDB** : Non applicable — Flyway SQL ne supporte pas MongoDB.
6. **Tests d'intégration** : les tests `mvn verify` doivent passer avec Flyway, notamment avec H2 en mode compatibilité.

---

## Références

- [Flyway Documentation](https://documentation.red-gate.com/flyway)
- [Spring Boot + Flyway Guide](https://docs.spring.io/spring-boot/how-to/data-initialization.html#howto.data-initialization.migration-tool.flyway)
- [JHipster Liquibase Generator](../generators/liquibase/) — modèle à suivre
- [JHipster Contributing Guide](../CONTRIBUTING.md)

