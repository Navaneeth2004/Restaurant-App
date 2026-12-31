'use strict';
/** Where the bundled server lives (inside the installed app, or the repository when developing) and where its data is kept. */
const fs = require('fs');
const path = require('path');

/**
 * Installed: <resources>/server/{node.exe, backend, frontend/build}. Developing: the repository's own folders and the `node` on this computer.
 * @returns { nodeExe, backendDir, serverJs, adminJs, frontendBuild, ready }
 */
function locate({ packaged, resourcesPath, devRoot }) {
  const root = packaged ? path.join(resourcesPath, 'server') : devRoot;
  const backendDir = path.join(root, 'backend');
  const frontendBuild = packaged ? path.join(root, 'frontend', 'build') : path.join(devRoot, 'frontend', 'build');
  const nodeExe = packaged ? path.join(root, 'node.exe') : process.execPath.toLowerCase().includes('electron') ? 'node' : process.execPath;
  const serverJs = path.join(backendDir, 'server.js');
  return {
    nodeExe, backendDir, serverJs, adminJs: path.join(backendDir, 'scripts', 'admin.js'), frontendBuild,
    ready: fs.existsSync(serverJs) && fs.existsSync(path.join(frontendBuild, 'index.html')) && fs.existsSync(path.join(backendDir, 'node_modules', 'express')),
  };
}

/** Everything the server writes lives outside the program folder, so an update or uninstall never touches it. */
function dataPaths(programData = process.env.ProgramData || 'C:\\ProgramData') {
  const root = path.join(programData, 'POS Station');
  return { root, data: path.join(root, 'data'), backups: path.join(root, 'backups'), logs: path.join(root, 'logs'), pid: path.join(root, 'server.pid') };
}

module.exports = { locate, dataPaths };
