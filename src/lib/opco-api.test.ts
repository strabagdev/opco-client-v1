import { comparisonFingerprint } from "./search-comparison";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AUTH_REFRESH_TIMEOUT_MS, createOpcoApi, OpcoApiError, OpcoNetworkError, parseApiEnvelope, parseServerTimingHeader } from "./opco-api";
import { buildStateUpdateLatestRows } from "../renderers/workflows/state-update/state-update-workflow-logic";
import { appViewsFixture, entityRecordFixture } from "../test/fixtures";

const meFixture = {
  app: {
    id: "app_1",
    name: "Materiales App",
    slug: "materiales-app",
  },
  user: {
    email: "user@example.com",
    id: "user_1",
    name: null,
  },
};

afterEach(() => {
  vi.useRealTimers();
});

describe("parseApiEnvelope", () => {
  it("returns success data", () => {
    expect(parseApiEnvelope({ ok: true, data: { value: 1 } })).toEqual({ value: 1 });
  });

  it("throws structured Opco errors", () => {
    expect(() =>
      parseApiEnvelope(
        {
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Credenciales invalidas.",
          },
          ok: false,
        },
        401,
      ),
    ).toThrow(OpcoApiError);
  });
});

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

function createSessionTokenStore(refreshToken: string | null) {
  return {
    clearSession: vi.fn(async () => undefined),
    getRefreshToken: vi.fn(async () => refreshToken),
    setSession: vi.fn(async () => undefined),
  };
}

