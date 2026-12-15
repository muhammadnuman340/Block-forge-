/**
 * Which pointer owns a tray drag.
 *
 * A drag belongs to the finger (or mouse button) that picked the piece up.
 * Without this, a second finger on the screen moved or dropped the piece, and
 * a right click or a second finger on the tray started a new drag mid-drag.
 *
 * activePointerId is null when no touch or mouse drag is running. A keyboard
 * pick-up also leaves it null, and its synthetic pointerup must still drop the
 * piece, so with null every event is accepted as before.
 */

export interface PointerInfo {
  pointerId?: number;
  isPrimary?: boolean;
  button?: number;
}

/** May this pointerdown on a tray piece start a drag? */
export function canStartPointerDrag(e: PointerInfo, activePointerId: number | null): boolean {
  if (activePointerId !== null) return false; // another finger already holds a piece
  if (e.isPrimary === false) return false; // second finger, or a second pen
  if (typeof e.button === 'number' && e.button !== 0) return false; // right or middle mouse button
  return true;
}

/** Should a move, up or cancel event act on the current drag? */
export function isDragPointer(e: PointerInfo, activePointerId: number | null): boolean {
  if (activePointerId === null) return true;
  return e.pointerId === activePointerId;
}

/**
 * Should losing pointer capture cancel the drag? Only when the element we
 * captured to (the tray) loses the finger that holds the piece.
 *
 * Two other lostpointercapture events are normal and must not cancel:
 * - on touch the browser first captures to the touched piece; moving the capture
 *   to the tray makes the piece (or the document, once the piece unmounts) lose it;
 * - capture is released right after a normal pointerup, when the drag has
 *   already ended and activePointerId is null.
 */
export function shouldCancelOnLostCapture(
  e: PointerInfo,
  activePointerId: number | null,
  fromCaptureTarget: boolean,
): boolean {
  return fromCaptureTarget && activePointerId !== null && e.pointerId === activePointerId;
}
