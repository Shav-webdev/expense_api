import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { resolveListenPort } from './listen-port';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const logger = app.get(Logger);
  app.useLogger(logger);

  const corsOrigins = (process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  app.enableCors({
    origin: corsOrigins.length ? corsOrigins : true,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  const port = resolveListenPort();
  if (process.env.NODE_ENV !== 'production' && process.env.PORT === '3000' && port === 3001) {
    logger.warn(
      'PORT=3000 would clash with Next.js on 3000; API and Swagger are on 3001. Set API_ALLOW_PORT_3000=true to force 3000.',
    );
  }

  const localBase = `http://localhost:${port}`;
  const loopbackBase = `http://127.0.0.1:${port}`;
  const publicBase = process.env.API_PUBLIC_URL?.replace(/\/$/, '');

  const swaggerBuilder = new DocumentBuilder()
    .setTitle('Expense API')
    .setDescription(
      'Expense tracking backend — auth, categories, expenses, summaries. Swagger is served at /api on the same port as the API.',
    )
    .setVersion('1.0')
    .addServer(loopbackBase, 'Local (listen port)')
    .addServer(localBase, 'Local (localhost)');

  if (publicBase) {
    swaggerBuilder.addServer(publicBase, 'API_PUBLIC_URL (tunnel / LAN)');
  }

  const swaggerConfig = swaggerBuilder
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'access-token')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api', app, document);

  await app.listen(port);

  const frontendEnvBase = publicBase ?? localBase;
  logger.log(`HTTP server listening on port ${port}`);
  logger.log(`API base for frontend: ${frontendEnvBase}`);
  logger.log(`Set in Next.js (example): NEXT_PUBLIC_API_URL=${frontendEnvBase}`);
  logger.log(`Also reachable: ${loopbackBase} | ${localBase}`);
  logger.log(`Swagger UI: ${frontendEnvBase}/api`);
  logger.log(`Health check: ${frontendEnvBase}/health`);
}
void bootstrap();
