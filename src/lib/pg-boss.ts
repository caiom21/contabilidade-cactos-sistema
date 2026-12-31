import { PgBoss } from 'pg-boss';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not defined in environment variables');
}

// Inicializa o pg-boss
const boss = new PgBoss(connectionString);

boss.on('error', (error: Error) => console.error(error));

export const initPgBoss = async () => {
  await boss.start();
  console.log('Pg-boss started');
  return boss;
};

export default boss;