describe("createOpcoApi", () => {
  it("logs in neutrally without sending a clientId", async () => {
    const requests: RequestInit[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (_url, init) => {
        requests.push(init ?? {});

        return new Response(
          JSON.stringify({
            data: {
              accessToken: "token_123",
              expiresIn: 3600,
              tokenType: "Bearer",
            },
            ok: true,
          }),
          { status: 200 },
        );
      },
    });

    await api.login("user@example.com", "secret");

    expect(JSON.parse(String(requests[0].body))).toEqual({
      email: "user@example.com",
      password: "secret",
    });
  });

  it("sends a remembered organization as a server-revalidated login preference", async () => {
    const requests: RequestInit[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (_url, init) => {
        requests.push(init ?? {});

        return jsonResponse({
          data: {
            challenge: "challenge_123",
            expiresIn: 300,
            organizations: [
              { organization: { name: "Empresa A" }, selectionId: "selection_1" },
            ],
            preferredSelectionId: "selection_1",
            status: "selection_required",
          },
          ok: true,
        });
      },
    });

    await expect(api.login("user@example.com", "secret", {
      preferredOrganizationId: "org_1",
    })).resolves.toMatchObject({
      status: "selection_required",
    });

    expect(JSON.parse(String(requests[0].body))).toEqual({
      email: "user@example.com",
      password: "secret",
      preferredOrganizationId: "org_1",
    });
  });

  it("completes organization selection without resending the password", async () => {
    const requests: RequestInit[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (_url, init) => {
        requests.push(init ?? {});

        return jsonResponse({
          data: {
            accessToken: "access-token",
            expiresIn: 3600,
            tokenType: "Bearer",
          },
          ok: true,
        });
      },
      platformOS: "web",
    });

    await api.completeLoginSelection({
      challenge: "challenge_123",
      selectionId: "selection_1",
    });

    expect(requests[0].credentials).toBe("include");
    expect(JSON.parse(String(requests[0].body))).toEqual({
      challenge: "challenge_123",
      selectionId: "selection_1",
    });
  });

  it("includes credentials for web login without requiring a refresh token in JSON", async () => {
    const requests: RequestInit[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (_url, init) => {
        requests.push(init ?? {});

        return jsonResponse({
          data: {
            accessToken: "access-token",
            expiresIn: 3600,
            tokenType: "Bearer",
          },
          ok: true,
        });
      },
      platformOS: "web",
    });

    await expect(api.login("user@example.com", "secret")).resolves.toMatchObject({
      accessToken: "access-token",
    });
    expect(requests[0].credentials).toBe("include");
  });

  it("sends native platform headers and stores rotated tokens on refresh", async () => {
    const requests: RequestInit[] = [];
    const store = createSessionTokenStore("refresh-token-1");
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (_url, init) => {
        requests.push(init ?? {});

        return jsonResponse({
          data: {
            accessToken: "access-token-2",
            expiresIn: 3600,
            refreshToken: "refresh-token-2",
            tokenType: "Bearer",
          },
          ok: true,
        });
      },
      platformOS: "ios",
      tokenStore: store,
    });

    await api.refreshSession();

    expect(requests[0].headers).toMatchObject({ "X-Opco-Client-Platform": "native" });
    expect(JSON.parse(String(requests[0].body))).toEqual({ refreshToken: "refresh-token-1" });
    expect(store.setSession).toHaveBeenCalledWith({
      accessToken: "access-token-2",
      expiresIn: 3600,
      refreshToken: "refresh-token-2",
      tokenType: "Bearer",
    });
  });

  it("logs out on web with credentials and no refresh token body", async () => {
    const requests: RequestInit[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (_url, init) => {
        requests.push(init ?? {});

        return jsonResponse({
          data: null,
          ok: true,
        });
      },
      platformOS: "web",
    });

    await api.logout("refresh-token-that-should-stay-out-of-js");

    expect(requests[0].credentials).toBe("include");
    expect(requests[0].body).toBeUndefined();
  });

  it("logs out on native with the refresh token body", async () => {
    const requests: RequestInit[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (_url, init) => {
        requests.push(init ?? {});

        return jsonResponse({
          data: null,
          ok: true,
        });
      },
      platformOS: "android",
    });

    await api.logout("refresh-token-1");

    expect(requests[0].headers).toMatchObject({ "X-Opco-Client-Platform": "native" });
    expect(JSON.parse(String(requests[0].body))).toEqual({ refreshToken: "refresh-token-1" });
  });

  it("refreshes once and retries an expired authenticated request with the new access token", async () => {
    const requests: { authorization: string | null; path: string }[] = [];
    const store = createSessionTokenStore("refresh-token-1");
    const diagnostics = vi.fn();
    const onSessionInvalid = vi.fn();
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url, init) => {
        const path = new URL(String(url)).pathname;
        const headers = new Headers(init?.headers);
        requests.push({ authorization: headers.get("authorization"), path });

        if (path === "/api/v1/me" && requests.length === 1) {
          return jsonResponse(
            {
              error: {
                code: "TOKEN_EXPIRED",
                message: "Token expirado.",
              },
              ok: false,
            },
            401,
          );
        }

        if (path === "/api/v1/auth/refresh") {
          return jsonResponse({
            data: {
              accessToken: "fresh-token",
              expiresIn: 3600,
              refreshToken: "refresh-token-2",
              tokenType: "Bearer",
            },
            ok: true,
          });
        }

        return jsonResponse({
          data: meFixture,
          ok: true,
        });
      },
      onRequestDiagnostics: diagnostics,
      onSessionInvalid,
      platformOS: "android",
      tokenStore: store,
    });

    await expect(api.getMe("expired-token")).resolves.toEqual(meFixture);

    expect(requests.map((request) => request.path)).toEqual([
      "/api/v1/me",
      "/api/v1/auth/refresh",
      "/api/v1/me",
    ]);
    expect(requests[0].authorization).toBe("Bearer expired-token");
    expect(requests[2].authorization).toBe("Bearer fresh-token");
    expect(store.clearSession).not.toHaveBeenCalled();
    expect(onSessionInvalid).not.toHaveBeenCalled();
    expect(diagnostics).toHaveBeenCalledWith(expect.objectContaining({
      diagnosticOperation: "AUTH_REFRESH",
      errorCode: null,
      httpStatus: 200,
      pathTemplate: "/api/v1/auth/refresh",
    }));
  });

  it("correlates AUTH_REFRESH with the original syncRunId and uses the auth timeout", async () => {
    const diagnostics = vi.fn();
    let refreshSignal: AbortSignal | null = null;
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url, init) => {
        const path = new URL(String(url)).pathname;

        if (path === "/api/v1/auth/refresh") {
          refreshSignal = init?.signal as AbortSignal;
          return jsonResponse({
            data: {
              accessToken: "fresh-token",
              expiresIn: 3600,
              refreshToken: "refresh-token-2",
              tokenType: "Bearer",
            },
            ok: true,
          });
        }

        if (path === "/api/v1/contracts/contract_1/views/view_1/workflow/state-update") {
          const authorization = new Headers(init?.headers).get("authorization");

          if (authorization === "Bearer expired-token") {
            return jsonResponse(
              {
                error: {
                  code: "TOKEN_EXPIRED",
                  message: "Token expirado.",
                },
                ok: false,
              },
              401,
            );
          }
        }

        return jsonResponse({ data: { results: [] }, ok: true });
      },
      onRequestDiagnostics: diagnostics,
      platformOS: "ios",
      tokenStore: createSessionTokenStore("refresh-token-1"),
    });

    await api.saveStateUpdateWorkflow("expired-token", "contract_1", "view_1", {
      clientRequestId: "client_request_1",
      stateValues: [],
      subjectRecordId: "subject_1",
    }, { diagnosticSyncRunId: "sync_reconnect_1" });

    expect(refreshSignal).toBeTruthy();
    expect(diagnostics).toHaveBeenCalledWith(expect.objectContaining({
      diagnosticOperation: "AUTH_REFRESH",
      diagnosticSyncRunId: "sync_reconnect_1",
      pathTemplate: "/api/v1/auth/refresh",
      timeoutMs: AUTH_REFRESH_TIMEOUT_MS,
    }));
  });

  it("does not clear the local session when refresh times out", async () => {
    vi.useFakeTimers();
    const store = createSessionTokenStore("refresh-token-1");
    const diagnostics = vi.fn();
    const onSessionInvalid = vi.fn();
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(Object.assign(new Error("Aborted"), { name: "AbortError" }));
          });
        }),
      onRequestDiagnostics: diagnostics,
      onSessionInvalid,
      platformOS: "ios",
      tokenStore: store,
    });

    const request = api.refreshSession({ diagnosticSyncRunId: "sync_refresh_timeout" });
    const expectation = expect(request).rejects.toBeInstanceOf(OpcoNetworkError);

    await vi.advanceTimersByTimeAsync(AUTH_REFRESH_TIMEOUT_MS);
    await expectation;

    expect(store.clearSession).not.toHaveBeenCalled();
    expect(onSessionInvalid).not.toHaveBeenCalled();
    expect(diagnostics).toHaveBeenCalledWith(expect.objectContaining({
      abortControllerTriggered: true,
      diagnosticOperation: "AUTH_REFRESH",
      diagnosticSyncRunId: "sync_refresh_timeout",
      pathTemplate: "/api/v1/auth/refresh",
      timeoutMs: AUTH_REFRESH_TIMEOUT_MS,
    }));
  });

  it("does not refresh forever when the retried request still returns 401", async () => {
    const paths: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        const path = new URL(String(url)).pathname;
        paths.push(path);

        if (path === "/api/v1/auth/refresh") {
          return jsonResponse({
            data: {
              accessToken: "fresh-token",
              expiresIn: 3600,
              refreshToken: "refresh-token-2",
              tokenType: "Bearer",
            },
            ok: true,
          });
        }

        return jsonResponse(
          {
            error: {
              code: "TOKEN_EXPIRED",
              message: "Token expirado.",
            },
            ok: false,
          },
          401,
        );
      },
      platformOS: "ios",
      tokenStore: createSessionTokenStore("refresh-token-1"),
    });

    await expect(api.getMe("expired-token")).rejects.toMatchObject({ code: "TOKEN_EXPIRED" });

    expect(paths).toEqual(["/api/v1/me", "/api/v1/auth/refresh", "/api/v1/me"]);
  });

  it("shares one refresh across concurrent expired requests", async () => {
    const paths: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        const path = new URL(String(url)).pathname;
        paths.push(path);

        if (path === "/api/v1/auth/refresh") {
          await new Promise((resolve) => setTimeout(resolve, 1));

          return jsonResponse({
            data: {
              accessToken: "fresh-token",
              expiresIn: 3600,
              refreshToken: "refresh-token-2",
              tokenType: "Bearer",
            },
            ok: true,
          });
        }

        const meCalls = paths.filter((requestPath) => requestPath === "/api/v1/me").length;

        if (meCalls <= 5) {
          return jsonResponse(
            {
              error: {
                code: "TOKEN_EXPIRED",
                message: "Token expirado.",
              },
              ok: false,
            },
            401,
          );
        }

        return jsonResponse({
          data: meFixture,
          ok: true,
        });
      },
      platformOS: "ios",
      tokenStore: createSessionTokenStore("refresh-token-1"),
    });

    await Promise.all([
      api.getMe("expired-token"),
      api.getMe("expired-token"),
      api.getMe("expired-token"),
      api.getMe("expired-token"),
      api.getMe("expired-token"),
    ]);

    expect(paths.filter((path) => path === "/api/v1/auth/refresh")).toHaveLength(1);
  });

  it("clears the local session when refresh is revoked", async () => {
    const store = createSessionTokenStore("refresh-token-1");
    const onSessionInvalid = vi.fn();
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        const path = new URL(String(url)).pathname;

        if (path === "/api/v1/auth/refresh") {
          return jsonResponse(
            {
              error: {
                code: "REFRESH_TOKEN_REVOKED",
                message: "Sesion revocada.",
              },
              ok: false,
            },
            401,
          );
        }

        return jsonResponse(
          {
            error: {
              code: "TOKEN_EXPIRED",
              message: "Token expirado.",
            },
            ok: false,
          },
          401,
        );
      },
      onSessionInvalid,
      platformOS: "ios",
      tokenStore: store,
    });

    await expect(api.getMe("expired-token")).rejects.toMatchObject({ code: "REFRESH_TOKEN_REVOKED" });

    expect(store.clearSession).toHaveBeenCalledOnce();
    expect(onSessionInvalid).toHaveBeenCalledWith(expect.objectContaining({
      errorCode: "REFRESH_TOKEN_REVOKED",
      requestId: expect.stringMatching(/^opco_diag_/),
      reason: "refresh_invalid",
      source: "AUTH_REFRESH",
    }));
  });

  it("clears the local session only for a confirmed invalid access token", async () => {
    const store = createSessionTokenStore("refresh-token-1");
    const onSessionInvalid = vi.fn();
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () => jsonResponse(
        {
          error: {
            code: "TOKEN_INVALID",
            message: "Token invalido.",
          },
          ok: false,
        },
        401,
      ),
      onSessionInvalid,
      platformOS: "ios",
      tokenStore: store,
    });

    await expect(api.getMe("invalid-token")).rejects.toMatchObject({ code: "TOKEN_INVALID", status: 401 });
    expect(store.clearSession).toHaveBeenCalledOnce();
    expect(onSessionInvalid).toHaveBeenCalledWith(expect.objectContaining({
      errorCode: "TOKEN_INVALID",
      requestId: expect.stringMatching(/^opco_diag_/),
      reason: "token_invalid",
      source: "AUTHENTICATED_REQUEST",
    }));
  });

  it("does not clear the local session when refresh fails because of network", async () => {
    const store = createSessionTokenStore("refresh-token-1");
    const onSessionInvalid = vi.fn();
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        const path = new URL(String(url)).pathname;

        if (path === "/api/v1/auth/refresh") {
          throw new Error("offline");
        }

        return jsonResponse(
          {
            error: {
              code: "TOKEN_EXPIRED",
              message: "Token expirado.",
            },
            ok: false,
          },
          401,
        );
      },
      onSessionInvalid,
      platformOS: "ios",
      tokenStore: store,
    });

    await expect(api.getMe("expired-token")).rejects.toBeInstanceOf(OpcoNetworkError);
    expect(store.clearSession).not.toHaveBeenCalled();
    expect(onSessionInvalid).not.toHaveBeenCalled();
  });

  it("does not clear the local session when refresh returns a temporary server error", async () => {
    const store = createSessionTokenStore("refresh-token-1");
    const onSessionInvalid = vi.fn();
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        const path = new URL(String(url)).pathname;

        if (path === "/api/v1/auth/refresh") {
          return jsonResponse(
            {
              error: {
                code: "DB_UNAVAILABLE",
                message: "Base de datos no disponible.",
              },
              ok: false,
            },
            503,
          );
        }

        return jsonResponse(
          {
            error: {
              code: "TOKEN_EXPIRED",
              message: "Token expirado.",
            },
            ok: false,
          },
          401,
        );
      },
      onSessionInvalid,
      platformOS: "ios",
      tokenStore: store,
    });

    await expect(api.getMe("expired-token")).rejects.toMatchObject({ code: "DB_UNAVAILABLE", status: 503 });
    expect(store.clearSession).not.toHaveBeenCalled();
    expect(onSessionInvalid).not.toHaveBeenCalled();
  });

  it("does not touch session storage when ready checks fail", async () => {
    const store = createSessionTokenStore("refresh-token-1");
    const onSessionInvalid = vi.fn();
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () => jsonResponse(
        {
          reason: "database",
          status: "not_ready",
        },
        503,
      ),
      onSessionInvalid,
      platformOS: "web",
      tokenStore: store,
    });

    await expect(api.getReady({ timeoutMs: 2_500 })).rejects.toMatchObject({ code: "DB_UNAVAILABLE", status: 503 });
    expect(store.clearSession).not.toHaveBeenCalled();
    expect(onSessionInvalid).not.toHaveBeenCalled();
  });

  it("normalizes trailing slashes from the base URL", async () => {
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test/",
      fetcher: async (url) => {
        urls.push(String(url));

        return new Response(
          JSON.stringify({
            data: {
              app: {
                id: "app_1",
                name: "Materiales App",
                slug: "materiales-app",
              },
              user: {
                email: "user@example.com",
                id: "user_1",
                name: null,
              },
            },
            ok: true,
          }),
          { status: 200 },
        );
      },
    });

    await api.getMe("token_123");

    expect(urls[0]).toBe("https://opco.test/api/v1/me");
  });

  it("times out hanging requests as network errors", async () => {
    vi.useFakeTimers();
    const diagnostics = vi.fn();

    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(Object.assign(new Error("Aborted"), { name: "AbortError" }));
          });
        }),
      onRequestDiagnostics: diagnostics,
      timeoutMs: 10,
    });

    const request = api.getMe("token_123");
    const expectation = expect(request).rejects.toBeInstanceOf(OpcoNetworkError);

    await vi.advanceTimersByTimeAsync(10);
    await expectation;
    await expect(request).rejects.toMatchObject({
      diagnostics: {
        abortControllerTriggered: true,
        fetchResolvedAt: null,
        httpStatus: null,
        method: "GET",
        pathTemplate: "/api/v1/me",
        responseStarted: false,
        timeoutMs: 10,
      },
    });
    expect(diagnostics).toHaveBeenCalledWith(expect.objectContaining({
      abortControllerTriggered: true,
      fetchResolvedAt: null,
      httpStatus: null,
      pathTemplate: "/api/v1/me",
      responseStarted: false,
    }));
  });

  it("records /ready probes as readiness diagnostics with request timeout overrides", async () => {
    const diagnostics = vi.fn();
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () => jsonResponse({ status: "ready" }),
      onRequestDiagnostics: diagnostics,
      timeoutMs: 12_000,
    });

    await expect(api.getReady({
      diagnosticAttemptNumber: 2,
      diagnosticOperation: "READY_CHECK",
      diagnosticSyncRunId: "sync_reconnect_1",
      timeoutMs: 2_500,
    })).resolves.toEqual({ status: "ready" });

    expect(diagnostics).toHaveBeenCalledWith(expect.objectContaining({
      attemptNumber: 2,
      diagnosticOperation: "READY_CHECK",
      diagnosticSyncRunId: "sync_reconnect_1",
      httpStatus: 200,
      method: "GET",
      operationResult: "success",
      pathTemplate: "/api/v1/ready",
      timeoutMs: 2_500,
    }));
  });

  it("does not reject a valid /ready 200 when diagnostics recording throws", async () => {
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () => jsonResponse({ status: "ready" }),
      onRequestDiagnostics: () => {
        throw new Error("diagnostics unavailable");
      },
      timeoutMs: 12_000,
    });

    await expect(api.getReady({
      diagnosticAttemptNumber: 1,
      diagnosticOperation: "READY_CHECK",
      diagnosticSyncRunId: "sync_ready_200",
      timeoutMs: 2_500,
    })).resolves.toEqual({ status: "ready" });
  });

  it("separates HTTP 200 from operation validation failure diagnostics", async () => {
    const diagnostics = vi.fn();
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () => jsonResponse({ ready: true }),
      onRequestDiagnostics: diagnostics,
      timeoutMs: 12_000,
    });

    await expect(api.getReady({
      diagnosticAttemptNumber: 1,
      diagnosticOperation: "READY_CHECK",
      diagnosticSyncRunId: "sync_ready_invalid",
      timeoutMs: 2_500,
    })).rejects.toMatchObject({ code: "INVALID_READY_RESPONSE", status: 200 });

    expect(diagnostics).toHaveBeenCalledWith(expect.objectContaining({
      diagnosticOperation: "READY_CHECK",
      errorCode: "INVALID_READY_RESPONSE",
      httpStatus: 200,
      operationResult: "response_validation_error",
      pathTemplate: "/api/v1/ready",
    }));
  });

  it("reports sanitized request timing diagnostics for successful state-update POSTs", async () => {
    const diagnostics = vi.fn();
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () =>
        jsonResponse({
          data: {
            appView: { id: "view_1", name: "Asistencia", slug: "asistencia" },
            result: {
              recordId: "record_1",
              result: "CREATED",
              subjectRecordId: "person_1",
              updatedAt: "2026-08-28T12:00:00.000Z",
            },
          },
          ok: true,
        }),
      onRequestDiagnostics: diagnostics,
    });

    await api.saveStateUpdateWorkflow("token_123", "contract_fixture", "view_fixture", {
      clientRequestId: "client_request_fixture",
      stateValues: [{ fieldId: "status_field", optionId: "present_option" }],
      subjectRecordId: "person_1",
    });

    expect(diagnostics).toHaveBeenCalledWith(expect.objectContaining({
      abortControllerTriggered: false,
      httpStatus: 200,
      method: "POST",
      pathTemplate: "/api/v1/contracts/:contractId/views/:appViewId/workflow/state-update",
      responseStarted: true,
    }));
    expect(JSON.stringify(diagnostics.mock.calls)).not.toContain("contract_fixture");
    expect(JSON.stringify(diagnostics.mock.calls)).not.toContain("view_fixture");
  });

  it("refreshes an expired token and retries the STATE_UPDATE save without logging out", async () => {
    const requests: { authorization: string | null; path: string }[] = [];
    const store = createSessionTokenStore("refresh-token-1");
    const onSessionInvalid = vi.fn();
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url, init) => {
        const path = new URL(String(url)).pathname;
        const headers = new Headers(init?.headers);
        requests.push({ authorization: headers.get("authorization"), path });

        if (path === "/api/v1/auth/refresh") {
          return jsonResponse({
            data: {
              accessToken: "fresh-token",
              expiresIn: 3600,
              refreshToken: "refresh-token-2",
              tokenType: "Bearer",
            },
            ok: true,
          });
        }

        if (requests.filter((request) => request.path.endsWith("/workflow/state-update")).length === 1) {
          return jsonResponse(
            {
              error: {
                code: "TOKEN_EXPIRED",
                message: "Token expirado.",
              },
              ok: false,
            },
            401,
          );
        }

        return jsonResponse({
          data: {
            appView: { id: "view_1", name: "Asistencia", slug: "asistencia" },
            result: {
              recordId: "record_1",
              result: "CREATED",
              subjectRecordId: "person_1",
              updatedAt: "2026-08-28T12:00:00.000Z",
            },
          },
          ok: true,
        });
      },
      onSessionInvalid,
      platformOS: "ios",
      tokenStore: store,
    });

    await expect(api.saveStateUpdateWorkflow("expired-token", "contract_fixture", "view_fixture", {
      clientRequestId: "client_request_fixture",
      stateValues: [{ fieldId: "status_field", optionId: "present_option" }],
      subjectRecordId: "person_1",
    })).resolves.toMatchObject({
      results: [{ recordId: "record_1", result: "CREATED" }],
    });

    expect(requests.map((request) => request.path)).toEqual([
      "/api/v1/contracts/contract_fixture/views/view_fixture/workflow/state-update",
      "/api/v1/auth/refresh",
      "/api/v1/contracts/contract_fixture/views/view_fixture/workflow/state-update",
    ]);
    expect(requests[0].authorization).toBe("Bearer expired-token");
    expect(requests[2].authorization).toBe("Bearer fresh-token");
    expect(store.clearSession).not.toHaveBeenCalled();
    expect(onSessionInvalid).not.toHaveBeenCalled();
  });

  it("sends a diagnostic request id and captures echoed Server-Timing headers", async () => {
    const diagnostics = vi.fn();
    const requests: RequestInit[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (_url, init) => {
        requests.push(init ?? {});

        return new Response(JSON.stringify({
          data: {
            appView: { id: "view_1", name: "Asistencia", slug: "asistencia" },
            result: {
              recordId: "record_1",
              result: "CREATED",
              subjectRecordId: "person_1",
              updatedAt: "2026-08-28T12:00:00.000Z",
            },
          },
          ok: true,
        }), {
          headers: {
            "Server-Timing": "total;dur=142, db;dur=120, result;desc=\"ok\"",
            "X-Opco-Request-Id": "opco_diag_echo_1",
          },
          status: 200,
        });
      },
      onRequestDiagnostics: diagnostics,
    });

    await api.saveStateUpdateWorkflow("token_123", "contract_fixture", "view_fixture", {
      clientRequestId: "client_request_fixture",
      stateValues: [{ fieldId: "status_field", optionId: "present_option" }],
      subjectRecordId: "person_1",
    });

    expect(requests[0].headers).toEqual(expect.objectContaining({
      "X-Opco-Request-Id": expect.stringMatching(/^opco_diag_/),
    }));
    expect(diagnostics).toHaveBeenCalledWith(expect.objectContaining({
      diagnosticOperation: "SAVE",
      diagnosticRequestId: expect.stringMatching(/^opco_diag_/),
      responseRequestId: "opco_diag_echo_1",
      serverTiming: expect.arrayContaining([
        expect.objectContaining({ durationMs: 142, name: "total" }),
        expect.objectContaining({ durationMs: 120, name: "db" }),
      ]),
    }));
    expect(JSON.stringify(diagnostics.mock.calls)).not.toContain("contract_fixture");
    expect(JSON.stringify(diagnostics.mock.calls)).not.toContain("client_request_fixture");
  });

  it("parses Server-Timing defensively", () => {
    expect(parseServerTimingHeader("total;dur=12.5, bad name;dur=1, db;desc=\"ok\"")).toEqual([
      { description: null, durationMs: 12.5, name: "total" },
      { description: "ok", durationMs: null, name: "db" },
    ]);
  });

  it("parses paginated entity records and sends search query params", async () => {
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        urls.push(String(url));

        return new Response(
          JSON.stringify({
            data: {
              pagination: {
                page: 1,
                pageSize: 25,
                total: 1,
                totalPages: 1,
              },
              records: [entityRecordFixture],
            },
            ok: true,
          }),
          { status: 200 },
        );
      },
    });

    const result = await api.getEntityRecords("token_123", "contract_1", "entity_1", {
      page: 1,
      pageSize: 25,
      search: " EQ ",
    });

    expect(urls[0]).toBe(
      "https://opco.test/api/v1/contracts/contract_1/entities/entity_1/records?page=1&pageSize=25&search=EQ",
    );
    expect(result.records).toEqual([entityRecordFixture]);
    expect(result.pagination.total).toBe(1);
  });

  it("sends status subview record filters by stable field ids", async () => {
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        urls.push(String(url));

        return new Response(
          JSON.stringify({
            data: {
              pagination: {
                page: 1,
                pageSize: 25,
                total: 1,
                totalPages: 1,
              },
              records: [entityRecordFixture],
            },
            ok: true,
          }),
          { status: 200 },
        );
      },
    });

    await api.getEntityRecords("token_123", "contract_1", "entity_1", {
      direction: "desc",
      fieldIdHasValue: "field_status",
      page: 1,
      pageSize: 25,
      search: " EQ ",
      sort: "fieldId:field_date",
    });

    expect(urls[0]).toBe(
      "https://opco.test/api/v1/contracts/contract_1/entities/entity_1/records?page=1&pageSize=25&search=EQ&fieldIdHasValue=field_status&sort=fieldId%3Afield_date&direction=desc",
    );
  });

  it("keeps legacy field key sorting for entity records", async () => {
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        urls.push(String(url));

        return new Response(
          JSON.stringify({
            data: {
              pagination: {
                page: 1,
                pageSize: 25,
                total: 0,
                totalPages: 1,
              },
              records: [],
            },
            ok: true,
          }),
          { status: 200 },
        );
      },
    });

    await api.getEntityRecords("token_123", "contract_1", "entity_1", {
      direction: "asc",
      sort: "field:estado",
    });

    expect(urls[0]).toBe(
      "https://opco.test/api/v1/contracts/contract_1/entities/entity_1/records?sort=field%3Aestado&direction=asc",
    );
  });

  it("parses assigned app views for a contract", async () => {
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        urls.push(String(url));

        return new Response(
          JSON.stringify({
            data: {
              views: appViewsFixture,
            },
            ok: true,
          }),
          { status: 200 },
        );
      },
    });

    const result = await api.getAppViews("token_123", "contract_1");

    expect(urls[0]).toBe("https://opco.test/api/v1/contracts/contract_1/views");
    expect(result.views[0].type).toBe("RECORDS");
    if (result.views[0].type !== "RECORDS") {
      throw new Error("Expected first fixture view to be RECORDS.");
    }
    expect(result.views[0].config.entityTypeId).toBe("entity_1");
    expect(result.views.map((view) => view.type)).toEqual(["RECORDS", "WORKFLOW", "BOARD", "DASHBOARD"]);
  });

  it("requests report data by AppView and date range", async () => {
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        urls.push(String(url));

        return new Response(
          JSON.stringify({
            data: {
              appView: { id: "report_1", name: "Asistencia mensual", slug: "asistencia-mensual" },
              config: {
                entityTypeId: "attendance",
                dateFieldId: "date_field",
                presentationMode: "TABLE",
                table: {
                  defaultSortDirection: "desc",
                  visibleFieldIds: ["person_field", "date_field"],
                },
              },
              entity: { id: "attendance", name: "Asistencias", slug: "asistencias" },
              fields: [],
              from: "2026-08-01",
              records: [],
              to: "2026-08-31",
            },
            ok: true,
          }),
          { status: 200 },
        );
      },
    });

    const result = await api.getReport("token_123", "contract_1", "report_1", {
      from: "2026-08-01",
      to: "2026-08-31",
    });

    expect(urls[0]).toBe("https://opco.test/api/v1/contracts/contract_1/reports/report_1?from=2026-08-01&to=2026-08-31");
    expect(result.config.presentationMode).toBe("TABLE");
  });

  it("requests current status reports with search", async () => {
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        urls.push(String(url));

        return new Response(
          JSON.stringify({
            data: {
              appView: { id: "report_1", name: "Dashboard Procedimientos", slug: "dashboard-procedimientos" },
              config: {
                entityTypeId: "versions",
                presentationMode: "CURRENT_STATUS",
                currentStatus: {
                  subjectFieldId: "procedure_field",
                  stateFieldId: "status_field",
                  dateFieldId: "date_field",
                },
              },
              entity: { id: "versions", name: "Versionado", slug: "versionado" },
              fields: [],
              from: "",
              records: [],
              to: "",
            },
            ok: true,
          }),
          { status: 200 },
        );
      },
    });

    const result = await api.getReport("token_123", "contract_1", "report_1", {
      search: "PET",
    });

    expect(urls[0]).toBe("https://opco.test/api/v1/contracts/contract_1/reports/report_1?search=PET");
    expect(result.config.presentationMode).toBe("CURRENT_STATUS");
  });

  it("requests panel datasets with pagination, search, and filters", async () => {
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        urls.push(String(url));

        return jsonResponse({
          data: {
            appView: { id: "panel_1", name: "Panel Operativo", slug: "panel-operativo" },
            calculatedAt: "2026-09-09T12:00:00.000Z",
            configRevision: "revision_1",
            datasets: [
              {
                id: "records",
                pagination: { hasMore: false, page: 2, pageSize: 10, total: 1 },
                rows: [],
                schema: { fields: [] },
              },
            ],
            filters: [],
            metrics: [
              {
                calculatedAt: "2026-09-09T12:00:00.000Z",
                datasetId: "records",
                id: "total-registros",
                value: 3,
                valueType: "NUMBER",
              },
            ],
            modules: [
              {
                datasetId: "records",
                id: "amount-kpi",
                layout: { h: 2, w: 4, x: 0, y: 0 },
                visualization: {
                  type: "KPI",
                  config: {
                    currencyCode: "CLP",
                    format: "MONEY",
                    label: "Monto",
                    metricId: "total-registros",
                  },
                },
              },
              {
                datasetId: "records",
                id: "progress-kpi",
                layout: { h: 2, w: 4, x: 4, y: 0 },
                visualization: {
                  type: "KPI",
                  config: {
                    format: "PERCENT",
                    label: "Avance",
                    metricId: "total-registros",
                    percentScale: "WHOLE",
                  },
                },
              },
            ],
            schemaVersion: 1,
          },
          ok: true,
        });
      },
    });

    const result = await api.getPanel("token_123", "contract_1", "panel_1", {
      datasetId: "records",
      filters: { status: "option_1" },
      page: 2,
      pageSize: 10,
      search: "PET",
    });

    expect(urls[0]).toBe(
      "https://opco.test/api/v1/contracts/contract_1/panels/panel_1?datasetId=records&page=2&pageSize=10&search=PET&filters=%7B%22status%22%3A%22option_1%22%7D",
    );
    expect(result.configRevision).toBe("revision_1");
    expect(result.datasets[0]?.id).toBe("records");
    expect(result.metrics?.[0]).toMatchObject({
      datasetId: "records",
      id: "total-registros",
      value: 3,
      valueType: "NUMBER",
    });
    expect(result.modules).toEqual([
      expect.objectContaining({
        visualization: expect.objectContaining({
          config: expect.objectContaining({ currencyCode: "CLP", format: "MONEY" }),
        }),
      }),
      expect.objectContaining({
        visualization: expect.objectContaining({
          config: expect.objectContaining({ format: "PERCENT", percentScale: "WHOLE" }),
        }),
      }),
    ]);
  });

  it("requests panel discovery without datasetId", async () => {
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        urls.push(String(url));

        return jsonResponse({
          data: {
            appView: { id: "panel_1", name: "Panel Operativo", slug: "panel-operativo" },
            calculatedAt: "2026-09-09T12:00:00.000Z",
            configRevision: "revision_1",
            datasets: [
              {
                id: "first-dataset",
                pagination: { hasMore: false, page: 1, pageSize: 25, total: 0 },
                rows: [],
                schema: { fields: [] },
              },
            ],
            filters: [],
            modules: [],
            schemaVersion: 1,
          },
          ok: true,
        });
      },
    });

    await api.getPanel("token_123", "contract_1", "panel_1", {
      page: 1,
      pageSize: 25,
    });

    expect(urls[0]).toBe("https://opco.test/api/v1/contracts/contract_1/panels/panel_1?page=1&pageSize=25");
  });

  it("keeps panel responses without metrics compatible", async () => {
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () =>
        jsonResponse({
          data: {
            appView: { id: "panel_1", name: "Panel Operativo", slug: "panel-operativo" },
            calculatedAt: "2026-09-09T12:00:00.000Z",
            configRevision: "revision_1",
            datasets: [],
            filters: [],
            modules: [],
            schemaVersion: 1,
          },
          ok: true,
        }),
    });

    await expect(api.getPanel("token_123", "contract_1", "panel_1")).resolves.toMatchObject({
      configRevision: "revision_1",
    });
  });

  it("parses users without assigned app views", async () => {
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () =>
        new Response(
          JSON.stringify({
            data: {
              views: [],
            },
            ok: true,
          }),
          { status: 200 },
        ),
    });

    await expect(api.getAppViews("token_123", "contract_1")).resolves.toEqual({ views: [] });
  });

  it("loads attendance workflow state for one local date and optional person search", async () => {
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url, init) => {
        const accept=new Headers(init?.headers).get("Accept")!;
        expect(accept.length).toBeLessThanOrEqual(128);
        expect(accept).toContain("independent=1");
        expect(accept).toContain("operational-day-v1.capture-time-v1");
        urls.push(String(url));

        return jsonResponse({
          data: {
            searchComparison: legacyComparisonFixture("entity_people","record"),
            appView: { id: "view_attendance", name: "Tomar asistencia", slug: "tomar-asistencia" },
            date: "2026-08-22",
            items: [
              {
                attendance: {
                  observation: null,
                  recordId: "attendance_1",
                  statusLabel: "Presente",
                  statusOptionId: "present_option",
                  updatedAt: "2026-08-22T12:00:00.000Z",
                },
                person: { displayName: "Ana Perez", id: "person_1" },
              },
              {
                attendance: null,
                person: { displayName: "Juan Soto", id: "person_2" },
              },
            ],
            latest: [
              {
                attendanceRecordId: "attendance_1",
                person: { displayName: "Ana Perez", id: "person_1" },
                statusLabel: "Presente",
                statusOptionId: "present_option",
                updatedAt: "2026-08-22T12:00:00.000Z",
              },
            ],
            sourceEntityType: { id: "entity_people", name: "Personas" },
            statuses: [
              { isDefaultCheckIn: true, label: "Presente", optionId: "present_option" },
              { isDefaultCheckIn: false, label: "Atraso", optionId: "late_option" },
            ],
            summary: { totalRegistered: 18 },
            targetEntityType: { id: "entity_attendance", name: "Asistencias" },
          },
          ok: true,
        });
      },
    });

    const result = await api.getAttendanceWorkflow("token_123", "contract_1", "view_attendance", {
      date: "2026-08-22",
      personRecordId: "person_1",
      search: " ana ",
    });

    expect(urls[0]).toBe(
      "https://opco.test/api/v1/contracts/contract_1/views/view_attendance/workflow/attendance?date=2026-08-22&search=ana&searchComparisonVersion=1&personRecordId=person_1",
    );
    expect(result.statuses).toEqual([
      { isDefaultCheckIn: true, label: "Presente", optionId: "present_option" },
      { isDefaultCheckIn: false, label: "Atraso", optionId: "late_option" },
    ]);
    expect(result.summary.totalRegistered).toBe(18);
    expect(result.latest[0].statusOptionId).toBe("present_option");
    expect(result.items[0].attendance?.statusOptionId).toBe("present_option");
    expect(result.items[1].attendance).toBeNull();
  });

  it("maps attendance stateFields options when the backend returns the state-update preset shape", async () => {
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () => jsonResponse({
        data: {
          appView: { id: "view_attendance", name: "Tomar asistencia", slug: "tomar-asistencia" },
          date: "2026-08-22",
          items: [
            {
              attendance: null,
              person: { displayName: "Ana Perez", id: "person_1" },
            },
          ],
          latest: [],
          sourceEntityType: { id: "entity_people", name: "Personas" },
          stateFields: [
            {
              defaultOptionId: "other_option",
              fieldId: "field_other",
              label: "Otro",
              options: [
                { label: "Otro", optionId: "other_option" },
              ],
              required: false,
            },
            {
              defaultOptionId: "late_option",
              fieldId: "field_attendance_status",
              label: "Estado",
              options: [
                { label: "Presente", optionId: "present_option" },
                { label: "Ausente", optionId: "absent_option" },
                { label: "Atraso", optionId: "late_option" },
              ],
              required: true,
            },
          ],
          statuses: [],
          statusFieldId: "field_attendance_status",
          summary: { totalRegistered: 0 },
          targetEntityType: { id: "entity_attendance", name: "Asistencias" },
        },
        ok: true,
      }),
    });

    const result = await api.getAttendanceWorkflow("token_123", "contract_1", "view_attendance", {
      date: "2026-08-22",
    });

    expect(result.statuses).toEqual([
      { isDefaultCheckIn: false, label: "Presente", optionId: "present_option" },
      { isDefaultCheckIn: false, label: "Ausente", optionId: "absent_option" },
      { isDefaultCheckIn: true, label: "Atraso", optionId: "late_option" },
    ]);
    expect(result.statuses).toHaveLength(3);
  });

  it("saves one attendance entry with statusOptionId", async () => {
    const requests: RequestInit[] = [];
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url, init) => {
        urls.push(String(url));
        requests.push(init ?? {});

        return jsonResponse({
          data: {
            appView: { id: "view_attendance", name: "Tomar asistencia", slug: "tomar-asistencia" },
            date: "2026-08-22",
            results: [{ personRecordId: "person_1", recordId: "attendance_1", result: "CREATED" }],
          },
          ok: true,
        });
      },
    });

    const result = await api.saveAttendanceWorkflow("token_123", "contract_1", "view_attendance", {
      clientRequestId: "request_1",
      date: "2026-08-22",
      entries: [{ observation: "Turno AM", personRecordId: "person_1", statusOptionId: "present_option" }],
    });

    expect(urls[0]).toBe("https://opco.test/api/v1/contracts/contract_1/views/view_attendance/workflow/attendance");
    expect(requests[0].method).toBe("POST");
    expect(JSON.parse(String(requests[0].body))).toEqual({
      clientRequestId: "request_1",
      date: "2026-08-22",
      entries: [{ observation: "Turno AM", personRecordId: "person_1", statusOptionId: "present_option" }],
    });
    expect(result.results[0]).toMatchObject({ result: "CREATED" });
  });

  it("loads generic state-update workflow state", async () => {
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        urls.push(String(url));

        return jsonResponse({
          data: {
            searchComparison: legacyComparisonFixture("assets","record"),
            appView: { id: "view_state", name: "Estados", slug: "estados" },
            date: "2026-08-22",
            dateFieldId: "field_date",
            extraFields: [],
            historyMode: "update-current",
            items: [
              {
                current: {
                  recordId: "event_1",
                  stateValues: [{ fieldId: "field_status", label: "Disponible", optionId: "available" }],
                  updatedAt: "2026-08-22T12:00:00.000Z",
                },
                subject: { displayName: "Equipo 1", id: "asset_1" },
              },
            ],
            latest: [
              {
                recordId: "event_1",
                stateValues: [{ fieldId: "field_status", label: "Disponible", optionId: "available" }],
                subject: { displayName: "Equipo 1", id: "asset_1" },
                updatedAt: "2026-08-22T12:00:00.000Z",
              },
            ],
            sourceEntityType: { id: "assets", name: "Activos" },
            stateFields: [
              {
                fieldId: "field_status",
                label: "Estado",
                options: [{ label: "Disponible", optionId: "available" }],
                required: true,
              },
            ],
            subjectFieldId: "field_asset",
            summary: { totalRegistered: 1 },
            targetEntityType: { id: "events", name: "Eventos" },
            uniqueness: "subject-date",
          },
          ok: true,
        });
      },
    });

    const result = await api.getStateUpdateWorkflow("token_123", "contract_1", "view_state", {
      date: "2026-08-22",
      search: " equipo ",
      subjectRecordId: "asset_1",
    });

    expect(urls[0]).toBe(
      "https://opco.test/api/v1/contracts/contract_1/views/view_state/workflow/state-update?date=2026-08-22&search=equipo&searchComparisonVersion=1&subjectRecordId=asset_1",
    );
    expect(result.stateFields[0].fieldId).toBe("field_status");
    expect(result.items[0].current?.stateValues[0].optionId).toBe("available");
    expect(result.summary?.totalRegistered).toBe(1);
  });

  it("adapts generic state-update subjects to internal items", async () => {
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        urls.push(String(url));

        return jsonResponse({
          data: {
            searchComparison: legacyComparisonFixture("procedures","global"),
            appView: { id: "view_state", name: "Versionado", slug: "versionado" },
            extraFields: [],
            historyMode: "append",
            latest: [
              {
                recordId: "version_latest",
                states: {
                  field_status: { label: "Publicado", optionId: "published" },
                },
                subject: { displayName: "Procedimiento reciente", id: "procedure_recent" },
                updatedAt: "2026-08-23T12:00:00.000Z",
              },
            ],
            stateFields: [
              {
                field: {
                  active: true,
                  id: "field_status",
                  key: "estatus",
                  name: "Estatus",
                  required: true,
                  type: "SELECT",
                },
                options: [{ label: "Publicado", optionId: "published", value: "publicado" }],
                required: true,
              },
            ],
            subjectEntityType: { id: "procedures", name: "Procedimientos" },
            subjectFieldId: "field_procedure",
            subjects: [
              {
                current: null,
                subject: { displayName: "Procedimiento sin version", id: "procedure_1" },
              },
              {
                current: {
                  recordId: "version_2",
                  states: {
                    field_status: { label: "Publicado", optionId: "published" },
                  },
                  updatedAt: "2026-08-22T12:00:00.000Z",
                },
                subject: { displayName: "Procedimiento publicado", id: "procedure_2" },
              },
            ],
            summary: { totalRegistered: 2 },
            targetEntityType: { id: "versions", name: "Versionado" },
            uniqueness: "subject",
          },
          ok: true,
        });
      },
    });

    const result = await api.getStateUpdateWorkflow("token_123", "contract_1", "view_state", {
      search: " procedimiento ",
    });

    expect(urls[0]).toBe(
      "https://opco.test/api/v1/contracts/contract_1/views/view_state/workflow/state-update?search=procedimiento&searchComparisonVersion=1",
    );
    expect(result.sourceEntityType).toEqual({ id: "procedures", name: "Procedimientos" });
    expect(result.stateFields[0]).toMatchObject({
      fieldId: "field_status",
      label: "Estatus",
      options: [{ label: "Publicado", optionId: "published", value: "publicado" }],
      required: true,
    });
    expect(result.items).toHaveLength(2);
    expect(result.items[0]).toEqual({
      current: null,
      subject: { displayName: "Procedimiento sin version", id: "procedure_1" },
    });
    expect(result.items[1].current?.stateValues).toEqual([
      { fieldId: "field_status", label: "Publicado", optionId: "published" },
    ]);
    expect(result.latest?.[0].stateValues).toEqual([
      { fieldId: "field_status", label: "Publicado", optionId: "published" },
    ]);
  });

  it("normalizes paginated state-update latest updates", async () => {
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        urls.push(String(url));

        return jsonResponse({
          data: {
            searchComparison: legacyComparisonFixture("procedures","global"),
            appView: { id: "view_state", name: "Versionado", slug: "versionado" },
            dateField: {
              active: true,
              id: "field_date",
              key: "fecha",
              name: "Fecha",
              required: true,
              type: "DATE",
            },
            extraFields: [{
              active: true,
              id: "field_version",
              key: "version",
              name: "Version",
              required: false,
              type: "TEXT",
            }],
            latest: {
              items: [
                {
                  date: "2026-08-24T00:00:00.000Z",
                  extraValues: { field_version: "3" },
                  fields: [
                    { fieldId: "field_date", label: "Fecha", value: "2026-08-24T00:00:00.000Z" },
                    { fieldId: "field_version", label: "Version", value: "3" },
                  ],
                  recordId: "version_3",
                  states: {
                    field_status: { label: "Publicado", optionId: "published" },
                  },
                  subject: { displayName: "Procedimiento reciente", id: "procedure_recent" },
                  updatedAt: "2026-08-24T12:00:00.000Z",
                },
              ],
              pagination: {
                hasMore: true,
                page: 1,
                pageSize: 20,
                total: 21,
              },
            },
            subjectEntityType: { id: "procedures", name: "Procedimientos" },
            stateFields: [
              {
                field: {
                  active: true,
                  id: "field_status",
                  key: "estatus",
                  name: "Estatus",
                  required: true,
                  type: "SELECT",
                },
                options: [{ label: "Publicado", optionId: "published", value: "publicado" }],
                required: true,
              },
            ],
            targetEntityType: { id: "versions", name: "Versionado" },
            workflow: {
              dateFieldId: "field_date",
              historyMode: "append",
              subjectFieldId: "field_procedure",
              uniqueness: "subject-date",
              workflowKey: "state-update",
            },
          },
          ok: true,
        });
      },
    });

    const result = await api.getStateUpdateWorkflow("token_123", "contract_1", "view_state", {
      page: 1,
      pageSize: 20,
      search: " procedimiento ",
    });

    expect(urls[0]).toBe(
      "https://opco.test/api/v1/contracts/contract_1/views/view_state/workflow/state-update?page=1&pageSize=20&search=procedimiento&searchComparisonVersion=1",
    );
    expect(result.latestPagination).toEqual({
      hasMore: true,
      page: 1,
      pageSize: 20,
      total: 21,
    });
    expect(result.latest?.[0]).toMatchObject({
      date: "2026-08-24T00:00:00.000Z",
      extraValues: { field_version: "3" },
      fields: [
        { fieldId: "field_date", label: "Fecha", value: "2026-08-24T00:00:00.000Z" },
        { fieldId: "field_version", label: "Version", value: "3" },
      ],
      stateValues: [{ fieldId: "field_status", label: "Publicado", optionId: "published" }],
    });
    expect(result.dateFieldId).toBe("field_date");
    expect(result.historyMode).toBe("append");
    expect(result.subjectFieldId).toBe("field_procedure");
    expect(result.uniqueness).toBe("subject-date");
    expect(buildStateUpdateLatestRows(result, result.latest![0])).toEqual([
      { fieldId: "field_date", label: "Fecha", value: "24-08-2026" },
      { fieldId: "field_version", label: "Version", value: "3" },
      { fieldId: "field_status", label: "Estatus", value: "Publicado" },
    ]);
  });

  it("normalizes generic scalar state-update fields and states", async () => {
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () =>
        jsonResponse({
          data: {
            appView: { id: "view_state", name: "Condicion", slug: "condicion" },
            extraFields: [],
            historyMode: "update-current",
            stateFields: [
              {
                field: {
                  active: true,
                  id: "field_temperature",
                  key: "temperature",
                  name: "Temperatura",
                  required: true,
                  type: "DECIMAL",
                },
                required: true,
              },
              {
                field: {
                  active: true,
                  id: "field_operational",
                  key: "operational",
                  name: "Operacional",
                  required: true,
                  type: "BOOLEAN",
                },
                required: true,
              },
            ],
            subjectEntityType: { id: "assets", name: "Activos" },
            subjectFieldId: "field_asset",
            subjects: [{
              current: {
                recordId: "state_1",
                states: {
                  field_operational: false,
                  field_temperature: 23.5,
                },
                updatedAt: "2026-08-22T12:00:00.000Z",
              },
              subject: { displayName: "Equipo 1", id: "asset_1" },
            }],
            targetEntityType: { id: "events", name: "Eventos" },
            uniqueness: "subject-date",
          },
          ok: true,
        }),
    });

    const result = await api.getStateUpdateWorkflow("token_123", "contract_1", "view_state");

    expect(result.stateFields.map((field) => ({ fieldId: field.fieldId, type: field.type }))).toEqual([
      { fieldId: "field_temperature", type: "DECIMAL" },
      { fieldId: "field_operational", type: "BOOLEAN" },
    ]);
    expect(result.items[0].current?.stateValues).toEqual([
      { fieldId: "field_operational", label: "No", optionId: null, value: false },
      { fieldId: "field_temperature", label: "23.5", optionId: null, value: 23.5 },
    ]);
  });

  it("normalizes omitted state-update collections to empty arrays", async () => {
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () =>
        jsonResponse({
          data: {
            appView: { id: "view_state", name: "Estados", slug: "estados" },
            historyMode: "append",
            sourceEntityType: { id: "procedures", name: "Procedimientos" },
            subjectFieldId: "field_procedure",
            targetEntityType: { id: "versions", name: "Versionado" },
            uniqueness: "subject",
          },
          ok: true,
        }),
    });

    const result = await api.getStateUpdateWorkflow("token_123", "contract_1", "view_state");

    expect(result.dateFieldId).toBeUndefined();
    expect(result.extraFields).toEqual([]);
    expect(result.items).toEqual([]);
    expect(result.latest).toEqual([]);
    expect(result.stateFields).toEqual([]);
  });

  it("loads subject-only append state-update workflows without date or default state values", async () => {
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        urls.push(String(url));

        return jsonResponse({
          data: {
            appView: { id: "view_state", name: "Versionado", slug: "versionado" },
            historyMode: "append",
            items: [
              {
                current: {
                  recordId: "version_1",
                  updatedAt: "2026-08-22T12:00:00.000Z",
                },
                subject: { displayName: "Procedimiento 1", id: "procedure_1" },
              },
            ],
            sourceEntityType: { id: "procedures", name: "Procedimientos" },
            stateFields: [
              {
                fieldId: "field_status",
                label: "Estatus",
                options: [{ label: "Publicado", optionId: "published" }],
                required: true,
              },
            ],
            subjectFieldId: "field_procedure",
            targetEntityType: { id: "versions", name: "Versionado" },
            uniqueness: "subject",
          },
          ok: true,
        });
      },
    });

    const result = await api.getStateUpdateWorkflow("token_123", "contract_1", "view_state");

    expect(urls[0]).toBe("https://opco.test/api/v1/contracts/contract_1/views/view_state/workflow/state-update");
    expect(result.dateFieldId).toBeUndefined();
    expect(result.extraFields).toEqual([]);
    expect(result.historyMode).toBe("append");
    expect(result.items[0].current?.stateValues).toEqual([]);
    expect(result.latest).toEqual([]);
    expect(result.stateFields[0]).toMatchObject({
      fieldId: "field_status",
      required: true,
    });
    expect(result.stateFields[0]).not.toHaveProperty("defaultOptionId");
    expect(result.uniqueness).toBe("subject");
  });

  it("rejects state-update latest snapshots without authoritative updatedAt", async () => {
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () =>
        jsonResponse({
          data: {
            appView: { id: "view_state", name: "Estados", slug: "estados" },
            extraFields: [],
            historyMode: "update-current",
            items: [],
            latest: [
              {
                recordId: "event_1",
                stateValues: [{ fieldId: "field_status", label: "Disponible", optionId: "available" }],
                subject: { displayName: "Equipo 1", id: "asset_1" },
              },
            ],
            sourceEntityType: { id: "assets", name: "Activos" },
            stateFields: [],
            subjectFieldId: "field_asset",
            targetEntityType: { id: "events", name: "Eventos" },
            uniqueness: "subject-date",
          },
          ok: true,
        }),
    });

    await expect(api.getStateUpdateWorkflow("token_123", "contract_1", "view_state"))
      .rejects.toMatchObject({ code: "INVALID_RECORD_UPDATED_AT" });
  });

  it("saves generic state-update entries with multiple state fields and extra values", async () => {
    const requests: RequestInit[] = [];
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url, init) => {
        urls.push(String(url));
        requests.push(init ?? {});

        return jsonResponse({
          data: {
            appView: { id: "view_state", name: "Estados", slug: "estados" },
            result: { recordId: "event_1", result: "UPDATED", subjectRecordId: "asset_1", updatedAt: "2026-08-22T12:00:00.000Z" },
          },
          ok: true,
        });
      },
    });

    const result = await api.saveStateUpdateWorkflow("token_123", "contract_1", "view_state", {
      clientRequestId: "request_1",
      date: "2026-08-22",
      extraValues: { note: "Turno AM" },
      stateValues: [
        { fieldId: "field_operational", optionId: "running" },
        { fieldId: "field_maintenance", optionId: "ok" },
      ],
      subjectRecordId: "asset_1",
    });

    expect(urls[0]).toBe("https://opco.test/api/v1/contracts/contract_1/views/view_state/workflow/state-update");
    expect(requests[0].method).toBe("POST");
    expect(JSON.parse(String(requests[0].body))).toEqual({
      clientRequestId: "request_1",
      date: "2026-08-22",
      extraValues: { note: "Turno AM" },
      states: {
        field_maintenance: "ok",
        field_operational: "running",
      },
      subjectRecordId: "asset_1",
    });
    expect(result.results[0]).toMatchObject({ result: "UPDATED", updatedAt: "2026-08-22T12:00:00.000Z" });
  });

  it("saves generic state-update entries with scalar state fields", async () => {
    const requests: RequestInit[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (_url, init) => {
        requests.push(init ?? {});

        return jsonResponse({
          data: {
            appView: { id: "view_state", name: "Estados", slug: "estados" },
            result: { recordId: "event_1", result: "UPDATED", subjectRecordId: "asset_1", updatedAt: "2026-08-22T12:00:00.000Z" },
          },
          ok: true,
        });
      },
    });

    await api.saveStateUpdateWorkflow("token_123", "contract_1", "view_state", {
      stateValues: [
        { fieldId: "field_temperature", optionId: null, value: 23.5 },
        { fieldId: "field_operational", optionId: null, value: false },
        { fieldId: "field_status", optionId: "running" },
      ],
      subjectRecordId: "asset_1",
    });

    expect(JSON.parse(String(requests[0].body))).toMatchObject({
      states: {
        field_operational: false,
        field_status: "running",
        field_temperature: 23.5,
      },
    });
  });

  it("rejects successful state-update results without authoritative updatedAt", async () => {
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () =>
        jsonResponse({
          data: {
            appView: { id: "view_state", name: "Estados", slug: "estados" },
            result: { recordId: "event_1", result: "UPDATED", subjectRecordId: "asset_1" },
          },
          ok: true,
        }),
    });

    await expect(api.saveStateUpdateWorkflow("token_123", "contract_1", "view_state", {
      clientRequestId: "request_1",
      stateValues: [{ fieldId: "field_operational", optionId: "running" }],
      subjectRecordId: "asset_1",
    })).rejects.toMatchObject({ code: "INVALID_RECORD_UPDATED_AT" });
  });

  it("normalizes backend state-update conflict differences to generic stateValues", async () => {
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () =>
        jsonResponse({
          data: {
            appView: { id: "view_state", name: "Estados", slug: "estados" },
            result: {
              differences: [{
                existingLabel: "Detenido",
                existingOptionId: "stopped",
                fieldId: "field_operational",
                requestedLabel: "Operando",
                requestedOptionId: "running",
              }],
              existing: {
                recordId: "event_1",
                updatedAt: "2026-08-22T12:00:00.000Z",
              },
              requested: { states: { field_operational: "running" } },
              result: "CONFLICT",
              subjectRecordId: "asset_1",
            },
          },
          ok: true,
        }),
    });

    const result = await api.saveStateUpdateWorkflow("token_123", "contract_1", "view_state", {
      date: "2026-08-22",
      stateValues: [{ fieldId: "field_operational", optionId: "running" }],
      subjectRecordId: "asset_1",
    });

    expect(result.results[0]).toMatchObject({
      existing: {
        stateValues: [{ fieldId: "field_operational", label: "Detenido", optionId: "stopped" }],
      },
      requested: {
        stateValues: [{ fieldId: "field_operational", label: "Operando", optionId: "running" }],
      },
      result: "CONFLICT",
    });
  });

  it("normalizes backend state-update conflict differences with generic extraValues", async () => {
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () =>
        jsonResponse({
          data: {
            appView: { id: "view_state", name: "Estados", slug: "estados" },
            result: {
              differences: [
                {
                  existingLabel: "Detenido",
                  existingOptionId: "stopped",
                  fieldId: "field_operational",
                  requestedLabel: "Operando",
                  requestedOptionId: "running",
                },
                {
                  existingValue: "turno_b",
                  fieldId: "shift_field",
                  fieldLabel: "Turno",
                  fieldType: "SELECT",
                  requestedValue: "turno_a",
                  source: "extra",
                },
              ],
              existing: {
                recordId: "event_1",
                updatedAt: "2026-08-22T12:00:00.000Z",
              },
              requested: { states: { field_operational: "running" } },
              result: "CONFLICT",
              subjectRecordId: "asset_1",
            },
          },
          ok: true,
        }),
    });

    const result = await api.saveStateUpdateWorkflow("token_123", "contract_1", "view_state", {
      extraValues: { shift_field: "turno_a" },
      stateValues: [{ fieldId: "field_operational", optionId: "running" }],
      subjectRecordId: "asset_1",
    });

    expect(result.results[0]).toMatchObject({
      existing: {
        extraValues: { shift_field: "turno_b" },
        stateValues: [{ fieldId: "field_operational", label: "Detenido", optionId: "stopped" }],
      },
      extraValues: [{
        fieldId: "shift_field",
        fieldLabel: "Turno",
        fieldType: "SELECT",
        localValue: "turno_a",
        remoteValue: "turno_b",
      }],
      requested: {
        extraValues: { shift_field: "turno_a" },
        stateValues: [{ fieldId: "field_operational", label: "Operando", optionId: "running" }],
      },
      result: "CONFLICT",
    });
  });

  it("parses attendance conflicts with expected overwrite data", async () => {
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () =>
        jsonResponse({
          data: {
            appView: { id: "view_attendance", name: "Tomar asistencia", slug: "tomar-asistencia" },
            date: "2026-08-22",
            results: [
              {
                existing: {
                  recordId: "attendance_1",
                  statusLabel: "Presente",
                  statusOptionId: "present_option",
                  updatedAt: "2026-08-22T12:00:00.000Z",
                },
                personRecordId: "person_1",
                requested: {
                  statusLabel: "Atraso",
                  statusOptionId: "late_option",
                },
                result: "CONFLICT",
              },
            ],
          },
          ok: true,
        }),
    });

    const result = await api.saveAttendanceWorkflow("token_123", "contract_1", "view_attendance", {
      date: "2026-08-22",
      entries: [{ personRecordId: "person_1", statusOptionId: "late_option" }],
    });

    expect(result.results[0]).toMatchObject({
      existing: {
        statusLabel: "Presente",
        statusOptionId: "present_option",
        updatedAt: "2026-08-22T12:00:00.000Z",
      },
      requested: { statusLabel: "Atraso", statusOptionId: "late_option" },
      result: "CONFLICT",
    });
  });

  it("parses one entity record detail", async () => {
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url) => {
        urls.push(String(url));

        return new Response(
          JSON.stringify({
            data: {
              record: entityRecordFixture,
            },
            ok: true,
          }),
          { status: 200 },
        );
      },
    });

    const result = await api.getEntityRecord("token_123", "contract_1", "entity_1", "record_1");

    expect(urls[0]).toBe("https://opco.test/api/v1/contracts/contract_1/entities/entity_1/records/record_1");
    expect(result.record).toEqual(entityRecordFixture);
  });

  it("rejects entity records without ISO updatedAt", async () => {
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async () =>
        new Response(
          JSON.stringify({
            data: {
              record: {
                ...entityRecordFixture,
                updatedAt: "not-a-date",
              },
            },
            ok: true,
          }),
          { status: 200 },
        ),
    });

    await expect(api.getEntityRecord("token_123", "contract_1", "entity_1", "record_1")).rejects.toMatchObject({
      code: "INVALID_RECORD_UPDATED_AT",
    });
  });

  it("creates entity records with a client request id", async () => {
    const requests: RequestInit[] = [];
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url, init) => {
        urls.push(String(url));
        requests.push(init ?? {});

        return new Response(
          JSON.stringify({
            data: {
              createReceiptVersion: 1,
              record: entityRecordFixture,
            },
            ok: true,
          }),
          { status: 200 },
        );
      },
    });

    await api.createEntityRecord("token_123", "contract_1", "entity_1", {
      clientRequestId: "request_1",
      values: {
        codigo: "EQ-002",
      },
    });

    expect(urls[0]).toBe("https://opco.test/api/v1/contracts/contract_1/entities/entity_1/records");
    expect(requests[0].method).toBe("POST");
    expect(JSON.parse(String(requests[0].body))).toEqual({
      clientRequestId: "request_1",
      createEvidenceAcceptance:["original-v1","identity-v1"],
      values: {
        codigo: "EQ-002",
      },
    });
  });

  it("updates entity records partially", async () => {
    const requests: RequestInit[] = [];
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url, init) => {
        urls.push(String(url));
        requests.push(init ?? {});

        return new Response(
          JSON.stringify({
            data: {
              record: entityRecordFixture,
            },
            ok: true,
          }),
          { status: 200 },
        );
      },
    });

    await api.updateEntityRecord("token_123", "contract_1", "entity_1", "record_1", {
      clientRequestId: "intent_1",
      expectedUpdatedAt: "2026-09-28T10:00:00.000Z",
      values: {
        estado: "operativo",
      },
    });

    expect(urls[0]).toBe("https://opco.test/api/v1/contracts/contract_1/entities/entity_1/records/record_1");
    expect(requests[0].method).toBe("PATCH");
    expect(JSON.parse(String(requests[0].body))).toEqual({
      clientRequestId: "intent_1",
      expectedUpdatedAt: "2026-09-28T10:00:00.000Z",
      values: {
        estado: "operativo",
      },
    });
  });

  it("validates unique fields before storing local record operations", async () => {
    const requests: RequestInit[] = [];
    const urls: string[] = [];
    const api = createOpcoApi({
      apiUrl: "https://opco.test",
      fetcher: async (url, init) => {
        urls.push(String(url));
        requests.push(init ?? {});

        return new Response(
          JSON.stringify({
            data: {
              available: false,
              conflicts: [{
                conflictingRecordId: "record_2",
                fieldId: "field_rut",
                fieldName: "RUT",
                message: "Ya existe un registro con este valor en \"RUT\".",
                rejectedValue: "76.123.456-7",
              }],
            },
            ok: true,
          }),
          { status: 200 },
        );
      },
    });

    await expect(api.validateUniqueEntityRecord("token_123", "contract_1", "entity_1", {
      fields: [{ fieldId: "field_rut", value: "76.123.456-7" }],
      recordId: "record_1",
    })).resolves.toMatchObject({
      available: false,
      conflicts: [{ fieldId: "field_rut" }],
    });

    expect(urls[0]).toBe("https://opco.test/api/v1/contracts/contract_1/entities/entity_1/records/validate-unique");
    expect(requests[0].method).toBe("POST");
    expect(JSON.parse(String(requests[0].body))).toEqual({
      fields: [{ fieldId: "field_rut", value: "76.123.456-7" }],
      recordId: "record_1",
    });
  });
});

