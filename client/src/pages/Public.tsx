import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useState,
} from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Clock3,
  Eye,
  EyeOff,
  FileText,
  Globe2,
  House,
  LockKeyhole,
  Loader2,
  Menu,
  MessageCircle,
  Printer,
  RotateCcw,
  Send,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";
import { api, APP_NAME, type Customer, type Estimate, money } from "@/lib/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  EmptyState,
  Loading,
  Logo,
  Modal,
} from "@/components/primitives";
import "./public.css";

const DEMO_PASSWORD = "Demo@12345";
const DEMOS = [
  ["AC owner", "owner@coolbreeze.demo"],
  ["AC manager", "manager@coolbreeze.demo"],
  ["AC sales rep", "arun@coolbreeze.demo"],
  ["AC dispatcher", "dispatch@coolbreeze.demo"],
  ["Solar owner", "owner@suryakiran.demo"],
  ["Solar rep", "deepa@suryakiran.demo"],
  ["Interiors owner", "owner@mane.demo"],
  ["Platform admin", "admin@kaayaka.demo"],
] as const;

const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .regex(/[A-Za-z]/, "Add at least one letter.")
  .regex(/[0-9]/, "Add at least one number.");
const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});
const signupSchema = z.object({
  name: z.string().trim().min(2, "Enter your name."),
  email: z.string().trim().email("Enter a valid email address."),
  password: passwordSchema,
  businessName: z.string().trim().min(2, "Enter your business name."),
  type: z.enum(["hvac", "solar", "interiors", "plumbing_electrical"], {
    message: "Choose a business type.",
  }),
});
const emailSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});
const resetSchema = z.object({ password: passwordSchema });

