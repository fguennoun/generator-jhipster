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
import { before, describe, expect, it } from 'esmocha';

import Generator from './index.ts';

import { shouldSupportFeatures } from '#test-support';
import { defaultHelpers as helpers, result } from '#testing';

describe('generator - flyway', () => {
  shouldSupportFeatures(Generator);

  describe('with defaults options (postgresql, maven)', () => {
    before(async () => {
      await helpers.runJHipster('flyway').withMockedJHipsterGenerators().withMockedSource().withSharedApplication({}).withJHipsterConfig({
        databaseType: 'sql',
        prodDatabaseType: 'postgresql',
        databaseMigration: 'flyway',
        buildTool: 'maven',
      });
    });

    it('should match files snapshot', () => {
      expect(result.getStateSnapshot()).toMatchSnapshot();
    });

    it('should call source snapshot', () => {
      expect(result.sourceCallsArg).toMatchSnapshot();
    });
  });

  describe('with mysql and gradle', () => {
    before(async () => {
      await helpers.runJHipster('flyway').withMockedJHipsterGenerators().withMockedSource().withSharedApplication({}).withJHipsterConfig({
        databaseType: 'sql',
        prodDatabaseType: 'mysql',
        databaseMigration: 'flyway',
        buildTool: 'gradle',
      });
    });

    it('should match files snapshot', () => {
      expect(result.getStateSnapshot()).toMatchSnapshot();
    });

    it('should call source snapshot', () => {
      expect(result.sourceCallsArg).toMatchSnapshot();
    });
  });
});
