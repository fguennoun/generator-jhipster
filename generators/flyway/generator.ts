/**
 * Copyright 2013-2026 the original author or authors from the JHipster project.
 *
 * This file is part of the JHipster project, see https://www.jhipster.tech/
 * for more information.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
import fs from 'node:fs';

import { mutateData } from '../../lib/utils/object.ts';
import {
  loadRequiredConfigIntoEntity,
  prepareCommonFieldForTemplates,
  prepareEntity,
  prepareEntityPrimaryKeyForTemplates,
} from '../base-application/support/index.ts';
import type { Application as BaseApplicationApplication, Entity as BaseApplicationEntity } from '../base-application/types.ts';
import BaseEntityChangesGenerator from '../base-entity-changes/index.ts';
import type { BaseChangelog } from '../base-entity-changes/types.ts';
import { mutateField as commonMutateField } from '../common/entity.ts';
import { prepareEntity as prepareEntityForServer } from '../java/support/index.ts';
import prepareField from '../liquibase/support/prepare-field.ts';
import { prepareField as prepareServerFieldForTemplates } from '../server/support/index.ts';
import type { Entity as ServerEntity } from '../server/types.ts';

import { addEntityFiles } from './changelog-files.ts';
import { flywayFiles } from './files.ts';
import type { Application, Config, Options, Source } from './types.d.ts';

export default class FlywayGenerator extends BaseEntityChangesGenerator<any, Application, Config, Options, Source> {
  databaseChangelogs: BaseChangelog<any>[] = [];

  async beforeQueue() {
    if (!this.fromBlueprint) {
      await this.composeWithBlueprints();
    }

    if (!this.delegateToBlueprint) {
      await this.dependsOnBootstrap('java');
      await this.dependsOnBootstrap('server');
    }
  }

  override isChangelogNew({ entityName, changelogDate }: { entityName: string; changelogDate: string }): boolean {
    return !fs.existsSync(this.destinationPath(`src/main/resources/db/migration/V${changelogDate}__added_entity_${entityName}.sql`));
  }

  get preparing() {
    return this.asPreparingTaskGroup({
      checkDatabaseCompatibility({ application }) {
        if (!application.databaseTypeSql) {
          throw new Error(`Flyway migration is only supported for SQL databases, got: ${application.databaseType}`);
        }
      },
    });
  }

  get [BaseEntityChangesGenerator.PREPARING]() {
    return this.delegateTasksToBlueprint(() => this.preparing);
  }

  get default() {
    return this.asDefaultTaskGroup({
      async calculateChangelogs({ application, entities, entityChanges }) {
        if (!application.databaseTypeSql || !entityChanges) return;

        for (const databaseChangelog of entityChanges) {
          if (!databaseChangelog.newEntity) {
            const entity = databaseChangelog.previousEntity!;
            loadRequiredConfigIntoEntity(
              entity as unknown as ServerEntity,
              this.jhipsterConfigWithDefaults as BaseApplicationApplication<BaseApplicationEntity>,
            );
            prepareEntity(entity as unknown as any, this);
            prepareEntityForServer(entity, application as any);
            if (!entity.embedded && !entity.primaryKey) {
              prepareEntityPrimaryKeyForTemplates.call(this, { entity: entity as unknown as any, application });
            }
            for (const field of entity.fields ?? []) {
              prepareCommonFieldForTemplates(entity, field, this);
              mutateData(field as unknown as any, commonMutateField);
              prepareServerFieldForTemplates(application as any, entity as unknown as ServerEntity, field, this);
              prepareField(application as any, field);
            }
          }
        }

        const entitiesToWrite =
          this.options.entities ?? entities.filter(entity => !entity.builtIn && !entity.skipServer).map(entity => entity.name);
        const changes = entityChanges.filter(
          databaseChangelog => entitiesToWrite.length === 0 || entitiesToWrite.includes(databaseChangelog.entityName),
        );

        for (const databaseChangelog of changes) {
          if (databaseChangelog.newEntity) {
            if (!databaseChangelog.changelogDate) {
              databaseChangelog.changelogDate = this.nextTimestamp();
            }
            const entity = databaseChangelog.entity;
            if (!entity.skipServer) {
              if (!databaseChangelog.changelogData) {
                databaseChangelog.changelogData = {} as any;
              }
              databaseChangelog.changelogData!.allFields = entity.fields?.filter((f: any) => !f.transient) ?? [];
              databaseChangelog.changelogData!.fields = databaseChangelog.changelogData!.allFields;
              databaseChangelog.changelogData!.relationships = entity.relationships ?? [];
              this.databaseChangelogs.push(databaseChangelog);
            }
          }
        }
      },
    });
  }

  get [BaseEntityChangesGenerator.DEFAULT]() {
    return this.delegateTasksToBlueprint(() => this.default);
  }

  get writing() {
    return this.asWritingTaskGroup({
      async writing({ application }) {
        await this.writeFiles({
          sections: flywayFiles,
          context: application,
        });
      },
    });
  }

  get [BaseEntityChangesGenerator.WRITING]() {
    return this.delegateTasksToBlueprint(() => this.writing);
  }

  get writingEntities() {
    return this.asWritingEntitiesTaskGroup({
      async writeChangelogs() {
        await Promise.all(
          this.databaseChangelogs.map(databaseChangelog =>
            this.writeFiles({
              sections: addEntityFiles,
              context: {
                changelogDate: databaseChangelog.changelogDate,
                entity: databaseChangelog.entity,
                fields: databaseChangelog.changelogData?.fields ?? [],
                relationships: databaseChangelog.changelogData?.relationships ?? [],
              },
            }),
          ),
        );
      },
    });
  }

  get [BaseEntityChangesGenerator.WRITING_ENTITIES]() {
    return this.delegateTasksToBlueprint(() => this.writingEntities);
  }

  get postWriting() {
    return this.asPostWritingTaskGroup({
      customizeSpringLogs({ source }) {
        source.addMainLog?.({ name: 'org.flywaydb', level: 'WARN' });
        source.addTestLog?.({ name: 'org.flywaydb', level: 'WARN' });
      },

      addMavenDependencies({ application, source }) {
        if (!application.buildToolMaven) return;

        const dependencies: { groupId: string; artifactId: string }[] = [{ groupId: 'org.flywaydb', artifactId: 'flyway-core' }];

        if (application.prodDatabaseTypeMysql || application.prodDatabaseTypeMariadb) {
          dependencies.push({ groupId: 'org.flywaydb', artifactId: 'flyway-mysql' });
        } else if (application.prodDatabaseTypeMssql) {
          dependencies.push({ groupId: 'org.flywaydb', artifactId: 'flyway-sqlserver' });
        } else if ((application as any).prodDatabaseTypePostgresql) {
          dependencies.push({ groupId: 'org.flywaydb', artifactId: 'flyway-database-postgresql' });
        } else if ((application as any).prodDatabaseTypeOracle) {
          dependencies.push({ groupId: 'org.flywaydb', artifactId: 'flyway-database-oracle' });
        }

        source.addMavenDependency?.(dependencies);
      },

      addGradleDependencies({ application, source }) {
        if (!application.buildToolGradle) return;

        source.applyFromGradle?.({ script: 'gradle/flyway.gradle' });
      },
    });
  }

  get [BaseEntityChangesGenerator.POST_WRITING]() {
    return this.delegateTasksToBlueprint(() => this.postWriting);
  }
}
