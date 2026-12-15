import 'dotenv/config';

export const config = {
  port: Number(process.env.API_PORT ?? 4000),
  publicBaseUrl: process.env.PUBLIC_BASE_URL ?? 'http://localhost:4000',
  adminToken: process.env.ADMIN_API_TOKEN ?? '',
};
