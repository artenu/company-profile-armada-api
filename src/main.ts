import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';

async function bootstrap() {
  const app = configureApp(
    await NestFactory.create<NestExpressApplication>(AppModule),
  );
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}

// No top-level await: cPanel's Node runner loads this file with require(), which can't load a
// module that awaits at the top level.
void bootstrap();
