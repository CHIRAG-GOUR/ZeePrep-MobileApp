// Metro bundles the mobile app only; the website lives in web/ with its own toolchain.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const webDir = path.resolve(__dirname, "web").split(path.sep).map(escapeRegExp).join("[\\\\/]");
config.resolver.blockList = [new RegExp(`^${webDir}[\\\\/].*`)];

module.exports = config;
