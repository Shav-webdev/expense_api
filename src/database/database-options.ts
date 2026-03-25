import { DataSourceOptions } from 'typeorm';
import { RefreshToken } from '../auth/entities/refresh-token.entity';
import { ExpenseCategory } from '../categories/entities/expense-category.entity';
import { Expense } from '../expenses/entities/expense.entity';
import { User } from '../users/entities/user.entity';

export const typeOrmEntities = [User, ExpenseCategory, Expense, RefreshToken];

/**
 * Options for TypeORM CLI (`src/data-source.ts`) after `dotenv.config()`.
 */
export function buildDataSourceOptions(): DataSourceOptions {
  const databaseUrl = process.env.DATABASE_URL;
  const synchronize = process.env.NODE_ENV !== 'production';

  if (databaseUrl) {
    return {
      type: 'postgres',
      url: databaseUrl,
      entities: typeOrmEntities,
      synchronize,
    };
  }

  return {
    type: 'postgres',
    host: process.env.DB_HOST ?? 'localhost',
    port: parseInt(process.env.DB_PORT ?? '5432', 10),
    username: process.env.DB_USER ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgres',
    database: process.env.DB_NAME ?? 'expense_api',
    entities: typeOrmEntities,
    synchronize,
  };
}
