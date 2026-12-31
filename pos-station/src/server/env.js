'use strict';
/** The settings the bundled server starts with. They go straight into its environment, so no .env file is needed on the restaurant PC. */

function buildEnv({ port, dataDir, backupDir, copyDir, backupHour = 3, publicUrl = '' }, base = process.env) {
  const env = { ...base };
  delete env.ELECTRON_RUN_AS_NODE;
  for (const key of Object.keys(env)) if (/^(SMTP_|MAIL_|CORS_|BACKUP_|HELPER_|PUBLIC_|DEPLOYMENT$|DATA_DIR$|PORT$)/.test(key)) delete env[key];
  Object.assign(env, {
    NODE_ENV: 'production', DEPLOYMENT: 'local', PORT: String(port), DATA_DIR: dataDir,
    COOKIE_SECURE: 'false',            // the restaurant's own network is plain http
    ALLOW_REGISTRATION: 'false',       // the owner is made by this app, nobody signs up from the network
    ENFORCE_TRIAL: 'false', BACKUP_AUTO: 'true', BACKUP_DIR: backupDir, BACKUP_HOUR: String(backupHour),
  });
  if (copyDir) env.BACKUP_COPY_DIR = copyDir;
  if (publicUrl) env.PUBLIC_URL = publicUrl;
  return env;
}

const validPort = (value) => {
  const n = Number(value);
  return Number.isInteger(n) && (n === 80 || (n >= 1024 && n <= 65535)) ? n : null;   // 80 is the web's usual port: an address with no number at the end
};

module.exports = { buildEnv, validPort };
