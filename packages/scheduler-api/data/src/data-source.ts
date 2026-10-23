import { DataSource } from 'typeorm';
import { getDataSourceOptions } from './lib/database.config';

/** Data source for the TypeORM CLI, used by the `migration:*` targets of this project. */
export default new DataSource(getDataSourceOptions(process.env));