type FieldProps = {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactElement;
};
function Field({ label, error, hint, children }: FieldProps) {
  const fieldId = useId();
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  const describedBy =
    [hint ? hintId : "", error ? errorId : ""].filter(Boolean).join(" ") ||
    undefined;
  const control = isValidElement(children)
    ? cloneElement(children as React.ReactElement<any>, {
        id: fieldId,
        "aria-invalid": Boolean(error),
        "aria-describedby": describedBy,
      })
    : children;
  return (
    <div className="auth-field">
      <label htmlFor={fieldId}>{label}</label>
      {control}
      {hint && (
        <span id={hintId} className="auth-hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} className="auth-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
type PasswordInputProps = {
  register: any;
  name: string;
  error?: string;
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};
function PasswordInput({
  register,
  name,
  error,
  id,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="auth-password-wrap">
      <input
        {...register(name)}
        id={id}
        type={visible ? "text" : "password"}
        aria-invalid={ariaInvalid ?? Boolean(error)}
        aria-describedby={ariaDescribedBy}
        autoComplete="new-password"
      />
      <button
        type="button"
        className="auth-password-toggle"
        onClick={() => setVisible(v => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}
function PasswordRules({ value = "" }: { value?: string }) {
  const rules = [
    ["8+ characters", value.length >= 8],
    ["A letter", /[A-Za-z]/.test(value)],
    ["A number", /[0-9]/.test(value)],
  ] as const;
  return (
    <ul className="password-rules" aria-label="Password requirements">
      {rules.map(([label, valid]) => (
        <li key={label} className={valid ? "is-valid" : ""}>
          <span>{valid ? <Check size={12} /> : "•"}</span>
          {label}
        </li>
      ))}
    </ul>
  );
}
function InlineNotice({
  tone = "error",
  children,
}: {
  tone?: "error" | "success" | "info";
  children: React.ReactNode;
}) {
  return (
    <div
      className={`public-notice public-notice-${tone}`}
      role={tone === "error" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}

function PublicHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="public-header">
      <Link to="/" aria-label={APP_NAME}>
        <Logo />
      </Link>
      <nav
        id="public-primary-navigation"
        className={open ? "is-open" : ""}
        aria-label="Primary navigation"
      >
        <a href="/#how-it-works">How it works</a>
        <a href="/#plans">Plans</a>
        <a href="/#faq">FAQ</a>
        <Link className="public-header-login" to="/login">
          Sign in
        </Link>
        <Link className="btn btn-primary public-header-cta" to="/signup">
          Start free <ArrowRight size={15} />
        </Link>
      </nav>
      <button
        className="public-menu"
        type="button"
        aria-label={open ? "Close navigation" : "Open navigation"}
        aria-expanded={open}
        aria-controls="public-primary-navigation"
        onClick={() => setOpen(v => !v)}
      >
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>
    </header>
  );
}

function ProductProof({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`auth-proof ${compact ? "auth-proof-compact" : ""}`}>
      <div className="proof-kicker">
        <span className="proof-pulse" /> Live product preview
      </div>
      <div className="proof-title">A clear next step for every estimate.</div>
      <div className="proof-estimate">
        <div className="proof-estimate-top">
          <span className="proof-doc">
            <FileText size={16} />
          </span>
          <div>
            <strong>CB-2026-0412</strong>
            <small>Split AC installation · CoolBreeze</small>
          </div>
          <Badge tone="blue">Following up</Badge>
        </div>
        <div className="proof-money">₹78,500</div>
        <div className="proof-progress">
          <span />
          <span />
          <span />
          <span className="muted" />
        </div>
        <div className="proof-steps">
          <span>
            <CheckCircle2 size={14} /> Quote sent
          </span>
          <span>
            <CheckCircle2 size={14} /> Viewed
          </span>
          <span className="active">
            <MessageCircle size={14} /> Reply received
          </span>
          <span>
            <Clock3 size={14} /> Site visit next
          </span>
        </div>
      </div>
      <div className="proof-reply">
        <span className="proof-avatar">RS</span>
        <div>
          <strong>Customer reply</strong>
          <p>“Saturday morning works. Can someone visit?”</p>
        </div>
        <span className="proof-ai">AI draft</span>
      </div>
      {!compact && (
        <div className="proof-note">
          <ShieldCheck size={15} /> Your team approves the next message. No
          automatic promises.
        </div>
      )}
    </div>
  );
}

function AuthShell({
  eyebrow,
  title,
  description,
  children,
  aside = true,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
  aside?: boolean;
}) {
  return (
    <div className="auth-page">
      <div className="auth-top">
        <Link to="/" aria-label={APP_NAME}>
          <Logo />
        </Link>
        <span>Honest work, followed through.</span>
      </div>
      <main className={`auth-layout ${aside ? "" : "auth-layout-single"}`}>
        <section className="auth-card">
          <div className="auth-eyebrow">{eyebrow}</div>
          <h1>{title}</h1>
          <p className="auth-description">{description}</p>
          {children}
        </section>
        {aside && <ProductProof />}
      </main>
    </div>
  );
}

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const client = useQueryClient();
  const [serverError, setServerError] = useState("");
  const [selectedDemo, setSelectedDemo] = useState("");
  const next = new URLSearchParams(location.search).get("next") || "";
  const safeNext =
    next === "/app" ||
    next.startsWith("/app/") ||
    next === "/admin" ||
    next.startsWith("/admin/")
      ? next
      : "";
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    mode: "onBlur",
  });
  const submit = async (values: z.infer<typeof loginSchema>) => {
    setServerError("");
    try {
      const result: any = await api("/auth/login", "POST", values);
      client.removeQueries({ queryKey: ["workspace"] });
      await client.invalidateQueries({ queryKey: ["auth"] });
      navigate(
        safeNext ||
          (result?.user?.isPlatformAdmin || result?.isPlatformAdmin
            ? "/admin"
            : "/app")
      );
    } catch (error) {
      setServerError(
        error instanceof Error
          ? error.message
          : "We couldn’t sign you in. Check your details and try again."
      );
    }
  };
  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Get back to the work that matters."
      description="Sign in to see which estimates need a thoughtful next step."
    >
      <div className="auth-switch">
        New to Kaayaka? <Link to="/signup">Create an account</Link>
      </div>
      {serverError && <InlineNotice>{serverError}</InlineNotice>}
      <form className="auth-form" onSubmit={handleSubmit(submit)} noValidate>
        <Field label="Work email" error={errors.email?.message}>
          <input
            {...register("email")}
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
          />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <PasswordInput
            register={register}
            name="password"
            error={errors.password?.message}
          />
        </Field>
        <div className="auth-form-row">
          <Link className="auth-muted-link" to="/forgot-password">
            Forgot password?
          </Link>
        </div>
        <Button
          type="submit"
          variant="primary"
          className="auth-submit"
          loading={isSubmitting}
        >
          Sign in <ArrowRight size={16} />
        </Button>
      </form>
      <div className="demo-divider">
        <span>Try a demo account</span>
      </div>
      <div className="demo-chips">
        {DEMOS.map(([label, email]) => (
          <button
            key={email}
            type="button"
            className={`demo-chip ${selectedDemo === email ? "selected" : ""}`}
            onClick={() => {
              setSelectedDemo(email);
              setValue("email", email, {
                shouldValidate: true,
                shouldDirty: true,
              });
              setValue("password", DEMO_PASSWORD, {
                shouldValidate: true,
                shouldDirty: true,
              });
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="auth-footnote">
        Demo chips fill the form only. You still choose Sign in.
      </p>
    </AuthShell>
  );
}

const BUSINESS_TYPES = [
  ["hvac", "AC & HVAC", "Service, installation and AMC work", "❯"],
  ["solar", "Solar", "Surveys, rooftop systems and maintenance", "☼"],
  ["interiors", "Interiors", "Kitchens, wardrobes and full-home work", "⌂"],
  [
    "plumbing_electrical",
    "Plumbing & electrical",
    "Repairs, fittings and safety checks",
    "↗",
  ],
] as const;
export function Signup() {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof signupSchema>>({
    resolver: zodResolver(signupSchema),
    mode: "onBlur",
    defaultValues: { type: "hvac" },
  });
  const selectedType = watch("type");
  const submit = async (values: z.infer<typeof signupSchema>) => {
    setServerError("");
    try {
      await api("/auth/signup", "POST", values);
      await client.invalidateQueries({ queryKey: ["auth"] });
      navigate("/app/onboarding");
    } catch (error) {
      setServerError(
        error instanceof Error
          ? error.message
          : "We couldn’t create your account. Please try again."
      );
    }
  };
  return (
    <AuthShell
      eyebrow="Start free"
      title="Turn good estimates into booked work."
      description="Create a workspace for your team. No payment details, no messages sent without your rules."
    >
      <div className="auth-switch">
        Already using Kaayaka? <Link to="/login">Log in</Link>
      </div>
      {serverError && <InlineNotice>{serverError}</InlineNotice>}
      <form
        className="auth-form auth-form-signup"
        onSubmit={handleSubmit(submit)}
        noValidate
      >
        <Field label="Your name" error={errors.name?.message}>
          <input {...register("name")} autoComplete="name" />
        </Field>
        <Field label="Work email" error={errors.email?.message}>
          <input {...register("email")} type="email" autoComplete="email" />
        </Field>
        <Field label="Business name" error={errors.businessName?.message}>
          <input {...register("businessName")} autoComplete="organization" />
        </Field>
        <Field
          label="Password"
          error={errors.password?.message}
          hint="Use a password you do not use elsewhere."
        >
          <PasswordInput
            register={register}
            name="password"
            error={errors.password?.message}
          />
        </Field>
        <PasswordRules value={watch("password") || ""} />
        <fieldset className="business-type-fieldset">
          <legend>What kind of work do you do?</legend>
          <div className="business-type-grid">
            {BUSINESS_TYPES.map(([value, label, detail, icon]) => (
              <button
                key={value}
                type="button"
                className={`business-type-card ${selectedType === value ? "selected" : ""}`}
                onClick={() =>
                  setValue("type", value, { shouldValidate: true })
                }
              >
                <span className="business-type-icon">{icon}</span>
                <strong>{label}</strong>
                <small>{detail}</small>
                {selectedType === value && (
                  <Check className="business-type-check" size={15} />
                )}
              </button>
            ))}
          </div>
          {errors.type && (
            <span className="auth-error" role="alert">
              {errors.type.message}
            </span>
          )}
        </fieldset>
        <Button
          type="submit"
          variant="primary"
          className="auth-submit"
          loading={isSubmitting}
        >
          Create workspace <ArrowRight size={16} />
        </Button>
      </form>
      <p className="auth-legal">
        By creating an account, you agree to our <Link to="/terms">Terms</Link>{" "}
        and <Link to="/privacy">Privacy Policy</Link>.
      </p>
    </AuthShell>
  );
}

export function ForgotPassword() {
  const [message, setMessage] = useState("");
  const [demoLink, setDemoLink] = useState("");
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof emailSchema>>({
    resolver: zodResolver(emailSchema),
    mode: "onBlur",
  });
  const submit = async (values: z.infer<typeof emailSchema>) => {
    setServerError("");
    try {
      const result: any = await api("/auth/forgot-password", "POST", values);
      setMessage(
        "For a listed demo account, use the simulated reset link below. This deployment does not send real email; other accounts need an email delivery adapter before password recovery is available."
      );
      if (result?.demoLink) setDemoLink(result.demoLink);
    } catch (error) {
      setServerError(
        error instanceof Error
          ? error.message
          : "We couldn’t start the reset. Please try again."
      );
    }
  };
  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Reset your password."
      description="Try password recovery with one of the published demo accounts. Reset links are never disclosed here for other workspaces."
    >
      <div className="auth-switch">
        <Link to="/login">← Back to log in</Link>
      </div>
      {serverError && <InlineNotice>{serverError}</InlineNotice>}
      {message ? (
        <div className="auth-success">
          <CheckCircle2 size={26} />
          <h2>Recovery request received</h2>
          <p>{message}</p>
          {demoLink && (
            <>
              <p className="auth-demo-label">
                Demo mode: this link would be emailed.
              </p>
              <Link
                className="btn btn-primary"
                to={demoLink.replace(window.location.origin, "")}
              >
                Open reset link <ArrowRight size={15} />
              </Link>
            </>
          )}
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit(submit)} noValidate>
          <Field label="Work email" error={errors.email?.message}>
            <input {...register("email")} type="email" autoComplete="email" />
          </Field>
          <Button
            type="submit"
            variant="primary"
            className="auth-submit"
            loading={isSubmitting}
          >
            Send reset link <Send size={15} />
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPassword() {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    mode: "onBlur",
  });
  const submit = async (values: z.infer<typeof resetSchema>) => {
    setServerError("");
    try {
      await api("/auth/reset-password", "POST", {
        token,
        password: values.password,
      });
      setDone(true);
      setTimeout(() => navigate("/login"), 900);
    } catch (error) {
      setServerError(
        error instanceof Error
          ? error.message
          : "This reset link is no longer valid. Request a new one."
      );
    }
  };
  return (
    <AuthShell
      eyebrow="New password"
      title="Choose a fresh password."
      description="Make it memorable to you and difficult for anyone else to guess."
    >
      {serverError && <InlineNotice>{serverError}</InlineNotice>}
      {done ? (
        <div className="auth-success">
          <CheckCircle2 size={26} />
          <h2>Password updated</h2>
          <p>Taking you back to log in.</p>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit(submit)} noValidate>
          <Field label="New password" error={errors.password?.message}>
            <PasswordInput
              register={register}
              name="password"
              error={errors.password?.message}
            />
          </Field>
          <PasswordRules value={watch("password") || ""} />
          <Button
            type="submit"
            variant="primary"
            className="auth-submit"
            loading={isSubmitting}
          >
            Set new password <ArrowRight size={16} />
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

const useCases = {
  hvac: {
    label: "AC & HVAC",
    title: "Follow through before the next service call.",
    copy: "Keep installation, AMC and repair estimates moving with short, useful follow-ups your team can review.",
    bullets: [
      "Send the quote link once, then pause when the customer replies.",
      "Offer an inspection slot without promising availability you do not have.",
      "Keep a clean record from estimate to booked visit.",
    ],
  },
  solar: {
    label: "Solar",
    title: "Give high-consideration quotes a proper next step.",
    copy: "Solar decisions need room for questions. Kaayaka keeps the conversation useful across survey, quote and visit.",
    bullets: [
      "Share scope and validity in one customer-friendly page.",
      "Surface panel, inverter and financing questions for the right rep.",
      "Offer survey slots from the crew calendar.",
    ],
  },
  interiors: {
    label: "Interiors",
    title: "Make a big decision easier to continue.",
    copy: "Help customers revisit kitchens, wardrobes and full-home work without creating another spreadsheet chase.",
    bullets: [
      "Keep line items and notes easy to review on mobile.",
      "Route measurement questions to the team member who owns them.",
      "Follow up with context, not generic nudges.",
    ],
  },
  plumbing_electrical: {
    label: "Plumbing & electrical",
    title: "Close the loop on urgent work without pressure.",
    copy: "For repairs and installations, make the next action obvious while respecting when customers ask you to stop.",
    bullets: [
      "Use clear visit language for checks and fittings.",
      "Capture questions before they become missed calls.",
      "Honor opt-outs across every sequence and channel.",
    ],
  },
} as const;

function HeroPreview() {
  const [stage, setStage] = useState(2);
  const stages = ["Quote sent", "Viewed", "Reply received", "Visit booked"];
  return (
    <div className="hero-preview" aria-label="Sample workflow preview">
      <div className="hero-preview-head">
        <div>
          <span className="preview-label">Sample workflow</span>
          <strong>Recovery pipeline</strong>
        </div>
        <Badge tone="green">Illustrative</Badge>
      </div>
      <div className="hero-preview-grid">
        <div className="preview-card preview-estimate-card">
          <div className="preview-card-head">
            <span className="preview-number">CB-2026-0412</span>
            <span className="preview-status">
              {stage === 3
                ? "Visit booked"
                : stage === 2
                  ? "Replied"
                  : "Following up"}
            </span>
          </div>
          <h3>Split AC installation</h3>
          <div className="preview-customer">
            <span className="preview-avatar">RS</span>
            <span>
              Rohan Shetty<small>HSR Layout · English</small>
            </span>
            <strong>₹78,500</strong>
          </div>
          <div className="preview-timeline">
            {stages.map((label, index) => (
              <button
                type="button"
                key={label}
                className={index <= stage ? "done" : ""}
                onClick={() => setStage(index)}
              >
                <span>
                  {index < stage ? (
                    <Check size={12} />
                  ) : index === stage ? (
                    "•"
                  ) : (
                    ""
                  )}
                </span>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="preview-chat">
          <div className="preview-chat-head">
            <MessageCircle size={15} />
            <span>Customer reply</span>
            <Badge tone="orange">Needs review</Badge>
          </div>
          <p>“Saturday morning works. Can someone visit?”</p>
          <div className="preview-draft">
            <span>Suggested next step</span>
            <strong>Offer available inspection slots</strong>
            <small>Review before sending · no payment requested</small>
          </div>
          <div className="preview-actions">
            <button type="button" onClick={() => setStage(3)}>
              <Check size={14} /> Book a visit
            </button>
            <button type="button" onClick={() => setStage(2)}>
              Keep for review
            </button>
          </div>
        </div>
      </div>
      <div className="preview-foot">
        <span>
          <LockKeyhole size={13} /> Rules stay in control
        </span>
        <span>
          <Clock3 size={13} /> 9am–8pm sending window
        </span>
        <span>
          <ShieldCheck size={13} /> Opt out anytime
        </span>
      </div>
    </div>
  );
}

export function Landing() {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [activeCase, setActiveCase] = useState<keyof typeof useCases>("hvac");
  const [faq, setFaq] = useState<number | null>(0);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState("");
  const runDemo = async () => {
    setDemoLoading(true);
    setDemoError("");
    try {
      const result: any = await api("/auth/login", "POST", {
        email: "owner@coolbreeze.demo",
        password: DEMO_PASSWORD,
      });
      client.removeQueries({ queryKey: ["workspace"] });
      await client.invalidateQueries({ queryKey: ["auth"] });
      navigate(result?.user?.isPlatformAdmin ? "/admin" : "/app");
    } catch (error) {
      setDemoError(
        error instanceof Error
          ? error.message
          : "The live demo is unavailable right now. You can still explore with a demo account."
      );
    } finally {
      setDemoLoading(false);
    }
  };
  const active = useCases[activeCase];
  const faqs = [
    [
      "Does Kaayaka send real messages?",
      "Not in this demo. Channel adapters are simulated, so you can safely see how a touch, reply and visit would move through the product.",
    ],
    [
      "Do customers pay through an estimate page?",
      "No. Public estimates record acceptance, questions and visit bookings. Kaayaka does not collect payments.",
    ],
    [
      "Can we stop follow-ups?",
      "Yes. A customer can opt out from the public link or by replying with an opt-out keyword. The sending rules stop future automated touches.",
    ],
    [
      "What happens when someone replies?",
      "The sequence pauses first. Your team sees the reply, its context and a suggested next step before anything is sent.",
    ],
    [
      "What is free during early access?",
      "Starter, Growth and Pro are all available for free during early access. Choose the workspace shape that fits your team; every plan button starts sign-up.",
    ],
  ];
  return (
    <div className="public-site">
      <PublicHeader />
      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <div className="eyebrow-pill">
              <span /> Revenue recovery for trades teams
            </div>
            <h1>Win back the jobs you already quoted.</h1>
            <p className="hero-lede">
              Kaayaka Revive helps AC, solar, interiors, plumbing and electrical
              teams follow up with care, handle replies and book the next visit.
            </p>
            <div className="hero-actions">
              <Link className="btn btn-primary btn-large" to="/signup">
                Start free <ArrowRight size={17} />
              </Link>
              <Button
                variant="secondary"
                className="btn-large"
                type="button"
                onClick={runDemo}
                loading={demoLoading}
                aria-busy={demoLoading}
              >
                {demoLoading ? "Opening demo…" : "Try the live demo"}{" "}
                {!demoLoading && <Zap size={16} />}
              </Button>
            </div>
            {demoError && <InlineNotice>{demoError}</InlineNotice>}
            <p className="hero-reassurance">
              <Check size={15} /> No payment details <Check size={15} /> No real
              messages in demo <Check size={15} /> Built for respectful
              follow-up
            </p>
          </div>
          <HeroPreview />
        </section>
        <section className="proof-strip">
          <div>
            <span className="proof-strip-icon">
              <FileText size={17} />
            </span>
            <strong>Bring your existing estimates</strong>
            <span>CSV import or a simple workspace start</span>
          </div>
          <div>
            <span className="proof-strip-icon">
              <MessageCircle size={17} />
            </span>
            <strong>Follow up with context</strong>
            <span>WhatsApp, SMS, email and voice adapters</span>
          </div>
          <div>
            <span className="proof-strip-icon">
              <House size={17} />
            </span>
            <strong>Book the next visit</strong>
            <span>Use real crew availability, not guesses</span>
          </div>
        </section>
        <section className="section" id="how-it-works">
          <div className="section-heading">
            <span className="eyebrow-pill">The mechanism</span>
            <h2>From estimate to next step, without the chase.</h2>
            <p>
              Kaayaka makes the work visible and keeps a person in control where
              it matters.
            </p>
          </div>
          <div className="workflow-grid">
            <article>
              <FileText size={20} />
              <h3>Import what you already quoted</h3>
              <p>
                Bring in a CSV or create an estimate in the workspace. Keep
                customer, site, items and validity together.
              </p>
            </article>
            <article>
              <MessageCircle size={20} />
              <h3>Follow up within clear rules</h3>
              <p>
                Use a sequence with sending windows, frequency caps and
                language-aware templates. Replies pause automation.
              </p>
            </article>
            <article>
              <House size={20} />
              <h3>Recover the next action</h3>
              <p>
                Answer the question, offer an available visit or hand it to a
                teammate. The record stays connected.
              </p>
            </article>
          </div>
        </section>
        <section className="section audience-section">
          <div className="section-heading">
            <span className="eyebrow-pill">Made for the work</span>
            <h2>One follow-up system. Your terminology.</h2>
            <p>
              Start with a practical workflow for the type of work your team
              knows best.
            </p>
          </div>
          <div className="audience-tabs" role="tablist">
            {(Object.keys(useCases) as (keyof typeof useCases)[]).map(key => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={activeCase === key}
                className={activeCase === key ? "active" : ""}
                onClick={() => setActiveCase(key)}
              >
                {useCases[key].label}
              </button>
            ))}
          </div>
          <div className="audience-panel">
            <div>
              <span className="audience-kicker">{active.label}</span>
              <h3>{active.title}</h3>
              <p>{active.copy}</p>
              <ul>
                {active.bullets.map(b => (
                  <li key={b}>
                    <Check size={15} />
                    {b}
                  </li>
                ))}
              </ul>
              <Link className="text-arrow" to="/signup">
                Start with {active.label.toLowerCase()} <ArrowRight size={15} />
              </Link>
            </div>
            <ProductProof compact />
          </div>
        </section>
        <section className="section respectful-section">
          <div className="respectful-copy">
            <span className="eyebrow-pill">Respectful by default</span>
            <h2>Recovery should never feel like pressure.</h2>
            <p>
              Good follow-up is timely, relevant and easy to stop. These rules
              are visible to your team and applied before a message leaves the
              workspace.
            </p>
            <Link className="text-arrow" to="/signup">
              Set up your rules <ArrowRight size={15} />
            </Link>
          </div>
          <div className="rule-list">
            <div>
              <Clock3 size={18} />
              <div>
                <strong>Sending windows</strong>
                <p>Keep automated touches inside your chosen hours.</p>
              </div>
              <Badge tone="blue">9am–8pm</Badge>
            </div>
            <div>
              <RotateCcw size={18} />
              <div>
                <strong>Frequency caps</strong>
                <p>Pause when a customer has heard from you enough.</p>
              </div>
              <Badge tone="green">3 / week</Badge>
            </div>
            <div>
              <X size={18} />
              <div>
                <strong>One-tap opt out</strong>
                <p>Honor STOP, ಬೇಡ, न भेजो and your own keywords.</p>
              </div>
              <Badge tone="orange">Always on</Badge>
            </div>
          </div>
        </section>
        <section className="section plans-section" id="plans">
          <div className="section-heading">
            <span className="eyebrow-pill">Early access</span>
            <h2>Choose a starting shape, not a contract.</h2>
            <p>
              All plans are free during early access. No payments happen
              anywhere in this product.
            </p>
          </div>
          <div className="plans-grid">
            {[
              [
                "Starter",
                "For a small team building the habit",
                [
                  "1 workspace",
                  "Estimate pipeline",
                  "Core follow-up rules",
                  "Public estimate links",
                ],
              ],
              [
                "Growth",
                "For teams with a steady pipeline",
                [
                  "Everything in Starter",
                  "Sequences and inbox",
                  "Crew scheduling",
                  "Reply review controls",
                ],
              ],
              [
                "Pro",
                "For owners managing multiple motions",
                [
                  "Everything in Growth",
                  "Reactivation campaigns",
                  "Analytics and attribution",
                  "Team and role controls",
                ],
              ],
            ].map(([name, detail, items], index) => (
              <article
                className={`plan-card ${index === 1 ? "featured" : ""}`}
                key={name as string}
              >
                {index === 1 && (
                  <span className="plan-tag">A practical next step</span>
                )}
                <h3>{name}</h3>
                <p>{detail}</p>
                <ul>
                  {(items as string[]).map(item => (
                    <li key={item}>
                      <Check size={15} />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link
                  className={`btn ${index === 1 ? "btn-primary" : "btn-secondary"}`}
                  to="/signup"
                >
                  Start with {name} <ArrowRight size={15} />
                </Link>
              </article>
            ))}
          </div>
        </section>
        <section className="section faq-section" id="faq">
          <div className="section-heading">
            <span className="eyebrow-pill">Questions, answered</span>
            <h2>Know what happens before you start.</h2>
          </div>
          <div className="faq-list">
            {faqs.map(([question, answer], index) => (
              <div
                className={`faq-item ${faq === index ? "open" : ""}`}
                key={question}
              >
                <button
                  type="button"
                  onClick={() => setFaq(faq === index ? null : index)}
                  aria-expanded={faq === index}
                >
                  <span>{question}</span>
                  <ChevronDown size={18} />
                </button>
                {faq === index && <p>{answer}</p>}
              </div>
            ))}
          </div>
        </section>
      </main>
      <footer className="public-footer">
        <div>
          <Logo />
          <p>Follow through on the work already in front of you.</p>
        </div>
        <div className="footer-links">
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/login">Sign in</Link>
          <Link to="/signup">Start free</Link>
        </div>
        <small>
          © {new Date().getFullYear()} Kaayaka Revive. No payments. No real
          messages in demo.
        </small>
      </footer>
    </div>
  );
}

interface PublicEstimateResponse {
  estimate: Estimate;
  org: {
    id: string;
    name: string;
    type?: string;
    senderName?: string;
    timezone?: string;
  };
  customer: Customer;
  slots: { startsAt: string; crewId: string; crewName: string }[];
}
function formatDate(value?: string, withTime = false) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(new Date(value));
}
function QuoteAction({
  label,
  icon,
  onClick,
  disabled = false,
  loading = false,
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <button
      className="quote-action"
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading}
    >
      {loading ? <Loader2 size={18} className="spin" /> : icon}
      <span>{label}</span>
    </button>
  );
}

type QuoteActionKey = "accept" | "changes" | "question" | "book";

export function PublicEstimate() {
  const { token = "" } = useParams();
  const [language, setLanguage] = useState<"en" | "kn" | "hi">("en");
  const [modal, setModal] = useState<"accept" | "changes" | "question" | null>(
    null
  );
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");
  const [activeAction, setActiveAction] = useState<QuoteActionKey | null>(null);
  const languageId = useId();
  const nameId = useId();
  const agreementId = useId();
  const messageId = useId();
  const query = useQuery<PublicEstimateResponse>({
    queryKey: ["public-estimate", token],
    queryFn: () => api(`/public/estimates/${token}`),
    enabled: Boolean(token),
    retry: 1,
  });
  const quote = query.data?.estimate;
  const org = query.data?.org;
  const customer = query.data?.customer;
  const slots = query.data?.slots || [];
  const copy = {
    en: {
      quote: "Estimate",
      valid: "Valid until",
      scope: "Scope of work",
      total: "Total",
      accept: "Accept estimate",
      changes: "Request changes",
      question: "Ask a question",
      book: "Book a visit",
      noPayment: "Accepting records your intent. No payment is collected.",
      accepted: "Estimate accepted",
      booked: "Visit request sent",
    },
    kn: {
      quote: "ಅಂದಾಜು",
      valid: "ಮಾನ್ಯ ದಿನಾಂಕ",
      scope: "ಕೆಲಸದ ವಿವರ",
      total: "ಒಟ್ಟು",
      accept: "ಅಂದಾಜನ್ನು ಒಪ್ಪಿಕೊಳ್ಳಿ",
      changes: "ಬದಲಾವಣೆ ಕೇಳಿ",
      question: "ಪ್ರಶ್ನೆ ಕೇಳಿ",
      book: "ಭೇಟಿ ಕಾಯ್ದಿರಿಸಿ",
      noPayment: "ನಿಮ್ಮ ಉದ್ದೇಶ ಮಾತ್ರ ದಾಖಲಾಗುತ್ತದೆ. ಯಾವುದೇ ಪಾವತಿ ಇಲ್ಲ.",
      accepted: "ಅಂದಾಜು ಒಪ್ಪಿಕೊಳ್ಳಲಾಗಿದೆ",
      booked: "ಭೇಟಿ ವಿನಂತಿ ಕಳುಹಿಸಲಾಗಿದೆ",
    },
    hi: {
      quote: "अनुमान",
      valid: "मान्य तिथि",
      scope: "काम का विवरण",
      total: "कुल",
      accept: "अनुमान स्वीकार करें",
      changes: "बदलाव पूछें",
      question: "सवाल पूछें",
      book: "भेंट बुक करें",
      noPayment: "सिर्फ आपकी सहमति दर्ज होगी। कोई भुगतान नहीं लिया जाता।",
      accepted: "अनुमान स्वीकार किया गया",
      booked: "भेंट का अनुरोध भेजा गया",
    },
  }[language];
  const act = async (
    path: string,
    payload: unknown,
    message: string,
    action: QuoteActionKey
  ) => {
    if (activeAction) return;
    setActiveAction(action);
    setActionError("");
    try {
      const result: any = await api(
        `/public/estimates/${token}/${path}`,
        "POST",
        payload
      );
      await query.refetch();
      setModal(null);
      setBody("");
      setAgreed(false);
      setSuccess(result?.response || result?.reply || result?.body || message);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "We couldn’t complete that request. Please try again."
      );
    } finally {
      setActiveAction(null);
    }
  };
  if (query.isLoading)
    return (
      <div className="quote-page" lang={language}>
        <Loading variant="quote" label="Loading estimate" />
      </div>
    );
  if (query.isError)
    return (
      <div className="quote-page" lang={language}>
        <div className="quote-empty">
          <Logo />
          <EmptyState
            title="We couldn’t load this estimate"
            description="There may be a temporary connection problem. Your information is safe; please try again."
            action={
              <>
                <Button
                  variant="primary"
                  onClick={() => void query.refetch()}
                  loading={query.isFetching}
                  aria-busy={query.isFetching}
                >
                  Try again <RotateCcw size={15} />
                </Button>
                <Link className="btn btn-secondary" to="/">
                  Go to Kaayaka
                </Link>
              </>
            }
          />
        </div>
      </div>
    );
  if (!quote || !org)
    return (
      <div className="quote-page" lang={language}>
        <div className="quote-empty">
          <Logo />
          <EmptyState
            title="This estimate is not available"
            description="The link may have expired or been typed incorrectly. Ask the business for a fresh link."
            action={
              <Link className="btn btn-secondary" to="/">
                Go to Kaayaka
              </Link>
            }
          />
        </div>
      </div>
    );
  return (
    <div className="quote-page" lang={language}>
      <header className="quote-header">
        <Link to="/" aria-label={APP_NAME}>
          <Logo />
        </Link>
        <div className="quote-header-actions">
          <label className="language-control" htmlFor={languageId}>
            <Globe2 size={15} />
            <span className="sr-only">Language</span>
            <select
              id={languageId}
              aria-label="Language"
              value={language}
              onChange={e => setLanguage(e.target.value as typeof language)}
            >
              <option value="en">EN</option>
              <option value="kn">ಕನ್ನಡ</option>
              <option value="hi">हिंदी</option>
            </select>
          </label>
          <button
            type="button"
            className="quote-print"
            onClick={() => window.print()}
          >
            <Printer size={16} /> Print
          </button>
        </div>
      </header>
      <main className="quote-wrap">
        <div className="quote-brandline">
          <div>
            <span className="quote-overline">{org.name}</span>
            <h1>
              {copy.quote} <span>#{quote.number}</span>
            </h1>
            <p>Prepared for {customer?.name || quote.customerName}</p>
          </div>
          <Badge tone={quote.status === "won" ? "green" : "blue"}>
            {quote.status === "visit_booked"
              ? "Visit booked"
              : quote.status === "won"
                ? "Accepted"
                : "Open"}
          </Badge>
        </div>
        {success && (
          <InlineNotice tone="success">
            <CheckCircle2 size={16} />
            {success}
          </InlineNotice>
        )}
        {actionError && <InlineNotice>{actionError}</InlineNotice>}
        <div className="quote-meta">
          <div>
            <span>Issued</span>
            <strong>{formatDate(quote.createdAt)}</strong>
          </div>
          <div>
            <span>{copy.valid}</span>
            <strong>{formatDate((quote as any).validUntil)}</strong>
          </div>
          <div>
            <span>Contact</span>
            <strong>{customer?.email || "Available on request"}</strong>
          </div>
        </div>
        <section className="quote-card">
          <div className="quote-card-heading">
            <div>
              <span className="quote-overline">{copy.scope}</span>
              <h2>{quote.title}</h2>
            </div>
            <span className="quote-rep">
              Prepared by {quote.ownerName || org.name}
            </span>
          </div>
          <div className="quote-items">
            <div className="quote-item quote-item-head">
              <span>Item</span>
              <span>Qty</span>
              <span>Amount</span>
            </div>
            {(quote.items || []).length ? (
              quote.items.map((item, index) => (
                <div
                  className="quote-item"
                  key={`${item.description}-${index}`}
                >
                  <span>
                    <strong>{item.description}</strong>
                    <small>
                      {item.unitPrice ? money(item.unitPrice) : ""} each
                    </small>
                  </span>
                  <span>{item.quantity}</span>
                  <strong>{money(item.total)}</strong>
                </div>
              ))
            ) : (
              <p className="quote-muted">
                Scope details are available from the team.
              </p>
            )}
            {(quote.items || []).length > 0 &&
              quote.amount !==
                quote.items.reduce((sum, item) => sum + item.total, 0) && (
                <div className="quote-item">
                  <span>
                    <strong>
                      {
                        {
                          en: "Recorded amount adjustment",
                          kn: "ದಾಖಲಾದ ಮೊತ್ತದ ಹೊಂದಾಣಿಕೆ",
                          hi: "दर्ज राशि समायोजन",
                        }[language]
                      }
                    </strong>
                    <small>
                      {
                        {
                          en: "Final amount recorded by the business",
                          kn: "ವ್ಯಾಪಾರವು ದಾಖಲಿಸಿದ ಅಂತಿಮ ಮೊತ್ತ",
                          hi: "व्यवसाय द्वारा दर्ज अंतिम राशि",
                        }[language]
                      }
                    </small>
                  </span>
                  <span>—</span>
                  <strong>
                    {money(
                      quote.amount -
                        quote.items.reduce((sum, item) => sum + item.total, 0)
                    )}
                  </strong>
                </div>
              )}
          </div>
          <div className="quote-total">
            <span>{copy.total}</span>
            <strong>{money(quote.amount)}</strong>
          </div>
        </section>
        <div className="quote-actions">
          <QuoteAction
            label={copy.accept}
            icon={<CheckCircle2 size={18} />}
            onClick={() => setModal("accept")}
            disabled={Boolean(activeAction) || quote.status === "won"}
            loading={activeAction === "accept"}
          />
          <QuoteAction
            label={copy.changes}
            icon={<FileText size={18} />}
            onClick={() => setModal("changes")}
            disabled={Boolean(activeAction)}
            loading={activeAction === "changes"}
          />
          <QuoteAction
            label={copy.question}
            icon={<MessageCircle size={18} />}
            onClick={() => setModal("question")}
            disabled={Boolean(activeAction)}
            loading={activeAction === "question"}
          />
        </div>
        <section className="quote-book">
          <div>
            <span className="quote-overline">{copy.book}</span>
            <h2>Choose a time that works.</h2>
            <p>
              Slots come from {org.name}’s available crew calendar. Booking a
              visit does not collect payment.
            </p>
          </div>
          <div className="slot-grid">
            {slots.length ? (
              slots.map((slot, index) => (
                <button
                  key={`${slot.startsAt}-${slot.crewId}`}
                  type="button"
                  className={`slot-card ${selectedSlot === index ? "selected" : ""}`}
                  onClick={() => setSelectedSlot(index)}
                  disabled={Boolean(activeAction)}
                >
                  <strong>{formatDate(slot.startsAt, true)}</strong>
                  <span>{slot.crewName}</span>
                </button>
              ))
            ) : (
              <p className="quote-muted">
                No available slots are shown yet. Ask a question and the team
                can help.
              </p>
            )}
          </div>
          <Button
            variant="primary"
            className="quote-book-button"
            disabled={selectedSlot === null || Boolean(activeAction)}
            loading={activeAction === "book"}
            aria-busy={activeAction === "book"}
            onClick={() =>
              selectedSlot !== null &&
              act("book", slots[selectedSlot], copy.booked, "book")
            }
          >
            {copy.book} <ArrowRight size={15} />
          </Button>
        </section>
        <p className="quote-footer-note">
          <ShieldCheck size={15} /> {copy.noPayment}{" "}
          {customer?.language === "kn"
            ? "ನಿಲ್ಲಿಸಲು STOP ಎಂದು ಉತ್ತರಿಸಿ."
            : customer?.language === "hi"
              ? "रोकने के लिए STOP लिखें।"
              : "Reply STOP to stop messages."}
        </p>
      </main>
      <Modal
        open={modal === "accept"}
        onClose={() => setModal(null)}
        title={copy.accept}
        description={copy.noPayment}
      >
        <div className="quote-modal-form">
          <label htmlFor={nameId}>
            Your name
            <input
              id={nameId}
              value={name}
              onChange={e => setName(e.target.value)}
              autoComplete="name"
            />
          </label>
          <label className="quote-check" htmlFor={agreementId}>
            <input
              id={agreementId}
              type="checkbox"
              checked={agreed}
              onChange={e => setAgreed(e.target.checked)}
            />
            I agree to the scope described above.
          </label>
          <Button
            variant="primary"
            disabled={!name.trim() || !agreed || Boolean(activeAction)}
            loading={activeAction === "accept"}
            aria-busy={activeAction === "accept"}
            onClick={() =>
              act(
                "accept",
                { name: name.trim(), agreed: true },
                copy.accepted,
                "accept"
              )
            }
          >
            Accept estimate <Check size={15} />
          </Button>
        </div>
      </Modal>
      <Modal
        open={modal === "changes" || modal === "question"}
        onClose={() => setModal(null)}
        title={modal === "changes" ? copy.changes : copy.question}
        description="The team will see this in the estimate conversation."
      >
        <div className="quote-modal-form">
          <label htmlFor={messageId}>
            Message
            <textarea
              id={messageId}
              value={body}
              onChange={e => setBody(e.target.value)}
              rows={5}
              placeholder={
                modal === "changes"
                  ? "What would you like changed?"
                  : "What would you like to ask?"
              }
            />
          </label>
          <Button
            variant="primary"
            disabled={!body.trim() || Boolean(activeAction)}
            loading={
              activeAction === (modal === "changes" ? "changes" : "question")
            }
            aria-busy={
              activeAction === (modal === "changes" ? "changes" : "question")
            }
            onClick={() =>
              act(
                modal === "changes" ? "changes" : "question",
                { body: body.trim() },
                modal === "changes"
                  ? "Your change request was sent."
                  : "Your question was sent.",
                modal === "changes" ? "changes" : "question"
              )
            }
          >
            Send message <Send size={15} />
          </Button>
        </div>
      </Modal>
    </div>
  );
}

export function Unsubscribe() {
  const { token = "" } = useParams();
  const [status, setStatus] = useState<"loading" | "ready" | "done" | "error">(
    "loading"
  );
  const [loadingLabel, setLoadingLabel] = useState("Checking unsubscribe link");
  const [error, setError] = useState("");
  useEffect(() => {
    api<any>(`/public/unsubscribe/${token}`)
      .then(() => setStatus("ready"))
      .catch(e => {
        setError(
          e instanceof Error
            ? e.message
            : "This unsubscribe link is not available."
        );
        setStatus("error");
      });
  }, [token]);
  const submit = async () => {
    setLoadingLabel("Saving unsubscribe choice");
    setStatus("loading");
    try {
      await api(`/public/unsubscribe/${token}`, "POST", { confirm: true });
      setStatus("done");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "We couldn’t update this preference."
      );
      setStatus("error");
    }
  };
  return (
    <div className="simple-public-page">
      <Logo />
      <div className="simple-card">
        {status === "loading" && (
          <Loading variant="compact" label={loadingLabel} />
        )}
        {status === "ready" && (
          <>
            <span className="simple-icon">
              <X size={22} />
            </span>
            <h1>Stop future messages?</h1>
            <p>
              This will ask the business to stop automated follow-ups for this
              customer. You can contact them directly if you need help later.
            </p>
            <Button variant="primary" onClick={submit}>
              Stop messages
            </Button>
          </>
        )}
        {status === "done" && (
          <>
            <span className="simple-icon success">
              <Check size={22} />
            </span>
            <h1>Messages stopped</h1>
            <p>
              Your opt-out has been recorded. Kaayaka will block future
              automated follow-ups for this customer.
            </p>
            <Link className="btn btn-secondary" to="/">
              Close
            </Link>
          </>
        )}
        {status === "error" && (
          <>
            <span className="simple-icon error">
              <CircleHelp size={22} />
            </span>
            <h1>We couldn’t update that</h1>
            <p>{error}</p>
            <Button
              variant="secondary"
              onClick={() => window.location.reload()}
            >
              Try again
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

export function Invite() {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");
  const schema = z.object({
    name: z.string().trim().min(2, "Enter your name."),
    password: passwordSchema,
  });
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    mode: "onBlur",
  });
  const submit = async (values: z.infer<typeof schema>) => {
    setServerError("");
    try {
      await api("/auth/accept-invitation", "POST", { token, ...values });
      navigate("/app");
    } catch (e) {
      setServerError(
        e instanceof Error
          ? e.message
          : "We couldn’t accept this invitation. Ask the workspace owner for a new link."
      );
    }
  };
  return (
    <AuthShell
      eyebrow="Workspace invitation"
      title="Join the team."
      description="Set your name and password to accept this invitation."
    >
      <div className="auth-switch">
        Already have access? <Link to="/login">Log in</Link>
      </div>
      {serverError && <InlineNotice>{serverError}</InlineNotice>}
      <form className="auth-form" onSubmit={handleSubmit(submit)} noValidate>
        <Field label="Your name" error={errors.name?.message}>
          <input {...register("name")} autoComplete="name" />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <PasswordInput
            register={register}
            name="password"
            error={errors.password?.message}
          />
        </Field>
        <PasswordRules value={watch("password") || ""} />
        <Button
          type="submit"
          variant="primary"
          className="auth-submit"
          loading={isSubmitting}
        >
          Accept invitation <ArrowRight size={16} />
        </Button>
      </form>
    </AuthShell>
  );
}

function LegalPage({ kind }: { kind: "privacy" | "terms" }) {
  const privacy = kind === "privacy";
  return (
    <div className="legal-page">
      <header className="public-header">
        <Link to="/" aria-label={APP_NAME}>
          <Logo />
        </Link>
        <Link className="btn btn-secondary" to="/signup">
          Start free <ArrowRight size={15} />
        </Link>
      </header>
      <main className="legal-wrap">
        <span className="eyebrow-pill">{privacy ? "Privacy" : "Terms"}</span>
        <h1>
          {privacy
            ? "A plain-language privacy note."
            : "Terms for using Kaayaka Revive."}
        </h1>
        <p className="legal-intro">
          {privacy
            ? "This page explains what the product needs to operate and what the demo does not do."
            : "Use Kaayaka Revive to organise your own estimate follow-up work responsibly and lawfully."}
        </p>
        {privacy ? (
          <>
            <h2>What we use</h2>
            <p>
              We use account, workspace, customer, estimate and scheduling
              information to provide the product to the businesses using it.
              Access is scoped to the workspace and role that owns the data.
            </p>
            <h2>The demo sends no real messages</h2>
            <p>
              Kaayaka Revive’s demo mode does not send real WhatsApp messages,
              SMS, email or voice calls. Channel activity is simulated inside
              the product. The demo also has no payments, checkout or payment
              collection anywhere, including public estimate pages.
            </p>
            <h2>Customer choices</h2>
            <p>
              Public estimate recipients can ask a question, request a change,
              accept an estimate or book a visit without creating an account.
              They can also unsubscribe from automated follow-ups. Businesses
              should only import contact details they are allowed to use.
            </p>
            <h2>Retention and deletion</h2>
            <p>
              Workspace owners can manage workspace data from the product. If
              you need help with access or deletion, contact the workspace owner
              or the support contact provided with your deployment.
            </p>
          </>
        ) : (
          <>
            <h2>Use the product honestly</h2>
            <p>
              You are responsible for the customer data, estimates, messages and
              follow-up rules your workspace creates. Do not use Kaayaka to send
              unlawful, misleading or unwanted communications.
            </p>
            <h2>No payment processing</h2>
            <p>
              Estimate values are tracked figures only. Kaayaka does not process
              payments, invoices or subscriptions. A customer’s public estimate
              acceptance records intent and never charges them.
            </p>
            <h2>Demo services</h2>
            <p>
              Demo accounts use fictional organisations and simulated channel
              adapters. Do not treat demo data as a live communications record.
            </p>
            <h2>Availability</h2>
            <p>
              The product may change as it is improved. We will make reasonable
              efforts to keep your workspace available and explain material
              changes in the product.
            </p>
          </>
        )}
        <p className="legal-updated">Last updated December 2026.</p>
      </main>
      <footer className="public-footer legal-footer">
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
        <Link to="/">Back to Kaayaka</Link>
      </footer>
    </div>
  );
}
export function Legal({ kind = "privacy" }: { kind?: "privacy" | "terms" }) {
  return <LegalPage kind={kind} />;
}
export function NotFound() {
  const location = useLocation();
  useEffect(() => {
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex, nofollow";
    robots.dataset.page = "404";
    document.head.appendChild(robots);
    return () => robots.remove();
  }, []);
  return (
    <div className="simple-public-page">
      <Logo />
      <div className="simple-card">
        <span className="simple-icon">
          <CircleHelp size={22} />
        </span>
        <h1>That page isn’t here.</h1>
        <p>
          We couldn’t find <code>{location.pathname}</code>. The link may have
          moved or expired.
        </p>
        <div className="simple-actions">
          <Link className="btn btn-primary" to="/">
            Go to home <ArrowRight size={15} />
          </Link>
          <Link className="btn btn-secondary" to="/login">
            Log in
          </Link>
        </div>
      </div>
    </div>
  );
}

export { LegalPage };
