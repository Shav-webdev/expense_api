import { config } from 'dotenv';
import { existsSync } from 'fs';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from './database/database-options';

config();
if (existsSync('.env.local')) {
  config({ path: '.env.local', override: true });
}

export default new DataSource({
  ...buildDataSourceOptions(),
  migrations: ['dist/migrations/*.js'],
  synchronize: false,
});
