// Use only the current Active firm list from the signed-in context.
// Never reuse a prior selection after logout, expiry or a firm switch.
export function selectFirm(
  activeFirmIds: readonly string[],
  requestedFirmId?: string,
): string | null {
  if (requestedFirmId !== undefined) {
    return requestedFirmId && activeFirmIds.includes(requestedFirmId) ? requestedFirmId : null;
  }
  return activeFirmIds.length === 1 && activeFirmIds[0] ? activeFirmIds[0] : null;
}