function legacyComparisonFixture(sourceEntityTypeId:string,mode:"record"|"global") {return {version:1,sourceEntityTypeId,fields:[],fingerprint:comparisonFingerprint(sourceEntityTypeId,[]),applied:{mode}};}

it("times out a retained write response body without changing its command or retrying it", async () => {
  vi.useFakeTimers();
  const diagnostics = vi.fn(), fetcher = vi.fn(async () => new Response(new ReadableStream({ start(controller) {
    controller.enqueue(new TextEncoder().encode('{"ok":true,"data":'));
  } }), { status: 200 }));
  const api = createOpcoApi({ apiUrl: "https://opco.test", fetcher, timeoutMs: 10, onRequestDiagnostics: diagnostics });
  const command = { clientRequestId: "synthetic-request", values: { synthetic: "value" } };
  const request = api.createEntityRecord("synthetic-session", "contract", "entity", command);
  const rejected = expect(request).rejects.toBeInstanceOf(OpcoNetworkError);
  await vi.advanceTimersByTimeAsync(10); await rejected;
  expect(fetcher).toHaveBeenCalledOnce();
  expect((fetcher.mock.calls[0] as unknown as [string, RequestInit])[1]).toMatchObject({ method: "POST", body: JSON.stringify({...command,createEvidenceAcceptance:["original-v1","identity-v1"]}) });
  expect(diagnostics).toHaveBeenCalledWith(expect.objectContaining({ method: "POST", responseStarted: true, httpStatus: 200,
    responseParsedAt: null, operationResult: "transport_timeout", abortControllerTriggered: true }));
});


