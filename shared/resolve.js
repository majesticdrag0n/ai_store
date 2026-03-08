// Resolve shared module paths — works both locally (../../shared) and in Docker (./shared)
const path = require('path');
const fs = require('fs');

function resolveShared(moduleName) {
    const dockerPath = path.join(__dirname, 'shared', moduleName);
    const localPath = path.join(__dirname, '..', '..', 'shared', moduleName);

    if (fs.existsSync(dockerPath + '.js') || fs.existsSync(dockerPath)) return dockerPath;
    return localPath;
}

module.exports = { resolveShared };
