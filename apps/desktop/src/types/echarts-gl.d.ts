/**
 * `echarts-gl` ships no TypeScript declarations.
 *
 * Importing it registers the 3D series (scatter3D, bar3D, surface) and the
 * `grid3D` component on the shared ECharts registry; options are assembled as
 * plain objects in `chart-3d-options.ts`.
 */
declare module "echarts-gl"
