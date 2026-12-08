// converts WebAuthn options and results between the backend's JSON and the browser API.
// the backend verifies with SimpleWebAuthn, so results go back in its JSON shape: binary
// fields as base64url, plus clientExtensionResults and authenticatorAttachment.
// the server's options pass through as they are; only the binary fields are decoded

/** Touch ID, Windows Hello or an Android fingerprint on this device */
export async function platformPasskeyAvailable(): Promise<boolean> {
  try {
    return (
      typeof window !== 'undefined' &&
      'PublicKeyCredential' in window &&
      (await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
    );
  } catch {
    return false;
  }
}

function fromBase64Url(value: string): ArrayBuffer {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes.buffer;
}

function toBase64Url(buffer: ArrayBuffer): string {
  let binary = '';
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

interface CredentialDescriptorJson {
  id: string;
  type: 'public-key';
  transports?: string[];
}

/** binary fields are base64url; anything else the server sends is passed on unchanged */
export interface CreationOptionsJson {
  challenge: string;
  rp: { id?: string; name: string };
  user: { id: string; name: string; displayName?: string };
  pubKeyCredParams?: { type: 'public-key'; alg: number }[];
  timeout?: number;
  excludeCredentials?: CredentialDescriptorJson[];
  authenticatorSelection?: AuthenticatorSelectionCriteria;
  attestation?: AttestationConveyancePreference;
  extensions?: Record<string, unknown>;
}

export interface RequestOptionsJson {
  challenge: string;
  rpId?: string;
  timeout?: number;
  allowCredentials?: CredentialDescriptorJson[];
  userVerification?: UserVerificationRequirement;
  extensions?: Record<string, unknown>;
}

const toDescriptor = (item: CredentialDescriptorJson): PublicKeyCredentialDescriptor => ({
  ...item,
  id: fromBase64Url(item.id),
  transports: item.transports as AuthenticatorTransport[] | undefined,
});

/** the passkey the browser made, in the JSON the server verifies. null if dismissed or failed */
export async function createPasskey(options: CreationOptionsJson) {
  const credential = (await navigator.credentials
    .create({
      publicKey: {
        ...options,
        challenge: fromBase64Url(options.challenge),
        user: { ...options.user, displayName: options.user.displayName ?? options.user.name, id: fromBase64Url(options.user.id) },
        pubKeyCredParams: options.pubKeyCredParams ?? [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        excludeCredentials: options.excludeCredentials?.map(toDescriptor),
        authenticatorSelection: { userVerification: 'required', residentKey: 'required', ...options.authenticatorSelection },
      },
    })
    .catch(() => null)) as PublicKeyCredential | null;
  if (!credential) return null;
  const response = credential.response as AuthenticatorAttestationResponse;
  return {
    id: credential.id,
    rawId: toBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment ?? undefined,
    clientExtensionResults: credential.getClientExtensionResults(),
    response: {
      clientDataJSON: toBase64Url(response.clientDataJSON),
      attestationObject: toBase64Url(response.attestationObject),
      transports: typeof response.getTransports === 'function' ? response.getTransports() : undefined,
    },
  };
}

/** the signed check from an existing passkey, in the JSON the server verifies. null if dismissed or no match */
export async function getPasskey(options: RequestOptionsJson) {
  const credential = (await navigator.credentials
    .get({
      publicKey: {
        ...options,
        challenge: fromBase64Url(options.challenge),
        allowCredentials: options.allowCredentials?.map(toDescriptor),
        userVerification: options.userVerification ?? 'required',
      },
    })
    .catch(() => null)) as PublicKeyCredential | null;
  if (!credential) return null;
  const response = credential.response as AuthenticatorAssertionResponse;
  return {
    id: credential.id,
    rawId: toBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment ?? undefined,
    clientExtensionResults: credential.getClientExtensionResults(),
    response: {
      clientDataJSON: toBase64Url(response.clientDataJSON),
      authenticatorData: toBase64Url(response.authenticatorData),
      signature: toBase64Url(response.signature),
      userHandle: response.userHandle ? toBase64Url(response.userHandle) : undefined,
    },
  };
}
