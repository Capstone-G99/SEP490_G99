import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("master-data", "routes/master-data.tsx"),
  route("supplier-batch", "routes/supplier-batch.tsx"),
] satisfies RouteConfig;
