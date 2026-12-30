export interface LoginDto {
  email: string;
  password: string;
}

export function validateLoginDto(
  input: unknown,
): input is LoginDto {
  if (
    typeof input !== 'object' ||
    input === null ||
    Array.isArray(input)
  ) {
    return false;
  }

  return (
    Object.keys(input).length === 2 &&
    'email' in input && Object.hasOwn(input, 'email') &&
    'password' in input && Object.hasOwn(input, 'password') &&
    typeof input.email === 'string' &&
    /^[^\s@]+@[^\s@]+$/u.test(input.email.trim()) &&
    typeof input.password === 'string' &&
    input.password.length > 0 &&
    // Unpaired surrogates would be silently replaced on conversion to UTF-8.
    !/\p{Surrogate}/u.test(input.password)
  );
}
