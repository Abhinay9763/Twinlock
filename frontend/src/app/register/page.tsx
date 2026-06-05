"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiCall } from "@/lib/api";
import Link from "next/link";

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  
  // Registration success state
  const [qrCodeBase64, setQrCodeBase64] = useState("");
  const [totpSecret, setTotpSecret] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    
    setLoading(true);

    try {
      const res = await apiCall("/register", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });

      setQrCodeBase64(res.qr_code);
      setTotpSecret(res.totp_secret);
      setIsSuccess(true);
    } catch (err: any) {
      setError(err.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white/10 backdrop-blur-lg rounded-2xl shadow-2xl p-8 border border-white/20 relative overflow-hidden">
        {/* Decorative elements */}
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-400 to-teal-500"></div>
        <div className="absolute -left-20 -top-20 w-40 h-40 bg-emerald-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20"></div>

        <div className="text-center mb-8 relative z-10">
          <h1 className="text-3xl font-bold text-white mb-2 tracking-tight">Create Account</h1>
          <p className="text-slate-300 text-sm">Join TwinLock Cloud for secure storage</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-200 text-sm text-center relative z-10">
            {error}
          </div>
        )}

        {!isSuccess ? (
          <form onSubmit={handleRegister} className="space-y-6 relative z-10">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Username</label>
                <input 
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                  placeholder="Choose a username"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Password</label>
                <input 
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                  placeholder="••••••••"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Confirm Password</label>
                <input 
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            <button 
              type="submit" 
              disabled={loading}
              className="w-full py-3 px-4 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-medium rounded-lg shadow-lg hover:shadow-emerald-500/25 transition-all transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Creating Account..." : "Register"}
            </button>
          </form>
        ) : (
          <div className="space-y-6 relative z-10 animate-in fade-in zoom-in duration-500 text-center">
            <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-500/50">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
            </div>
            <h2 className="text-xl font-bold text-white">Registration Successful!</h2>
            <div className="bg-white/5 p-4 rounded-lg border border-white/10 flex flex-col items-center">
              <p className="text-slate-300 text-sm mb-4">Scan this QR Code with your Google Authenticator app:</p>
              
              {qrCodeBase64 && (
                <div className="bg-white p-2 rounded-xl mb-4 shadow-lg border-4 border-white">
                  <img src={qrCodeBase64} alt="2FA QR Code" className="w-48 h-48" />
                </div>
              )}
              
              <p className="text-slate-300 text-sm mb-2">Or enter this setup key manually:</p>
              <div className="bg-black/30 py-2 px-4 rounded-md text-emerald-400 font-mono tracking-widest text-lg mb-2 select-all w-full break-all">
                {totpSecret}
              </div>
              <p className="text-xs text-slate-400">Save this key. You will need it to log in.</p>
            </div>
            
            <button 
              onClick={() => router.push("/")}
              className="w-full py-3 px-4 bg-white/10 hover:bg-white/20 text-white font-medium rounded-lg border border-white/20 transition-all"
            >
              Proceed to Login
            </button>
          </div>
        )}

        {!isSuccess && (
          <div className="mt-6 text-center text-sm text-slate-400 relative z-10">
            Already have an account?{" "}
            <button onClick={() => router.push("/login")} className="text-emerald-400 hover:text-emerald-300 font-medium transition-colors">
              Log in here
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
