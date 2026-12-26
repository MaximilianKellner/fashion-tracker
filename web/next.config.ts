import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { NextConfig } from "next";
import { PHASE_PRODUCTION_SERVER } from "next/constants";

const repoRoot = path.join(__dirname, "..");

// Einstellungen (STORAGE, DATA_DIR, ...) aus .env im Code-Repo laden, siehe .env.example und scripts/lib/config.mjs.
// Werte aus der Umgebung (z. B. vom NixOS-Modul) haben Vorrang. Läuft bei `next dev`, `next build` und `next start`.
process.env.CODE_DIR ??= repoRoot;
const envFile = path.join(repoRoot, ".env");
if (fs.existsSync(envFile)) {
  const before = { ...process.env };
  process.loadEnvFile(envFile);
  Object.assign(process.env, before);
}

// Alle IPv4-Adressen dieses PCs, damit das Handy im WLAN (http://<PC-IP>:3000) den Dev-Server nutzen darf
const lanAddresses = Object.values(os.networkInterfaces())
  .flat()
  .filter((a) => a && a.family === "IPv4" && !a.internal)
  .map((a) => a!.address);

/**
 * Version dieses Builds (Git-Commit des Code-Checkouts). Wird beim Bauen fest in Server- und Browser-Code geschrieben;
 * der Browser vergleicht sie mit /api/version und bietet nach einem Update das Neuladen an (components/update-notice.tsx).
 * Ohne Git (z.B. Nix-Paket-Build) bleibt sie leer und der Hinweis aus.
 */
function appVersion(): string {
  try {
    return execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: repoRoot, encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

const nextConfig: NextConfig = {
  env: { APP_VERSION: appVersion() },
  // scripts/lib liegt außerhalb von web/ und muss für Turbopack auflösbar sein
  turbopack: { root: repoRoot },
  allowedDevOrigins: lanAddresses,
  // Unten links verdeckt das Symbol sonst die mobile Navigationsleiste
  devIndicators: { position: "top-right" },
  experimental: {
    // `next dev`/`next build` erinnern an Sicherheitsupdates; `npx next upgrade --agent` übernimmt diese Policy
    agentUpgrade: "security",
    // Eben besuchte Seiten 30 s im Browser behalten: Zurückwechseln zeigt sie sofort. Speichern leert diesen Cache
    // (revalidatePath in app/actions.ts).
    staleTimes: { dynamic: 30 },
    serverActions: {
      // Handy-Fotos werden im Browser auf 2048px verkleinert, mehrere pro Teil passen so locker rein
      bodySizeLimit: "25mb",
    },
  },
};

/** Build-Ordner, aus dem `next start` läuft. Der Home-PC baut abwechselnd in .next und .next-alt (scripts/prepare-server.mjs). */
function activeDistDir(): string | undefined {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, ".build-state.json"), "utf8")).active;
  } catch {
    return undefined;
  }
}

export default function config(phase: string): NextConfig {
  // Beim Bauen gibt prepare-server.mjs den Ordner vor, beim Start gilt der zuletzt erfolgreich gebaute
  const distDir = process.env.NEXT_DIST_DIR || (phase === PHASE_PRODUCTION_SERVER ? activeDistDir() : undefined) || ".next";
  return { ...nextConfig, distDir };
}
