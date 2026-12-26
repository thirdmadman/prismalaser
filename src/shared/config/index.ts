export const INITIAL_PLACEHOLDER_SCHEMA = `
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model User {
  id Int @id @default(autoincrement())
  createdAt DateTime @default(now())
  email String @unique
  name String?
  role Role @default(USER)
  posts Post[]
}

model Post {
  id Int @id @default(autoincrement())
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  published Boolean @default(false)
  title String @db.VarChar(255)
  author User? @relation(fields: [authorId], references: [id])
  authorId Int?
}

enum Role {
  USER
  ADMIN
}
`.trim();

export const THEME_STORAGE_KEY = 'Prismalaser.theme';

export const VIEWPORT_STORAGE_KEY = 'Prismalaser.viewport';

export const defaultSchemaFileName = 'schema.prisma';

// eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
export const isDevEnvironment = process?.env.NODE_ENV === 'development';
