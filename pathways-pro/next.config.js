const fs = require("fs");
const path = require("path");

// Same switch as lib/demo-access.ts. While it is false, the public demo
// UI modules are replaced and are not part of the client build.
const demoSource = fs.readFileSync(path.join(__dirname, "lib/demo-access.ts"), "utf8");
const demoAccessEnabled = /export const DEMO_ACCESS_ENABLED\s*=\s*true\b/.test(demoSource);

function locked(name) {
  return path.join(__dirname, "components/public-demo", `${name}.locked.tsx`);
}

const LOCKED_MODULES = [
  ["login-entry", locked("login-entry")],
  ["signin-account", locked("signin-account")],
  ["business-accounts", locked("business-accounts")],
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  webpack: (config) => {
    if (!demoAccessEnabled) {
      config.plugins.push({
        apply(compiler) {
          compiler.hooks.normalModuleFactory.tap("LockPublicDemo", (nmf) => {
            nmf.hooks.beforeResolve.tap("LockPublicDemo", (resolveData) => {
              if (!resolveData || resolveData.request.includes(".locked")) return;
              const match = LOCKED_MODULES.find(([name]) =>
                resolveData.request.includes(`public-demo/${name}`),
              );
              if (match) resolveData.request = match[1];
            });
          });
        },
      });
    }
    return config;
  },
};

module.exports = nextConfig;
