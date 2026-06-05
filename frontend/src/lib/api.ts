export const API_BASE_URL = "http://localhost:8000";

export async function apiCall(endpoint: string, options: RequestInit = {}) {
  const token = localStorage.getItem("twinlock_token");
  
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  
  const isFormData = options.body instanceof FormData || (options.body && (options.body as any).constructor?.name === "FormData");
  
  if (!isFormData && options.body) {
    headers.set("Content-Type", "application/json");
  } else if (isFormData) {
    // Let the browser set the content type for FormData (boundary)
    headers.delete("Content-Type");
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "API request failed");
  }

  // If response is a file download
  const contentType = response.headers.get("content-type");
  if (contentType && contentType.includes("application/octet-stream")) {
    return response.blob();
  }

  return response.json();
}
