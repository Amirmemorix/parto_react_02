import { app } from "electron";
import path from "path";
import fs from "fs";
import { PrismaClient } from "@prisma/client";

let prisma = null;

/* ----------------------------- */
/* Helpers */
/* ----------------------------- */

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/* ----------------------------- */
/* Template Database */
/* ----------------------------- */

function getTemplateDbPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "prisma", "template.sqlite");
  }

  return path.join(process.cwd(), "prisma", "template.sqlite");
}

/* ----------------------------- */
/* User Database */
/* ----------------------------- */

export function getDbPath() {
  return path.join(
    app.getPath("userData"),
    "db",
    "rel.sqlite"
  );
}

/* ----------------------------- */
/* Copy Template */
/* ----------------------------- */

function ensureDatabaseExists() {
  const dbPath = getDbPath();

  if (fs.existsSync(dbPath)) {
    return dbPath;
  }

  ensureDir(path.dirname(dbPath));

  const template = getTemplateDbPath();

  if (!fs.existsSync(template)) {
    throw new Error(
      `Template database not found:\n${template}`
    );
  }

  fs.copyFileSync(template, dbPath);

  console.log("Database created from template:");
  console.log(dbPath);

  return dbPath;
}

/* ----------------------------- */
/* Prisma */
/* ----------------------------- */

export async function getPrisma() {
  if (prisma) {
    return prisma;
  }

  const dbPath = ensureDatabaseExists();

  prisma = new PrismaClient({
    datasources: {
      db: {
        url: `file:${dbPath}`
      }
    }
  });

  return prisma;
}