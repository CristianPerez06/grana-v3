const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];

config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

// `inlineRem: 16`: measure `rem` like the web's root. NativeWind's default is
// 14px, which made every rem-based text size, spacing and dimension ~12% smaller
// on native than on web with the same classes.
module.exports = withNativeWind(config, { input: './global.css', inlineRem: 16 });
