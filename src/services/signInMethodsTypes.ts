// M-58.5: the ways into an account. the phone number is always there and always main; Apple and
// Google are shortcuts. TODO(backend): Google link and unlink exist but need a phone-code step that
// isn't designed yet, and Apple has nothing, so this is mock only for now

export type LinkKind = 'apple' | 'google';

export interface LinkedMethod {
  /** the Google account's email; Apple shares none */
  account: string | null;
  /** ISO 8601 */
  linkedAt: string;
  lastUsedAt: string | null;
}

export interface SignInMethods {
  /** E.164 */
  phone: string;
  apple: LinkedMethod | null;
  google: LinkedMethod | null;
}

export interface SignInMethodsApi {
  getMethods(): Promise<SignInMethods>;
  link(kind: LinkKind): Promise<SignInMethods>;
  unlink(kind: LinkKind): Promise<SignInMethods>;
}
