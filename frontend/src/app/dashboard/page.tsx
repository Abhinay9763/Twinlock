"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { apiCall } from "@/lib/api";

interface FileItem {
  id: number;
  filename: string;
  created_at: string;
}

export default function Dashboard() {
  const router = useRouter();
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragCounterRef = useRef(0);

  const fetchFiles = async () => {
    try {
      const data = await apiCall("/files");
      setFiles(data);
    } catch (err: any) {
      if (err.message?.includes("401") || err.message?.includes("403")) {
        localStorage.removeItem("twinlock_token");
        router.push("/");
      } else {
        setError("Could not load files. Is the backend running?");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("twinlock_token");
    if (!token) { router.push("/login"); return; }
    fetchFiles();
  }, []);

  // Global drag-and-drop on the whole window
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current++;
      setIsDragging(true);
    };
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current--;
      if (dragCounterRef.current === 0) setIsDragging(false);
    };
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounterRef.current = 0;
      setIsDragging(false);
      const droppedFiles = Array.from(e.dataTransfer?.files || []);
      if (droppedFiles.length > 0) uploadFiles(droppedFiles);
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);

    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
    };
  }, [uploading]);

  const uploadFiles = async (filesToUpload: File[]) => {
    if (uploading || filesToUpload.length === 0) return;

    setUploading(true);
    setError("");

    const token = localStorage.getItem("twinlock_token");

    for (const file of filesToUpload) {
      if (file.size > 200 * 1024 * 1024) {
        setError((prev) => prev ? `${prev} | ${file.name} exceeds 200MB limit.` : `${file.name} exceeds 200MB limit.`);
        continue;
      }

      const formData = new FormData();
      formData.append("file", file);

      try {
        const res = await fetch("http://127.0.0.1:8000/upload", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || `Error ${res.status}`);
        }
      } catch (err: any) {
        setError((prev) => prev ? `${prev} | Failed to upload ${file.name}.` : `Failed to upload ${file.name}.`);
      }
    }

    await fetchFiles();
    setUploading(false);
    if (inputRef.current) inputRef.current.value = "";
  };

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length > 0) uploadFiles(selectedFiles);
  };

  const handleDownload = async (fileId: number, filename: string) => {
    setError("");
    try {
      const token = localStorage.getItem("twinlock_token");
      const res = await fetch(`http://127.0.0.1:8000/download/${fileId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`Download failed: ${res.status}`);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (err: any) {
      setError("Failed to download file.");
    }
  };

  const handleDelete = async (fileId: number) => {
    if (!confirm("Are you sure you want to delete this file?")) return;
    setError("");
    try {
      const token = localStorage.getItem("twinlock_token");
      const res = await fetch(`http://127.0.0.1:8000/files/${fileId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`Delete failed: ${res.status}`);
      await fetchFiles();
    } catch (err: any) {
      setError("Failed to delete file.");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("twinlock_token");
    router.push("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-400">Loading secure vault...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-200 p-6 md:p-12 font-sans">
      
      {/* Full-page drag overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-50 bg-blue-500/20 border-4 border-blue-500 border-dashed flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <svg className="w-20 h-20 text-blue-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            <p className="text-blue-300 text-3xl font-bold">Drop to Upload</p>
            <p className="text-blue-400/70 mt-2">Release your file to securely encrypt and store it</p>
          </div>
        </div>
      )}

      <div className="max-w-5xl mx-auto space-y-8">

        <header className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white/5 p-6 rounded-2xl border border-white/10 backdrop-blur-md shadow-2xl">
          <div>
            <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-emerald-400">TwinLock Vault</h1>
            <p className="text-slate-400 text-sm mt-1 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse inline-block"></span>
              Encrypted & 2FA Protected
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="mt-4 md:mt-0 px-4 py-2 bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded-lg border border-red-500/20 text-sm font-medium transition-colors"
          >
            Sign Out
          </button>
        </header>

        {error && (
          <div className="p-4 bg-red-500/20 border border-red-500/50 rounded-xl text-red-200 flex justify-between items-center">
            <span>{error}</span>
            <button onClick={() => setError("")} className="ml-4 text-red-400 hover:text-red-200">✕</button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* Upload Box */}
          <div className="lg:col-span-1">
            <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl">
              <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
                Secure Upload
              </h2>

              {/* THE INPUT — always render it */}
              <input
                ref={inputRef}
                type="file"
                id="file-upload-input"
                className="hidden"
                onChange={onInputChange}
                disabled={uploading}
                multiple
              />

              {/* THE BUTTON — a plain label that targets the input */}
              <label
                htmlFor="file-upload-input"
                className={`flex flex-col items-center justify-center w-full border-2 border-dashed rounded-xl p-10 text-center transition-all ${
                  uploading
                    ? "border-blue-500 bg-blue-500/10 cursor-not-allowed"
                    : "border-slate-600 hover:border-blue-500 hover:bg-blue-500/5 cursor-pointer"
                }`}
              >
                {uploading ? (
                  <>
                    <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-3"></div>
                    <p className="text-blue-400 font-medium">Uploading...</p>
                  </>
                ) : (
                  <>
                    <div className="w-14 h-14 bg-blue-500/20 rounded-full flex items-center justify-center mb-3">
                      <svg className="w-7 h-7 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                      </svg>
                    </div>
                    <p className="text-slate-300 font-semibold mb-1">Click to browse files</p>
                    <p className="text-slate-500 text-xs">or drag & drop anywhere on the page</p>
                    <p className="text-slate-600 text-xs mt-2">Max 200MB</p>
                  </>
                )}
              </label>
            </div>
          </div>

          {/* File List */}
          <div className="lg:col-span-2">
            <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl min-h-[400px]">
              <h2 className="text-xl font-semibold text-white mb-6 flex items-center gap-2">
                <svg className="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                My Encrypted Files
                <span className="ml-auto text-sm font-normal text-slate-500">{files.length} file{files.length !== 1 ? "s" : ""}</span>
              </h2>

              {files.length === 0 ? (
                <div className="text-center py-16 flex flex-col items-center">
                  <svg className="w-16 h-16 text-slate-700 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <p className="text-slate-500">Your vault is empty</p>
                  <p className="text-slate-600 text-sm mt-1">Upload a file to get started</p>
                </div>
              ) : (
                <div className="space-y-3 overflow-y-auto max-h-[500px] pr-1">
                  {files.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between p-4 bg-slate-800/50 hover:bg-slate-700/50 border border-slate-700 rounded-xl transition-colors"
                    >
                      <div className="flex items-center overflow-hidden">
                        <div className="p-2 bg-emerald-500/10 rounded-lg mr-3 flex-shrink-0">
                          <svg className="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                        </div>
                        <div className="truncate">
                          <p className="text-slate-200 font-medium truncate">{file.filename}</p>
                          <p className="text-slate-500 text-xs mt-0.5">
                            {new Date(file.created_at).toLocaleDateString()} at {new Date(file.created_at).toLocaleTimeString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center ml-3 flex-shrink-0 gap-2">
                        <button
                          onClick={() => handleDownload(file.id, file.filename)}
                          className="flex items-center gap-1.5 px-3 py-2 bg-blue-500/10 hover:bg-blue-500 text-blue-400 hover:text-white rounded-lg border border-blue-500/20 hover:border-transparent text-sm font-medium transition-all"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                          </svg>
                          Download
                        </button>
                        <button
                          onClick={() => handleDelete(file.id)}
                          className="flex items-center gap-1.5 px-3 py-2 bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white rounded-lg border border-red-500/20 hover:border-transparent text-sm font-medium transition-all"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
