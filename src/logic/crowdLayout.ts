/** Above this many players, big screens switch to denser, multi-column layouts. */
const CROWD_SIZE = 10;

export const isCrowd = (count: number): boolean => count > CROWD_SIZE;

/**
 * Class for a big-screen player list. Crowds flow down then across, so ranks
 * read in order and 25 players still fit a TV without scrolling to the podium.
 */
export function crowdList(count: number, normal: string): string {
  return isCrowd(count)
    ? "md:columns-2 lg:columns-3 gap-2 [&>*]:mb-1.5 [&>*]:break-inside-avoid"
    : normal;
}
