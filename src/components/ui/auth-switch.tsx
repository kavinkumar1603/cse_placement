"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";
import { loginAction } from "@/app/(auth)/login/actions";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";

export default function AuthSwitch() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = (values: LoginInput) => {
    setServerError(null);
    startTransition(async () => {
      const result = await loginAction(values);
      if (result?.error) {
        setServerError(result.error);
      }
    });
  };

  return (
    <div className="auth-switch">
      <style>{`
        .auth-switch,
        .auth-switch * {
          box-sizing: border-box;
        }

        .auth-switch {
          font-family: var(--font-sans), 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          background: #ffffff;
          min-height: 100vh;
          width: 100%;
          display: flex;
          padding: 0;
        }

        .auth-container {
          position: relative;
          width: 100%;
          min-height: 100vh;
          background: #ffffff;
          border-radius: 0;
          overflow: hidden;
        }

        .auth-container::before {
          content: "";
          position: absolute;
          height: 2400px;
          width: 2400px;
          top: -8%;
          right: 48%;
          transform: translateY(-50%);
          background: linear-gradient(-45deg, #7367f0 0%, #5b4ee6 55%, #7c6ff2 100%);
          border-radius: 50%;
          z-index: 6;
        }

        .forms-container {
          position: absolute;
          width: 100%;
          height: 100%;
          top: 0;
          left: 0;
        }

        .signin-wrapper {
          position: absolute;
          top: 50%;
          transform: translate(-50%, -50%);
          left: 75%;
          width: 50%;
          display: flex;
          justify-content: center;
          z-index: 5;
        }

        .sign-in-form {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-direction: column;
          width: 100%;
          max-width: 480px;
          padding: 0 2rem;
        }

        .auth-title {
          font-size: 2.5rem;
          color: #1e293b;
          margin-bottom: 8px;
          font-weight: 700;
          letter-spacing: -0.025em;
        }

        .auth-subtitle {
          font-size: 1rem;
          color: #64748b;
          margin-bottom: 26px;
          text-align: center;
        }

        .input-field {
          width: 100%;
          background-color: #f1f5f9;
          margin: 10px 0;
          height: 58px;
          border-radius: 58px;
          display: flex;
          align-items: center;
          padding: 0 22px;
          gap: 14px;
          border: 1.5px solid transparent;
          transition: 0.25s ease;
        }

        .input-field:focus-within {
          background-color: #ffffff;
          border-color: #7367f0;
          box-shadow: 0 0 0 3px rgba(115, 103, 240, 0.15);
        }

        .input-field.input-invalid {
          border-color: #ef4444;
          background-color: #fef2f2;
        }

        .input-icon {
          color: #64748b;
          flex-shrink: 0;
        }

        .input-field:focus-within .input-icon {
          color: #7367f0;
        }

        .input-field input {
          background: none;
          outline: none;
          border: none;
          line-height: 1.25;
          font-weight: 500;
          font-size: 1rem;
          color: #0f172a;
          width: 100%;
        }

        .input-field input::placeholder {
          color: #94a3b8;
          font-weight: 400;
        }

        .toggle-pw-btn {
          background: none;
          border: none;
          padding: 4px;
          color: #64748b;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 9999px;
          transition: color 0.2s;
        }

        .toggle-pw-btn:hover {
          color: #0f172a;
        }

        .field-error {
          width: 100%;
          text-align: left;
          padding-left: 18px;
          font-size: 0.75rem;
          color: #dc2626;
          margin-top: -2px;
          margin-bottom: 4px;
        }

        .auth-alert {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 14px;
          margin-bottom: 10px;
          border-radius: 14px;
          border: 1px solid rgba(239, 68, 68, 0.3);
          background-color: #fef2f2;
          color: #b91c1c;
          font-size: 0.825rem;
        }

        .auth-btn {
          width: 100%;
          background-color: #7367f0;
          border: none;
          outline: none;
          height: 54px;
          border-radius: 54px;
          color: #fff;
          font-weight: 600;
          margin: 18px 0 12px;
          cursor: pointer;
          transition: 0.25s ease;
          font-size: 1rem;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          box-shadow: 0 8px 20px rgba(115, 103, 240, 0.3);
        }

        .auth-btn:hover:not(:disabled) {
          background-color: #6256e5;
          transform: translateY(-1px);
          box-shadow: 0 10px 24px rgba(115, 103, 240, 0.38);
        }

        .auth-btn:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        .auth-footer-note {
          margin-top: 8px;
          font-size: 0.75rem;
          color: #64748b;
          text-align: center;
          line-height: 1.5;
        }

        .panels-container {
          position: absolute;
          height: 100%;
          width: 100%;
          top: 0;
          left: 0;
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          pointer-events: none;
        }

        .left-panel {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          z-index: 7;
          padding: 3rem 17% 2.5rem 12%;
        }

        .panel-content {
          color: #fff;
          max-width: 400px;
        }

        .panel-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 64px;
          height: 64px;
          border-radius: 18px;
          background: rgba(255, 255, 255, 0.16);
          border: 1px solid rgba(255, 255, 255, 0.28);
          margin: 0 auto 22px;
          color: #ffffff;
        }

        .panel-content h3 {
          font-weight: 700;
          line-height: 1.25;
          font-size: 2rem;
          margin-bottom: 12px;
        }

        .panel-content p {
          font-size: 1.02rem;
          line-height: 1.65;
          color: rgba(255, 255, 255, 0.9);
        }

        .panel-meta {
          margin-top: 18px;
          padding-top: 16px;
          border-top: 1px solid rgba(255, 255, 255, 0.2);
          font-size: 0.78rem;
          font-weight: 500;
          color: rgba(255, 255, 255, 0.82);
        }

        @media (max-width: 870px) {
          .auth-container {
            min-height: 100vh;
          }
          .auth-container::before {
            width: 1500px;
            height: 1500px;
            transform: translateX(-50%);
            left: 30%;
            bottom: 66%;
            right: initial;
            top: initial;
          }
          .panels-container {
            grid-template-columns: 1fr;
            grid-template-rows: 1fr 2fr;
          }
          .left-panel {
            grid-row: 1 / 2;
            padding: 1.75rem 8%;
          }
          .panel-badge {
            width: 44px;
            height: 44px;
            margin-bottom: 10px;
          }
          .panel-content h3 {
            font-size: 1.25rem;
            margin-bottom: 6px;
          }
          .panel-content p {
            font-size: 0.8rem;
          }
          .panel-meta {
            display: none;
          }
          .signin-wrapper {
            width: 100%;
            left: 50%;
            top: 67%;
            transform: translate(-50%, -50%);
          }
        }

        @media (max-width: 570px) {
          .auth-switch {
            padding: 0;
          }
          .sign-in-form {
            padding: 0 1.25rem;
          }
        }
      `}</style>

      <div className="auth-container">
        <div className="forms-container">
          <div className="signin-wrapper">
            <form className="sign-in-form" onSubmit={handleSubmit(onSubmit)} noValidate>
              <h2 className="auth-title">Sign in</h2>
              <p className="auth-subtitle">
                CSE Department Staff Portal • Sri Eshwar College
              </p>

              {serverError && (
                <div role="alert" className="auth-alert">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{serverError}</span>
                </div>
              )}

              <div className={`input-field ${errors.email ? "input-invalid" : ""}`}>
                <Mail className="input-icon h-4 w-4" aria-hidden="true" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="Staff email (e.g. faculty@sece.ac.in)"
                  aria-invalid={Boolean(errors.email)}
                  disabled={isPending}
                  suppressHydrationWarning
                  {...register("email")}
                />
              </div>
              {errors.email && <p className="field-error">{errors.email.message}</p>}

              <div className={`input-field ${errors.password ? "input-invalid" : ""}`}>
                <Lock className="input-icon h-4 w-4" aria-hidden="true" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Password"
                  aria-invalid={Boolean(errors.password)}
                  disabled={isPending}
                  suppressHydrationWarning
                  {...register("password")}
                />
                <button
                  type="button"
                  suppressHydrationWarning
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="toggle-pw-btn"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.password && <p className="field-error">{errors.password.message}</p>}

              <button
                type="submit"
                className="auth-btn"
                disabled={isPending}
                suppressHydrationWarning
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Signing in...
                  </>
                ) : (
                  "Sign In"
                )}
              </button>

              <p className="auth-footer-note">
                Authorized department staff only. Contact the placement admin for access.
              </p>
            </form>
          </div>
        </div>

        <div className="panels-container">
          <div className="left-panel">
            <div className="panel-content">
              <div className="panel-badge">
                <GraduationCap className="h-7 w-7" aria-hidden="true" />
              </div>
              <h3>CSE Placement Portal</h3>
              <p>
                Manage campus recruitment drives, domain-based student matching, and placement analytics in one place.
              </p>
              <div className="panel-meta">
                Sri Eshwar College of Engineering • Coimbatore
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
