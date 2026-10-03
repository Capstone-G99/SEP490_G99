import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("master-data", "routes/master-data.tsx"),
  route("supplier-batch", "routes/supplier-batch.tsx"),
  route("instrument-management", "routes/instrument-management.tsx"),
] satisfies RouteConfig;
