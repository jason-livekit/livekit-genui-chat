/**
 * This file is wrapper to make sure dayjs has all the needed plugins enabled. You should only
 * import dayjs from this file not dayjs directly.
 */

/* eslint-disable no-restricted-imports  */
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);
dayjs.extend(relativeTime);

export default dayjs;
