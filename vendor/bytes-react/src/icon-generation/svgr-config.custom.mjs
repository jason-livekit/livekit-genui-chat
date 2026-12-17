// Generates into a separate folder so custom icons don't mix with integration-logos/central icons.
import baseConfig from './svgr-config.mjs';

export default { ...baseConfig, outDir: './gen/icons/custom' };