it("S01 accepts a legacy POST only as identity evidence, never an original version",async()=>{
 const api=createOpcoApi({apiUrl:"https://synthetic.invalid",fetcher:async()=>jsonResponse({ok:true,data:{record:entityRecordFixture}})});
 await expect(api.createEntityRecord("synthetic","contract","entity",{clientRequestId:"same-key",values:{}})).resolves.toMatchObject({record:entityRecordFixture,createAcknowledgement:{version:1,kind:"identity-only",clientRequestId:"same-key",recordId:entityRecordFixture.id}});
});

const syncCapabilitiesFixture={version:1,scope:{contractId:"contract"},records:{create:"original-receipt-v1",legacyReplay:"identity-v1",patch:"original-receipt-v1",reconciliation:"revision-bound-v1"},stateUpdate:{atomicReceipt:true}};
it("negotiates modern capabilities without an application version dependency",async()=>{
 const fetcher=vi.fn(async()=>jsonResponse({ok:true,data:syncCapabilitiesFixture}));const api=createOpcoApi({apiUrl:"https://synthetic.invalid",fetcher});
 expect(await api.getSyncCapabilities("token","contract","entity")).toEqual({profile:"receipt-v1",originalCreateReceipt:true,atomicStateUpdateReceipt:true});expect(fetcher).toHaveBeenCalledOnce();
});
it("recognizes missing capabilities only after an authorized legacy entity read",async()=>{
 const paths:string[]=[];const api=createOpcoApi({apiUrl:"https://synthetic.invalid",fetcher:async url=>{
  paths.push(String(url));return String(url).endsWith("sync-capabilities")?new Response("Not found",{status:404}):jsonResponse({ok:true,data:{entity:{id:"entity",fields:[]}}});
 }});
 expect(await api.getSyncCapabilities("token","contract","entity")).toEqual({profile:"legacy-v1",originalCreateReceipt:false,atomicStateUpdateReceipt:false});expect(paths).toHaveLength(2);
});
it.each([401,403,500,503])("does not downgrade HTTP %i to legacy",async status=>{
 const fetcher=vi.fn(async()=>jsonResponse({ok:false,error:{code:"SYNTHETIC_DENIAL",message:"Unavailable"}},status));const api=createOpcoApi({apiUrl:"https://synthetic.invalid",fetcher});
 await expect(api.getSyncCapabilities("token","contract","entity")).rejects.toMatchObject({status});expect(fetcher).toHaveBeenCalledOnce();
});
it("does not downgrade a network failure or corrupt capabilities",async()=>{
 for(const fetcher of[async()=>{throw Error("offline");},async()=>jsonResponse({ok:true,data:{...syncCapabilitiesFixture,version:2}})]){
  const api=createOpcoApi({apiUrl:"https://synthetic.invalid",fetcher});await expect(api.getSyncCapabilities("token","contract","entity")).rejects.toThrow();
 }
});
it("rechecks capabilities after a Core rollback instead of persisting a stale promise",async()=>{
 let modern=true;const api=createOpcoApi({apiUrl:"https://synthetic.invalid",fetcher:async url=>String(url).endsWith("sync-capabilities")?
 modern?jsonResponse({ok:true,data:syncCapabilitiesFixture}):new Response("Not found",{status:404}):jsonResponse({ok:true,data:{entity:{id:"entity",fields:[]}}})});
 expect((await api.getSyncCapabilities("token","contract","entity")).profile).toBe("receipt-v1");modern=false;
 expect((await api.getSyncCapabilities("token","contract","entity")).profile).toBe("legacy-v1");modern=true;
 expect((await api.getSyncCapabilities("token","contract","entity")).profile).toBe("receipt-v1");
});
it("negotiates individual guarantees instead of requiring every modern feature",async()=>{
 const api=createOpcoApi({apiUrl:"https://synthetic.invalid",fetcher:async()=>jsonResponse({ok:true,data:{...syncCapabilitiesFixture,records:{...syncCapabilitiesFixture.records,create:"identity-v1",reconciliation:"hydrate-only"},stateUpdate:{atomicReceipt:false}}})});
 expect(await api.getSyncCapabilities("token","contract","entity")).toEqual({profile:"receipt-v1",originalCreateReceipt:false,atomicStateUpdateReceipt:false});
});
