const ALLOWED_METHODS = new Set(["GET", "POST", "PATCH", "DELETE"]);

export class ApiError extends Error {
  constructor(message, {
    kind,
    status = null,
    code = null,
    details = null,
    url = null,
    cause,
  } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.details = details;
    this.url = url;
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function normalizeBaseUrl(baseUrl) {
  if (typeof baseUrl !== "string" || baseUrl.trim().length === 0) {
    throw new TypeError("baseUrl должен быть непустой строкой.");
  }

  let parsed;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new TypeError("baseUrl должен быть корректным абсолютным URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new TypeError("baseUrl должен использовать протокол http или https.");
  }

  if (parsed.search !== "" || parsed.hash !== "") {
    throw new TypeError("baseUrl не должен содержать query-параметры или hash.");
  }

  return parsed.href.replace(/\/+$/, "");
}

export function buildUrl(baseUrl, path, query = {}) {
  const normalizedBase = normalizeBaseUrl(baseUrl);

  if (typeof path !== "string" || path.trim().length === 0) {
    throw new TypeError("path должен быть непустой строкой.");
  }

  if (query !== undefined && !isPlainObject(query)) {
    throw new TypeError("query должен быть обычным объектом.");
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${normalizedBase}${normalizedPath}`);

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, String(value));
    }
  }

  return url.href;
}

export function createApiClient({
  baseUrl,
  fetchFn = globalThis.fetch,
  timeoutMs = 3000,
} = {}) {
  const normalizedBase = normalizeBaseUrl(baseUrl);

  if (typeof fetchFn !== "function") {
    throw new TypeError("fetchFn должен быть функцией.");
  }

  if (typeof timeoutMs !== "number" || !Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) {
    throw new TypeError("timeoutMs должен быть положительным целым числом.");
  }

  async function requestJson(path, { method = "GET", query, body, signal, timeoutMs: requestTimeoutMs } = {}) {
    if (typeof method !== "string") {
      throw new TypeError("HTTP-метод должен быть строкой.");
    }

    const normalizedMethod = method.trim().toUpperCase();
    if (!ALLOWED_METHODS.has(normalizedMethod)) {
      throw new TypeError(`Неподдерживаемый HTTP-метод: ${method}.`);
    }

    if (normalizedMethod === "GET" && body !== undefined) {
      throw new TypeError("Запрос GET не должен содержать тело body.");
    }

    const effectiveTimeout = requestTimeoutMs ?? timeoutMs;
    if (
      typeof effectiveTimeout !== "number"
      || !Number.isSafeInteger(effectiveTimeout)
      || effectiveTimeout <= 0
    ) {
      throw new TypeError("timeoutMs должен быть положительным целым числом.");
    }

    if (signal !== undefined && signal !== null && !(signal instanceof AbortSignal)) {
      throw new TypeError("signal должен быть экземпляром AbortSignal.");
    }

    const url = buildUrl(normalizedBase, path, query);
    const timeoutSignal = AbortSignal.timeout(effectiveTimeout);
    const combinedSignal = signal
      ? AbortSignal.any([signal, timeoutSignal])
      : timeoutSignal;

    const headers = {
      Accept: "application/json",
    };

    const fetchOptions = {
      method: normalizedMethod,
      headers,
      signal: combinedSignal,
    };

    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      fetchOptions.body = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetchFn(url, fetchOptions);
    } catch (error) {
      if (signal?.aborted) {
        throw new ApiError("Запрос отменён вызывающим кодом.", {
          kind: "aborted",
          url,
          cause: error,
        });
      }

      if (timeoutSignal.aborted || error?.name === "TimeoutError") {
        throw new ApiError(`Превышено время ожидания ответа (${effectiveTimeout} мс).`, {
          kind: "timeout",
          url,
          cause: error,
        });
      }

      throw new ApiError(`Сетевая ошибка при обращении к ${url}.`, {
        kind: "network",
        url,
        cause: error,
      });
    }

    if (!response || typeof response.ok !== "boolean" || typeof response.status !== "number") {
      throw new ApiError("fetchFn вернул некорректный объект ответа.", {
        kind: "invalid-response",
        url,
      });
    }

    const contentType = response.headers?.get?.("content-type") ?? "";
    const isJsonContent = contentType.toLowerCase().includes("application/json");

    if (!response.ok) {
      let code = null;
      let details = null;
      let message = `Ошибка HTTP ${response.status}.`;

      if (isJsonContent && typeof response.json === "function") {
        try {
          const errorPayload = await response.json();
          if (isPlainObject(errorPayload?.error)) {
            if (typeof errorPayload.error.code === "string") {
              code = errorPayload.error.code;
            }
            if (typeof errorPayload.error.message === "string" && errorPayload.error.message.trim()) {
              message = errorPayload.error.message;
            }
            if ("details" in errorPayload.error) {
              details = errorPayload.error.details;
            }
          }
        } catch {
          // Сохраняем исходный статус HTTP, если тело ошибки не является корректным JSON.
        }
      }

      throw new ApiError(message, {
        kind: "http",
        status: response.status,
        code,
        details,
        url,
      });
    }

    if (response.status === 204) {
      return null;
    }

    if (!isJsonContent) {
      throw new ApiError(`Ожидался JSON-ответ, получен Content-Type: "${contentType}".`, {
        kind: "invalid-response",
        url,
      });
    }

    try {
      return await response.json();
    } catch (error) {
      throw new ApiError("Не удалось разобрать JSON из ответа сервера.", {
        kind: "invalid-response",
        url,
        cause: error,
      });
    }
  }

  return { requestJson };
}
