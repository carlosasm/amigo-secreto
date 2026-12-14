export default {
  forbidden: [
    {
      name: "client-no-node-core",
      severity: "error",
      from: { path: "^src/client" },
      to: { dependencyTypes: ["core"] },
    },
    { name: "no-cycles", severity: "error", from: {}, to: { circular: true } },
    {
      name: "no-unresolved",
      severity: "error",
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: "client-boundary",
      severity: "error",
      from: { path: "^src/client" },
      to: { path: "^src/server|^node:", dependencyTypes: ["local", "core"] },
    },
    {
      name: "server-boundary",
      severity: "error",
      from: { path: "^src/server" },
      to: { path: "^src/client|node_modules/react(-dom)?/" },
    },
    {
      name: "contracts-boundary",
      severity: "error",
      from: { path: "^src/contracts" },
      to: { path: "^src/(client|server)|node_modules/(react|fastify|pg)/" },
    },
    {
      name: "domain-boundary",
      severity: "error",
      from: { path: "^src/server/modules/[^/]+/domain\\.ts$" },
      to: {
        path: "^src/client|^src/server/app|node_modules/(fastify|@fastify|react|pg)/",
      },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsConfig: { fileName: "tsconfig.json" },
    tsPreCompilationDeps: true,
  },
};
