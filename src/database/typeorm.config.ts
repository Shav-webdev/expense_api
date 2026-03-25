import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { join } from 'path';
import { typeOrmEntities } from './database-options';

export function typeOrmConfigFactory(config: ConfigService): TypeOrmModuleOptions {
  const databaseUrl = config.get<string>('DATABASE_URL');
  const synchronize = config.get<string>('NODE_ENV') !== 'production';

  const base: TypeOrmModuleOptions = {
    type: 'postgres',
    entities: typeOrmEntities,
    autoLoadEntities: false,
    synchronize,
    migrations: [join(__dirname, '..', 'migrations', '*.js')],
  };

  if (databaseUrl) {
    return { ...base, url: databaseUrl };
  }

  return {
    ...base,
    host: config.get<string>('DB_HOST', 'localhost'),
    port: parseInt(config.get<string>('DB_PORT', '5432'), 10),
    username: config.get<string>('DB_USER', 'postgres'),
    password: config.get<string>('DB_PASSWORD', 'postgres'),
    database: config.get<string>('DB_NAME', 'expense_api'),
  };
}
