// Form readiness only. The server verifies the link, identity and latest role.
export function isProfileReady(
  fullName: string,
  phone: string,
  acknowledgementRequired: boolean,
  acknowledged: boolean,
): boolean {
  return fullName.trim().length > 0 && phone.trim().length > 0 &&
    (!acknowledgementRequired || acknowledged);
}

