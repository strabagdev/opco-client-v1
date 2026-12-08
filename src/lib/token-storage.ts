import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { sameAccessIdentity } from "./session-identity";

export const TOKEN_STORAGE_KEY = "opco.accessToken";
export const REFRESH_TOKEN_STORAGE_KEY = "opco.refreshToken";
export const SESSION_OWNER_KEY_STORAGE_KEY = "opco.sessionOwnerKey";
export const PREFERRED_ORGANIZATION_ID_STORAGE_KEY = "opco.preferredOrganizationId";

type SecureTokenStore = Pick<typeof SecureStore, "deleteItemAsync" | "getItemAsync" | "setItemAsync">;

type WebStorage = Pick<Storage, "getItem" | "removeItem" | "setItem">;

type TokenStorageDependencies = {
  platformOS: typeof Platform.OS;
  secureStore: SecureTokenStore;
  webStorage?: WebStorage | null;
};

export type TokenStorage = {
  clearSession(): Promise<void>;
  deleteAccessToken(): Promise<void>;
  deleteToken(): Promise<void>;
  getAccessToken(): Promise<string | null>;
  getPreferredOrganizationId(): Promise<string | null>;
  getRefreshToken(): Promise<string | null>;
  getSessionOwnerKey(): Promise<string | null>;
  getToken(): Promise<string | null>;
  setAccessToken(token: string): Promise<void>;
  setPreferredOrganizationId(organizationId: string): Promise<void>;
  setRefreshToken(token: string): Promise<void>;
  setSession(tokens: { accessToken: string; refreshToken?: string | null }): Promise<void>;
  setSessionOwnerKey(ownerKey: string): Promise<void>;
  setToken(token: string): Promise<void>;
};

