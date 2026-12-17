import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Colors,
  Legend,
  LinearScale,
  LogarithmicScale,
  LineController,
  LineElement,
  PointElement,
  TimeScale,
  TimeSeriesScale,
  Tooltip,
} from 'chart.js';
import annotationPlugin from 'chartjs-plugin-annotation';

/**
 * Single registration point for all globally registered Chart.js components and plugins.
 *
 * Every component that creates a chart (via react-chartjs-2 or `new Chart()`) must import this
 * module instead of calling `Chart.register(...)` itself. Chart components are loaded through
 * `next/dynamic`, so per-component registration makes registration order depend on which chunk
 * happens to load first. That is not just a style issue: chartjs-plugin-annotation initializes
 * its per-chart state exclusively in its `beforeInit` hook, so any chart constructed *before*
 * the plugin is globally registered has no state — once a later chunk registers the plugin,
 * every `beforeUpdate`/`beforeEvent` on those pre-existing charts throws
 * "Cannot read properties of undefined (reading 'listened')" /
 * "Cannot set properties of undefined (setting 'annotations')".
 * Centralizing registration guarantees the plugin is registered before any chart is constructed.
 */
Chart.register(
  Colors,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  LogarithmicScale,
  TimeScale,
  TimeSeriesScale,
  LineController,
  LineElement,
  PointElement,
  BarController,
  BarElement,
  annotationPlugin,
);
