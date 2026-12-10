import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { User, Mail, Phone, Lock, ShieldCheck } from "lucide-react";

import { ROUTES } from "@/constants";
import { UIButton, UIInput, UICheckbox, UIAlert } from "@/components/ui";
import SocialButton from "../../components/SocialButton";
import DashboardPreview from "../../components/DashboardPreview";

const RegisterDesktopPage = ({
  formData,
  formErrors,
  agree,
  isLoading,
  error,
  handleChange,
  handleAgreeChange,
  handleSubmit,
}) => {
  return (
    <section className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center bg-bg px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-6 selection:bg-primary-soft selection:text-primary">
      {/* Background ambient glows using theme tokens */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-32 -left-32 size-96 rounded-full bg-primary-soft blur-3xl opacity-60" />
        <div className="absolute -bottom-32 -right-32 size-96 rounded-full bg-info-soft blur-3xl opacity-60" />
      </div>

      {/* Main Outer Container: Multi-Device Responsive (max-w-[1140px], rounded-[16px]) */}
      <motion.div
        initial={{ opacity: 0, transform: "translateY(12px) scale(0.98)" }}
        animate={{ opacity: 1, transform: "translateY(0px) scale(1)" }}
        transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
        className="relative z-10 my-auto grid w-full max-w-[1140px] overflow-hidden rounded-[16px] border border-border bg-surface shadow-[var(--app-shadow-lg)] lg:grid-cols-12"
      >
        {/* ── LEFT PANEL: Form (Responsive for Tablets & Desktops) ───── */}
        <div className="flex flex-col justify-between p-5 sm:p-6 lg:p-7 xl:p-8 lg:col-span-6 xl:col-span-5">
          {/* Brand Logo Header */}
          <div className="flex items-center gap-2.5">
            <div className="flex size-8.5 items-center justify-center rounded-[8px] bg-primary text-primary-contrast shadow-xs">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2L2 7.5V16.5L12 22L22 16.5V7.5L12 2ZM13 7V11H17V13H13V17H11V13H7V11H11V7H13Z" />
              </svg>
            </div>
            <span className="text-lg font-bold tracking-tight text-text">
              Pharma<span className="text-primary">ERP</span>
            </span>
          </div>

          {/* Form Content: Centered constraint on tablets, full on desktop split */}
          <div className="my-auto mx-auto w-full max-w-[420px] py-1.5 lg:mx-0">
            <div>
              {/* Page Title: Exactly one <h1> per page */}
              <h1 className="text-[25px] font-extrabold tracking-tight text-text leading-tight">
                Create an Account
              </h1>
              {/* Secondary Body Text */}
              <p className="mt-1 text-sm text-text-muted leading-[1.5]">
                Join now to streamline your pharmacy operations from day one.
              </p>
            </div>

            {/* Error Banner */}
            {(error || formErrors.submit) && (
              <UIAlert
                type="error"
                variant="soft"
                icon={<ShieldCheck size={16} className="shrink-0 text-error" />}
                className="mt-2.5 p-2 rounded-[8px] text-xs font-medium"
              >
                {error || formErrors.submit}
              </UIAlert>
            )}

            {/* Registration Form with ergonomic 2-col row pairs to eliminate scroll */}
            <form onSubmit={handleSubmit} noValidate className="mt-3.5">
              <div className="flex flex-col gap-2.5">
                {/* Full Name Input */}
                <UIInput
                  id="desktop-name"
                  type="text"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleChange}
                  disabled={isLoading}
                  placeholder="Full Name"
                  autoComplete="name"
                  required
                  size="md"
                  variant="outline"
                  containerClassName="h-[40px] rounded-[10px]"
                  startIcon={<User size={15} />}
                  error={formErrors.fullName}
                />

                {/* Email & Mobile 2-Column Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <UIInput
                    id="desktop-email"
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    disabled={isLoading}
                    placeholder="Email Address"
                    autoComplete="email"
                    required
                    size="md"
                    variant="outline"
                    containerClassName="h-[40px] rounded-[10px]"
                    startIcon={<Mail size={15} />}
                    error={formErrors.email}
                  />

                  <UIInput
                    id="desktop-phone"
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    disabled={isLoading}
                    placeholder="Mobile (Optional)"
                    autoComplete="tel"
                    size="md"
                    variant="outline"
                    containerClassName="h-[40px] rounded-[10px]"
                    startIcon={<Phone size={15} />}
                    error={formErrors.phone}
                    maxLength={10}
                  />
                </div>

                {/* Password & Confirm Password 2-Column Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <UIInput
                    id="desktop-password"
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    disabled={isLoading}
                    placeholder="Password"
                    autoComplete="new-password"
                    required
                    showPasswordToggle={true}
                    size="md"
                    variant="outline"
                    containerClassName="h-[40px] rounded-[10px]"
                    startIcon={<Lock size={15} />}
                    error={formErrors.password}
                  />

                  <UIInput
                    id="desktop-confirm-password"
                    type="password"
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    disabled={isLoading}
                    placeholder="Confirm Password"
                    autoComplete="new-password"
                    required
                    showPasswordToggle={true}
                    size="md"
                    variant="outline"
                    containerClassName="h-[40px] rounded-[10px]"
                    startIcon={<Lock size={15} />}
                    error={formErrors.confirmPassword}
                  />
                </div>

                {/* Terms of Service & Privacy Policy Checkbox */}
                <div className="pt-0.5">
                  <UICheckbox
                    id="desktop-agree"
                    name="agree"
                    checked={agree}
                    onChange={(checked) => handleAgreeChange({ target: { checked } })}
                    disabled={isLoading}
                    error={formErrors.agree}
                    size="sm"
                    label={
                      <span className="text-xs text-text-muted leading-[1.4]">
                        I agree to the{" "}
                        <Link
                          to="/terms"
                          className="font-semibold text-primary hover:underline"
                        >
                          Terms
                        </Link>{" "}
                        and{" "}
                        <Link
                          to="/privacy"
                          className="font-semibold text-primary hover:underline"
                        >
                          Privacy Policy
                        </Link>
                      </span>
                    }
                  />
                </div>

                {/* Register CTA Button */}
                <UIButton
                  type="submit"
                  variant="primary"
                  size="md"
                  fullWidth
                  isLoading={isLoading}
                  loadingText="Creating Account..."
                  className="mt-1 h-[42px] rounded-[8px] text-sm font-bold shadow-[var(--app-shadow-sm)] hover:shadow-[var(--app-shadow-md)]"
                >
                  Register
                </UIButton>
              </div>
            </form>

            {/* Divider "Or Register With" */}
            <div className="relative my-3 flex items-center justify-center">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <span className="relative bg-surface px-3 text-xs text-text-muted">
                Or Register With
              </span>
            </div>

            {/* Social Google Button & Sign In Link */}
            <div className="flex flex-col gap-3">
              <SocialButton
                provider="google"
                label="Sign in with Google"
                disabled={isLoading}
                fullWidth
              />

              <p className="text-center text-sm text-text-muted leading-[1.5]">
                Already Have An Account?{" "}
                <Link
                  to={ROUTES.LOGIN}
                  className="font-bold text-primary transition-colors hover:text-primary-hover hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 rounded-[4px]"
                >
                  Sign In.
                </Link>
              </p>
            </div>
          </div>

          {/* Bottom subtle footer */}
          <div className="mt-2 flex items-center justify-between text-xs text-text-muted/70 leading-[1.5]">
            <span>© {new Date().getFullYear()} PharmaERP Enterprises Ltd.</span>
            <Link to="/privacy" className="hover:text-text hover:underline">
              Privacy Policy
            </Link>
          </div>
        </div>

        {/* ── RIGHT PANEL: Hero Card (Auto-hidden on Tablet single-col, visible on lg+) ── */}
        <div className="relative hidden p-3.5 lg:col-span-6 xl:col-span-7 lg:flex">
          <div
            className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-[14px] p-5 lg:p-6"
            style={{
              background:
                "linear-gradient(135deg, var(--app-color-primary) 0%, var(--app-color-primary-hover) 100%)",
            }}
          >
            {/* Ambient geometric background glow */}
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.18),transparent_40%),radial-gradient(circle_at_80%_80%,rgba(255,255,255,0.14),transparent_45%)]" />

            {/* Dashboard UI Preview Component */}
            <DashboardPreview />
          </div>
        </div>
      </motion.div>
    </section>
  );
};

export default RegisterDesktopPage;