export function createTokenStorage({
  platformOS,
  secureStore,
  webStorage,
}: TokenStorageDependencies): TokenStorage {
  async function writeAccessToken(token: string) {
    const previous = platformOS === "web"
      ? webStorage?.getItem(TOKEN_STORAGE_KEY) ?? null
      : await secureStore.getItemAsync(TOKEN_STORAGE_KEY);
    // Invalidate the old offline binding BEFORE changing credentials. An interrupted
    // owner/context write may leave no prepared session, never B with A's scope.
    if (previous !== token && !sameAccessIdentity(previous, token)) {
      if (platformOS === "web") webStorage?.removeItem(SESSION_OWNER_KEY_STORAGE_KEY);
      else await secureStore.deleteItemAsync(SESSION_OWNER_KEY_STORAGE_KEY);
    }
    if (platformOS === "web") webStorage?.setItem(TOKEN_STORAGE_KEY, token);
    else await secureStore.setItemAsync(TOKEN_STORAGE_KEY, token);
  }

  async function clearCredentials() {
    let failure: unknown;
    // Attempt every removal and observe all writes, even if one fails.
    for (const key of [SESSION_OWNER_KEY_STORAGE_KEY, TOKEN_STORAGE_KEY, REFRESH_TOKEN_STORAGE_KEY]) {
      try {
        if (platformOS === "web") webStorage?.removeItem(key);
        else await secureStore.deleteItemAsync(key);
      } catch (error) { failure ??= error; }
    }
    if (failure) throw failure;
  }

  if (platformOS === "web") {
    return {
      clearSession: clearCredentials,
      async deleteAccessToken() {
        webStorage?.removeItem(TOKEN_STORAGE_KEY);
      },
      async deleteToken() {
        webStorage?.removeItem(TOKEN_STORAGE_KEY);
      },
      async getAccessToken() {
        return webStorage?.getItem(TOKEN_STORAGE_KEY) ?? null;
      },
      async getPreferredOrganizationId() {
        return webStorage?.getItem(PREFERRED_ORGANIZATION_ID_STORAGE_KEY) ?? null;
      },
      async getRefreshToken() {
        return null;
      },
      async getSessionOwnerKey() {
        return webStorage?.getItem(SESSION_OWNER_KEY_STORAGE_KEY) ?? null;
      },
      async getToken() {
        return webStorage?.getItem(TOKEN_STORAGE_KEY) ?? null;
      },
      setAccessToken: writeAccessToken,
      async setPreferredOrganizationId(organizationId: string) {
        webStorage?.setItem(PREFERRED_ORGANIZATION_ID_STORAGE_KEY, organizationId);
      },
      async setRefreshToken() {
        // Web refresh tokens are intentionally held only in the HttpOnly cookie.
        webStorage?.removeItem(REFRESH_TOKEN_STORAGE_KEY);
      },
      async setSession({ accessToken }) {
        await writeAccessToken(accessToken);
        webStorage?.removeItem(REFRESH_TOKEN_STORAGE_KEY);
      },
      async setSessionOwnerKey(ownerKey: string) {
        webStorage?.setItem(SESSION_OWNER_KEY_STORAGE_KEY, ownerKey);
      },
      setToken: writeAccessToken,
    };
  }

  return {
    clearSession: clearCredentials,
    deleteAccessToken() {
      return secureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
    },
    deleteToken() {
      return secureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
    },
    getAccessToken() {
      return secureStore.getItemAsync(TOKEN_STORAGE_KEY);
    },
    getPreferredOrganizationId() {
      return secureStore.getItemAsync(PREFERRED_ORGANIZATION_ID_STORAGE_KEY);
    },
    getRefreshToken() {
      return secureStore.getItemAsync(REFRESH_TOKEN_STORAGE_KEY);
    },
    getSessionOwnerKey() {
      return secureStore.getItemAsync(SESSION_OWNER_KEY_STORAGE_KEY);
    },
    getToken() {
      return secureStore.getItemAsync(TOKEN_STORAGE_KEY);
    },
    setAccessToken: writeAccessToken,
    setPreferredOrganizationId(organizationId: string) {
      return secureStore.setItemAsync(PREFERRED_ORGANIZATION_ID_STORAGE_KEY, organizationId);
    },
    setRefreshToken(token: string) {
      return secureStore.setItemAsync(REFRESH_TOKEN_STORAGE_KEY, token);
    },
    async setSession({ accessToken, refreshToken }) {
      await writeAccessToken(accessToken);

      if (refreshToken) {
        await secureStore.setItemAsync(REFRESH_TOKEN_STORAGE_KEY, refreshToken);
      }
    },
    setSessionOwnerKey(ownerKey: string) {
      return secureStore.setItemAsync(SESSION_OWNER_KEY_STORAGE_KEY, ownerKey);
    },
    setToken: writeAccessToken,
  };
}

const tokenStorage = createTokenStorage({
  platformOS: Platform.OS,
  secureStore: SecureStore,
  webStorage: getBrowserStorage(),
});

export function getToken() {
  return tokenStorage.getToken();
}

export function getAccessToken() {
  return tokenStorage.getAccessToken();
}

export function getPreferredOrganizationId() {
  return tokenStorage.getPreferredOrganizationId();
}

export function getRefreshToken() {
  return tokenStorage.getRefreshToken();
}

export function getSessionOwnerKey() {
  return tokenStorage.getSessionOwnerKey();
}

export function setToken(token: string) {
  return tokenStorage.setToken(token);
}

export function setAccessToken(token: string) {
  return tokenStorage.setAccessToken(token);
}

export function setPreferredOrganizationId(organizationId: string) {
  return tokenStorage.setPreferredOrganizationId(organizationId);
}

export function setRefreshToken(token: string) {
  return tokenStorage.setRefreshToken(token);
}

export function setSessionOwnerKey(ownerKey: string) {
  return tokenStorage.setSessionOwnerKey(ownerKey);
}

export function setSession(tokens: { accessToken: string; refreshToken?: string | null }) {
  return tokenStorage.setSession(tokens);
}

export function deleteToken() {
  return tokenStorage.deleteToken();
}

export function deleteAccessToken() {
  return tokenStorage.deleteAccessToken();
}

export function clearSession() {
  return tokenStorage.clearSession();
}

function getBrowserStorage() {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage ?? null;
}
