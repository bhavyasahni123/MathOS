"use client";
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function csrf() {
  const response = await fetch("/api/admin/auth/session", {
    cache: "no-store",
  });
  if (!response.ok) {
    if (response.status === 401)
      window.location.assign(
        new URL("/admin/login", window.location.origin).href,
      );
    throw new ApiError(
      "Your session is unavailable. Sign in again.",
      response.status,
    );
  }
  return (await response.json()).csrfToken as string;
}
export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (method !== "GET") {
    headers["Content-Type"] = "application/json";
    headers["X-CSRF-Token"] = await csrf();
  }
  const response = await fetch(`/api/admin${path}`, {
    method,
    headers,
    cache: "no-store",
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401)
      window.location.assign(
        new URL("/admin/login", window.location.origin).href,
      );
    throw new ApiError(result.error ?? "Request failed.", response.status);
  }
  return result;
}
export async function uploadImage(
  file: File,
  progress?: (value: number) => void,
) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 3 * 1024 * 1024
  )
    throw new Error("Choose a PNG, JPEG, or WebP image up to 3 MiB.");
  const token = await csrf();
  return new Promise<{ id: string; alt: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/media");
    xhr.setRequestHeader("X-CSRF-Token", token);
    xhr.timeout = 60000;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable)
        progress?.(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      try {
        const value = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) resolve(value);
        else reject(new Error(value.error ?? "Upload failed."));
      } catch {
        reject(new Error("Upload failed."));
      }
    };
    xhr.onerror = xhr.ontimeout = () =>
      reject(new Error("Upload connection failed. Try again."));
    const form = new FormData();
    form.set("file", file);
    xhr.send(form);
  });
}
