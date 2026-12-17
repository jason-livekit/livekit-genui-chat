// Generates into a separate folder so integration logos don't mix with custom/central icons.
import baseConfig from './svgr-config.mjs';

export default { ...baseConfig, outDir: './gen/icons/integration-logos' };
