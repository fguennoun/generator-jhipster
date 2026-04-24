import type { CommandTypeMap } from '../../lib/command/types.ts';
import type { Application as JavaApplication, Source as JavaSource } from '../java/types.ts';
import type {
  Application as ServerApplication,
  Config as ServerConfig,
  Options as ServerOptions,
  Source as ServerSource,
} from '../server/types.d.ts';

import type command from './command.ts';

type Command = CommandTypeMap<typeof command>;

export type Config = ServerConfig & Command['Config'];

export type Options = ServerOptions & Command['Options'];

export type Source = JavaSource & ServerSource;

export type Application = JavaApplication<any> &
  ServerApplication<any> & {
    databaseMigrationFlyway: boolean;
  };
