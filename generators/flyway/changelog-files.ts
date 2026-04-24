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
import { asWriteFilesSection } from '../base-application/support/task-type-inference.ts';
import { SERVER_MAIN_RES_DIR } from '../generator-constants.ts';

export const addEntityFiles = asWriteFilesSection<any>({
  dbMigration: [
    {
      path: SERVER_MAIN_RES_DIR,
      templates: [
        {
          file: 'db/migration/added_entity.sql',
          renameTo: (ctx: any) => `db/migration/V${ctx.changelogDate}__added_entity_${ctx.entity.entityTableName}.sql`,
        },
      ],
    },
  ],
});
